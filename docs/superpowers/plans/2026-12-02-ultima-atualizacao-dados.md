# Selo "Dados atualizados em" — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar na home a data e a hora em que a última informação (venda nova ou cliente da SWL) chegou à plataforma e de onde ela veio.

**Architecture:** Tabela `company_data_freshness`, uma linha por empresa, gravada por upsert condicional (no máximo 1 vez por minuto). Gravam: um listener novo de `order.created` (toda venda nova passa por `OrderService.create`) e a sincronização de clientes da SWL. A home lê por `GET /dashboard/data-freshness/:companyId` e mostra um selo ao lado de "Resumo do dia".

**Tech Stack:** NestJS + Prisma (Postgres) + `@nestjs/event-emitter` + Jest (unit e integração com testcontainers); React + Chakra UI v3 + TanStack Query + Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-ultima-atualizacao-dados-design.md`

## Global Constraints

- Branch nova a partir de `main`: `feat/selo-dados-atualizados`. A branch atual (`feat/configurador-so-contexto`) tem mudanças alheias; não misturar.
- Textos exatos: `Dados atualizados em {data} · {origem}`, `Aguardando os primeiros dados · {nomes}`, `API aberta`.
- Formato da data: `dd/MM às HH:mm`; com ano (`dd/MM/yyyy às HH:mm`) só quando não for o ano corrente. Fuso do navegador.
- A hora gravada é `now()` do banco, nunca a hora da venda informada pelo parceiro.
- Gravar a chegada nunca derruba a venda nem o job: erro é logado e engolido.
- Visual neutro: texto `fg.muted`, sem cor por idade do dado; azul claro da marca não é cor de texto.
- Não conta: venda repetida/ignorada, sincronização sem nada novo, atualização/cancelamento de venda existente, mudança de configuração.
- Comandos do backend rodam em `apps/api-lavperform`; do front, em `apps/lavperform-app`.
- Mensagens de commit no padrão do repo (`feat: ...` em português, verbo no presente).

## Review Focus

1. Empresa com duas `DigitalMenuIntegration` ativas do mesmo parceiro → o nome aparece uma vez só (teste na Task 4).
2. Chave da API aberta `ACTIVE` mas com `expiresAt` no passado → não conta como conectada (teste na Task 4).
3. `markReceived` com o banco recusando (FK inexistente, conexão caída) → resolve sem lançar; listener assíncrono não gera rejeição não tratada (testes nas Tasks 1 e 2).
4. Rajada de vendas da mesma empresa ao mesmo tempo (ingestão roda com concorrência 100) → uma linha só, nenhum erro de conflito (teste de integração na Task 1).
5. Data de outro ano e virada de fuso (UTC já no dia seguinte, São Paulo ainda no anterior) → formato e dia corretos no fuso do navegador (teste na Task 5).

---

### Task 1: Tabela e gravação da chegada

**Files:**
- Modify: `apps/api-lavperform/prisma/schema.prisma` (model novo + back-relations em `Company` e `Partner`)
- Create: `apps/api-lavperform/prisma/migrations/20261202180000_company_data_freshness/migration.sql`
- Create: `apps/api-lavperform/src/data-freshness/data-freshness.service.ts`
- Create: `apps/api-lavperform/src/data-freshness/data-freshness.module.ts`
- Test: `apps/api-lavperform/test/unit/data-freshness/data-freshness.service.spec.ts`
- Test: `apps/api-lavperform/test/integration/data-freshness/data-freshness.integration.spec.ts`
- Also: commit do spec e deste plano

**Interfaces:**
- Produces:
  - `DataFreshnessService.markReceived(companyId: string, partnerId: string | null): Promise<void>` — nunca lança.
  - `DataFreshnessModule` (providers: `DataFreshnessService`; exports: `DataFreshnessService`).
  - Model Prisma `CompanyDataFreshness` → `prisma.companyDataFreshness`, relação `lastPartner`.

- [ ] **Step 1: Criar a branch**

```bash
git switch main && git pull && git switch -c feat/selo-dados-atualizados
```

- [ ] **Step 2: Model e migration**

```prisma
/// Hora em que a última informação (venda nova ou cliente da SWL) chegou. Uma linha por empresa.
model CompanyDataFreshness {
  companyId      String   @id
  company        Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  lastReceivedAt DateTime
  lastPartnerId  String?
  lastPartner    Partner? @relation(fields: [lastPartnerId], references: [id], onDelete: SetNull)
  updatedAt      DateTime @updatedAt

  @@map("company_data_freshness")
}
```

Back-relations: `Company.dataFreshness CompanyDataFreshness?` e `Partner.dataFreshness CompanyDataFreshness[]`.

```sql
-- Hora em que a última informação chegou, uma linha por empresa.
CREATE TABLE "company_data_freshness" (
    "companyId" TEXT NOT NULL,
    "lastReceivedAt" TIMESTAMP(3) NOT NULL,
    "lastPartnerId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_data_freshness_pkey" PRIMARY KEY ("companyId")
);

