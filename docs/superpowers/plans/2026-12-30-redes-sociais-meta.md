# Redes Sociais (Meta) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Permitir que a loja conecte Facebook e Instagram e publique e agende posts pelo LavPerform.

**Architecture:** A API do LavPerform guarda uma chave por loja e encaminha as chamadas ao `meta-scheduler`, que mantém tokens, mídias e agendamentos. O app tem telas próprias no padrão do Google Meu Negócio.

**Tech Stack:** NestJS, Prisma, BullMQ, React, Chakra v3, react-query, node:test, Jest, Vitest

## Global Constraints

- App chama só a API do LavPerform
- Uma API da Meta: Food-CRM `meta-scheduler`
- Variáveis `META_SCHEDULER_API_URL`, `META_SCHEDULER_SERVICE_KEY`, `OAUTH_RETURN_URLS`
- Rotas do app sob `/redes-sociais`; rotas da API sob `/meta-social/companies/:companyId`
- Textos da interface em português
- Sem commit até o usuário pedir

---

### Task 1: meta-scheduler, acesso por serviço e OAuth

**Files:**
- Modify: `C:/Users/bruno/www/meta-scheduler/packages/database/prisma/schema.prisma`
- Create: `apps/api/src/internal/*`, `apps/api/src/meta/oauth-return-url.ts`
- Modify: `apps/api/src/auth/jwt-auth.guard.ts`, `apps/api/src/meta/*`, `.env.example`

- [x] Testes de chave de serviço, rotação de chave e retorno do OAuth
- [x] Implementar e rodar `pnpm test`

### Task 2: meta-scheduler, contas e posts

**Files:**
- Modify: `apps/api/src/accounts/*`, `apps/api/src/posts/*`, `apps/worker/src/*`, `packages/meta-graph/src/*`, `packages/shared/src/*`

- [x] Testes de desconexão, exclusão, dono dos destinos, nova tentativa e Reels
- [x] Implementar e rodar `pnpm test` e `pnpm typecheck`

### Task 3: ponte na API do LavPerform

**Files:**
- Create: `apps/api-lavperform/src/meta-social/*`
- Create: migration `20261230150000_company_meta_social`
- Modify: `prisma/schema.prisma`, `src/app.module.ts`, `.env.example`
- Test: `apps/api-lavperform/test/unit/meta-social/*`

- [x] Testes de erros, criação de conta, seleção e criação de posts
- [x] Implementar e rodar `yarn jest test/unit/meta-social --runInBand`

### Task 4: app, dados e regras

**Files:**
- Create: `apps/lavperform-app/src/services/metaSocial.service.ts`, `src/hooks/queries/useMetaSocial.ts`
- Create: `src/pages/meta-social/postModel.ts`, `src/pages/meta-social/composer.ts`

- [x] Testes de filtros, ordenação, calendário e escolha do tipo de post
- [x] Implementar e rodar `yarn vitest run src/pages/meta-social`

### Task 5: app, telas, menu e home

**Files:**
- Create: páginas em `src/pages/meta-social/` e `HomeMetaSocialCard.tsx`
- Modify: `appMenuLinks.ts`, `useAppMenuItems.ts`, `MorePage.tsx`, `phoneTitle.ts`, `private.routes.tsx`, `HomeOverview.tsx`

- [x] Testes das páginas, do menu e do card da home
- [x] Implementar, rodar testes, lint e typecheck
- [x] Conferir as telas no navegador com dados simulados
