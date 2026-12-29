# Google Meu Negócio no LavPerform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Colocar no LavPerform a área Google Meu Negócio abaixo de Tráfego, com o app falando só com a API do LavPerform e a API do Food-CRM como única dona do Google.

**Architecture:** A API do LavPerform é ponte autenticada por loja. Ela guarda `CompanyGoogleBusiness` (tenant + chave criptografada + seleção) e chama `GMB_API_URL` com `X-Api-Key`. A API Food-CRM ganha criação interna de tenant e `returnUrl` no OAuth. O app ganha quatro telas no layout atual.

**Tech Stack:** NestJS, Prisma/PostgreSQL, Jest (api-lavperform), Vitest (app e API Food-CRM), Vite/React/Chakra, pnpm no repositório `google-my-business`.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-29-google-meu-negocio-design.md`
- API do Google: só `Food-CRM/google-my-business`
- Quem o app chama: só a API do LavPerform
- Quem guarda a `X-Api-Key`: API do LavPerform, criptografada por loja
- Tenant: um por loja (`companyId`)
- Quando o tenant nasce: no clique em **Conectar conta Google**
- Quem vê o menu: qualquer usuário logado da loja
- Menu: item **Google Meu Negócio** abaixo de Tráfego, com submenu
- Rotas: `/google-meu-negocio`, `/google-meu-negocio/relatorios`, `/google-meu-negocio/avaliacoes`, `/google-meu-negocio/posts`
- URL da API Google em produção: `GMB_API_URL` no hostname interno do serviço; a web publicada já usa `http://gmb_api:3000`
- URL da API Google em desenvolvimento: `GMB_API_URL=http://localhost:3000`
- Callback OAuth do Google: URL pública da API do Food-CRM
- Retorno depois do OAuth: App LavPerform em `/google-meu-negocio`
- Tela antiga `/social/google`: continua no código, oculta com Redes Sociais
- Fora de escopo: Reabrir Redes Sociais; publicar pelo gerador social; card Google em Integrações; iframe da web de exemplo; chave no navegador; tenant compartilhado entre lojas
- Não commitar a menos que o usuário peça
- Repositório Food-CRM: clonar `https://github.com/Food-CRM/google-my-business` ao lado de `lavperform` se ainda não existir. Neste plano o caminho é `../google-my-business` a partir da raiz do LavPerform

## File Structure

**`google-my-business`**
- `libs/database/prisma/schema.prisma` — `Tenant.externalId` único
- `libs/database/prisma/migrations/20261229150000_tenant_external_id/migration.sql`
- `apps/api/src/internal/internal-tenants.service.ts` — cria ou reaproveita tenant
- `apps/api/src/internal/internal-tenants.controller.ts` — `POST /v1/internal/tenants`
- `apps/api/src/internal/service-key.guard.ts` — confere `X-Service-Key`
- `apps/api/src/internal/internal.module.ts`
- `apps/api/src/google/oauth-return-url.ts` — valida `returnUrl`
- `apps/api/src/google/google.service.ts` — grava `returnUrl` no state
- `apps/api/src/google/google.controller.ts` — lê `returnUrl` e redireciona
- `.env.example` — `GMB_SERVICE_KEY`, `OAUTH_RETURN_URLS`

**`apps/api-lavperform`**
- `prisma/schema.prisma` — `CompanyGoogleBusiness`
- `prisma/migrations/20261229151000_company_google_business/migration.sql`
- `src/google-meu-negocio/gmb-api.client.ts` — HTTP para a API Food-CRM
- `src/google-meu-negocio/google-meu-negocio.service.ts` — ponte
- `src/google-meu-negocio/google-meu-negocio.controller.ts` — rotas da loja
- `src/google-meu-negocio/company-access.guard.ts` — `UserCompany`
- `src/google-meu-negocio/google-meu-negocio.module.ts`
- `src/google-meu-negocio/dto/*.ts`
- `src/app.module.ts` — importa o módulo
- `.env.example` — `GMB_API_URL`, `GMB_SERVICE_KEY`
- `test/unit/google-meu-negocio/*.spec.ts`

**`apps/lavperform-app`**
- `src/utils/constants/appMenuLinks.ts` — item de menu
- `src/components/layout/AppLayout/MorePage.tsx` — item em Mais
- `src/components/layout/AppLayout/phoneTitle.ts`
- `src/routes/private.routes.tsx`
- `src/services/googleMeuNegocio.service.ts`
- `src/hooks/queries/useGoogleMeuNegocio.ts`
- `src/pages/google-business/GoogleConnectionPage/index.tsx`
- `src/pages/google-business/GoogleReportsPage/index.tsx`
- `src/pages/google-business/GoogleReviewsPage/index.tsx`
- `src/pages/google-business/GooglePostsPage/index.tsx`
- testes ao lado de menu, rotas e páginas

---

### Task 1: Tenant interno na API Food-CRM

**Repos:** `../google-my-business`

**Files:**
- Modify: `libs/database/prisma/schema.prisma`
- Create: `libs/database/prisma/migrations/20261229150000_tenant_external_id/migration.sql`
- Create: `apps/api/src/internal/service-key.guard.ts`
- Create: `apps/api/src/internal/internal-tenants.service.ts`
- Create: `apps/api/src/internal/internal-tenants.controller.ts`
- Create: `apps/api/src/internal/internal.module.ts`
- Create: `apps/api/src/internal/internal-tenants.service.spec.ts`
- Create: `apps/api/src/internal/service-key.guard.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Modify: `.env.example`

**Interfaces:**
- Consumes: `AuthService` ainda não; usa Prisma, `PasswordHasher`, `sha256`, `randomBytes`
- Produces: `InternalTenantsService.upsertByExternalId(externalId: string, name: string): Promise<{ tenantId: string; apiKey: string }>`
- Produces: `POST /v1/internal/tenants` body `{ externalId: string; name: string }` → `{ tenantId, apiKey }`
- Header obrigatório: `X-Service-Key` igual a `GMB_SERVICE_KEY`

- [ ] **Step 1: Write the failing tests**

`apps/api/src/internal/service-key.guard.spec.ts`:

```ts
import { UnauthorizedException } from '@nestjs/common';
import { ServiceKeyGuard } from './service-key.guard.js';

