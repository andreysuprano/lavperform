import { ReviewAgentService } from 'src/google-meu-negocio/review-agent.service';

describe('ReviewAgentService', () => {
  const prisma = {
    companyGoogleBusiness: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    googleReviewDecision: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const google = {
    listReviews: jest.fn(),
    replyReview: jest.fn(),
  };
  const ai = {
    completeText: jest.fn(),
  };
  const service = new ReviewAgentService(
    prisma as never,
    google as never,
    ai as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.googleReviewDecision.findMany.mockResolvedValue([]);
    prisma.googleReviewDecision.upsert.mockResolvedValue({});
    google.replyReview.mockResolvedValue({});
  });

  it('grava a data ao ligar o agente', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      companyId: 'c1',
      reviewAgentEnabled: false,
      reviewAgentTone: null,
      reviewAgentEnabledAt: null,
    });
    prisma.companyGoogleBusiness.update.mockResolvedValue({
      reviewAgentEnabled: true,
      reviewAgentTone: 'Somos a LavPerform',
      reviewAgentEnabledAt: new Date('2026-12-29T18:00:00.000Z'),
    });

    const saved = await service.saveConfig('c1', {
      enabled: true,
      tone: 'Somos a LavPerform',
    });

    expect(prisma.companyGoogleBusiness.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reviewAgentEnabled: true,
          reviewAgentTone: 'Somos a LavPerform',
          reviewAgentEnabledAt: expect.any(Date),
        }),
      }),
    );
    expect(saved.enabled).toBe(true);
  });

  it('responde avaliação nova de 5 estrelas sem comentário', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      companyId: 'c1',
      encryptedApiKey: 'enc',
      connectionId: 'conn',
      locationId: 'loc',
      reviewAgentEnabled: true,
      reviewAgentTone: 'Loja amiga',
      reviewAgentEnabledAt: new Date('2026-12-29T12:00:00.000Z'),
    });
    google.listReviews.mockResolvedValue({
      reviews: [
        {
          reviewId: 'r1',
          starRating: 'FIVE',
          comment: null,
          replyComment: null,
          createTime: '2026-12-29T13:00:00.000Z',
        },
      ],
    });
    ai.completeText.mockResolvedValue('Obrigado pela avaliação!');

    await service.processCompany('c1');

    expect(ai.completeText).toHaveBeenCalledTimes(1);
    expect(google.replyReview).toHaveBeenCalledWith(
      '',
      'c1',
      'r1',
      'Obrigado pela avaliação!',
    );
    expect(prisma.googleReviewDecision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          companyId: 'c1',
          reviewId: 'r1',
          action: 'auto_replied',
        }),
      }),
    );
  });

  it('não responde avaliação antiga nem nota baixa', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      companyId: 'c1',
      connectionId: 'conn',
      locationId: 'loc',
      reviewAgentEnabled: true,
      reviewAgentTone: '',
      reviewAgentEnabledAt: new Date('2026-12-29T12:00:00.000Z'),
    });
    google.listReviews.mockResolvedValue({
      reviews: [
        {
          reviewId: 'old',
          starRating: 'FIVE',
          comment: 'Ótimo',
          replyComment: null,
          createTime: '2026-12-28T13:00:00.000Z',
        },
        {
          reviewId: 'bad',
          starRating: 'TWO',
          comment: 'Ruim',
          replyComment: null,
          createTime: '2026-12-29T13:00:00.000Z',
        },
      ],
    });

    await service.processCompany('c1');

    expect(google.replyReview).not.toHaveBeenCalled();
    expect(prisma.googleReviewDecision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          reviewId: 'bad',
          action: 'needs_human',
        }),
      }),
    );
  });

  it('manda reclamação de 5 estrelas para a fila da loja', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      companyId: 'c1',
      connectionId: 'conn',
      locationId: 'loc',
      reviewAgentEnabled: true,
      reviewAgentTone: '',
      reviewAgentEnabledAt: new Date('2026-12-29T12:00:00.000Z'),
    });
    google.listReviews.mockResolvedValue({
      reviews: [
        {
          reviewId: 'r2',
          starRating: 'FIVE',
          comment: 'A roupa voltou manchada',
          replyComment: null,
          createTime: '2026-12-29T13:00:00.000Z',
        },
      ],
    });
    ai.completeText.mockResolvedValue('{"sentiment":"complaint"}');

    await service.processCompany('c1');

    expect(google.replyReview).not.toHaveBeenCalled();
    expect(prisma.googleReviewDecision.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          reviewId: 'r2',
          action: 'needs_human',
        }),
      }),
    );
  });
});
