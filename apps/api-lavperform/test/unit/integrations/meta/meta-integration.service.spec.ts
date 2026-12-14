import { NotFoundException } from '@nestjs/common';
import { MetaIntegrationStatus } from '@prisma/client';
import { MetaIntegrationService } from 'src/integrations/meta/meta-integration.service';

describe('MetaIntegrationService', () => {
  const companyId = 'company-1';

  function integrationRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'meta-1',
      companyId,
      phoneNumber: '+5541999999999',
      accessToken: 'old-token',
      tokenType: 'bearer',
      phoneNumberId: 'phone-1',
      wabaId: 'waba-1',
      businessId: 'biz-1',
      displayName: 'Lavanderia',
      qualityRating: 'GREEN',
      messagingLimitTier: 'TIER_1K',
      webhooksSubscribed: true,
      phoneNumberRegistered: true,
      status: MetaIntegrationStatus.REVOKED,
      phoneInfoLastSyncAt: new Date(),
      metaPaymentIssueAt: null,
      metaPaymentIssueCode: null,
      metaPaymentIssueMessage: null,
      metaAccessIssueAt: null,
      metaAccessIssueMessage: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      ...overrides,
    };
  }

  function buildService(integration: Record<string, unknown> | null = integrationRow()) {
    let stored = { ...integrationRow(), ...(integration ?? {}) };
    const prisma: any = {
      company: { findUnique: jest.fn().mockResolvedValue({ id: companyId }) },
      metaIntegration: {
        findUnique: jest.fn().mockResolvedValue(integration),
        update: jest.fn().mockImplementation(({ data }: { data: object }) => {
          stored = { ...stored, ...data };
          return Promise.resolve(stored);
        }),
        create: jest.fn(),
      },
    };
    const metaGraphClient: any = {
      exchangeCodeForToken: jest
        .fn()
        .mockResolvedValue({ access_token: 'new-token', token_type: 'bearer' }),
      getPhoneNumberInfo: jest.fn().mockResolvedValue({
        verified_name: 'Lavanderia',
        display_phone_number: '+55 41 88888-8888',
        quality_rating: 'GREEN',
        messaging_limit_tier: 'TIER_1K',
        status: 'CONNECTED',
      }),
      subscribeWebhooks: jest.fn().mockResolvedValue(true),
      registerPhoneNumber: jest.fn().mockResolvedValue(true),
      getPhoneNumbersByWaba: jest.fn().mockResolvedValue([]),
    };
    const service = new MetaIntegrationService(prisma, metaGraphClient);
    return { service, prisma, metaGraphClient };
  }

  describe('findByCompany', () => {
    it('trata integração revogada como inexistente para o app oferecer a conexão', async () => {
      const { service } = buildService();

      await expect(service.findByCompany(companyId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('retorna integração ativa', async () => {
      const { service } = buildService(
        integrationRow({ status: MetaIntegrationStatus.ACTIVE }),
      );

      const result = await service.findByCompany(companyId);

      expect(result.status).toBe(MetaIntegrationStatus.ACTIVE);
    });
  });

  describe('getAvailability', () => {
    it('não expõe integração revogada como configurada', async () => {
      const { service, metaGraphClient } = buildService();

      const result = await service.getAvailability(companyId);

      expect(result).toEqual({
        available: false,
        status: null,
        hasPhoneNumberId: false,
        hasWabaId: false,
        phoneNumberRegistered: false,
        displayName: null,
        phoneNumber: null,
        metaPaymentIssue: null,
        metaAccessIssue: null,
      });
      expect(metaGraphClient.getPhoneNumberInfo).not.toHaveBeenCalled();
    });

    it('expõe o alerta de acesso perdido da integração ativa', async () => {
      const detectedAt = new Date('2026-12-10T10:40:00.000Z');
      const { service } = buildService(
        integrationRow({
          status: MetaIntegrationStatus.ACTIVE,
          metaAccessIssueAt: detectedAt,
          metaAccessIssueMessage: 'Object does not exist',
        }),
      );

      const result = await service.getAvailability(companyId);

      expect(result.available).toBe(true);
      expect(result.metaAccessIssue).toEqual({
        detectedAt,
        message: 'Object does not exist',
      });
    });
  });

  describe('connect', () => {
    it('reaproveita o registro revogado e limpa o alerta de acesso perdido', async () => {
      const { service, prisma } = buildService(
        integrationRow({
          metaAccessIssueAt: new Date('2026-12-10T10:40:00.000Z'),
          metaAccessIssueMessage: 'Object does not exist',
        }),
      );

      const result = await service.connect(companyId, {
        number: '+5541888888888',
        access_token: 'auth-code',
        token_type: 'bearer',
        phone_number_id: 'phone-2',
        waba_id: 'waba-2',
        business_id: 'biz-2',
      });

      expect(prisma.metaIntegration.create).not.toHaveBeenCalled();
      expect(prisma.metaIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId },
          data: expect.objectContaining({
            accessToken: 'new-token',
            status: MetaIntegrationStatus.ACTIVE,
            metaAccessIssueAt: null,
            metaAccessIssueMessage: null,
          }),
        }),
      );
      expect(result.status).toBe(MetaIntegrationStatus.ACTIVE);
    });
  });
});
