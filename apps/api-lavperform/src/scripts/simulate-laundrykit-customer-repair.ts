import 'dotenv/config';
import { readFileSync, writeFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { createDatabasePool } from '../prisma/database-pool';
import { postLaundrykitRoute } from './laundrykit/laundrykit-api.client';
import { fetchLaundrykitClientCatalog } from './laundrykit/laundrykit-client-catalog';
import {
  indexOrderOwners,
  parseClientsCsv,
  planFromCsv,
  planOrders,
} from './laundrykit/laundrykit-customer-repair';
import type {
  LaundryKitOperation,
  LaundryKitOperationsResponse,
} from './laundrykit/laundrykit-operation.mapper';

/**
 * SIMULA o reparo dos clientes Laundry Kit. Não grava nada: só lê o banco, em
 * transação READ ONLY, e não existe opção para aplicar.
 *
 * Só com o CSV: mostra telefones a preencher e pessoas ausentes.
 * Com --store-id e LAUNDRYKIT_ACCESS_TOKEN: mostra também o dono certo de cada pedido.
 *
 * Uso:
 *   npm run script:simulate-laundrykit-customer-repair -- \
 *     --company-id=<uuid> --clients-csv=<arquivo.csv> \
 *     [--store-id=STORE_ID_189 --start-date=2026-09-01 --end-date=2026-12-18] \
 *     [--out=plano.json]
 *
 * O arquivo de --out tem nome, CPF e telefone: não versione.
 */
const DEFAULT_LAUNDRYKIT_URL = 'https://laundrykit-front-dash.com/prod/manager/v7/route';
const DAY_MS = 24 * 60 * 60 * 1000;

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((value) => value.startsWith(prefix))?.slice(prefix.length);
}

function dayStart(date: string): number {
  const value = new Date(`${date}T03:00:00.000Z`).getTime();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(value)) {
    throw new Error(`Data inválida: ${date}. Use YYYY-MM-DD`);
  }
  return value;
}

async function loadOrders(prisma: PrismaClient, companyId: string, from: number, to: number) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const customers = await tx.customer.findMany({
        where: { companyId },
        select: { id: true, name: true, cpf: true, phone: true },
      });
      const orders = await tx.order.findMany({
        where: {
          companyId,
          customerOrigin: 'laundrykit',
          createdAt: { gte: new Date(from), lt: new Date(to) },
        },
        select: { id: true, externalOrderId: true, customerId: true },
      });
      return { customers, orders };
    },
    { timeout: 60_000 },
  );
}

async function main(): Promise<void> {
  const companyId = arg('company-id');
  const csvPath = arg('clients-csv');
  if (!companyId || !csvPath) throw new Error('Informe --company-id e --clients-csv');

  const storeId = arg('store-id');
  const accessToken = process.env.LAUNDRYKIT_ACCESS_TOKEN;
  if (storeId && !accessToken) {
    throw new Error('Com --store-id, defina LAUNDRYKIT_ACCESS_TOKEN no ambiente');
  }
  const from = dayStart(arg('start-date') ?? '2026-09-01');
  const endDate = arg('end-date') ?? new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const to = dayStart(endDate) + DAY_MS;

  const clients = parseClientsCsv(readFileSync(csvPath, 'utf8'));
  const pool = createDatabasePool();
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const { customers, orders } = await loadOrders(prisma, companyId, from, to);
    const csv = planFromCsv(clients, customers);

    console.log('SIMULAÇÃO: nada será gravado\n');
    console.log(`Pessoas no CSV:                 ${clients.length}`);
    console.log(`Clientes no banco:              ${customers.length}`);
    console.log(`Pessoas ausentes:               ${csv.missingPeople.length}`);
    console.log(`  com visita:                   ${csv.missingPeople.filter((c) => c.visits > 0).length}`);
    console.log(`Telefones a preencher:          ${csv.phonesToFill.length}`);
    console.log(`Telefones já usados por outro:  ${csv.phoneConflicts.length}`);
    console.log(`Sem celular válido no CSV:      ${csv.withoutValidPhone}`);

    let orderPlan: ReturnType<typeof planOrders> | undefined;
    if (storeId && accessToken) {
      const route = {
        laundrykitUrl: process.env.LAUNDRYKIT_API_URL ?? DEFAULT_LAUNDRYKIT_URL,
        accessToken,
        storeId,
        fetchRetries: 3,
      };
      const catalog = await fetchLaundrykitClientCatalog(route);
      const operations: LaundryKitOperation[] = [];
      for (let start = from; start < to; start += DAY_MS) {
        const response = await postLaundrykitRoute<LaundryKitOperationsResponse>(route, {
          FUNCTION: 'LKO_OPERATIONS',
          DATA: { STORE_ID: storeId, TIMESTAMP_START: start, TIMESTAMP_LAST: start + DAY_MS - 1 },
        });
        operations.push(...(response.operations ?? []).filter((op) => op.OP_ID?.trim()));
      }
      orderPlan = planOrders(orders, customers, indexOrderOwners(operations, catalog));

      console.log(`\nClientes no catálogo:           ${catalog.size}`);
      console.log(`Pedidos no período:             ${orders.length}`);
      console.log(`Já no cliente certo:            ${orderPlan.correct}`);
      console.log(`Mover para cliente existente:   ${orderPlan.moveToExisting.length}`);
      console.log(`Mover para cliente novo:        ${orderPlan.moveToNew.length}`);
      console.log(`Não achados na Laundry Kit:     ${orderPlan.notFoundAtPartner.length}`);
      console.log(`Sem CPF nem telefone:           ${orderPlan.withoutIdentity.length}`);
    } else {
      console.log('\nPedidos não analisados: faltam --store-id e LAUNDRYKIT_ACCESS_TOKEN.');
    }

    const out = arg('out');
    if (out) {
      writeFileSync(out, JSON.stringify({ companyId, csv, orders: orderPlan }, null, 2));
      console.log(`\nPlano salvo em ${out} (contém dados pessoais)`);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Erro:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