describe('ServiceKeyGuard', () => {
  const config = { get: vi.fn() };
  const guard = new ServiceKeyGuard(config as never);

  function context(header?: string) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ header: (name: string) => (name === 'x-service-key' ? header : undefined) }),
      }),
    };
  }

  it('rejects a missing or wrong key', () => {
    config.get.mockReturnValue('secret-service');
    expect(() => guard.canActivate(context() as never)).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(context('nope') as never)).toThrow(UnauthorizedException);
  });

  it('accepts the configured key', () => {
    config.get.mockReturnValue('secret-service');
    expect(guard.canActivate(context('secret-service') as never)).toBe(true);
  });
});
```

`apps/api/src/internal/internal-tenants.service.spec.ts`:

```ts
import { InternalTenantsService } from './internal-tenants.service.js';

describe('InternalTenantsService', () => {
  const prisma = {
    client: {
      tenant: { findUnique: vi.fn() },
      $transaction: vi.fn(),
      apiKey: { deleteMany: vi.fn(), create: vi.fn() },
      user: { findFirst: vi.fn() },
    },
  };
  const passwordHasher = { hash: vi.fn(async (value: string) => `hash:${value}`) };
  const service = new InternalTenantsService(prisma as never, passwordHasher as never);

  beforeEach(() => vi.clearAllMocks());

  it('creates tenant, technical user and api key', async () => {
    prisma.client.tenant.findUnique.mockResolvedValue(null);
    prisma.client.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({
        tenant: { create: vi.fn(async () => ({ id: 't1' })) },
        user: { create: vi.fn(async () => ({ id: 'u1', tenantId: 't1' })) },
        apiKey: { create: vi.fn() },
      }),
    );

    const result = await service.upsertByExternalId('company-1', 'Loja 1');
    expect(result.tenantId).toBe('t1');
    expect(result.apiKey).toMatch(/^gmb_/);
  });

  it('reuses the tenant and rotates the api key', async () => {
    prisma.client.tenant.findUnique.mockResolvedValue({ id: 't1' });
    prisma.client.user.findFirst.mockResolvedValue({ id: 'u1', tenantId: 't1' });
    prisma.client.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({
        apiKey: { deleteMany: vi.fn(), create: vi.fn() },
      }),
    );

    const result = await service.upsertByExternalId('company-1', 'Loja 1');
    expect(result.tenantId).toBe('t1');
    expect(result.apiKey).toMatch(/^gmb_/);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @gmb/api test src/internal/service-key.guard.spec.ts src/internal/internal-tenants.service.spec.ts`

Expected: FAIL with cannot find module `./service-key.guard.js` / `./internal-tenants.service.js`

- [ ] **Step 3: Schema, migration and implementation**

Em `libs/database/prisma/schema.prisma`, no model `Tenant`:

```prisma
model Tenant {
  id           String             @id @default(cuid())
  name         String
  externalId   String?            @unique
  createdAt    DateTime           @default(now())
  users        User[]
  apiKeys      ApiKey[]
  connections  GoogleConnection[]
  locations    BusinessLocation[]
  adsCustomers AdsCustomer[]
  reviews      ReviewCache[]
  posts        LocalPostRecord[]
}
```

`libs/database/prisma/migrations/20261229150000_tenant_external_id/migration.sql`:

```sql
ALTER TABLE "Tenant" ADD COLUMN "externalId" TEXT;
CREATE UNIQUE INDEX "Tenant_externalId_key" ON "Tenant"("externalId");
```

`apps/api/src/internal/service-key.guard.ts`:

```ts
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ServiceKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('GMB_SERVICE_KEY');
    const received = context.switchToHttp().getRequest().header('x-service-key');
    if (!expected || !received || received !== expected) {
      throw new UnauthorizedException('Service key inválida');
    }
    return true;
  }
}
```

`apps/api/src/internal/internal-tenants.service.ts`:

```ts
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { randomBytes } from 'node:crypto';
import { sha256 } from '@gmb/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class InternalTenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async upsertByExternalId(externalId: string, name: string) {
    const existing = await this.prisma.client.tenant.findUnique({ where: { externalId } });
    if (!existing) {
      return this.createTenant(externalId, name);
    }
    const user = await this.prisma.client.user.findFirst({ where: { tenantId: existing.id } });
    if (!user) {
      return this.createTenant(externalId, name);
    }
    const apiKey = `gmb_${randomBytes(18).toString('base64url')}`;
    await this.prisma.client.$transaction(async (tx) => {
      await tx.apiKey.deleteMany({ where: { tenantId: existing.id } });
      await tx.apiKey.create({
        data: {
          id: randomBytes(8).toString('hex'),
          tenantId: existing.id,
          userId: user.id,
          hash: sha256(apiKey),
        },
      });
    });
    return { tenantId: existing.id, apiKey };
  }

  private async createTenant(externalId: string, name: string) {
    const passwordHash = await this.passwordHasher.hash(randomBytes(24).toString('base64url'));
    const apiKey = `gmb_${randomBytes(18).toString('base64url')}`;
    const tenant = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.tenant.create({ data: { name: name.trim() || externalId, externalId } });
      const user = await tx.user.create({
        data: {
          email: `lavperform+${externalId}@internal.gmb`,
          passwordHash,
          tenantId: created.id,
        },
      });
      await tx.apiKey.create({
        data: {
          id: randomBytes(8).toString('hex'),
          tenantId: created.id,
          userId: user.id,
          hash: sha256(apiKey),
        },
      });
      return created;
    });
    return { tenantId: tenant.id, apiKey };
  }
}
```

`apps/api/src/internal/internal-tenants.controller.ts`:

```ts
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { ServiceKeyGuard } from './service-key.guard.js';
import { InternalTenantsService } from './internal-tenants.service.js';

const bodySchema = z.strictObject({
  externalId: z.string().min(1),
  name: z.string().min(1),
});

@Public()
@UseGuards(ServiceKeyGuard)
@Controller('v1/internal/tenants')
export class InternalTenantsController {
  constructor(private readonly tenants: InternalTenantsService) {}

