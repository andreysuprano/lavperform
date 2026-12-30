import { ServiceUnavailableException } from '@nestjs/common';
import { GoogleMeuNegocioService } from 'src/google-meu-negocio/google-meu-negocio.service';
import {
  earlierMonthRange,
  lastClosedMonth,
} from 'src/google-meu-negocio/keyword-months';

describe('GoogleMeuNegocioService', () => {
  const prisma = {
    userCompany: { findUnique: jest.fn() },
    company: { findUnique: jest.fn() },
    companyGoogleBusiness: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
  };
  const cipher = {
    encrypt: jest.fn((v: string) => `enc:${v}`),
    decrypt: jest.fn((v: string) => v.replace('enc:', '')),
  };
  const gmb = { createTenant: jest.fn(), request: jest.fn(), baseUrl: jest.fn() };
  const config = { get: jest.fn() };
  const service = new GoogleMeuNegocioService(
    prisma as never,
    cipher as never,
    gmb as never,
    config as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.userCompany.findUnique.mockResolvedValue({ id: 'link' });
    gmb.baseUrl.mockReturnValue('http://gmb_api:3000');
    config.get.mockImplementation((key: string) => {
      if (key === 'GMB_API_URL') return 'http://gmb_api:3000';
      if (key === 'APP_PUBLIC_URL') return 'https://app.lavperform.cloud';
      return undefined;
    });
  });

  it('does not create a tenant on status', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue(null);
    gmb.request.mockResolvedValue([]);
    const status = await service.status('u1', 'c1');
    expect(gmb.createTenant).not.toHaveBeenCalled();
    expect(status.connected).toBe(false);
    expect(status.configured).toBe(true);
  });

  it('creates the tenant only when starting oauth', async () => {
    prisma.company.findUnique.mockResolvedValue({ id: 'c1', name: 'Loja 1' });
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue(null);
    gmb.createTenant.mockResolvedValue({ tenantId: 't1', apiKey: 'gmb_abc' });
    prisma.companyGoogleBusiness.upsert.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_abc',
      gmbTenantId: 't1',
    });
    gmb.request.mockResolvedValue({ url: 'https://accounts.google.com/o/oauth2/v2/auth' });

    const result = await service.startOauth('u1', 'c1');
    expect(gmb.createTenant).toHaveBeenCalledWith('c1', 'Loja 1');
    expect(cipher.encrypt).toHaveBeenCalledWith('gmb_abc');
    expect(result.url).toContain('accounts.google.com');
  });

  it('reuses the stored key', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      gmbTenantId: 't1',
    });
    gmb.request.mockResolvedValue({ url: 'https://accounts.google.com' });
    await service.startOauth('u1', 'c1');
    expect(gmb.createTenant).not.toHaveBeenCalled();
    expect(gmb.request).toHaveBeenCalledWith('gmb_old', 'POST', '/v1/google/oauth/start', {
      returnUrl: 'https://app.lavperform.cloud/google-meu-negocio',
    });
  });

  it('fails when GMB_API_URL is empty', async () => {
    gmb.baseUrl.mockImplementation(() => {
      throw new ServiceUnavailableException('Google Meu Negócio indisponível no momento');
    });
    await expect(service.status('u1', 'c1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('refuses profile report without a selected location', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      connectionId: 'conn-1',
      locationId: null,
    });
    await expect(
      service.reportsBusinessProfile('u1', 'c1', '2026-12-01', '2026-12-28'),
    ).rejects.toThrow('Selecione o perfil do Google em Conexão');
  });

  it('forwards the ads report with the stored customer', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      connectionId: 'conn-1',
      locationId: 'loc-1',
      adsCustomerId: '123',
    });
    gmb.request.mockResolvedValue({ campaigns: [] });
    await service.reportsGoogleAds('u1', 'c1', '2026-12-01', '2026-12-28');
    expect(gmb.request).toHaveBeenCalledWith(
      'gmb_old',
      'GET',
      '/v1/reports/google-ads?connectionId=conn-1&customerId=123&startDate=2026-12-01&endDate=2026-12-28',
    );
  });

  it('drops the Google translation from listed reviews', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      connectionId: 'conn-1',
      locationId: 'loc-1',
    });
    gmb.request.mockResolvedValue({
      reviews: [
        {
          reviewId: 'r1',
          comment: 'Ótimo\n\n(Translated by Google)\nGreat',
          replyComment: null,
        },
      ],
    });
    await expect(service.listReviews('u1', 'c1')).resolves.toEqual({
      reviews: [{ reviewId: 'r1', comment: 'Ótimo', replyComment: null }],
    });
  });

  it('falls back one month when the latest keywords are not out yet', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      connectionId: 'conn-1',
      locationId: 'loc-1',
    });
    const latest = lastClosedMonth();
    gmb.request
      .mockResolvedValueOnce({ keywords: [] })
      .mockResolvedValueOnce({ keywords: [{ keyword: 'lavanderia' }] });
    const result = await service.searchKeywords('u1', 'c1', latest, latest);
    expect(result).toMatchObject({
      ...earlierMonthRange({ startMonth: latest, endMonth: latest }),
      keywords: [{ keyword: 'lavanderia' }],
    });
  });

  it('forwards a review reply', async () => {
    prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
      encryptedApiKey: 'enc:gmb_old',
      connectionId: 'conn-1',
      locationId: 'loc-1',
    });
    gmb.request.mockResolvedValue({ reviewId: 'r1' });
    await service.replyReview('u1', 'c1', 'r1', 'Obrigado');
    expect(gmb.request).toHaveBeenCalledWith(
      'gmb_old',
      'PUT',
      '/v1/locations/loc-1/reviews/r1/reply',
      { comment: 'Obrigado' },
    );
  });
});
