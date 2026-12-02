import { DataFreshnessService } from 'src/data-freshness/data-freshness.service';

describe('DataFreshnessService', () => {
  let prisma: {
    $executeRaw: jest.Mock;
    companyDataFreshness: { findUnique: jest.Mock };
    digitalMenuIntegration: { findMany: jest.Mock };
    publicApiKey: { count: jest.Mock };
  };
  let service: DataFreshnessService;

  beforeEach(() => {
    prisma = {
      $executeRaw: jest.fn(),
      companyDataFreshness: { findUnique: jest.fn().mockResolvedValue(null) },
      digitalMenuIntegration: { findMany: jest.fn().mockResolvedValue([]) },
      publicApiKey: { count: jest.fn().mockResolvedValue(0) },
    };
    service = new DataFreshnessService(prisma as any);
  });

  describe('markReceived', () => {
    it('markReceived grava com um único $executeRaw', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.markReceived('company-1', 'partner-1');
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      const values = prisma.$executeRaw.mock.calls[0].slice(1);
      expect(values).toEqual(expect.arrayContaining(['company-1', 'partner-1']));
    });

    it('markReceived não lança quando o banco recusa', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('fk violation'));
      await expect(service.markReceived('company-x', null)).resolves.toBeUndefined();
    });
  });

  describe('getForCompany', () => {
    it('com registro devolve hora em ISO e nome do parceiro', async () => {
      prisma.companyDataFreshness.findUnique.mockResolvedValue({
        lastReceivedAt: new Date('2026-12-02T17:32:00Z'),
        lastPartner: { name: 'VM Lav' },
      });
      prisma.digitalMenuIntegration.findMany.mockResolvedValue([{ partner: { name: 'VM Lav' } }]);
      expect(await service.getForCompany('co1')).toEqual({
        lastReceivedAt: '2026-12-02T17:32:00.000Z',
        lastSourceName: 'VM Lav',
        connectedSources: ['VM Lav'],
      });
    });

    it('registro sem parceiro vira API aberta', async () => {
      prisma.companyDataFreshness.findUnique.mockResolvedValue({
        lastReceivedAt: new Date('2026-12-02T17:32:00Z'),
        lastPartner: null,
      });
      prisma.publicApiKey.count.mockResolvedValue(1);
      const r = await service.getForCompany('co1');
      expect(r.lastSourceName).toBe('API aberta');
      expect(r.connectedSources).toEqual(['API aberta']);
    });

    it('sem registro devolve nulos e as conectadas', async () => {
      prisma.digitalMenuIntegration.findMany.mockResolvedValue([{ partner: { name: 'Cicclo' } }]);
      expect(await service.getForCompany('co1')).toEqual({
        lastReceivedAt: null,
        lastSourceName: null,
        connectedSources: ['Cicclo'],
      });
    });

    it('repete o nome do parceiro só uma vez', async () => {
      prisma.digitalMenuIntegration.findMany.mockResolvedValue([
        { partner: { name: 'VM Lav' } },
        { partner: { name: 'VM Lav' } },
      ]);
      expect((await service.getForCompany('co1')).connectedSources).toEqual(['VM Lav']);
    });

    it('ordena as conectadas e põe API aberta no fim', async () => {
      prisma.digitalMenuIntegration.findMany.mockResolvedValue([
        { partner: { name: 'VM Lav' } },
        { partner: { name: 'Cicclo' } },
      ]);
      prisma.publicApiKey.count.mockResolvedValue(2);
      expect((await service.getForCompany('co1')).connectedSources).toEqual([
        'Cicclo',
        'VM Lav',
        'API aberta',
      ]);
    });

    it('busca só integrações ativas com parceiro', async () => {
      await service.getForCompany('co1');
      expect(prisma.digitalMenuIntegration.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId: 'co1', active: true, partnerId: { not: null } },
        }),
      );
    });

    it('conta só chave ACTIVE sem validade ou ainda válida', async () => {
      const now = new Date('2026-12-02T12:00:00Z');
      await service.getForCompany('co1', now);
      expect(prisma.publicApiKey.count).toHaveBeenCalledWith({
        where: {
          companyId: 'co1',
          status: 'ACTIVE',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });
    });
  });
});
