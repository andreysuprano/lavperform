import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Hora em que a última informação (venda nova ou cliente da SWL) chegou
 * à plataforma, por empresa.
 */
export const OPEN_API_SOURCE_NAME = 'API aberta';

export interface DataFreshnessResponse {
  /** ISO. Nulo enquanto nenhuma informação chegou. */
  lastReceivedAt: string | null;
  lastSourceName: string | null;
  connectedSources: string[];
}

@Injectable()
export class DataFreshnessService {
  private readonly logger = new Logger(DataFreshnessService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra a chegada. Grava no máximo uma vez por minuto por empresa e
   * nunca lança: falhar aqui não pode derrubar a venda nem o job.
   * `partnerId` nulo = API aberta sem parceiro.
   */
  async markReceived(companyId: string, partnerId: string | null): Promise<void> {
    try {
      await this.prisma.$executeRaw`
        INSERT INTO "company_data_freshness" ("companyId", "lastReceivedAt", "lastPartnerId", "updatedAt")
        VALUES (${companyId}, now(), ${partnerId}, now())
        ON CONFLICT ("companyId") DO UPDATE
        SET "lastReceivedAt" = now(), "lastPartnerId" = EXCLUDED."lastPartnerId", "updatedAt" = now()
        WHERE "company_data_freshness"."lastReceivedAt" < now() - interval '1 minute'
      `;
    } catch (error) {
      this.logger.warn(
        `Falha ao registrar chegada de dados da empresa ${companyId}: ${(error as Error)?.message}`,
      );
    }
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
