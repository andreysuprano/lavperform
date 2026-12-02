import { Partner, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { DataFreshnessService } from '../../../src/data-freshness/data-freshness.service';
import { DatabaseCleaner } from '../utils/db-cleaner';
import { AuthHelper } from '../utils/auth-helper';

describe('DataFreshness (Integration)', () => {
  let prisma: PrismaClient;
  let dbCleaner: DatabaseCleaner;
  let authHelper: AuthHelper;
  let service: DataFreshnessService;
  let companyId: string;
  let vmLav: Partner;
  let cicclo: Partner;

  beforeAll(async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    dbCleaner = new DatabaseCleaner(prisma);
    authHelper = new AuthHelper(prisma);
    service = new DataFreshnessService(prisma as any);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    const { company } = await authHelper.createAuthenticatedUser();
    companyId = company.id;
    vmLav = await prisma.partner.create({ data: { name: 'VM Lav', partnerSlug: 'VMLAV_TEST' } });
    cicclo = await prisma.partner.create({ data: { name: 'Cicclo', partnerSlug: 'CICCLO_TEST' } });
  });

  afterEach(async () => {
    await dbCleaner.cleanAll();
  });

  describe('markReceived', () => {
    it('cria a linha na primeira chegada', async () => {
      await service.markReceived(companyId, vmLav.id);
      const row = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      expect(row?.lastPartnerId).toBe(vmLav.id);
    });

    it('não regrava dentro de 1 minuto', async () => {
      await service.markReceived(companyId, vmLav.id);
      const first = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      await service.markReceived(companyId, cicclo.id);
      const second = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      expect(second?.lastReceivedAt).toEqual(first?.lastReceivedAt);
      expect(second?.lastPartnerId).toBe(vmLav.id);
    });

    it('regrava hora e origem depois de 1 minuto', async () => {
      await service.markReceived(companyId, vmLav.id);
      await prisma.$executeRaw`UPDATE "company_data_freshness" SET "lastReceivedAt" = now() - interval '2 minutes' WHERE "companyId" = ${companyId}`;
      const before = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      await service.markReceived(companyId, null);
      const after = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      expect(after!.lastReceivedAt.getTime()).toBeGreaterThan(before!.lastReceivedAt.getTime());
      expect(after?.lastPartnerId).toBeNull();
    });

    it('rajada de 20 chegadas simultâneas deixa uma linha e não lança', async () => {
      const warn = jest.spyOn((service as any).logger, 'warn');
      await Promise.all(Array.from({ length: 20 }, () => service.markReceived(companyId, vmLav.id)));
      expect(await prisma.companyDataFreshness.count({ where: { companyId } })).toBe(1);
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
