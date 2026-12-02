import { DataFreshnessService } from 'src/data-freshness/data-freshness.service';

describe('DataFreshnessService', () => {
  let prisma: { $executeRaw: jest.Mock };
  let service: DataFreshnessService;

  beforeEach(() => {
    prisma = { $executeRaw: jest.fn() };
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
});
