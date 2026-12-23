import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { QUEUE_NAMES } from 'src/common/queue/queue.constants';
import { Logger, Optional } from '@nestjs/common';
import { Message, Customer, Campaign, MessageStatus, AutomaticCampaign, CampaignChannel, MetaTemplateStatus, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { WhatsappService } from 'src/whatsapp/application/whatsapp.service';
import { WhatsappInstanceResolver } from 'src/whatsapp/application/whatsapp-instance-resolver.service';
import { MetaMessagingService } from 'src/integrations/meta/application/meta-messaging.service';
import { MetaTemplateMessageComponent } from 'src/integrations/meta/api/meta-messaging.client';
import {
    buildParametersForIndexes,
    extractComponentText,
    hasNamedTemplateVariables,
    normalizeMetaTemplateVariableMappings,
} from 'src/integrations/meta/application/meta-template-variables.utils';
import { metaParameterIndexes } from 'src/integrations/meta/application/template-variable-bindings';
import { DisparoProClient } from 'src/integrations/disparo-pro/api/disparo-pro.client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
    CREDITS_CONSUME_REQUESTED_EVENT,
    CreditsConsumeRequestedPayload,
} from 'src/credits/domain/credits.events';
import { RenitencyEvaluatorService } from 'src/renitency/application/renitency-evaluator.service';
import { extractErrorMessage } from 'src/common/utils/error.utils';
import { shouldInvalidateWhatsappOnSendError } from 'src/whatsapp/application/whatsapp-verification.policy';
import { BATCH_LEFT_ABORT_ERROR, CAMPAIGN_PAUSED_ABORT_ERROR } from 'src/automatic-campaign/automatic-campaign.constants';
import { AutomaticCampaignBatchService } from 'src/automatic-campaign/application/automatic-campaign-batch.service';
import { AutomaticCampaignSlotRefillService } from 'src/automatic-campaign/application/automatic-campaign-slot-refill.service';

interface MessageProcessorData {
    message: Message;
    customer: Customer;
    campaign: Campaign;
    automaticCampaign?: AutomaticCampaign;
}

@Processor(QUEUE_NAMES.MESSAGE_ENGINE)
export class MessageProcessor {
    private readonly logger = new Logger(MessageProcessor.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly whatsappService: WhatsappService,
        private readonly instanceResolver: WhatsappInstanceResolver,
        private readonly eventEmitter: EventEmitter2,
        private readonly renitencyEvaluator: RenitencyEvaluatorService,
        private readonly slotRefill: AutomaticCampaignSlotRefillService,
        private readonly batch: AutomaticCampaignBatchService,
        @Optional()
        private readonly metaMessagingService?: MetaMessagingService,
        @Optional()
        private readonly disparoProClient?: DisparoProClient,
    ) {
    }