ALTER TABLE "company_data_freshness" ADD CONSTRAINT "company_data_freshness_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "company_data_freshness" ADD CONSTRAINT "company_data_freshness_lastPartnerId_fkey" FOREIGN KEY ("lastPartnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

Run: `npx prisma generate`
Expected: termina sem erro.

- [ ] **Step 3: Teste unitário que falha**

`test/unit/data-freshness/data-freshness.service.spec.ts`, com `prisma = { $executeRaw: jest.fn() }` e `new DataFreshnessService(prisma as any)`:

```ts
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
```

Run: `npx jest test/unit/data-freshness/data-freshness.service.spec.ts`
Expected: FAIL (módulo não existe).

- [ ] **Step 4: Implementar `markReceived` em `src/data-freshness/data-freshness.service.ts`**

`@Injectable()`, recebe `PrismaService` (módulo global). Erro: `this.logger.warn(...)` e retorna. O upsert:

```ts
await this.prisma.$executeRaw`
  INSERT INTO "company_data_freshness" ("companyId", "lastReceivedAt", "lastPartnerId", "updatedAt")
  VALUES (${companyId}, now(), ${partnerId}, now())
  ON CONFLICT ("companyId") DO UPDATE
  SET "lastReceivedAt" = now(), "lastPartnerId" = EXCLUDED."lastPartnerId", "updatedAt" = now()
  WHERE "company_data_freshness"."lastReceivedAt" < now() - interval '1 minute'
`;
```

Criar `DataFreshnessModule` com o service em providers e exports.

- [ ] **Step 5: Rodar o unitário**

Run: `npx jest test/unit/data-freshness/data-freshness.service.spec.ts`
Expected: PASS.

- [ ] **Step 6: Teste de integração do upsert (precisa de Docker)**

`test/integration/data-freshness/data-freshness.integration.spec.ts`, no padrão de `test/integration/dashboard/dashboard.integration.spec.ts` (`PrismaClient` com `PrismaPg`, `AuthHelper.createAuthenticatedUser()` para ter `company`, `DatabaseCleaner.cleanAll()` no `afterEach`). Service: `new DataFreshnessService(prisma as any)`. Parceiros: `prisma.partner.create({ data: { name: 'VM Lav', partnerSlug: 'VMLAV_TEST' } })` e outro `'Cicclo'`.

```ts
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
  await Promise.all(Array.from({ length: 20 }, () => service.markReceived(companyId, vmLav.id)));
  expect(await prisma.companyDataFreshness.count({ where: { companyId } })).toBe(1);
});
```

Run: `npm run test:integration -- data-freshness`
Expected: PASS. Sem Docker, registrar no relatório que este passo não rodou.

- [ ] **Step 7: Commit**

```bash
git add apps/api-lavperform/prisma apps/api-lavperform/src/data-freshness apps/api-lavperform/test/unit/data-freshness apps/api-lavperform/test/integration/data-freshness docs/superpowers/specs/2026-12-02-ultima-atualizacao-dados-design.md docs/superpowers/plans/2026-12-02-ultima-atualizacao-dados.md
git commit -m "feat: grava a hora da última informação recebida por empresa"
```

---

### Task 2: Venda nova grava a chegada

