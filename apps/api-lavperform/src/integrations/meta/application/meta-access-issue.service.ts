import { Injectable, Logger } from '@nestjs/common';
import { MetaIntegrationStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { MetaGraphClient } from '../api/meta-graph.client';
import {
  isMetaAssetAccessError,
  metaGraphErrorMessage,
} from '../utils/meta-access-error';

export interface MetaAccessIssue {
  detectedAt: Date;
  message: string | null;
}

/**
 * Marca quando a WABA gravada deixou de responder (conta removida, permissão
 * retirada ou token inválido). Enquanto a marca existe, o app mostra o aviso
 * para a lavanderia reconectar antes de esbarrar no erro ao criar template
 * ou disparar campanha.
 */
@Injectable()
export class MetaAccessIssueService {
  private readonly logger = new Logger(MetaAccessIssueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly metaGraphClient: MetaGraphClient,
  ) {}

  static toIssue(integration: {
    metaAccessIssueAt: Date | null;
    metaAccessIssueMessage: string | null;
  }): MetaAccessIssue | null {
    if (!integration.metaAccessIssueAt) return null;
    return {
      detectedAt: integration.metaAccessIssueAt,
      message: integration.metaAccessIssueMessage,
    };
  }

  async reportIfAccessError(companyId: string, error: unknown): Promise<void> {
    if (!isMetaAssetAccessError(error)) return;
    await this.report(companyId, metaGraphErrorMessage(error));
  }

  async report(companyId: string, message: string): Promise<void> {
    try {
      const opened = await this.prisma.metaIntegration.updateMany({
        where: { companyId, metaAccessIssueAt: null },
        data: {
          metaAccessIssueAt: new Date(),
          metaAccessIssueMessage: message,
        },
      });
      if (opened.count > 0) {
        this.logger.warn(
          `Acesso à WABA perdido para a empresa ${companyId}: ${message}`,
        );
        return;
      }
      await this.prisma.metaIntegration.updateMany({
        where: { companyId },
        data: { metaAccessIssueMessage: message },
      });
    } catch (err) {
      this.logger.error(
        `Falha ao registrar perda de acesso da Meta para a empresa ${companyId}: ${(err as Error).message}`,
      );
    }
  }

  async resolve(companyId: string): Promise<void> {
    try {
      const resolved = await this.prisma.metaIntegration.updateMany({
        where: { companyId, metaAccessIssueAt: { not: null } },
        data: { metaAccessIssueAt: null, metaAccessIssueMessage: null },
      });
      if (resolved.count > 0) {
        this.logger.log(`Acesso à WABA restabelecido para a empresa ${companyId}`);
      }
    } catch (err) {
      this.logger.error(
        `Falha ao limpar perda de acesso da Meta para a empresa ${companyId}: ${(err as Error).message}`,
      );
    }
  }

  /** Consulta a WABA de cada integração ativa. Erro transitório não abre alerta. */
  async checkActiveIntegrations(): Promise<{
    checked: number;
    lost: number;
    restored: number;
  }> {
    const integrations = await this.prisma.metaIntegration.findMany({
      where: {
        status: MetaIntegrationStatus.ACTIVE,
        wabaId: { not: null },
        accessToken: { not: '' },
      },
      select: {
        companyId: true,
        wabaId: true,
        accessToken: true,
        metaAccessIssueAt: true,
      },
    });

    let lost = 0;
    let restored = 0;
    for (const integration of integrations) {
      if (!integration.wabaId) continue;
      try {
        await this.metaGraphClient.probeWabaAccess(
          integration.wabaId,
          integration.accessToken,
        );
        if (integration.metaAccessIssueAt) {
          await this.resolve(integration.companyId);
          restored += 1;
        }
      } catch (error) {
        if (!isMetaAssetAccessError(error)) {
          this.logger.warn(
            `Checagem da WABA ${integration.wabaId} inconclusiva para a empresa ${integration.companyId}: ${(error as Error).message}`,
          );
          continue;
        }
        await this.report(integration.companyId, metaGraphErrorMessage(error));
        if (!integration.metaAccessIssueAt) lost += 1;
      }
    }

    return { checked: integrations.length, lost, restored };
  }
}
