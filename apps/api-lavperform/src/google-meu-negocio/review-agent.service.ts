import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { OpenRouterClient } from '../integrations/openrouter/openrouter.client';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleMeuNegocioService } from './google-meu-negocio.service';
import {
  isNewReview,
  needsHumanByStars,
  parseSentiment,
  starCount,
} from './review-agent.rules';

type AgentReview = {
  reviewId: string;
  starRating: string | null;
  comment: string | null;
  replyComment: string | null;
  createTime: string | Date | null;
};

@Injectable()
export class ReviewAgentService {
  private readonly logger = new Logger(ReviewAgentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleMeuNegocioService,
    private readonly ai: OpenRouterClient,
  ) {}

  async getConfig(companyId: string) {
    const row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    return {
      enabled: Boolean(row?.reviewAgentEnabled),
      tone: row?.reviewAgentTone ?? '',
      enabledAt: row?.reviewAgentEnabledAt ?? null,
    };
  }

  async saveConfig(
    companyId: string,
    input: { enabled: boolean; tone?: string },
  ) {
    const row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    if (!row) {
      throw new BadRequestException('Conecte o Google em Conexão');
    }
    const turningOn = input.enabled && !row.reviewAgentEnabled;
    const saved = await this.prisma.companyGoogleBusiness.update({
      where: { companyId },
      data: {
        reviewAgentEnabled: input.enabled,
        reviewAgentTone: input.tone ?? row.reviewAgentTone,
        reviewAgentEnabledAt: turningOn
          ? new Date()
          : row.reviewAgentEnabledAt,
      },
    });
    return {
      enabled: saved.reviewAgentEnabled,
      tone: saved.reviewAgentTone ?? '',
      enabledAt: saved.reviewAgentEnabledAt,
    };
  }

  async decisions(companyId: string) {
    return this.prisma.googleReviewDecision.findMany({
      where: { companyId },
    });
  }

  async processDueCompanies() {
    const rows = await this.prisma.companyGoogleBusiness.findMany({
      where: {
        reviewAgentEnabled: true,
        connectionId: { not: null },
        locationId: { not: null },
      },
    });
    for (const row of rows) {
      try {
        await this.processCompany(row.companyId);
      } catch (error) {
        this.logger.error(
          `Falha ao processar avaliações da loja ${row.companyId}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }

  async processCompany(companyId: string) {
    const row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    if (
      !row?.reviewAgentEnabled ||
      !row.reviewAgentEnabledAt ||
      !row.connectionId ||
      !row.locationId
    ) {
      return;
    }

    const listed = (await this.google.listReviews('', companyId, true)) as {
      reviews?: AgentReview[];
    };
    const decisions = await this.prisma.googleReviewDecision.findMany({
      where: { companyId },
    });
    const decided = new Set(decisions.map((item) => item.reviewId));

    for (const review of listed.reviews ?? []) {
      if (review.replyComment || decided.has(review.reviewId)) continue;
      if (!isNewReview(review.createTime, row.reviewAgentEnabledAt)) continue;

      if (needsHumanByStars(review.starRating) || starCount(review.starRating) < 4) {
        await this.saveDecision(companyId, review.reviewId, 'needs_human');
        continue;
      }

      let sentiment: 'positive' | 'complaint' | 'unclear' = 'positive';
      if (review.comment?.trim()) {
        try {
          const raw = await this.ai.completeText([
            {
              role: 'system',
              content:
                'Classifique a avaliação de uma loja. Responda só JSON {"sentiment":"positive"} ou {"sentiment":"complaint"}. Use complaint quando houver reclamação, problema ou insatisfação.',
            },
            { role: 'user', content: review.comment },
          ]);
          sentiment = parseSentiment(raw);
        } catch {
          continue;
        }
      }

      if (sentiment !== 'positive') {
        await this.saveDecision(companyId, review.reviewId, 'needs_human');
        continue;
      }

      try {
        const reply = await this.ai.completeText([
          {
            role: 'system',
            content: `Escreva uma resposta curta em português para uma avaliação do Google. Tom: ${row.reviewAgentTone?.trim() || 'cordial e profissional'}. Não invente fatos. Responda só o texto da resposta.`,
          },
          {
            role: 'user',
            content: `Nota: ${starCount(review.starRating)} estrelas. Comentário: ${review.comment?.trim() || 'sem comentário'}`,
          },
        ]);
        await this.google.replyReview('', companyId, review.reviewId, reply);
        await this.saveDecision(companyId, review.reviewId, 'auto_replied');
      } catch {
        continue;
      }
    }
  }

  private async saveDecision(
    companyId: string,
    reviewId: string,
    action: 'auto_replied' | 'needs_human',
  ) {
    await this.prisma.googleReviewDecision.upsert({
      where: { companyId_reviewId: { companyId, reviewId } },
      create: { companyId, reviewId, action },
      update: { action },
    });
  }
}