**Files:**
- Modify: `apps/api-lavperform/src/orders/application/order.service.ts:20-34` (payload do evento)
- Create: `apps/api-lavperform/src/data-freshness/listeners/order-created-freshness.listener.ts`
- Modify: `apps/api-lavperform/src/data-freshness/data-freshness.module.ts` (listener em providers)
- Modify: `apps/api-lavperform/src/app.module.ts` (importar `DataFreshnessModule`)
- Test: `apps/api-lavperform/test/unit/orders/order.service.spec.ts`
- Test: `apps/api-lavperform/test/unit/data-freshness/order-created-freshness.listener.spec.ts`

**Interfaces:**
- Consumes: `DataFreshnessService.markReceived` (Task 1).
- Produces: evento `order.created` com payload `{ orderId: string; customerId: string | null; companyId: string; partnerId: string | null }`. `partnerId` vem de `orderData.partnerId ?? null` (o domínio `Order` devolvido pelo repositório não carrega `partnerId`). Listeners atuais (RFV, atribuição) não mudam.

- [ ] **Step 1: Testes que falham**

Em `order.service.spec.ts`, dentro de `describe('create')`:

```ts
it('emite order.created com o partnerId da venda', async () => {
  mockOrderRepository.createWithRelations.mockResolvedValue({ id: 'o1', customerId: 'c1', companyId: 'co1' });
  await service.create({ companyId: 'co1', partnerId: 'p1' } as CreateOrderDto);
  expect(mockEventEmitter.emit).toHaveBeenCalledWith('order.created', { orderId: 'o1', customerId: 'c1', companyId: 'co1', partnerId: 'p1' });
});

it('emite partnerId nulo quando a venda não tem parceiro', async () => {
  mockOrderRepository.createWithRelations.mockResolvedValue({ id: 'o2', customerId: null, companyId: 'co1' });
  await service.create({ companyId: 'co1' } as CreateOrderDto);
  expect(mockEventEmitter.emit).toHaveBeenCalledWith('order.created', expect.objectContaining({ partnerId: null }));
});
```

No spec novo do listener, com `freshness = { markReceived: jest.fn().mockResolvedValue(undefined) }`:

```ts
it('grava a chegada com empresa e parceiro', async () => {
  await listener.handle({ companyId: 'co1', partnerId: 'p1' });
  expect(freshness.markReceived).toHaveBeenCalledWith('co1', 'p1');
});

it('sem partnerId grava como API aberta (null)', async () => {
  await listener.handle({ companyId: 'co1' });
  expect(freshness.markReceived).toHaveBeenCalledWith('co1', null);
});

it('não rejeita mesmo se markReceived rejeitar', async () => {
  freshness.markReceived.mockRejectedValue(new Error('boom'));
  await expect(listener.handle({ companyId: 'co1', partnerId: null })).resolves.toBeUndefined();
});
```

Run: `npx jest test/unit/orders/order.service.spec.ts test/unit/data-freshness`
Expected: FAIL nos novos.

- [ ] **Step 2: Implementar**

- `OrderService.create`: acrescentar `partnerId: orderData.partnerId ?? null` no `emit`.
- `OrderCreatedFreshnessListener.handle(payload: { companyId: string; partnerId?: string | null }): Promise<void>` com `@OnEvent('order.created')`, chama `markReceived(payload.companyId, payload.partnerId ?? null)` dentro de try/catch com log (padrão de `src/rfv-engine/listeners/order-created.listener.ts`).
- Registrar o listener em `DataFreshnessModule` e importar `DataFreshnessModule` em `AppModule` (é onde rodam os workers que criam vendas).

- [ ] **Step 3: Rodar**