  @Post()
  create(@Body({ schema: bodySchema }) body: z.infer<typeof bodySchema>) {
    return this.tenants.upsertByExternalId(body.externalId, body.name);
  }
}
```

`apps/api/src/internal/internal.module.ts`:

```ts
import { Module } from '@nestjs/common';
import { InternalTenantsController } from './internal-tenants.controller.js';
import { InternalTenantsService } from './internal-tenants.service.js';
import { ServiceKeyGuard } from './service-key.guard.js';

@Module({
  controllers: [InternalTenantsController],
  providers: [InternalTenantsService, ServiceKeyGuard],
})
export class InternalModule {}
```

Importar `InternalModule` em `apps/api/src/app.module.ts`.

`.env.example`:

```
GMB_SERVICE_KEY="change-me-gmb-service-key"
OAUTH_RETURN_URLS="http://localhost:8080,https://app.lavperform.cloud"
```

Rodar `pnpm db:generate`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @gmb/api test src/internal/service-key.guard.spec.ts src/internal/internal-tenants.service.spec.ts`

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add libs/database/prisma apps/api/src/internal apps/api/src/app.module.ts .env.example
git commit -m "feat: cria tenant interno para o LavPerform"
```

---

### Task 2: Retorno do OAuth para o LavPerform

**Repos:** `../google-my-business`

**Files:**
- Create: `apps/api/src/google/oauth-return-url.ts`
- Create: `apps/api/src/google/oauth-return-url.spec.ts`
- Modify: `apps/api/src/google/google.service.ts`
- Modify: `apps/api/src/google/google.controller.ts`
- Modify: `apps/api/src/google/google.service.spec.ts`

**Interfaces:**
- Consumes: `signState` / `verifyState` já existentes
- Produces: `assertAllowedReturnUrl(returnUrl: string, allowedOrigins: string[]): string`
- Produces: `GoogleService.start(tenantId: string, returnUrl?: string): { url: string }`
- Produces: callback redireciona para `returnUrl?connected=1` ou `returnUrl?error=...`

- [ ] **Step 1: Write the failing tests**

`apps/api/src/google/oauth-return-url.spec.ts`:

```ts
import { BadRequestException } from '@nestjs/common';
import { assertAllowedReturnUrl } from './oauth-return-url.js';

describe('assertAllowedReturnUrl', () => {
  const allowed = ['http://localhost:8080', 'https://app.lavperform.cloud'];

  it('accepts a path on an allowed origin', () => {
    expect(assertAllowedReturnUrl('https://app.lavperform.cloud/google-meu-negocio', allowed)).toBe(
      'https://app.lavperform.cloud/google-meu-negocio',
    );
  });

  it('rejects another origin', () => {
    expect(() => assertAllowedReturnUrl('https://evil.example/google-meu-negocio', allowed)).toThrow(
      BadRequestException,
    );
  });
});
```

Atualizar `google.service.spec.ts` para esperar `service.start('t1')` ainda devolver a URL, e `service.start('t1', 'https://app.lavperform.cloud/google-meu-negocio')` também.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @gmb/api test src/google/oauth-return-url.spec.ts src/google/google.service.spec.ts`

Expected: FAIL with cannot find module `./oauth-return-url.js`

- [ ] **Step 3: Implement return URL**

`apps/api/src/google/oauth-return-url.ts`:

```ts
import { BadRequestException } from '@nestjs/common';

export function parseAllowedOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function assertAllowedReturnUrl(returnUrl: string, allowedOrigins: string[]): string {
  let parsed: URL;
  try {
    parsed = new URL(returnUrl);
  } catch {
    throw new BadRequestException('returnUrl inválida');
  }
  const origin = parsed.origin;
  if (!allowedOrigins.includes(origin)) {
    throw new BadRequestException('returnUrl não permitida');
  }
  return returnUrl;
}

export function appendOAuthResult(returnUrl: string, params: Record<string, string>): string {
  const url = new URL(returnUrl);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}
```

Em `GoogleService.start`:

```ts
start(tenantId: string, returnUrl?: string) {
  const payload: Record<string, string> = { tenantId };
  if (returnUrl) {
    payload.returnUrl = assertAllowedReturnUrl(
      returnUrl,
      parseAllowedOrigins(this.config.get<string>('OAUTH_RETURN_URLS')),
    );
  }
  const state = signState(payload, this.config.getOrThrow<string>('OAUTH_STATE_SECRET'));
  return { url: buildGoogleAuthUrl(this.tokens.oauthConfig(), state) };
}
```

`callback` passa a devolver também o `returnUrl` do state. Ajustar o mock de `verifyState` no spec para `{ tenantId: 't1' }`.

Em `GoogleController.start`:

```ts
@Post('oauth/start')
start(@CurrentUser() user: AuthUser, @Body() body: { returnUrl?: string } = {}) {
  return this.google.start(user.tenantId, body.returnUrl);
}
```

Importar `Body` de `@nestjs/common`.

Em `GoogleController.callback`, depois de sucesso ou erro:

```ts
const webOrigin = this.config.getOrThrow<string>('WEB_ORIGIN');
const fallback = `${webOrigin}/connections`;
const target = result.returnUrl || fallback;
if (error) {
  return res.redirect(appendOAuthResult(target, { error }));
}
return res.redirect(appendOAuthResult(target, { connected: '1' }));
```

`GoogleService.callback` deve devolver `{ connection, returnUrl?: string }` lendo `payload.returnUrl`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @gmb/api test src/google/oauth-return-url.spec.ts src/google/google.service.spec.ts`

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/api/src/google
git commit -m "feat: devolve o OAuth para o app do LavPerform"
```

---

### Task 3: Modelo CompanyGoogleBusiness no LavPerform

**Files:**
- Modify: `apps/api-lavperform/prisma/schema.prisma`
- Create: `apps/api-lavperform/prisma/migrations/20261229151000_company_google_business/migration.sql`
- Modify: `apps/api-lavperform/.env.example`

**Interfaces:**
- Produces: model `CompanyGoogleBusiness` com `companyId`, `gmbTenantId`, `encryptedApiKey`, `connectionId?`, `locationId?`, `adsCustomerId?`

- [ ] **Step 1: Add the model and relation**

Em `Company`:

```prisma
googleBusiness CompanyGoogleBusiness?
```

Novo model:

```prisma
model CompanyGoogleBusiness {
  companyId       String   @id
  company         Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  gmbTenantId     String
  encryptedApiKey String
  connectionId    String?
  locationId      String?
  adsCustomerId   String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@map("company_google_business")
}
```

