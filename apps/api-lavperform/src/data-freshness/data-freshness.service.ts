import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Hora em que a última informação (venda nova ou cliente da SWL) chegou
 * à plataforma, por empresa.
 */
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
}