    @Process({ name: QUEUE_NAMES.MESSAGE_ENGINE, concurrency: 10 })
    async process(job: Job<MessageProcessorData>) {
        const { message, customer } = job.data;

        const fresh = await this.prisma.message.findUnique({
            where: { id: message.id },
            select: { id: true, status: true, automaticCampaignId: true },
        });
        if (!fresh || fresh.status !== MessageStatus.PROCESSING) {
            this.logger.warn(`Mensagem ${message.id} ignorada (status=${fresh?.status})`);
            return;
        }

        if (fresh.automaticCampaignId) {
            const campaignRow = await this.prisma.automaticCampaign.findUnique({
                where: { id: fresh.automaticCampaignId },
                select: { id: true, active: true, sendMode: true, batchSnapshottedAt: true },
            });
            if (!campaignRow?.active) {
                await this.prisma.message.update({
                    where: { id: message.id },
                    data: {
                        status: MessageStatus.ABORTED,
                        error: CAMPAIGN_PAUSED_ABORT_ERROR,
                    },
                });
                return;
            }

            if (
                campaignRow?.sendMode === 'COVER_BATCH' &&
                campaignRow.batchSnapshottedAt &&
                !(await this.batch.customerStillInBatch(
                    fresh.automaticCampaignId,
                    message.customerId,
                ))
            ) {
                await this.prisma.message.update({
                    where: { id: message.id },
                    data: {
                        status: MessageStatus.ABORTED,
                        error: BATCH_LEFT_ABORT_ERROR,
                    },
                });
                await this.slotRefill.requestAfterAbort({
                    automaticCampaignId: fresh.automaticCampaignId,
                    abortedMessageId: message.id,
                    reason: BATCH_LEFT_ABORT_ERROR,
                });
                return;
            }
        }

        if (this.renitencyEvaluator.shouldApplyRenitency(message)) {
            const check = await this.renitencyEvaluator.canContactCustomer({
                companyId: message.companyId,
                customerId: message.customerId,
                channel: message.channel,
                campaignId: message.campaignId,
                automaticCampaignId: message.automaticCampaignId,
                weatherAlertHistoryId: message.weatherAlertHistoryId,
            });
            if (!check.allowed) {
                if (check.nextEligibleAt) {
                    this.logger.warn(
                        `Mensagem ${message.id} reagendada por renitência para ${check.nextEligibleAt.toISOString()}: ${check.reason}`,
                    );
                    await this.prisma.message.update({
                        where: { id: message.id },
                        data: {
                            status: MessageStatus.PENDING,
                            scheduledDate: check.nextEligibleAt,
                            error: check.reason,
                            updatedAt: new Date(),
                        },
                    });
                    return;
                }

                this.logger.warn(`Mensagem ${message.id} bloqueada por renitência: ${check.reason}`);
                await this.prisma.message.update({
                    where: { id: message.id },
                    data: { status: MessageStatus.ABORTED, error: check.reason, updatedAt: new Date() },
                });
                await this.slotRefill.requestAfterAbort({
                    automaticCampaignId: message.automaticCampaignId,
                    abortedMessageId: message.id,
                    reason: check.reason ?? 'renitency',
                });
                return;
            }
        }

        try {
            if (message.channel === CampaignChannel.SMS) {
                await this.sendSmsMessage(message, customer);
                return;
            }

            const automaticCampaign = message.automaticCampaignId
                ? await this.prisma.automaticCampaign.findUnique({
                    where: { id: message.automaticCampaignId },
                })
                : null;

            if (automaticCampaign?.channel === CampaignChannel.WHATSAPP_BUSINESS_API) {
                await this.sendMetaTemplateMessage(message, customer, automaticCampaign);
                return;
            }

            const resolved = await this.instanceResolver.resolveForCompany(customer.companyId);
            const instance = resolved.instance;

            if (!instance) {
                throw new Error('Instância não encontrada');
            }

            if (message.mediaUrl) {
                await this.whatsappService.sendMessageWithImage(message.phone, message.messageText, message.mediaUrl, instance.token);
                this.logger.log(`Mensagem com imagem enviada para ${message.phone}`);
            } else {
                await this.whatsappService.sendTextMessage(message.phone, message.messageText, instance.token);
                this.logger.log(`Mensagem de texto enviada para ${message.phone}`);
            }

            await this.markSentIfStillProcessing(message, customer);
        } catch (error) {
            const errorMsg = extractErrorMessage(error);
            await this.invalidateWhatsappIfDefinitiveFailure(message, errorMsg);
            await this.markErrorIfStillProcessing(message, errorMsg);
        }
    }

    private async markSentIfStillProcessing(message: Message, customer: Customer): Promise<boolean> {
        const result = await this.prisma.message.updateMany({
            where: { id: message.id, status: MessageStatus.PROCESSING },
            data: {
                status: MessageStatus.SENT,
                attempts: 1,
                updatedAt: new Date(),
            },
        });

        if (result.count === 0) {
            return false;
        }

        if (message.automaticCampaignId) {
            await this.prisma.campaignMetric.updateMany({
                where: { automaticCampaignId: message.automaticCampaignId },
                data: { messagesSent: { increment: 1 } },
            });
        } else {
            await this.prisma.campaignMetric.updateMany({
                where: { campaignId: message.campaignId },
                data: { messagesSent: { increment: 1 } },
            });
        }

        await this.prisma.customer.updateMany({
            where: { id: customer.id },
            data: { lastContactDate: new Date() },
        });

        if (message.automaticCampaignId) {
            await this.batch.completeIfCovered(message.automaticCampaignId);
        }

        return true;
    }