Run: `npx jest test/unit/orders test/unit/data-freshness`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api-lavperform/src/orders/application/order.service.ts apps/api-lavperform/src/data-freshness apps/api-lavperform/src/app.module.ts apps/api-lavperform/test/unit/orders/order.service.spec.ts apps/api-lavperform/test/unit/data-freshness
git commit -m "feat: marca a chegada de dados a cada venda nova"
```

---

### Task 3: Cliente da SWL grava a chegada

**Files:**
- Modify: `apps/api-lavperform/src/integrations/swl/application/swl-sales.service.ts` (construtor, `syncCompany`, `runSync`, `processCustomer`)
- Modify: `apps/api-lavperform/src/integrations/swl/swl.module.ts` (importar `DataFreshnessModule`)
- Test: `apps/api-lavperform/test/unit/integrations/swl/swl-sales.service.spec.ts`

**Interfaces:**
- Consumes: `DataFreshnessService.markReceived` (Task 1).
- Produces: nada novo para outras tasks.

Mudanças de assinatura (privadas):
- Construtor: `private readonly dataFreshness: DataFreshnessService` entra antes de `@Optional() private readonly redis?: RedisService` (o opcional continua por último).
- `runSync(companyId, token, partnerId: string | null, requestedMode, range?)`: `syncCompany` passa `integration.partnerId ?? null`.
- `processCustomer(...)`: `Promise<boolean>`; `true` quando `resolveForSale` devolveu cliente.
- Depois do laço de clientes (antes de `advanceWatermark` de clientes): se algum `processCustomer` devolveu `true`, `await this.dataFreshness.markReceived(companyId, partnerId)` uma vez.

- [ ] **Step 1: Ajustar o helper e escrever testes que falham**

No helper de construção do spec (linha ~108), criar `dataFreshness = { markReceived: jest.fn().mockResolvedValue(undefined) }`, passar antes de `redis` e devolver no objeto de retorno. Em `describe('syncCompany')`, seguindo os mocks do teste existente `'grava cliente e vínculo para cada cliente da lista'`:

```ts
it('marca a chegada uma vez quando a lista traz cliente gravado', async () => {
  // 2 clientes, resolveForSale devolve cliente nos dois
  await service.syncCompany('company-1', 'incremental');
  expect(dataFreshness.markReceived).toHaveBeenCalledTimes(1);
  expect(dataFreshness.markReceived).toHaveBeenCalledWith('company-1', SWL_PARTNER_ID);
});

it('não marca quando a lista de clientes vem vazia', async () => {
  await service.syncCompany('company-1', 'incremental');
  expect(dataFreshness.markReceived).not.toHaveBeenCalled();
});

