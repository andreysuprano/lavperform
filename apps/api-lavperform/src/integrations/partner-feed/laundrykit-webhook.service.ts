import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderIngestionService } from '../../public-api/orders/application/order-ingestion.service';
import { IWebhookReceivedRepository } from '../webhooks/domain/webhook-received.repository.interface';
import {
  groupLaundryKitOperations,
  isLaundryKitOperationEligible,
  mapLaundryKitGroupToIngestDto,
} from '../../scripts/laundrykit/laundrykit-operation.mapper';
import {
  customerFromLaundryKitWebhook,
  extractLaundryKitWebhookOperations,
} from './laundrykit-webhook.payload';

const LAUNDRYKIT_PARTNER_SLUG = 'LAUNDRYKIT';

interface LaundryKitIntegration {
  companyId: string;
  merchantId: string | null;
  active: boolean;
  partner: { id: string } | null;
}

export interface LaundryKitWebhookResult {
  status: 'ok';
  queued: number;
}

@Injectable()
export class LaundryKitWebhookService {
  private readonly logger = new Logger(LaundryKitWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject('IWebhookReceivedRepository')
    private readonly webhookReceivedRepository: IWebhookReceivedRepository,
    private readonly ingestion: OrderIngestionService,
  ) {}

  async receive(
    body: unknown,
    companyId?: string,
  ): Promise<LaundryKitWebhookResult> {
    const operations = extractLaundryKitWebhookOperations(body);
    const storeId = operations.find((operation) => operation.STORE_ID?.trim())?.STORE_ID?.trim();

    this.logger.log(
      `Webhook Laundry Kit: ${operations.length} operação(ões)` +
        `${storeId ? `, loja ${storeId}` : ''}` +
        `${companyId ? `, empresa ${companyId}` : ''}`,
    );

    const integration = await this.findIntegration(companyId, storeId);
    if (!integration?.partner) {
      this.logger.warn(
        'Webhook Laundry Kit sem integração ativa para ' +
          (companyId ? `a empresa ${companyId}` : `a loja ${storeId ?? '(sem STORE_ID)'}`),
      );
      return { status: 'ok', queued: 0 };
    }

    if (!integration.active) {
      this.logger.warn(
        `Integração Laundry Kit inativa para a empresa ${integration.companyId}`,
      );
      return { status: 'ok', queued: 0 };
    }

    await this.webhookReceivedRepository.create({
      companyId: integration.companyId,
      partnerId: integration.partner.id,
      data: JSON.stringify(body ?? {}),
    });

    const merchantId = integration.merchantId?.trim();
    if (merchantId && storeId && merchantId !== storeId) {
      this.logger.warn(
        `STORE_ID ${storeId} não confere com a loja ${merchantId} da empresa ${integration.companyId}`,
      );
      return { status: 'ok', queued: 0 };
    }

    const eligible = operations.filter(
      (operation) =>
        isLaundryKitOperationEligible(operation) &&
        (!merchantId || !operation.STORE_ID?.trim() || operation.STORE_ID.trim() === merchantId),
    );

    if (eligible.length === 0) {
      this.logger.log(
        `Webhook Laundry Kit armazenado sem venda paga para a empresa ${integration.companyId}`,
      );
      return { status: 'ok', queued: 0 };
    }

    let queued = 0;
    for (const group of groupLaundryKitOperations(eligible)) {
      const order = mapLaundryKitGroupToIngestDto(group);
      const customer = customerFromLaundryKitWebhook(body, group[0]);
      const result = await this.ingestion.enqueue(
        { apiKeyId: 'laundrykit-webhook', companyId: integration.companyId },
        {
          ...order,
          status: 'closed',
          partnerId: integration.partner.id,
          customer: customer
            ? {
                name: customer.name,
                phone: customer.phone,
                cpf: customer.cpf,
                email: customer.email,
                birthDate: customer.birthDate,
              }
            : order.customer,
        },
      );
      if (result.status === 'queued') queued += 1;
      this.logger.log(
        `Venda Laundry Kit ${order.externalOrderId} (${result.status}) para a empresa ${integration.companyId}`,
      );
    }

    return { status: 'ok', queued };
  }

  private findIntegration(
    companyId: string | undefined,
    storeId: string | undefined,
  ): Promise<LaundryKitIntegration | null> {
    if (companyId?.trim()) {
      return this.prisma.digitalMenuIntegration.findFirst({
        where: {
          companyId: companyId.trim(),
          partner: { partnerSlug: LAUNDRYKIT_PARTNER_SLUG },
        },
        select: {
          companyId: true,
          merchantId: true,
          active: true,
          partner: { select: { id: true } },
        },
      });
    }

    if (!storeId) return Promise.resolve(null);

    return this.prisma.digitalMenuIntegration.findFirst({
      where: {
        active: true,
        merchantId: storeId,
        partner: { partnerSlug: LAUNDRYKIT_PARTNER_SLUG },
        company: { state: 'ACTIVE', deletedAt: null },
      },
      select: {
        companyId: true,
        merchantId: true,
        active: true,
        partner: { select: { id: true } },
      },
    });
  }
}
