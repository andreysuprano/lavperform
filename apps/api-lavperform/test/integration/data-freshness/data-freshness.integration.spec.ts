import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { Partner, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { DataFreshnessService } from '../../../src/data-freshness/data-freshness.service';
import { DatabaseCleaner } from '../utils/db-cleaner';
import { AuthHelper } from '../utils/auth-helper';
import { TestApp } from '../utils/test-app';
import { OrderService } from '../../../src/orders/application/order.service';
import { CreateOrderDto } from '../../../src/orders/application/dto/create-order.dto';

describe('DataFreshness (Integration)', () => {
  let prisma: PrismaClient;
  let dbCleaner: DatabaseCleaner;
  let authHelper: AuthHelper;
  let service: DataFreshnessService;
  let companyId: string;
  let authToken: string;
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
    const { company, token } = await authHelper.createAuthenticatedUser();
    companyId = company.id;
    authToken = token;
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
      await prisma.$executeRaw`UPDATE "company_data_freshness" SET "lastReceivedAt" = (now() AT TIME ZONE 'UTC') - interval '2 minutes' WHERE "companyId" = ${companyId}`;
      const before = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      await service.markReceived(companyId, null);
      const after = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      expect(after!.lastReceivedAt.getTime()).toBeGreaterThan(before!.lastReceivedAt.getTime());
      expect(after?.lastPartnerId).toBeNull();
    });

    it('grava a hora real mesmo com a sessão do banco fora de UTC', async () => {
      const spPool = new Pool({
        connectionString: process.env.DATABASE_URL,
        options: '-c timezone=America/Sao_Paulo',
      });
      const spPrisma = new PrismaClient({ adapter: new PrismaPg(spPool) });
      try {
        await new DataFreshnessService(spPrisma as any).markReceived(companyId, vmLav.id);
      } finally {
        await spPrisma.$disconnect();
      }
      const row = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
      expect(Math.abs(row!.lastReceivedAt.getTime() - Date.now())).toBeLessThan(60_000);
    });

    it('rajada de 20 chegadas simultâneas deixa uma linha e não lança', async () => {
      const warn = jest.spyOn((service as any).logger, 'warn');
      await Promise.all(Array.from({ length: 20 }, () => service.markReceived(companyId, vmLav.id)));
      expect(await prisma.companyDataFreshness.count({ where: { companyId } })).toBe(1);
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('GET /dashboard/data-freshness/:companyId', () => {
    let testApp: TestApp;
    let app: INestApplication;

    beforeAll(async () => {
      testApp = new TestApp();
      app = await testApp.setup();
    });

    afterAll(async () => {
      await testApp.teardown();
    });

    it('GET sem nada conectado devolve tudo vazio', async () => {
      const res = await request(app.getHttpServer())
        .get(`/dashboard/data-freshness/${companyId}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ lastReceivedAt: null, lastSourceName: null, connectedSources: [] });
    });

    it('GET com integração ativa e sem chegada lista a conectada', async () => {
      await prisma.digitalMenuIntegration.create({ data: { companyId, partnerId: vmLav.id, active: true } });
      const res = await request(app.getHttpServer())
        .get(`/dashboard/data-freshness/${companyId}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.body).toEqual({ lastReceivedAt: null, lastSourceName: null, connectedSources: ['VM Lav'] });
    });

    it('GET depois de uma chegada devolve hora e origem', async () => {
      await prisma.digitalMenuIntegration.create({ data: { companyId, partnerId: vmLav.id, active: true } });
      await service.markReceived(companyId, vmLav.id);
      const res = await request(app.getHttpServer())
        .get(`/dashboard/data-freshness/${companyId}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.body.lastSourceName).toBe('VM Lav');
      expect(Math.abs(Date.parse(res.body.lastReceivedAt) - Date.now())).toBeLessThan(60_000);
    });

    it('venda de integração sem partnerId é marcada com o parceiro da integração', async () => {
      const ciccloReal = await prisma.partner.create({ data: { name: 'Cicclo', partnerSlug: 'CICCLO' } });
      await prisma.digitalMenuIntegration.create({ data: { companyId, partnerId: ciccloReal.id, active: true } });
      const now = new Date();
      await app.get(OrderService).create({
        externalOrderId: 'cicclo-1',
        displayId: 1,
        merchantId: 0,
        status: 'CONCLUDED',
        orderType: 'DELIVERY',
        orderTiming: 'IMMEDIATE',
        salesChannel: 'CICCLO',
        deliveryFee: 0,
        serviceFee: 0,
        additionalFee: 0,
        total: 10,
        companyId,
        createdAt: now,
        updatedAt: now,
      } as CreateOrderDto);

      let row = null as Awaited<ReturnType<typeof prisma.companyDataFreshness.findUnique>>;
      for (let i = 0; i < 30 && !row; i++) {
        row = await prisma.companyDataFreshness.findUnique({ where: { companyId } });
        if (!row) await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect(row?.lastPartnerId).toBe(ciccloReal.id);

      const res = await request(app.getHttpServer())
        .get(`/dashboard/data-freshness/${companyId}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.body.lastSourceName).toBe('Cicclo');
    });

    it('GET sem token devolve 401', async () => {
      const res = await request(app.getHttpServer()).get(`/dashboard/data-freshness/${companyId}`);
      expect(res.status).toBe(401);
    });
  });
});