it('não marca quando nenhum cliente da lista foi gravado', async () => {
  // resolveForSale devolve null para todos (sem telefone e sem documento)
  await service.syncCompany('company-1', 'incremental');
  expect(dataFreshness.markReceived).not.toHaveBeenCalled();
});
```

`SWL_PARTNER_ID` é o `partnerId` que o mock de `repository.findByCompanyAndPartner` devolve no spec.

Run: `npx jest test/unit/integrations/swl/swl-sales.service.spec.ts`
Expected: FAIL nos três novos; os existentes continuam passando.

- [ ] **Step 2: Implementar as mudanças de assinatura acima e importar `DataFreshnessModule` em `SwlModule`**

- [ ] **Step 3: Rodar a pasta da SWL**

Run: `npx jest test/unit/integrations/swl`
Expected: PASS em todos.

- [ ] **Step 4: Commit**

```bash
git add apps/api-lavperform/src/integrations/swl apps/api-lavperform/test/unit/integrations/swl
git commit -m "feat: marca a chegada de dados quando a SWL traz clientes"
```

---

### Task 4: Rota de leitura

**Files:**
- Modify: `apps/api-lavperform/src/data-freshness/data-freshness.service.ts` (`getForCompany`)
- Modify: `apps/api-lavperform/src/dashboard/dashboard.controller.ts` (rota nova)
- Modify: `apps/api-lavperform/src/dashboard/dashboard.module.ts` (importar `DataFreshnessModule`)
- Test: `apps/api-lavperform/test/unit/data-freshness/data-freshness.service.spec.ts`
- Test: `apps/api-lavperform/test/integration/data-freshness/data-freshness.integration.spec.ts`

**Interfaces:**
- Consumes: `DataFreshnessModule` (Task 1).
- Produces (usado pela Task 5):

```ts
export const OPEN_API_SOURCE_NAME = 'API aberta';
export interface DataFreshnessResponse {
  lastReceivedAt: string | null; // ISO
  lastSourceName: string | null;
  connectedSources: string[];
}
getForCompany(companyId: string, now?: Date): Promise<DataFreshnessResponse>
```

Rota: `GET /dashboard/data-freshness/:companyId`, no `DashboardController` (mesmo `AuthGuard('jwt')`), chama `DataFreshnessService.getForCompany` direto.

Regras de `getForCompany`:
- `lastReceivedAt`/`lastSourceName` de `companyDataFreshness.findUnique` com `lastPartner.name`. Linha existe e `lastPartner` nulo → `'API aberta'`. Sem linha → os dois `null`.
- `connectedSources`: nomes distintos de `digitalMenuIntegration.findMany({ where: { companyId, active: true, partnerId: { not: null } } })` com `partner.name`, ordenados com `localeCompare(…, 'pt-BR')`; depois `'API aberta'` no fim se `publicApiKey.count({ where: { companyId, status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }) > 0`.

- [ ] **Step 1: Unitários que falham** (mock de `prisma.companyDataFreshness.findUnique`, `prisma.digitalMenuIntegration.findMany`, `prisma.publicApiKey.count`)

```ts
it('com registro devolve hora em ISO e nome do parceiro', async () => {
  // findUnique → { lastReceivedAt: new Date('2026-12-02T17:32:00Z'), lastPartner: { name: 'VM Lav' } }
  // findMany → [{ partner: { name: 'VM Lav' } }]; count → 0
  expect(await service.getForCompany('co1')).toEqual({
    lastReceivedAt: '2026-12-02T17:32:00.000Z', lastSourceName: 'VM Lav', connectedSources: ['VM Lav'],
  });
});

it('registro sem parceiro vira API aberta', async () => {
  // findUnique → { lastReceivedAt: …, lastPartner: null }; count → 1
  const r = await service.getForCompany('co1');
  expect(r.lastSourceName).toBe('API aberta');
  expect(r.connectedSources).toEqual(['API aberta']);
});

it('sem registro devolve nulos e as conectadas', async () => {
  // findUnique → null; findMany → [{ partner: { name: 'Cicclo' } }]; count → 0
  expect(await service.getForCompany('co1')).toEqual({ lastReceivedAt: null, lastSourceName: null, connectedSources: ['Cicclo'] });
});

it('repete o nome do parceiro só uma vez', async () => {
  // findMany → [{ partner: { name: 'VM Lav' } }, { partner: { name: 'VM Lav' } }]
  expect((await service.getForCompany('co1')).connectedSources).toEqual(['VM Lav']);
});

it('conta só chave ACTIVE sem validade ou ainda válida', async () => {
  const now = new Date('2026-12-02T12:00:00Z');
  await service.getForCompany('co1', now);
  expect(prisma.publicApiKey.count).toHaveBeenCalledWith({
    where: { companyId: 'co1', status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
  });
});
```

Run: `npx jest test/unit/data-freshness`
Expected: FAIL nos novos.

- [ ] **Step 2: Implementar `getForCompany`, a rota e o import em `DashboardModule`**

- [ ] **Step 3: Rodar os unitários**

Run: `npx jest test/unit/data-freshness test/unit/dashboard`
Expected: PASS.

- [ ] **Step 4: Integração da rota** (no mesmo arquivo da Task 1; app via `TestApp`, token de `createAuthenticatedUser()`)

```ts
it('GET sem nada conectado devolve tudo vazio', async () => {
  const res = await request(app.getHttpServer()).get(`/dashboard/data-freshness/${companyId}`).set('Authorization', `Bearer ${authToken}`);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ lastReceivedAt: null, lastSourceName: null, connectedSources: [] });
});

it('GET com integração ativa e sem chegada lista a conectada', async () => {
  await prisma.digitalMenuIntegration.create({ data: { companyId, partnerId: vmLav.id, active: true } });
  const res = await request(app.getHttpServer()).get(`/dashboard/data-freshness/${companyId}`).set('Authorization', `Bearer ${authToken}`);
  expect(res.body).toEqual({ lastReceivedAt: null, lastSourceName: null, connectedSources: ['VM Lav'] });
});