- [ ] **Step 2: Write the migration**

```sql
CREATE TABLE "company_google_business" (
    "companyId" TEXT NOT NULL,
    "gmbTenantId" TEXT NOT NULL,
    "encryptedApiKey" TEXT NOT NULL,
    "connectionId" TEXT,
    "locationId" TEXT,
    "adsCustomerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_google_business_pkey" PRIMARY KEY ("companyId")
);

ALTER TABLE "company_google_business" ADD CONSTRAINT "company_google_business_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

- [ ] **Step 3: Env example**

Em `apps/api-lavperform/.env.example`:

```
# API Food-CRM de Google Meu Negócio. Produção: hostname interno, hoje http://gmb_api:3000
GMB_API_URL=
GMB_SERVICE_KEY=
```

- [ ] **Step 4: Generate Prisma client**

Run: `npx prisma generate` em `apps/api-lavperform`

Expected: client gerado sem erro. Aplicar a migration no banco local com `npx prisma migrate deploy` quando o Postgres local estiver no ar.

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/api-lavperform/prisma apps/api-lavperform/.env.example
git commit -m "feat: guarda o tenant Google por loja"
```

---

### Task 4: Cliente HTTP e ponte de conexão

**Files:**
- Create: `apps/api-lavperform/src/google-meu-negocio/gmb-api.client.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/company-access.guard.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/google-meu-negocio.service.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/google-meu-negocio.controller.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/google-meu-negocio.module.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/dto/google-meu-negocio.dto.ts`
- Create: `apps/api-lavperform/test/unit/google-meu-negocio/google-meu-negocio.service.spec.ts`
- Create: `apps/api-lavperform/test/unit/google-meu-negocio/company-access.guard.spec.ts`
- Modify: `apps/api-lavperform/src/app.module.ts`

**Interfaces:**
- Consumes: `TokenCipher` de `src/social-publishing/token-cipher.ts`, `PrismaService`, `GMB_API_URL`, `GMB_SERVICE_KEY`, `APP_PUBLIC_URL`
- Produces:
  - `GmbApiClient.request<T>(apiKey: string, method, path, body?): Promise<T>`
  - `GmbApiClient.createTenant(companyId: string, name: string): Promise<{ tenantId: string; apiKey: string }>`
  - `GoogleMeuNegocioService.status(userId, companyId)`
  - `GoogleMeuNegocioService.startOauth(userId, companyId)`
  - `GoogleMeuNegocioService.listConnections/disconnect/locations/adsCustomers/saveSelection`

`GET /google-meu-negocio/companies/:companyId/status` devolve:

```ts
{
  configured: boolean;
  connected: boolean;
  needsAttention: boolean;
  connections: Array<{ id: string; email: string; status: string }>;
  selection: { connectionId: string | null; locationId: string | null; adsCustomerId: string | null };
}
```

- [ ] **Step 1: Write the failing tests**

`test/unit/google-meu-negocio/company-access.guard.spec.ts`:

```ts
import { ForbiddenException } from '@nestjs/common';
import { CompanyAccessGuard } from 'src/google-meu-negocio/company-access.guard';

describe('CompanyAccessGuard', () => {
  const prisma = { userCompany: { findUnique: jest.fn() } };
  const guard = new CompanyAccessGuard(prisma as never);

  function ctx(userId?: string, companyId?: string) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId }, params: { companyId } }),
      }),
    };
  }

  it('rejects a user from another company', async () => {
    prisma.userCompany.findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx('u1', 'c1') as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a linked user', async () => {
    prisma.userCompany.findUnique.mockResolvedValue({ id: 'link' });
    await expect(guard.canActivate(ctx('u1', 'c1') as never)).resolves.toBe(true);
  });
});
```

`test/unit/google-meu-negocio/google-meu-negocio.service.spec.ts`:

```ts
import { ServiceUnavailableException } from '@nestjs/common';
import { GoogleMeuNegocioService } from 'src/google-meu-negocio/google-meu-negocio.service';

describe('GoogleMeuNegocioService', () => {
  const prisma = {
    userCompany: { findUnique: jest.fn() },
    company: { findUnique: jest.fn() },
    companyGoogleBusiness: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
  };
  const cipher = { encrypt: jest.fn((v: string) => `enc:${v}`), decrypt: jest.fn((v: string) => v.replace('enc:', '')) };
  const gmb = { createTenant: jest.fn(), request: jest.fn() };
  const config = { get: jest.fn() };
  const service = new GoogleMeuNegocioService(prisma as never, cipher as never, gmb as never, config as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.userCompany.findUnique.mockResolvedValue({ id: 'link' });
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
    prisma.companyGoogleBusiness.upsert.mockResolvedValue({});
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
    config.get.mockReturnValue('');
    await expect(service.status('u1', 'c1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test test/unit/google-meu-negocio/company-access.guard.spec.ts test/unit/google-meu-negocio/google-meu-negocio.service.spec.ts` em `apps/api-lavperform`

Expected: FAIL with cannot find module

- [ ] **Step 3: Implement client, guard, service, controller, module**

`apps/api-lavperform/src/google-meu-negocio/gmb-api.client.ts`:

```ts
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GmbApiClient {
  constructor(private readonly config: ConfigService) {}

  baseUrl(): string {
    const url = this.config.get<string>('GMB_API_URL')?.replace(/\/$/, '');
    if (!url) {
      throw new ServiceUnavailableException('Google Meu Negócio indisponível no momento');
    }
    return url;
  }

  async createTenant(externalId: string, name: string) {
    return this.send<{ tenantId: string; apiKey: string }>('POST', '/v1/internal/tenants', {
      headers: { 'X-Service-Key': this.config.get<string>('GMB_SERVICE_KEY') ?? '' },
      body: { externalId, name },
    });
  }

  request<T>(apiKey: string, method: string, path: string, body?: unknown) {
    return this.send<T>(method, path, {
      headers: { 'X-Api-Key': apiKey },
      body,
    });
  }

  private async send<T>(
    method: string,
    path: string,
    options: { headers: Record<string, string>; body?: unknown },
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
      const error = new Error(message || `Erro ${response.status}`) as Error & { status: number };
      error.status = response.status;
      throw error;
    }
    return data as T;
  }
}
```

