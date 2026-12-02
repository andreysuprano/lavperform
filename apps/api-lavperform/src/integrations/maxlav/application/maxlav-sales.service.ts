import {
  Injectable,
  Logger,
  Inject,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { MaxlavService } from '../api/maxlav.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { MaxlavOrder } from '../api/maxlav.types';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants';
import { IDigitalMenuIntegrationRepository } from '../../../partners/domain/digital-menu-integration.repository.interface';
import { CustomerIdentityService } from '../../../customers/application/customer-identity.service';
import { OrderService } from '../../../orders/application/order.service';
import { parseUTCDate, toDateOnlyString } from '../../../common/utils/date.utils';
import {
  buildUtcDateOnlyRange,
  resolveImportDateRange,
} from '../../import-date-range.util';
import { salesDailyImportJobId } from '../../sales-import/sales-import-schedule';
import {
  buildSalesImportJobOptions,
  enqueueSalesImportJob,
} from '../../sales-import/sales-import-queue';
import { DigitalMenuIntegration } from '../../../partners/domain/digital-menu-integration.entity';
import { MaxlavSaleMapping } from '../mappings/maxlav-sale-mapping';
import { MaxlavImportHistoricalSalesDto } from './dto/import-historical-sales.dto';
import { IntegrationSessionService } from '../../session-refresh/integration-session.service';

const PARTNER_SLUG = 'MAXLAV';

function isMaxlavSessionRejected(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (status === 401 || status === 403) return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('401') || message.includes('403');
}

@Injectable()
export class MaxlavSalesService {
  private readonly logger = new Logger(MaxlavSalesService.name);

  constructor(
    private readonly maxlavService: MaxlavService,
    private readonly prisma: PrismaService,
    @Inject('IDigitalMenuIntegrationRepository')
    private readonly digitalMenuIntegrationRepository: IDigitalMenuIntegrationRepository,
    private readonly customerIdentityService: CustomerIdentityService,
    private readonly orderService: OrderService,
    @InjectQueue(QUEUE_NAMES.MAXLAV_SALES_IMPORT)
    private readonly maxlavSalesQueue: Queue,
    @InjectQueue(QUEUE_NAMES.MAXLAV_SALE_PROCESS)
    private readonly maxlavSaleProcessQueue: Queue,
    @Optional() private readonly sessions?: IntegrationSessionService,
  ) {}

  // ─── helpers ──────────────────────────────────────────────────────────────

  private async resolveIntegration(companyId: string) {
    const partner = await this.prisma.partner.findUnique({
      where: { partnerSlug: PARTNER_SLUG },
    });

    if (!partner) {
      throw new Error(`Partner ${PARTNER_SLUG} não encontrado no sistema`);
    }

    const integration =
      await this.digitalMenuIntegrationRepository.findByCompanyAndPartner(
        companyId,
        partner.id,
      );

    if (!integration) {
      this.logger.warn(
        `Integração Maxlav não encontrada para empresa ${companyId}`,
      );
      return null;
    }

    if (!integration.apiKey) {
      this.logger.warn(
        `Token de API (apiKey) não configurado para empresa ${companyId}`,
      );
      return null;
    }

    return integration;
  }

  private async tokenFor(
    integration: DigitalMenuIntegration,
    options?: { force?: boolean },
  ): Promise<string | null> {
    if (!this.sessions) return integration.apiKey ?? null;
    return this.sessions.ensureFreshAccess(
      integration,
      PARTNER_SLUG,
      new Date(),
      options,
    );
  }

  // ─── cron entry point ─────────────────────────────────────────────────────

  /**
   * Busca todos os pedidos de um dia e enfileira cada um individualmente.
   * Chamado pelo processor da fila MAXLAV_SALES_IMPORT (disparada pelo cron).
   */
  async processDailySales(companyId: string, date: string): Promise<void> {
    try {
      this.logger.log(
        `Iniciando processamento de vendas Maxlav para empresa ${companyId} - ${date}`,
      );

      const integration = await this.resolveIntegration(companyId);
      if (!integration) return;

      const token = await this.tokenFor(integration);
      if (!token) {
        this.logger.warn(
          `Sessão MaxLav expirada para a empresa ${companyId}. Cole um token válido.`,
        );
        return;
      }

      const orders = await this.loadDailySales(integration, token, date);

      this.logger.log(
        `${orders.length} pedidos Maxlav encontrados para empresa ${companyId} - ${date}`,
      );

      for (const order of orders) {
        await this.maxlavSaleProcessQueue.add(
          QUEUE_NAMES.MAXLAV_SALE_PROCESS,
          { companyId, order },
          {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
          },
        );
      }

      this.logger.log(
        `${orders.length} pedidos Maxlav adicionados à fila de processamento para empresa ${companyId}`,
      );
    } catch (error) {
      this.logger.error(
        `Erro ao processar vendas Maxlav para empresa ${companyId} - ${date}:`,
        error.message,
      );
      throw error;
    }
  }

  private async loadDailySales(
    integration: DigitalMenuIntegration,
    token: string,
    date: string,
  ) {
    try {
      return await this.maxlavService.getDailySales(token, date);
    } catch (error) {
      if (!isMaxlavSessionRejected(error) || !this.sessions) throw error;
      this.logger.warn(
        'A Linvo recusou o acesso. Renovando o token a partir do servidor antes de tentar de novo.',
      );
      const refreshed = await this.tokenFor(integration, { force: true });
      if (!refreshed || refreshed === token) throw error;
      return this.maxlavService.getDailySales(refreshed, date);
    }
  }

  // ─── individual sale processing ───────────────────────────────────────────

  /**
   * Processa um pedido individual: upsert do cliente e criação do pedido.
   */
  async processSale(companyId: string, order: MaxlavOrder): Promise<void> {
    try {
      this.logger.log(
        `Processando pedido Maxlav ${order.id} - Cliente: ${order.customer?.fullName}`,
      );

      const maxlavCustomer = order.customer;

      const customer = await this.customerIdentityService.resolveForSale({
        companyId,
        incoming: {
          name: maxlavCustomer?.fullName?.trim() || 'Cliente',
          phone: maxlavCustomer?.cellphone,
          cpf: maxlavCustomer?.documentId,
        },
      });

      const integratorOrderId = MaxlavSaleMapping.getIntegratorOrderId(order.id);

      const existingOrder = await this.orderService.findByIntegratorOrderId(
        companyId,
        integratorOrderId,
      );

      if (existingOrder) {
        this.logger.log(`Pedido Maxlav ${order.id} já existe, ignorando`);
        return;
      }

      this.logger.log(`Criando pedido para venda Maxlav ${order.id}`);

      const orderData = MaxlavSaleMapping.toOrder(order, customer?.id ?? null, companyId);
      const {
        integratorOrderId: _integratorOrderId,
        items,
        discounts,
        payments,
        deliveryAddress,
        schedule,
        ...orderCreateData
      } = orderData;

      const saleDate = parseUTCDate(order.createdAt);

      const createdOrder = await this.orderService.create({
        ...orderCreateData,
        createdAt: saleDate!,
        updatedAt: saleDate!,
        items,
        discounts,
        payments,
        deliveryAddress,
        schedule,
      });

      this.logger.log(
        `Pedido ${createdOrder.id} criado com sucesso para venda Maxlav ${order.id}`,
      );
    } catch (error) {
      this.logger.error(
        `Erro ao processar pedido Maxlav ${order.id}:`,
        error.message,
      );
      throw error;
    }
  }

  // ─── historical import ────────────────────────────────────────────────────

  /**
   * Importa vendas históricas retroativas (padrão: 90 dias).
   * Enfileira um job por dia no intervalo especificado.
   */
  async importHistoricalSales(
    companyId: string,
    importDto: MaxlavImportHistoricalSalesDto,
    existingIntegration?: DigitalMenuIntegration,
  ): Promise<{
    message: string;
    totalDays: number;
    startDate: string;
    endDate: string;
    jobsCreated: number;
  }> {
    try {
      this.logger.log(
        `Iniciando importação histórica Maxlav para empresa ${companyId}`,
      );

      let integration = existingIntegration;

      if (!integration) {
        const company = await this.prisma.company.findUnique({
          where: { id: companyId },
        });

        if (!company) {
          throw new NotFoundException(`Empresa ${companyId} não encontrada`);
        }

        const partner = await this.prisma.partner.findUnique({
          where: { partnerSlug: PARTNER_SLUG },
        });

        if (!partner) {
          throw new NotFoundException(
            `Partner ${PARTNER_SLUG} não encontrado no sistema`,
          );
        }

        integration =
          (await this.digitalMenuIntegrationRepository.findByCompanyAndPartner(
            companyId,
            partner.id,
          )) ?? undefined;

        if (!integration) {
          throw new NotFoundException(
            `Integração Maxlav não encontrada para empresa ${companyId}`,
          );
        }
      }

      if (!integration.apiKey) {
        throw new NotFoundException(
          `Token de API não configurado para empresa ${companyId}`,
        );
      }

      if (!(await this.tokenFor(integration))) {
        throw new NotFoundException(
          `A sessão MaxLav expirou para a empresa ${companyId}. Cole um token válido.`,
        );
      }

      const { startDate, endDate } = resolveImportDateRange(importDto);

      this.logger.log(
        `Período: ${toDateOnlyString(startDate)} até ${toDateOnlyString(endDate)}`,
      );

      const dates = buildUtcDateOnlyRange(startDate, endDate);

      let jobsCreated = 0;
      for (const date of dates) {
        const result = await enqueueSalesImportJob(
          this.maxlavSalesQueue,
          QUEUE_NAMES.MAXLAV_SALES_IMPORT,
          { companyId, date },
          buildSalesImportJobOptions(
            salesDailyImportJobId('maxlav', companyId, date),
          ),
        );

        if (result === 'queued') {
          jobsCreated++;
        } else {
          this.logger.debug(
            `Importação histórica ${date} já enfileirada para empresa ${companyId}`,
          );
        }
      }

      this.logger.log(
        `Importação histórica Maxlav iniciada: ${jobsCreated} jobs criados para empresa ${companyId}`,
      );

      return {
        message: 'Importação histórica Maxlav iniciada com sucesso',
        totalDays: dates.length,
        startDate: toDateOnlyString(startDate),
        endDate: toDateOnlyString(endDate),
        jobsCreated,
      };
    } catch (error) {
      this.logger.error(
        `Erro ao iniciar importação histórica Maxlav para empresa ${companyId}:`,
        error.message,
      );
      throw error;
    }
  }
}