    private async hassufficientSmsCredits(companyId: string): Promise<boolean> {
        const smsProduct =
            (await this.prisma.creditProduct.findFirst({
                where: { companyId, code: 'SMS', active: true, deletedAt: null },
            })) ??
            (await this.prisma.defaultCreditProduct.findFirst({
                where: { code: 'SMS', active: true, deletedAt: null },
            }));

        if (!smsProduct) {
            return true;
        }

        const wallet = await this.prisma.companyCreditWallet.findUnique({
            where: { companyId },
        });

        return (wallet?.balanceCents ?? 0) >= smsProduct.priceCents;
    }

    private async markErrorIfStillProcessing(message: Message, errorMsg: string): Promise<boolean> {
        const result = await this.prisma.message.updateMany({
            where: { id: message.id, status: MessageStatus.PROCESSING },
            data: {
                error: errorMsg,
                status: MessageStatus.ERROR,
                updatedAt: new Date(),
            },
        });

        if (result.count === 0) {
            return false;
        }

        if (message.automaticCampaignId) {
            await this.prisma.campaignMetric.updateMany({
                where: { automaticCampaignId: message.automaticCampaignId },
                data: { messagesError: { increment: 1 } },
            });
        } else if (message.campaignId) {
            await this.prisma.campaignMetric.updateMany({
                where: { campaignId: message.campaignId },
                data: { messagesError: { increment: 1 } },
            });
        }

        return true;
    }

    private async invalidateWhatsappIfDefinitiveFailure(
        message: Message,
        errorMsg: string,
    ): Promise<void> {
        if (
            message.channel !== CampaignChannel.WHATSAPP_WEB ||
            !shouldInvalidateWhatsappOnSendError(errorMsg)
        ) {
            return;
        }

        await this.prisma.customer.updateMany({
            where: {
                id: message.customerId,
                companyId: message.companyId,
            },
            data: {
                whatsappVerified: false,
                whatsappVerifiedAt: new Date(),
            },
        });
    }

    private async abortMessageWithError(message: Message, errorMsg: string): Promise<void> {
        await this.markErrorIfStillProcessing(message, errorMsg);
    }

    private async sendSmsMessage(
        message: Message,
        customer: Customer,
    ): Promise<void> {
        if (!this.disparoProClient) {
            throw new Error('DisparoProClient não configurado no MessageProcessor');
        }

        const hasSufficientCredits = await this.hassufficientSmsCredits(message.companyId);
        if (!hasSufficientCredits) {
            this.logger.warn(`Empresa ${message.companyId} sem créditos SMS   mensagem ${message.id} abortada`);
            await this.abortMessageWithError(message, 'Sem créditos suficientes, efetue uma recarga!');
            return;
        }

        await this.disparoProClient.sendSms(message.phone, message.messageText, message.companyId);
        this.logger.log(`SMS enviado para ${message.phone} (empresa: ${message.companyId})`);

        const markedSent = await this.markSentIfStillProcessing(message, customer);
        if (!markedSent) {
            return;
        }

        const creditsPayload: CreditsConsumeRequestedPayload = {
            companyId: message.companyId,
            productCode: 'SMS',
            metadata: {
                messageId: message.id,
                phone: message.phone,
                automaticCampaignId: message.automaticCampaignId ?? undefined,
                campaignId: message.campaignId ?? undefined,
            },
        };
        this.eventEmitter.emit(CREDITS_CONSUME_REQUESTED_EVENT, creditsPayload);
        this.logger.log(`Evento de consumo de créditos emitido para empresa ${message.companyId} (SMS)`);
    }