`apps/api-lavperform/src/google-meu-negocio/company-access.guard.ts`:

```ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CompanyAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;
    const companyId = request.params?.companyId;
    if (!userId || !companyId) {
      throw new ForbiddenException('Usuário sem acesso a esta empresa');
    }
    const link = await this.prisma.userCompany.findUnique({
      where: { userId_companyId: { userId, companyId } },
      select: { id: true },
    });
    if (!link) {
      throw new ForbiddenException('Usuário sem acesso a esta empresa');
    }
    return true;
  }
}
```

Trechos obrigatórios de `GoogleMeuNegocioService`:

```ts
async status(userId: string, companyId: string) {
  this.gmb.baseUrl();
  const row = await this.prisma.companyGoogleBusiness.findUnique({ where: { companyId } });
  if (!row) {
    return {
      configured: true,
      connected: false,
      needsAttention: false,
      connections: [],
      selection: { connectionId: null, locationId: null, adsCustomerId: null },
    };
  }
  try {
    const connections = await this.gmb.request<Array<{ id: string; email: string; status: string }>>(
      this.cipher.decrypt(row.encryptedApiKey) as string,
      'GET',
      '/v1/google/connections',
    );
    return {
      configured: true,
      connected: connections.length > 0,
      needsAttention: connections.some((item) => item.status !== 'active'),
      connections,
      selection: {
        connectionId: row.connectionId,
        locationId: row.locationId,
        adsCustomerId: row.adsCustomerId,
      },
    };
  } catch (error) {
    const status = (error as { status?: number }).status;
    return {
      configured: true,
      connected: Boolean(row.connectionId),
      needsAttention: status === 403 || status === 401,
      connections: [],
      selection: {
        connectionId: row.connectionId,
        locationId: row.locationId,
        adsCustomerId: row.adsCustomerId,
      },
    };
  }
}

async startOauth(userId: string, companyId: string) {
  this.gmb.baseUrl();
  let row = await this.prisma.companyGoogleBusiness.findUnique({ where: { companyId } });
  if (!row) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    const created = await this.gmb.createTenant(companyId, company?.name ?? companyId);
    row = await this.prisma.companyGoogleBusiness.upsert({
      where: { companyId },
      create: {
        companyId,
        gmbTenantId: created.tenantId,
        encryptedApiKey: this.cipher.encrypt(created.apiKey),
      },
      update: {
        gmbTenantId: created.tenantId,
        encryptedApiKey: this.cipher.encrypt(created.apiKey),
      },
    });
  }
  const apiKey = this.cipher.decrypt(row.encryptedApiKey) as string;
  const appUrl = (this.config.get<string>('APP_PUBLIC_URL') ?? '').replace(/\/$/, '');
  return this.gmb.request<{ url: string }>(apiKey, 'POST', '/v1/google/oauth/start', {
    returnUrl: `${appUrl}/google-meu-negocio`,
  });
}
```

O controller usa `@Req() req: { user: { userId: string } }` e `@Param('companyId', ParseUUIDPipe)`. Registrar `GoogleMeuNegocioModule` em `app.module.ts` com `PrismaModule`, `GmbApiClient`, `GoogleMeuNegocioService`, `CompanyAccessGuard` e `TokenCipher`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `yarn test test/unit/google-meu-negocio`

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/api-lavperform/src/google-meu-negocio apps/api-lavperform/src/app.module.ts apps/api-lavperform/test/unit/google-meu-negocio
git commit -m "feat: ponte de conexão do Google Meu Negócio"
```

---

### Task 5: Ponte de relatórios, avaliações e posts

**Files:**
- Modify: `apps/api-lavperform/src/google-meu-negocio/google-meu-negocio.service.ts`
- Modify: `apps/api-lavperform/src/google-meu-negocio/google-meu-negocio.controller.ts`
- Modify: `apps/api-lavperform/src/google-meu-negocio/dto/google-meu-negocio.dto.ts`
- Modify: `apps/api-lavperform/test/unit/google-meu-negocio/google-meu-negocio.service.spec.ts`

**Interfaces:**
- Consumes: seleção gravada em `CompanyGoogleBusiness`; `GmbApiClient.request`
- Produces:
  - `reportsBusinessProfile(userId, companyId, startDate, endDate)`
  - `reportsGoogleAds(userId, companyId, startDate, endDate)`
  - `listReviews/replyReview/deleteReply`
  - `listPosts/createPost/updatePost/deletePost`

Rotas:

- `GET .../reports/business-profile?startDate&endDate`
- `GET .../reports/google-ads?startDate&endDate`
- `GET .../reviews`
- `PUT .../reviews/:reviewId/reply` body `{ comment }`
- `DELETE .../reviews/:reviewId/reply`
- `GET .../posts`
- `POST .../posts`
- `PATCH .../posts/:postId`
- `DELETE .../posts/:postId`

Sem `locationId` na seleção: `BadRequestException('Selecione o perfil do Google em Conexão')`. Sem `adsCustomerId` no relatório Ads: `BadRequestException('Selecione a conta do Google Ads em Conexão')`. Sem conexão: `BadRequestException('Conecte o Google em Conexão')`.

- [ ] **Step 1: Write the failing tests**

Acrescentar em `google-meu-negocio.service.spec.ts`:

```ts
it('refuses profile report without a selected location', async () => {
  prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
    encryptedApiKey: 'enc:gmb_old',
    connectionId: 'conn-1',
    locationId: null,
  });
  await expect(service.reportsBusinessProfile('u1', 'c1', '2026-12-01', '2026-12-28')).rejects.toThrow(
    'Selecione o perfil do Google em Conexão',
  );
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