it('GET sem token devolve 401', async () => {
  const res = await request(app.getHttpServer()).get(`/dashboard/data-freshness/${companyId}`);
  expect(res.status).toBe(401);
});
```

Run: `npm run test:integration -- data-freshness`
Expected: PASS (ou registrar que não rodou sem Docker).

- [ ] **Step 5: Commit**

```bash
git add apps/api-lavperform/src/data-freshness apps/api-lavperform/src/dashboard apps/api-lavperform/test/unit/data-freshness apps/api-lavperform/test/integration/data-freshness
git commit -m "feat: expõe a última atualização de dados no dashboard"
```

---

### Task 5: Dados e texto do selo no front

**Files:**
- Modify: `apps/lavperform-app/src/types/dashboard.types.ts`
- Modify: `apps/lavperform-app/src/services/dashboard.service.ts`
- Modify: `apps/lavperform-app/src/lib/react-query.ts` (`queryKeys.dashboard`)
- Modify: `apps/lavperform-app/src/hooks/queries/useDashboard.ts`
- Create: `apps/lavperform-app/src/utils/dashboard/dataFreshness.ts`
- Test: `apps/lavperform-app/src/utils/dashboard/dataFreshness.test.ts`

**Interfaces:**
- Consumes: resposta da rota da Task 4.
- Produces (usado pela Task 6):
  - `type DashDataFreshnessProps = { lastReceivedAt: string | null; lastSourceName: string | null; connectedSources: string[] }`
  - `dashboardService.getDataFreshness(companyId: string)` → `GET /dashboard/data-freshness/${companyId}`
  - `queryKeys.dashboard.dataFreshness(companyId: string)` → `['dashboard', 'data-freshness', companyId]`
  - `useDashboardDataFreshness(companyId: string | undefined)`: mesmo formato de `useDashboardCustomers`, com `staleTime: 60_000` e `refetchInterval: 60_000` (o selo anda enquanto a home está aberta).
  - `formatDataFreshnessDate(iso: string, now?: Date, timeZone?: string): string`
  - `getDataFreshnessLabel(data: DashDataFreshnessProps | undefined, now?: Date, timeZone?: string): string | null`

- [ ] **Step 1: Testes que falham** (`timeZone = 'America/Sao_Paulo'` em todos, para não depender da máquina)

```ts
const tz = 'America/Sao_Paulo'
const now = new Date('2026-12-02T18:00:00Z')