    private async sendMetaTemplateMessage(
        message: Message,
        customer: Customer,
        campaign: AutomaticCampaign,
    ): Promise<void> {
        if (!message.metaMessageTemplateId) {
            throw new Error('Mensagem de API Oficial sem template associado');
        }

        const template = await this.prisma.metaMessageTemplate.findFirst({
            where: {
                id: message.metaMessageTemplateId,
                companyId: campaign.companyId,
            },
        });

        if (!template) {
            throw new Error('Template Meta não encontrado para a mensagem');
        }

        if (template.status !== MetaTemplateStatus.APPROVED) {
            throw new Error(`Template Meta ${template.id} não aprovado: ${template.status}`);
        }

        if (!this.metaMessagingService) {
            throw new Error('MetaMessagingService não configurado no MessageProcessor');
        }

        const company = await this.prisma.company.findUnique({
            where: { id: campaign.companyId },
            select: { name: true },
        });

        const components = await this.buildTemplateMessageComponents(
            template.components,
            message,
            campaign,
            customer,
            company?.name ?? null,
            template.headerMediaUrl,
            template.variableBindings,
        );

        const metaMessageId = await this.metaMessagingService.sendTemplateMessage(
            campaign.companyId,
            message.phone,
            template.name,
            template.language,
            components,
        );
        await this.prisma.message.update({
            where: { id: message.id },
            data: {
                externalProviderMessageId: metaMessageId ?? null,
                sentAt: new Date(),
            },
        });
        this.logger.log(`Mensagem Meta enviada para ${message.phone}`);

        await this.markSentIfStillProcessing(message, customer);
    }

    private async buildTemplateMessageComponents(
        components: Prisma.JsonValue,
        message: Message,
        campaign: AutomaticCampaign,
        customer: Customer,
        companyName: string | null,
        templateHeaderMediaUrl?: string | null,
        storedBindings?: unknown,
    ): Promise<MetaTemplateMessageComponent[]> {
        if (!Array.isArray(components)) {
            return [];
        }

        const runtimeComponents: MetaTemplateMessageComponent[] = [];

        const hasImageHeader = components.some((component) => {
            if (!component || typeof component !== 'object') return false;
            const record = component as Record<string, unknown>;
            return record.type === 'HEADER' && record.format === 'IMAGE';
        });

        const headerMediaUrl = message.mediaUrl ?? templateHeaderMediaUrl ?? null
        const mappings = normalizeMetaTemplateVariableMappings(
            campaign.metaTemplateVariableMappings,
        );
        const parameterContext = {
            customerName: message.customerName,
            lastOrderDate: customer.lastOrderDate,
            companyName,
        };

        if (hasImageHeader && headerMediaUrl) {
            if (!this.metaMessagingService) {
                throw new Error('MetaMessagingService não configurado no MessageProcessor');
            }

            const mediaId = await this.metaMessagingService.uploadMediaIdFromUrl(
                campaign.companyId,
                headerMediaUrl,
            );

            runtimeComponents.push({
                type: 'header',
                parameters: [
                    {
                        type: 'image',
                        image: { id: mediaId },
                    },
                ],
            });
        } else if (!hasImageHeader) {
            const headerText = extractComponentText(components, 'HEADER') ?? '';
            if (hasNamedTemplateVariables(headerText)) {
                throw new Error(
                    'Template Meta usa parâmetros nomeados no header; o envio atual só suporta {{1}}, {{2}}, ...',
                );
            }
            const headerIndexes = metaParameterIndexes(components, storedBindings, 'header');
            if (headerIndexes.length > 0) {
                const [headerValue] = buildParametersForIndexes(
                    headerIndexes,
                    mappings,
                    parameterContext,
                );
                runtimeComponents.push({
                    type: 'header',
                    parameters: [{ type: 'text' as const, text: headerValue }],
                });
            }
        }

        const bodyText = extractComponentText(components, 'BODY') ?? '';
        if (hasNamedTemplateVariables(bodyText)) {
            throw new Error(
                'Template Meta usa parâmetros nomeados no body; o envio atual só suporta {{1}}, {{2}}, ...',
            );
        }
        const bodyIndexes = metaParameterIndexes(components, storedBindings, 'body');

        if (bodyIndexes.length > 0) {
            const bodyParameters = buildParametersForIndexes(
                bodyIndexes,
                mappings,
                parameterContext,
            );

            runtimeComponents.push({
                type: 'body',
                parameters: bodyParameters.map((text) => ({
                    type: 'text' as const,
                    text,
                })),
            });
        }

        return runtimeComponents;
    }
} 