it('forwards a review reply', async () => {
  prisma.companyGoogleBusiness.findUnique.mockResolvedValue({
    encryptedApiKey: 'enc:gmb_old',
    locationId: 'loc-1',
  });
  gmb.request.mockResolvedValue({ reviewId: 'r1' });
  await service.replyReview('u1', 'c1', 'r1', 'Obrigado');
  expect(gmb.request).toHaveBeenCalledWith('gmb_old', 'PUT', '/v1/locations/loc-1/reviews/r1/reply', {
    comment: 'Obrigado',
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test test/unit/google-meu-negocio/google-meu-negocio.service.spec.ts` em `apps/api-lavperform`

Expected: FAIL with `service.reportsBusinessProfile is not a function`

- [ ] **Step 3: Implement the proxy methods and controller routes**

```ts
private async requireSelection(companyId: string) {
  const row = await this.prisma.companyGoogleBusiness.findUnique({ where: { companyId } });
  if (!row?.connectionId) {
    throw new BadRequestException('Conecte o Google em Conexão');
  }
  if (!row.locationId) {
    throw new BadRequestException('Selecione o perfil do Google em Conexão');
  }
  return { row, apiKey: this.cipher.decrypt(row.encryptedApiKey) as string };
}

async reportsBusinessProfile(userId: string, companyId: string, startDate: string, endDate: string) {
  const { row, apiKey } = await this.requireSelection(companyId);
  const query = new URLSearchParams({
    connectionId: row.connectionId as string,
    locationId: row.locationId as string,
    startDate,
    endDate,
  });
  return this.gmb.request(apiKey, 'GET', `/v1/reports/business-profile?${query}`);
}

async reportsGoogleAds(userId: string, companyId: string, startDate: string, endDate: string) {
  const { row, apiKey } = await this.requireSelection(companyId);
  if (!row.adsCustomerId) {
    throw new BadRequestException('Selecione a conta do Google Ads em Conexão');
  }
  const query = new URLSearchParams({
    connectionId: row.connectionId as string,
    customerId: row.adsCustomerId,
    startDate,
    endDate,
  });
  return this.gmb.request(apiKey, 'GET', `/v1/reports/google-ads?${query}`);
}

async replyReview(userId: string, companyId: string, reviewId: string, comment: string) {
  const { row, apiKey } = await this.requireSelection(companyId);
  return this.gmb.request(
    apiKey,
    'PUT',
    `/v1/locations/${row.locationId}/reviews/${reviewId}/reply`,
    { comment },
  );
}
```

`listReviews` chama `GET /v1/locations/${locationId}/reviews`. `deleteReply` chama `DELETE` no mesmo path de reply. Posts usam `/v1/locations/${locationId}/posts` e `/v1/locations/${locationId}/posts/${postId}`. O `locationId` vem só da seleção gravada.

- [ ] **Step 4: Run tests to verify they pass**

Run: `yarn test test/unit/google-meu-negocio`

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/api-lavperform/src/google-meu-negocio apps/api-lavperform/test/unit/google-meu-negocio
git commit -m "feat: encaminha relatórios, avaliações e posts do Google"
```

---

### Task 6: Menu, rotas e títulos

**Files:**
- Modify: `apps/lavperform-app/src/utils/constants/appMenuLinks.ts`
- Modify: `apps/lavperform-app/src/utils/constants/appMenuLinks.spec.ts`
- Modify: `apps/lavperform-app/src/components/layout/AppLayout/AppSidebar.test.tsx`
- Modify: `apps/lavperform-app/src/components/layout/AppLayout/MorePage.tsx`
- Modify: `apps/lavperform-app/src/components/layout/AppLayout/phoneTitle.ts`
- Modify: `apps/lavperform-app/src/components/layout/AppLayout/phoneTitle.spec.ts`
- Modify: `apps/lavperform-app/src/routes/private.routes.tsx`
- Modify: `apps/lavperform-app/src/utils/tracking/tracking.spec.ts` se a ordem do menu estiver fixa lá

**Interfaces:**
- Produces: rotas das quatro páginas (podem renderizar um heading provisório até as tasks 7–10)
- Menu imediatamente abaixo de Tráfego:

```ts
{
  label: 'Google Meu Negócio',
  icon: LuMapPin,
  href: '/google-meu-negocio',
  isNew: true,
  links: [
    { label: 'Conexão', href: '/google-meu-negocio', icon: LuPlug },
    { label: 'Relatórios', href: '/google-meu-negocio/relatorios', icon: LuChartColumn },
    { label: 'Avaliações', href: '/google-meu-negocio/avaliacoes', icon: LuStar },
    { label: 'Posts', href: '/google-meu-negocio/posts', icon: LuMegaphone },
  ],
}
```

`LuMapPin` já está importado. Importar `LuStar` se ainda não estiver.

- [ ] **Step 1: Write the failing tests**

Em `appMenuLinks.spec.ts`:

```ts
describe('menu de Google Meu Negócio', () => {
  it('fica abaixo de Tráfego com os quatro links', () => {
    const labels = MENU_ITEMS.map((item) => item.label)
    expect(labels.indexOf('Google Meu Negócio')).toBe(labels.indexOf('Tráfego') + 1)
    const item = MENU_ITEMS.find((entry) => entry.href === '/google-meu-negocio')
    expect(item?.links?.map((link) => link.href)).toEqual([
      '/google-meu-negocio',
      '/google-meu-negocio/relatorios',
      '/google-meu-negocio/avaliacoes',
      '/google-meu-negocio/posts',
    ])
  })
})
```

Em `AppSidebar.test.tsx`, a lista esperada passa a incluir `'Google Meu Negócio'` logo depois de `'Tráfego'`.

Em `phoneTitle.spec.ts`:

```ts
expect(phoneTitle('/google-meu-negocio')).toBe('Google Meu Negócio')
expect(phoneTitle('/google-meu-negocio/posts')).toBe('Google Meu Negócio')
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test src/utils/constants/appMenuLinks.spec.ts src/components/layout/AppLayout/AppSidebar.test.tsx src/components/layout/AppLayout/phoneTitle.spec.ts` em `apps/lavperform-app`

Expected: FAIL porque o item ainda não existe

- [ ] **Step 3: Implement menu, More page, titles and routes**

`MorePage.tsx` `MARKETING`:

```ts
{ label: 'Tráfego', href: '/trafego', color: '#2563eb', section: true },
{ label: 'Google Meu Negócio', href: '/google-meu-negocio', color: '#093A58', section: true },
```

`phoneTitle.ts`:

```ts
if (pathname.startsWith('/google-meu-negocio')) return 'Google Meu Negócio'
```

Rotas lazy das quatro páginas, ao lado das rotas de `/trafego`. Páginas provisórias:

```tsx
export function GoogleConnectionPage() {
  return <AppContentLayout title="Conexão">Conexão</AppContentLayout>
}
```

Repetir o padrão para Relatórios, Avaliações e Posts. A task seguinte substitui o miolo.

- [ ] **Step 4: Run tests to verify they pass**

Run: o mesmo comando do Step 2

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/lavperform-app/src/utils/constants/appMenuLinks.ts apps/lavperform-app/src/utils/constants/appMenuLinks.spec.ts apps/lavperform-app/src/components/layout/AppLayout apps/lavperform-app/src/routes/private.routes.tsx apps/lavperform-app/src/pages/google-business
git commit -m "feat: menu e rotas de Google Meu Negócio"
```

---

### Task 7: Tela de Conexão

**Files:**
- Create: `apps/lavperform-app/src/services/googleMeuNegocio.service.ts`
- Create: `apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts`
- Modify: `apps/lavperform-app/src/pages/google-business/GoogleConnectionPage/index.tsx`
- Create: `apps/lavperform-app/src/pages/google-business/GoogleConnectionPage/index.test.tsx`
- Modify: `apps/lavperform-app/src/lib/react-query` query keys se o projeto centralizar keys

**Interfaces:**
- Consumes: rotas da Task 4
- Produces: `googleMeuNegocioService.status/startOauth/disconnect/locations/adsCustomers/saveSelection`

- [ ] **Step 1: Write the failing test**

```tsx
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Provider } from '@/components'
import { GoogleConnectionPage } from './index'

const status = vi.hoisted(() => ({
  data: {
    configured: true,
    connected: false,
    needsAttention: false,
    connections: [],
    selection: { connectionId: null, locationId: null, adsCustomerId: null },
  },
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useStartGoogleOauth: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDisconnectGoogle: () => ({ mutateAsync: vi.fn() }),
  useGoogleLocations: () => ({ data: [] }),
  useGoogleAdsCustomers: () => ({ data: [] }),
  useSaveGoogleSelection: () => ({ mutateAsync: vi.fn() }),
}))

describe('Conexão Google Meu Negócio', () => {
  afterEach(() => cleanup())

  it('pede para conectar quando a loja ainda não ligou o Google', () => {
    render(
      <Provider>
        <MemoryRouter>
          <GoogleConnectionPage />
        </MemoryRouter>
      </Provider>,
    )
    expect(screen.getByRole('heading', { name: 'Conexão' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Conectar conta Google' })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `yarn test src/pages/google-business/GoogleConnectionPage/index.test.tsx` em `apps/lavperform-app`

Expected: FAIL porque a página ainda é o heading provisório sem o botão

- [ ] **Step 3: Implement service, hooks and page**

`apps/lavperform-app/src/services/googleMeuNegocio.service.ts`:

```ts
import { client } from './client'

const base = (companyId: string) => `/google-meu-negocio/companies/${companyId}`

export const googleMeuNegocioService = {
  status: (companyId: string) => client.get(`${base(companyId)}/status`),
  startOauth: (companyId: string) => client.post<{ url: string }>(`${base(companyId)}/oauth/start`),
  disconnect: (companyId: string, connectionId: string) =>
    client.delete(`${base(companyId)}/connections/${connectionId}`),
  locations: (companyId: string, connectionId: string) =>
    client.get(`${base(companyId)}/connections/${connectionId}/locations`),
  adsCustomers: (companyId: string, connectionId: string) =>
    client.get(`${base(companyId)}/connections/${connectionId}/ads-customers`),
  saveSelection: (
    companyId: string,
    body: { connectionId: string; locationId: string; adsCustomerId?: string | null },
  ) => client.put(`${base(companyId)}/selection`, body),
}
```

Na página, o clique em **Conectar conta Google** chama `startOauth` e faz `window.location.href = data.url`. Ler `connected` e `error` de `useSearchParams`. Sem `configured`, texto **Google Meu Negócio indisponível no momento**. Com `needsAttention`, **Precisa de atenção**, **Tentar de novo** e **Reconectar**. Selects de localização e Ads chamam `saveSelection`.

- [ ] **Step 4: Run test to verify it passes**

Run: o mesmo do Step 2

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/lavperform-app/src/services/googleMeuNegocio.service.ts apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts apps/lavperform-app/src/pages/google-business/GoogleConnectionPage
git commit -m "feat: tela de conexão do Google Meu Negócio"
```

---

### Task 8: Tela de Relatórios

**Files:**
- Modify: `apps/lavperform-app/src/services/googleMeuNegocio.service.ts`
- Modify: `apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts`
- Modify: `apps/lavperform-app/src/pages/google-business/GoogleReportsPage/index.tsx`
- Create: `apps/lavperform-app/src/pages/google-business/GoogleReportsPage/index.test.tsx`

**Interfaces:**
- Consumes: `GET .../status`, `GET .../reports/business-profile`, `GET .../reports/google-ads`

- [ ] **Step 1: Write the failing tests**

```tsx
it('pede conexão quando a loja ainda não ligou o Google', () => {
  status.data = { ...status.data, connected: false, selection: { connectionId: null, locationId: null, adsCustomerId: null } }
  renderPage()
  expect(screen.getByText('Conecte o Google em Conexão')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Conexão' })).toHaveAttribute('href', '/google-meu-negocio')
})

it('mostra métricas do perfil e campanhas Ads', async () => {
  status.data = {
    configured: true,
    connected: true,
    needsAttention: false,
    connections: [{ id: 'conn-1', email: 'loja@google.com', status: 'active' }],
    selection: { connectionId: 'conn-1', locationId: 'loc-1', adsCustomerId: '123' },
  }
  reports.profile = { data: { BUSINESS_IMPRESSIONS_DESKTOP_MAPS: 10 } }
  reports.ads = { campaigns: [{ id: 'c1', name: 'Lavanderia', impressions: 100, clicks: 4, costMicros: 2500000, conversions: 1 }] }
  renderPage()
  await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
  expect(screen.getByText('Lavanderia')).toBeInTheDocument()
  expect(screen.getByText('2.50')).toBeInTheDocument()
})

it('pede a conta Ads sem bloquear o relatório do perfil', () => {
  status.data.selection.adsCustomerId = null
  renderPage()
  expect(screen.getByText('Selecione a conta do Google Ads em Conexão')).toBeInTheDocument()
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test src/pages/google-business/GoogleReportsPage/index.test.tsx`

Expected: FAIL

- [ ] **Step 3: Implement the reports page**

Período padrão: 30 dias atrás até ontem, igual à web de exemplo. Cards para o JSON de métricas do perfil (`gbp.data`). Tabela para `ads.campaigns`.

- [ ] **Step 4: Run tests to verify they pass**

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/lavperform-app/src/pages/google-business/GoogleReportsPage apps/lavperform-app/src/services/googleMeuNegocio.service.ts apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts
git commit -m "feat: relatórios do Google Meu Negócio e Ads"
```

---

### Task 9: Tela de Avaliações

**Files:**
- Modify: service e hooks
- Modify: `apps/lavperform-app/src/pages/google-business/GoogleReviewsPage/index.tsx`
- Create: `apps/lavperform-app/src/pages/google-business/GoogleReviewsPage/index.test.tsx`

**Interfaces:**
- Consumes: `GET .../reviews`, `PUT .../reviews/:reviewId/reply`, `DELETE .../reviews/:reviewId/reply`

- [ ] **Step 1: Write the failing tests**

```tsx
it('pede o perfil quando a localização ainda não foi escolhida', () => {
  status.data.selection.locationId = null
  renderPage()
  expect(screen.getByText('Selecione o perfil do Google em Conexão')).toBeInTheDocument()
})

it('responde uma avaliação', async () => {
  reviews.data = [{ reviewId: 'r1', reviewerName: 'Ana', starRating: 'FIVE', comment: 'Ótimo', replyComment: null }]
  renderPage()
  await userEvent.type(screen.getByPlaceholderText('Escreva uma resposta'), 'Obrigado')
  await userEvent.click(screen.getByRole('button', { name: 'Responder' }))
  expect(reply).toHaveBeenCalledWith({ reviewId: 'r1', comment: 'Obrigado' })
})

it('mantém o texto quando a resposta falha', async () => {
  reply.mockRejectedValue(new Error('Google recusou a resposta'))
  renderPage()
  await userEvent.type(screen.getByPlaceholderText('Escreva uma resposta'), 'Obrigado')
  await userEvent.click(screen.getByRole('button', { name: 'Responder' }))
  expect(await screen.findByText('Google recusou a resposta')).toBeInTheDocument()
  expect(screen.getByPlaceholderText('Escreva uma resposta')).toHaveValue('Obrigado')
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test src/pages/google-business/GoogleReviewsPage/index.test.tsx`

Expected: FAIL

- [ ] **Step 3: Implement the reviews page**

Lista `reviewerName`, `starRating`, `comment`, `replyComment`. Botão `Apagar resposta` só quando já existe resposta.

- [ ] **Step 4: Run tests to verify they pass**

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/lavperform-app/src/pages/google-business/GoogleReviewsPage apps/lavperform-app/src/services/googleMeuNegocio.service.ts apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts
git commit -m "feat: avaliações do Google Meu Negócio"
```

---

### Task 10: Tela de Posts

**Files:**
- Modify: service e hooks
- Modify: `apps/lavperform-app/src/pages/google-business/GooglePostsPage/index.tsx`
- Create: `apps/lavperform-app/src/pages/google-business/GooglePostsPage/index.test.tsx`

**Interfaces:**
- Consumes: `GET/POST/DELETE .../posts`
- Body de criação: `{ topicType: 'STANDARD' | 'EVENT' | 'OFFER'; summary: string; languageCode: 'pt-BR'; scheduledTime?: string }`

- [ ] **Step 1: Write the failing tests**

```tsx
it('pede conexão quando a loja ainda não ligou o Google', () => {
  status.data.connected = false
  renderPage()
  expect(screen.getByText('Conecte o Google em Conexão')).toBeInTheDocument()
})

it('publica um post padrão', async () => {
  renderPage()
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'STANDARD')
  await userEvent.type(screen.getByLabelText('Texto'), 'Promoção da semana')
  await userEvent.click(screen.getByRole('button', { name: 'Publicar ou agendar' }))
  expect(createPost).toHaveBeenCalledWith({
    topicType: 'STANDARD',
    summary: 'Promoção da semana',
    languageCode: 'pt-BR',
  })
})

it('exclui um post da lista', async () => {
  posts.data = [{ id: 'p1', googlePostId: 'g1', summary: 'Aviso', topicType: 'STANDARD', state: 'LIVE', scheduledTime: null }]
  renderPage()
  await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
  expect(removePost).toHaveBeenCalledWith('g1')
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `yarn test src/pages/google-business/GooglePostsPage/index.test.tsx`

Expected: FAIL

- [ ] **Step 3: Implement the posts page**

Campos extras de evento e oferta só aparecem quando o tipo correspondente está selecionado, alinhados ao schema da API Food-CRM (`event.title` + `event.schedule`, `offer.couponCode`).

- [ ] **Step 4: Run tests to verify they pass**

Expected: PASS

- [ ] **Step 5: Commit only if the user asked**

```bash
git add apps/lavperform-app/src/pages/google-business/GooglePostsPage apps/lavperform-app/src/services/googleMeuNegocio.service.ts apps/lavperform-app/src/hooks/queries/useGoogleMeuNegocio.ts
git commit -m "feat: posts do Google Meu Negócio"
```

---

### Task 11: Verificação

**Files:** nenhum arquivo novo obrigatório

- [ ] **Step 1: Run automated tests**

Food-CRM:

```bash
pnpm --filter @gmb/api test
```

LavPerform API:

```bash
yarn test test/unit/google-meu-negocio
```

App:

```bash
yarn test src/utils/constants/appMenuLinks.spec.ts src/components/layout/AppLayout/AppSidebar.test.tsx src/components/layout/AppLayout/phoneTitle.spec.ts src/pages/google-business
```

Expected: PASS

- [ ] **Step 2: Manual check**

Com `GMB_API_URL` apontando para a API publicada ou local: abrir `/google-meu-negocio`, conectar conta de teste, escolher perfil, abrir relatório, responder avaliação, criar post. Sem acesso Google, o fluxo para no consentimento e a tela mostra o erro.

- [ ] **Step 3: Confirm out of scope stayed out**

`/social/google` continua oculto. Integrações e o gerador social não ganham fluxo novo de Google.