it('formata dia, mês e hora no fuso informado', () => {
  expect(formatDataFreshnessDate('2026-12-02T17:32:00Z', now, tz)).toBe('02/12 às 14:32')
})
it('usa o dia do fuso, não o de UTC', () => {
  expect(formatDataFreshnessDate('2026-12-02T01:05:00Z', now, tz)).toBe('01/12 às 22:05')
})
it('mostra o ano quando não é o ano corrente', () => {
  expect(formatDataFreshnessDate('2025-12-28T12:05:00Z', now, tz)).toBe('28/12/2025 às 09:05')
})
it('rótulo com registro', () => {
  expect(getDataFreshnessLabel({ lastReceivedAt: '2026-12-02T17:32:00Z', lastSourceName: 'VM Lav', connectedSources: ['VM Lav'] }, now, tz))
    .toBe('Dados atualizados em 02/12 às 14:32 · VM Lav')
})
it('rótulo sem registro e com conectadas', () => {
  expect(getDataFreshnessLabel({ lastReceivedAt: null, lastSourceName: null, connectedSources: ['Cicclo', 'API aberta'] }, now, tz))
    .toBe('Aguardando os primeiros dados · Cicclo, API aberta')
})
it('sem registro e sem conectadas não tem rótulo', () => {
  expect(getDataFreshnessLabel({ lastReceivedAt: null, lastSourceName: null, connectedSources: [] }, now, tz)).toBeNull()
})
it('sem dados (carregando ou erro) não tem rótulo', () => {
  expect(getDataFreshnessLabel(undefined, now, tz)).toBeNull()
})
```

Run: `npx vitest run src/utils/dashboard/dataFreshness.test.ts`
Expected: FAIL (módulo não existe).

- [ ] **Step 2: Implementar util, tipo, service, query key e hook**

Formatação com `Intl.DateTimeFormat('pt-BR', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })` via `formatToParts`; o "ano corrente" é o ano de `now` no mesmo fuso.

- [ ] **Step 3: Rodar**

Run: `npx vitest run src/utils/dashboard/dataFreshness.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/lavperform-app/src/types/dashboard.types.ts apps/lavperform-app/src/services/dashboard.service.ts apps/lavperform-app/src/lib/react-query.ts apps/lavperform-app/src/hooks/queries/useDashboard.ts apps/lavperform-app/src/utils/dashboard/dataFreshness.ts apps/lavperform-app/src/utils/dashboard/dataFreshness.test.ts
git commit -m "feat: busca e formata a última atualização de dados no front"
```

---

### Task 6: Selo na home

**Files:**
- Create: `apps/lavperform-app/src/components/features/dashboard/DashboardDataFreshness/DashboardDataFreshness.tsx`
- Test: `apps/lavperform-app/src/components/features/dashboard/DashboardDataFreshness/DashboardDataFreshness.test.tsx`
- Modify: `apps/lavperform-app/src/components/features/dashboard/index.ts` (export)
- Modify: `apps/lavperform-app/src/pages/dashboard/DashboardPage/index.tsx:23-37` (cabeçalho de "Resumo do dia")

**Interfaces:**
- Consumes: `useDashboardDataFreshness`, `getDataFreshnessLabel` (Task 5); `useAuth().selectedCompany?.id`.
- Produces: `DashboardDataFreshness` (sem props).

Comportamento: `label = getDataFreshnessLabel(data)`; `null` → não renderiza nada. Com texto: `HStack` com ícone `LuClock` (`react-icons/lu`, `aria-hidden`) e `Text` `fontSize="sm"` `color="fg.muted"`.

Na home, o `Stack` de título + subtítulo de "Resumo do dia" vai para um `Stack direction={{ base: 'column', md: 'row' }} justify="space-between" align={{ base: 'flex-start', md: 'center' }} gap={2}` com `<DashboardDataFreshness />` à direita.

- [ ] **Step 1: Teste que falha** (mocks no padrão de `DashboardOpsMetrics.test.tsx`: `vi.mock('@/context/AuthContext')`, `vi.mock('@/hooks/queries', () => ({ useDashboardDataFreshness: () => hookState }))`, render dentro de `<Provider>`)

```tsx
it('mostra o selo com hora e origem', () => {
  hookState = { data: { lastReceivedAt: new Date().toISOString(), lastSourceName: 'VM Lav', connectedSources: ['VM Lav'] } }
  renderSelo()
  expect(screen.getByText(/^Dados atualizados em .* · VM Lav$/)).toBeInTheDocument()
})
it('mostra aguardando quando há conectada e nenhum dado', () => {
  hookState = { data: { lastReceivedAt: null, lastSourceName: null, connectedSources: ['VM Lav'] } }
  renderSelo()
  expect(screen.getByText('Aguardando os primeiros dados · VM Lav')).toBeInTheDocument()
})
it('não renderiza nada sem conectadas e sem dado', () => {
  hookState = { data: { lastReceivedAt: null, lastSourceName: null, connectedSources: [] } }
  const { container } = renderSelo()
  expect(container).toBeEmptyDOMElement()
})
it('não renderiza nada carregando ou com erro', () => {
  hookState = { data: undefined, isError: true }
  const { container } = renderSelo()
  expect(container).toBeEmptyDOMElement()
})
```

Se o `Provider` do Chakra injetar nós no `container`, trocar `toBeEmptyDOMElement` por `expect(screen.queryByText(/Dados atualizados|Aguardando/)).toBeNull()`.

Run: `npx vitest run src/components/features/dashboard/DashboardDataFreshness`
Expected: FAIL.

- [ ] **Step 2: Implementar o componente, exportar no `index.ts` e posicionar na home**

- [ ] **Step 3: Rodar testes, lint e build do front**

Run: `npx vitest run && npx eslint src/components/features/dashboard/DashboardDataFreshness src/pages/dashboard/DashboardPage src/utils/dashboard && npm run build`
Expected: tudo verde.

- [ ] **Step 4: Conferir na tela**

Subir API e app locais; abrir `/` com uma empresa que tenha integração ativa. Conferir o selo à direita de "Resumo do dia" no desktop e abaixo do subtítulo no celular (largura 375 px). Registrar print ou descrição no relatório.

- [ ] **Step 5: Commit**

```bash
git add apps/lavperform-app/src/components/features/dashboard apps/lavperform-app/src/pages/dashboard/DashboardPage/index.tsx
git commit -m "feat: mostra na home quando os dados foram atualizados"
```

---

### Fechamento

- [ ] Backend: `cd apps/api-lavperform && npx jest && npm run build` → verde.
- [ ] Integração (com Docker): `npm run test:integration -- data-freshness` → verde.
- [ ] Front: `cd apps/lavperform-app && npx vitest run && npm run build` → verde.
