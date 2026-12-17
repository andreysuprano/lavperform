import {
  Injectable,
  Logger,
  Inject,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { EssenceService } from '../api/essence.service';
import { filterEssenceTicketsByDateRange } from '../api/essence-ticket-filter';
import {
  EssenceCliente,
  EssenceCredentials,
  EssenceTicket,
} from '../api/essence.types';
import { PrismaService } from '../../../prisma/prisma.service';
import { RedisService } from '../../../common/redis/redis.service';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants';
import { IDigitalMenuIntegrationRepository } from '../../../partners/domain/digital-menu-integration.repository.interface';
import { CustomerIdentityService } from '../../../customers/application/customer-identity.service';
import { OrderService } from '../../../orders/application/order.service';
import { toDateOnlyString } from '../../../common/utils/date.utils';
import {
  buildUtcDateOnlyRange,
  resolveImportDateRange,
} from '../../import-date-range.util';
import { DigitalMenuIntegration } from '../../../partners/domain/digital-menu-integration.entity';
import {
  EssenceSaleMapping,
  essenceCustomerPhone,
  essenceExternalOrderId,
  essenceStoreMerchantId,
  essenceTicketIsCancelled,
} from '../mappings/essence-sale-mapping';
import { HybexEssenceImportHistoricalSalesDto } from './dto/import-historical-sales.dto';
import { resolveStoreDdd } from '../../agidez/mappings/store-ddd';

const PARTNER_SLUG = 'HYBEX_ESSENCE';
const CATALOG_CACHE_TTL_SECONDS = 24 * 60 * 60;

/** Telefone por código de cliente; null = código já consultado, sem telefone. */
type CatalogPhones = Record<string, string | null>;

@Injectable()
export class HybexEssenceSalesService {
  private readonly logger = new Logger(HybexEssenceSalesService.name);

  constructor(
    private readonly essenceService: EssenceService,
    private readonly prisma: PrismaService,
    @Inject('IDigitalMenuIntegrationRepository')
    private readonly digitalMenuIntegrationRepository: IDigitalMenuIntegrationRepository,
    private readonly customerIdentityService: CustomerIdentityService,
    private readonly orderService: OrderService,
    @InjectQueue(QUEUE_NAMES.HYBEX_ESSENCE_SALES_IMPORT)
    private readonly salesImportQueue: Queue,
    @InjectQueue(QUEUE_NAMES.HYBEX_ESSENCE_SALE_PROCESS)
    private readonly saleProcessQueue: Queue,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async processDailySales(companyId: string, date: string): Promise<void> {
    const integration = await this.resolveIntegration(companyId);
    if (!integration) {
      this.logger.error(
        `Integração Hybex Essence ausente ou incompleta para empresa ${companyId}; importação de vendas ignorada`,
      );
      return;
    }

    const credentials = this.toCredentials(integration);
    const tickets = (
      await this.essenceService.listTicketsForDay(credentials, date)
    )
      .filter((ticket) => ticket.Habilitado !== 0)
      .filter((ticket) => !essenceTicketIsCancelled(ticket));

    this.logger.log(
      `${tickets.length} tickets Essence para empresa ${companyId} - ${date}`,
    );

    const catalogPhones = await this.resolveCatalogPhones(
      companyId,
      credentials,
      tickets,
    );

    await this.enqueueTicketsForSale(
      companyId,
      credentials.storeGuid,
      tickets,
      catalogPhones,
    );
  }

  async processSalesBackfill(
    companyId: string,
    startDate: string,
    endDate: string,
    options?: {
      catalogPhones?: Map<string, string>;
      skipPhoneLoad?: boolean;
    },
  ): Promise<{
    ticketsEnqueued: number;
    apiTicketCount: number;
    inRangeCount: number;
  }> {
    const integration = await this.resolveIntegration(companyId);
    if (!integration) {
      const message = `Integração Hybex Essence ausente ou incompleta para empresa ${companyId}; backfill abortado`;
      this.logger.error(message);
      throw new Error(message);
    }

    const credentials = this.toCredentials(integration);
    const { rawTickets, source } = await this.fetchTicketsForBackfill(
      credentials,
      startDate,
      endDate,
    );
    const inRange = filterEssenceTicketsByDateRange(
      rawTickets,
      startDate,
      endDate,
    );
    const tickets = inRange
      .filter((ticket) => ticket.Habilitado !== 0)
      .filter((ticket) => !essenceTicketIsCancelled(ticket));

    this.logger.log(
      `${tickets.length} tickets Essence (${startDate} → ${endDate}) para empresa ${companyId} — API ${rawTickets.length} (${source}), no intervalo ${inRange.length}`,
    );

    const catalogPhones =
      options?.catalogPhones ??
      (await this.resolveCatalogPhones(companyId, credentials, tickets));

    await this.enqueueTicketsForSale(
      companyId,
      credentials.storeGuid,
      tickets,
      catalogPhones,
    );

    if (rawTickets.length === 0) {
      this.logger.warn(
        `Backfill Essence ${startDate}→${endDate}: API retornou 0 tickets para empresa ${companyId}`,
      );
    } else if (tickets.length === 0) {
      this.logger.warn(
        `Backfill Essence ${startDate}→${endDate}: ${rawTickets.length} tickets na API, ${inRange.length} no intervalo, 0 elegíveis após filtros (empresa ${companyId})`,
      );
    }

    return {
      ticketsEnqueued: tickets.length,
      apiTicketCount: rawTickets.length,
      inRangeCount: inRange.length,
    };
  }

  async processHistoricalImport(
    companyId: string,
    startDate: string,
    endDate: string,
  ): Promise<{
    customersSynced: number;
    customersSkipped: number;
    apiCustomers: number;
    ticketsEnqueued: number;
    apiTicketCount: number;
  }> {
    const integration = await this.resolveIntegration(companyId);
    if (!integration) {
      throw new Error(
        `Integração Hybex Essence ausente ou incompleta para empresa ${companyId}`,
      );
    }

    const credentials = this.toCredentials(integration);
    const catalog = await this.essenceService.listAllCustomers(credentials);
    const { synced, skipped } = await this.syncCustomersFromCatalog(
      companyId,
      catalog,
    );
    const phones = await this.buildCatalogPhones(companyId, catalog);
    if (catalog.length > 0) {
      await this.writeCatalogCache(companyId, credentials.storeGuid, phones);
    }
    const catalogPhones = this.toPhoneMap(phones);

    const sales = await this.processSalesBackfill(
      companyId,
      startDate,
      endDate,
      { catalogPhones, skipPhoneLoad: true },
    );

    return {
      customersSynced: synced,
      customersSkipped: skipped,
      apiCustomers: catalog.length,
      ticketsEnqueued: sales.ticketsEnqueued,
      apiTicketCount: sales.apiTicketCount,
    };
  }

  private async fetchTicketsForBackfill(
    credentials: EssenceCredentials,
    startDate: string,
    endDate: string,
  ): Promise<{ rawTickets: EssenceTicket[]; source: string }> {
    const ranged = await this.essenceService.listTicketsInDateRange(
      credentials,
      startDate,
      endDate,
    );
    if (ranged.length > 0) {
      return { rawTickets: ranged, source: 'intervalo' };
    }

    const dates = buildUtcDateOnlyRange(
      new Date(`${startDate}T00:00:00.000Z`),
      new Date(`${endDate}T00:00:00.000Z`),
    );
    const daily = await this.essenceService.listTicketsForEachDay(
      credentials,
      dates,
    );
    return { rawTickets: daily, source: 'diário' };
  }

  private async enqueueTicketsForSale(
    companyId: string,
    storeGuid: string,
    tickets: EssenceTicket[],
    catalogPhones: Map<string, string>,
  ) {
    for (const ticket of tickets) {
      await this.enqueueReplacing(this.saleProcessQueue, {
        name: QUEUE_NAMES.HYBEX_ESSENCE_SALE_PROCESS,
        data: {
          companyId,
          ticket,
          storeGuid,
          clientePhone: ticket.Cliente?.Codigo
            ? catalogPhones.get(ticket.Cliente.Codigo.trim())
            : undefined,
        },
        opts: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          jobId: `essence-sale:${companyId}:${storeGuid}:${ticket.Sequencia}`,
        },
      });
    }
  }

  /**
   * O ticket não traz telefone, só o código do cliente. Baixar o cadastro custa
   * dezenas de chamadas, então só acontece sem cache ou com cliente desconhecido.
   */
  private async resolveCatalogPhones(
    companyId: string,
    credentials: EssenceCredentials,
    tickets: EssenceTicket[],
  ): Promise<Map<string, string>> {
    const codes = tickets
      .map((ticket) => ticket.Cliente?.Codigo?.trim())
      .filter((code): code is string => Boolean(code));
    if (codes.length === 0) return new Map();

    const cached = await this.readCatalogCache(
      companyId,
      credentials.storeGuid,
    );
    if (cached && codes.every((code) => Object.hasOwn(cached, code))) {
      return this.toPhoneMap(cached);
    }

    const customers = await this.essenceService.listAllCustomers(credentials);
    const phones = await this.buildCatalogPhones(companyId, customers);
    if (customers.length > 0) {
      // Códigos ausentes do cadastro ficam como null para não baixar de novo.
      const missing = [...Object.keys(cached ?? {}), ...codes];
      for (const code of missing) {
        if (!Object.hasOwn(phones, code)) phones[code] = null;
      }
      await this.writeCatalogCache(companyId, credentials.storeGuid, phones);
    }
    return this.toPhoneMap(phones);
  }

  private async buildCatalogPhones(
    companyId: string,
    customers: EssenceCliente[],
  ): Promise<CatalogPhones> {
    const storeDdd = await this.storeDddFor(companyId);
    const phones: CatalogPhones = {};
    for (const customer of customers) {
      const code = customer.Codigo?.trim();
      if (!code) continue;
      phones[code] =
        essenceCustomerPhone(customer.Telefones, storeDdd) ??
        phones[code] ??
        null;
    }
    return phones;
  }

  private toPhoneMap(phones: CatalogPhones): Map<string, string> {
    return new Map(
      Object.entries(phones).filter(
        (entry): entry is [string, string] => entry[1] !== null,
      ),
    );
  }

  private catalogCacheKey(companyId: string, storeGuid: string): string {
    return `essence:customer-phones:${companyId}:${storeGuid}`;
  }

  private async readCatalogCache(
    companyId: string,
    storeGuid: string,
  ): Promise<CatalogPhones | null> {
    try {
      return (
        (await this.redis?.getJson<CatalogPhones>(
          this.catalogCacheKey(companyId, storeGuid),
        )) ?? null
      );
    } catch (error) {
      this.logger.warn(
        `Falha ao ler cache de clientes Essence da empresa ${companyId}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async writeCatalogCache(
    companyId: string,
    storeGuid: string,
    phones: CatalogPhones,
  ): Promise<void> {
    try {
      await this.redis?.setJson(
        this.catalogCacheKey(companyId, storeGuid),
        phones,
        CATALOG_CACHE_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.warn(
        `Falha ao gravar cache de clientes Essence da empresa ${companyId}: ${(error as Error).message}`,
      );
    }
  }

  private async syncCustomersFromCatalog(
    companyId: string,
    customers: EssenceCliente[],
  ): Promise<{ synced: number; skipped: number }> {
    const storeDdd = await this.storeDddFor(companyId);
    let synced = 0;
    let skipped = 0;

    this.logger.log(
      `${customers.length} clientes Essence no catálogo para empresa ${companyId}`,
    );

    for (const customer of customers) {
      if (customer.Habilitado === 0) continue;
      const incoming = EssenceSaleMapping.toCustomerFromCatalog(
        customer,
        storeDdd,
      );
      if (!incoming.phone && !incoming.cpf) {
        skipped += 1;
        continue;
      }
      const saved = await this.customerIdentityService.resolveForSale({
        companyId,
        incoming,
        salesChannel: 'HYBEX_ESSENCE',
        partner: { partnerSlug: PARTNER_SLUG, name: 'Hybex Essence' },
      });
      if (saved) {
        synced += 1;
      } else {
        skipped += 1;
      }
    }

    this.logger.log(
      `Sync clientes Essence empresa ${companyId}: ${synced} gravados, ${skipped} ignorados`,
    );

    return { synced, skipped };
  }

  async syncCustomers(companyId: string): Promise<void> {
    const integration = await this.resolveIntegration(companyId);
    if (!integration) {
      const message = `Integração Hybex Essence ausente ou incompleta para empresa ${companyId}; sync de clientes abortado`;
      this.logger.error(message);
      throw new Error(message);
    }

    const credentials = this.toCredentials(integration);
    const customers = await this.essenceService.listAllCustomers(credentials);
    await this.syncCustomersFromCatalog(companyId, customers);
  }

  async processSale(
    companyId: string,
    ticket: EssenceTicket,
    storeGuid: string,
    clientePhone?: string,
  ): Promise<void> {
    if (ticket.Habilitado === 0 || essenceTicketIsCancelled(ticket)) {
      return;
    }

    const merchantId = essenceStoreMerchantId(storeGuid);
    const existingOrder = await this.prisma.order.findFirst({
      where: {
        companyId,
        salesChannel: 'HYBEX_ESSENCE',
        OR: [
          {
            externalOrderId: essenceExternalOrderId(storeGuid, ticket.Sequencia),
          },
          {
            displayId: ticket.Sequencia,
            merchantId,
          },
        ],
      },
      select: { id: true },
    });

    if (existingOrder) {
      this.logger.debug(
        `Ticket Essence ${ticket.Sequencia} já importado (${existingOrder.id})`,
      );
      return;
    }

    const incoming = {
      ...EssenceSaleMapping.toCustomerFromTicket(ticket),
      ...(clientePhone ? { phone: clientePhone } : {}),
    };
    let customer = await this.customerIdentityService.resolveForSale({
      companyId,
      incoming,
      salesChannel: 'HYBEX_ESSENCE',
      partner: { partnerSlug: PARTNER_SLUG, name: 'Hybex Essence' },
    });
    if (!customer && incoming.name) {
      customer = await this.prisma.customer.findFirst({
        where: {
          companyId,
          name: { equals: incoming.name, mode: 'insensitive' },
        },
      });
    }

    const orderData = EssenceSaleMapping.toOrder(
      ticket,
      customer?.id ?? null,
      companyId,
      storeGuid,
    );
    const {
      integratorOrderId: _integratorOrderId,
      items,
      discounts,
      payments,
      deliveryAddress,
      schedule,
      ...orderCreateData
    } = orderData;

    const createdOrder = await this.orderService.create({
      ...orderCreateData,
      items,
      discounts,
      payments,
      deliveryAddress,
      schedule,
    });

    this.logger.log(
      `Pedido ${createdOrder.id} criado para ticket Essence ${ticket.Sequencia}`,
    );
  }

  async importHistoricalSales(
    companyId: string,
    importDto: HybexEssenceImportHistoricalSalesDto,
    existingIntegration?: DigitalMenuIntegration,
  ): Promise<{
    message: string;
    totalDays: number;
    startDate: string;
    endDate: string;
    jobsCreated: number;
  }> {
    const integration = await this.requireIntegration(
      companyId,
      existingIntegration,
    );
    this.toCredentials(integration);

    const { startDate, endDate } = resolveImportDateRange(importDto);
    const start = toDateOnlyString(startDate);
    const end = toDateOnlyString(endDate);
    const dates = buildUtcDateOnlyRange(startDate, endDate);

    await this.enqueueReplacing(this.salesImportQueue, {
      name: QUEUE_NAMES.HYBEX_ESSENCE_SALES_IMPORT,
      data: {
        companyId,
        historicalImport: { startDate: start, endDate: end },
      },
      opts: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        timeout: 3_600_000,
        jobId: `essence-historical:${companyId}:${start}:${end}`,
      },
    });

    return {
      message: 'Importação histórica Hybex Essence iniciada com sucesso',
      totalDays: dates.length,
      startDate: start,
      endDate: end,
      jobsCreated: 1,
    };
  }

  private async storeDddFor(companyId: string): Promise<string | undefined> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { address: { select: { city: true, state: true } } },
    });
    return resolveStoreDdd(company?.address?.city, company?.address?.state);
  }

  private async enqueueReplacing(
    queue: Queue,
    job: {
      name: string;
      data: unknown;
      opts: {
        jobId: string;
        attempts: number;
        backoff: { type: 'exponential'; delay: number };
        timeout?: number;
      };
    },
  ) {
    const existing = await queue.getJob(job.opts.jobId);
    if (existing) {
      const state = await existing.getState();
      if (state === 'active') {
        this.logger.warn(`Job ${job.opts.jobId} ainda está em execução`);
        return;
      }
      await existing.remove();
    }
    await queue.add(job.name, job.data, job.opts);
  }

  private async resolveIntegration(companyId: string) {
    const partner = await this.prisma.partner.findFirst({
      where: { partnerSlug: PARTNER_SLUG },
    });
    if (!partner) {
      throw new Error('Partner HYBEX_ESSENCE não encontrado no sistema');
    }

    const integration =
      await this.digitalMenuIntegrationRepository.findByCompanyAndPartner(
        companyId,
        partner.id,
      );

    if (
      !integration?.apiKey ||
      !integration.password ||
      !integration.merchantId
    ) {
      this.logger.warn(
        `Integração Hybex Essence incompleta para empresa ${companyId}`,
      );
      return null;
    }

    return integration;
  }

  private async requireIntegration(
    companyId: string,
    existingIntegration?: DigitalMenuIntegration,
  ) {
    if (existingIntegration) {
      this.assertCredentials(existingIntegration, companyId);
      return existingIntegration;
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });
    if (!company) {
      throw new NotFoundException(`Empresa ${companyId} não encontrada`);
    }

    const partner = await this.prisma.partner.findFirst({
      where: { partnerSlug: PARTNER_SLUG },
    });
    if (!partner) {
      throw new NotFoundException(
        'Partner HYBEX_ESSENCE não encontrado no sistema',
      );
    }

    const integration =
      await this.digitalMenuIntegrationRepository.findByCompanyAndPartner(
        companyId,
        partner.id,
      );
    if (!integration) {
      throw new NotFoundException(
        `Integração Hybex Essence não encontrada para empresa ${companyId}`,
      );
    }

    this.assertCredentials(integration, companyId);
    return integration;
  }

  private assertCredentials(
    integration: DigitalMenuIntegration,
    companyId: string,
  ) {
    if (!integration.apiKey || !integration.password || !integration.merchantId) {
      throw new NotFoundException(
        `Credenciais Hybex Essence incompletas para empresa ${companyId}`,
      );
    }
  }

  private toCredentials(integration: DigitalMenuIntegration): EssenceCredentials {
    const storeGuid = integration.merchantId!.trim();
    const integrationKey = integration.apiKey!.trim();
    if (!storeGuid || !integrationKey) {
      throw new NotFoundException(
        'Código da loja (GUID) e chave de integração são obrigatórios',
      );
    }

    return {
      apiPassword: integration.password!,
      storeGuid,
      integrationKey,
    };
  }
}