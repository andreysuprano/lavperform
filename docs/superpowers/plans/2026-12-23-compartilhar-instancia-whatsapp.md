# Compartilhar instância de WhatsApp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que o admin vincule lojas à instância WhatsApp de outra loja, com o mesmo número, status e agente da dona.

**Architecture:** `WhatsappInstance` continua 1:1 com a loja dona. `WhatsappInstanceShare` liga as demais. `WhatsappInstanceResolver` responde qual instância a loja usa. Snapshots replicam para o grupo. O agente da dona busca clientes no grupo.

**Tech Stack:** NestJS, Prisma/PostgreSQL, Jest, Next.js admin (shadcn), app Vite/Chakra.

## Global Constraints

- Dona da instância: a loja que já possui o `WhatsappInstance`
- Quem conecta, lê QR e desconecta: só a loja dona e o admin
- Loja vinculada no app: só leitura (status, telefone, aviso do agente da unidade dona)
- Agente no número: o agente ativo da loja dona
- Desempate de telefone: `lastOrderDate` mais recente; sem compra, cadastro da dona; senão `createdAt` mais antigo
- Empate de `lastOrderDate`: `createdAt` mais recente
- Troca de instância antiga: aviso + `confirmReplace: true` + `deleteInstance`
- Parceiros diferentes: aviso, vínculo permitido
- Desvincular: loja fica sem WhatsApp
- Não commitar a menos que o usuário peça

---

### Task 1: Modelo e resolvedor

**Files:**
- Modify: `apps/api-lavperform/prisma/schema.prisma`
- Create: `apps/api-lavperform/prisma/migrations/20261223120000_whatsapp_instance_share/migration.sql`
- Create: `apps/api-lavperform/src/whatsapp/application/whatsapp-instance-resolver.service.ts`
- Create: `apps/api-lavperform/test/unit/whatsapp/whatsapp-instance-resolver.service.spec.ts`

**Produces:** `WhatsappInstanceResolver.resolveForCompany(companyId)`, `listGroupCompanyIds(instanceId)`, `assertOwnerCanManage(companyId)`

- [ ] Testes do resolvedor (própria, share, none)
- [ ] Schema + migration + generate
- [ ] Implementar resolvedor

### Task 2: Share admin + cliente do grupo

**Files:**
- Create: `apps/api-lavperform/src/whatsapp/application/whatsapp-instance-share.service.ts`
- Create: `apps/api-lavperform/src/whatsapp/application/shared-customer-resolver.service.ts`
- Create: testes unitários correspondentes
- Modify: `apps/api-lavperform/src/admin/whatsapp/*`

**Produces:** `createShare`, `deleteShare`, `previewShare`, `resolveCustomerByPhone`

### Task 3: Fluxos que usam a instância

**Files:**
- Modify: `whatsapp.service.ts`, `message-processor.ts`, `connection-update.listener.ts`, `whatsapp-connection-reconcile-tasks.ts`, `ai-agent.service.ts`, connection links, snapshot fan-out

### Task 4: Admin UI e app

**Files:**
- Modify: admin company WhatsApp view, types, api, queries
- Modify: app status types, header, cards, alerta, lista de agentes

### Task 5: Verificação

- Rodar testes unitários tocados
- Typecheck admin se viável
