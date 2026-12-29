# Google avaliações, home e relatórios Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar relatórios e home do Google Meu Negócio e ligar o agente que responde avaliações novas a cada 6 horas.

**Architecture:** LavPerform guarda a configuração, classifica com OpenRouter e publica pela ponte. Food-CRM só fala com o Google e entrega métricas extras, palavras buscadas e avaliações atualizadas.

**Tech Stack:** NestJS, Prisma, OpenRouter, React, Chakra, Vitest, Jest

## Global Constraints

- App chama só a API do LavPerform
- Uma API Google: Food-CRM `google-my-business`
- IA publica direto só 4 ou 5 estrelas com texto positivo ou sem comentário
- Só avaliações criadas depois de ligar o agente
- Textos da interface em português
- Sem commit até o usuário pedir

---

### Task 1: Food-CRM relatórios e refresh

**Files:**
- Modify: `C:/Users/bruno/www/google-my-business/libs/business-profile/src/client.ts`
- Modify: `C:/Users/bruno/www/google-my-business/apps/api/src/reports/reports.service.ts`
- Modify: `C:/Users/bruno/www/google-my-business/apps/api/src/reports/reports.controller.ts`
- Modify: `C:/Users/bruno/www/google-my-business/apps/api/src/reviews/reviews.service.ts`
- Modify: `C:/Users/bruno/www/google-my-business/apps/api/src/reviews/reviews.controller.ts`
- Test: reports e reviews specs

### Task 2: Regras do agente no LavPerform

**Files:**
- Create: `apps/api-lavperform/src/google-meu-negocio/review-agent.rules.ts`
- Test: `apps/api-lavperform/test/unit/google-meu-negocio/review-agent.rules.spec.ts`
- Modify: `apps/api-lavperform/prisma/schema.prisma`
- Create: migration `google_review_agent`

### Task 3: Serviço, cron e rotas do agente

**Files:**
- Create: `apps/api-lavperform/src/google-meu-negocio/review-agent.service.ts`
- Create: `apps/api-lavperform/src/google-meu-negocio/review-agent.tasks.ts`
- Modify: controller, module, google service
- Test: `apps/api-lavperform/test/unit/google-meu-negocio/review-agent.service.spec.ts`

### Task 4: Telas do app

**Files:**
- Modify: reports parser, reports page, reviews page, home card, connection page
- Test: specs das páginas e do parser
