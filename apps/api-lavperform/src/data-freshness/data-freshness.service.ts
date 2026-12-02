import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Hora em que a última informação (venda nova ou cliente da SWL) chegou
 * à plataforma, por empresa.
 */
export const OPEN_API_SOURCE_NAME = 'API aberta';

/**
 * Canal de venda cujo parceiro tem slug diferente do próprio canal.
 * Nos demais o canal gravado pela integração é o slug do parceiro (CICCLO, SWL, ...).
 */
const CHANNEL_PARTNER_SLUGS: Record<string, string[]> = {
  AGIDEZ: ['AGIDEZ', 'HYBEX'],
};

export interface DataFreshnessResponse {
  /** ISO. Nulo enquanto nenhuma informação chegou. */
  lastReceivedAt: string | null;
  lastSourceName: string | null;
  connectedSources: string[];
}

@Injectable()
export class DataFreshnessService {
  private readonly logger = new Logger(DataFreshnessService.name);
  /** companyId:canal → partnerId. O parceiro de uma integração não muda. */
  private readonly channelPartnerCache = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra a chegada. Grava no máximo uma vez por minuto por empresa e
   * nunca lança: falhar aqui não pode derrubar a venda nem o job.
   * `partnerId` nulo = API aberta sem parceiro.
   */
  async markReceived(companyId: string, partnerId: string | null): Promise<void> {
    try {
      // As colunas são TIMESTAMP sem fuso e o Prisma as lê como UTC: a hora
      // gravada não pode depender do fuso da sessão do banco.
      await this.prisma.$executeRaw`
        INSERT INTO "company_data_freshness" ("companyId", "lastReceivedAt", "lastPartnerId", "updatedAt")
        VALUES (${companyId}, now() AT TIME ZONE 'UTC', ${partnerId}, now() AT TIME ZONE 'UTC')
        ON CONFLICT ("companyId") DO UPDATE
        SET "lastReceivedAt" = now() AT TIME ZONE 'UTC',
            "lastPartnerId" = EXCLUDED."lastPartnerId",
            "updatedAt" = now() AT TIME ZONE 'UTC'
        WHERE "company_data_freshness"."lastReceivedAt" < (now() AT TIME ZONE 'UTC') - interval '1 minute'
      `;
    } catch (error) {
      this.logger.warn(
        `Falha ao registrar chegada de dados da empresa ${companyId}: ${(error as Error)?.message}`,
      );
    }
  }

  /**
   * Parceiro da integração da empresa que corresponde ao canal da venda.
   * `null` quando o canal não é de nenhuma integração da empresa (ex.: API aberta).
   */
  async resolvePartnerIdForChannel(
    companyId: string,
    salesChannel: string | null,
  ): Promise<string | null> {
    const channel = salesChannel?.trim().toUpperCase();
    if (!channel) return null;

    const cacheKey = `${companyId}:${channel}`;
    const cached = this.channelPartnerCache.get(cacheKey);
    if (cached) return cached;

    const integration = await this.prisma.digitalMenuIntegration.findFirst({
      where: {
        companyId,
        partner: { partnerSlug: { in: CHANNEL_PARTNER_SLUGS[channel] ?? [channel] } },
      },
      orderBy: { active: 'desc' },
      select: { partnerId: true },
    });
    const partnerId = integration?.partnerId ?? null;
    if (partnerId) this.channelPartnerCache.set(cacheKey, partnerId);
    return partnerId;
  }

  async getForCompany(companyId: string, now: Date = new Date()): Promise<DataFreshnessResponse> {
    const [freshness, integrations, activeApiKeys] = await Promise.all([
      this.prisma.companyDataFreshness.findUnique({
        where: { companyId },
        select: { lastReceivedAt: true, lastPartner: { select: { name: true } } },
      }),
      this.prisma.digitalMenuIntegration.findMany({
        where: { companyId, active: true, partnerId: { not: null } },
        select: { partner: { select: { name: true } } },
      }),
      this.prisma.publicApiKey.count({
        where: {
          companyId,
          status: 'ACTIVE',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      }),
    ]);

    const partnerNames = [
      ...new Set(
        integrations
          .map((integration) => integration.partner?.name)
          .filter((name): name is string => Boolean(name)),
      ),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const connectedSources =
      activeApiKeys > 0 ? [...partnerNames, OPEN_API_SOURCE_NAME] : partnerNames;

    return {
      lastReceivedAt: freshness ? freshness.lastReceivedAt.toISOString() : null,
      lastSourceName: freshness ? (freshness.lastPartner?.name ?? OPEN_API_SOURCE_NAME) : null,
      connectedSources,
    };
  }
}
