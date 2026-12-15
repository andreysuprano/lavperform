# Início com os números da loja — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Início fala com o dono usando os números da loja. Há três versões: base, contatos e vazia. Cada ação abre a criação de campanha. Foto do fechamento, QR code de pontos e faturamento aparecem como "Em breve".

**Architecture:**
- **Onde:** só frontend, em `apps/lavperform-app`.
- **Regras:** os números e textos saem de duas funções puras, testadas em separado:
  - `utils/dashboard/homeOverview.ts`: base, grupos e ações;
  - `utils/dashboard/homeCampaigns.ts`: campanhas.
- **Tela:**
  - componentes de apresentação em `components/features/dashboard/HomeOverview/`;
  - a página `Home` escolhe a versão com `useDashboardCustomersInsights`;
  - só a versão contatos chama `useCampaigns`.
- **Nova campanha pelo link:** a lista de campanhas passa a abrir o formulário "Nova campanha" por `?nova=1&rfv=…`.
- **API:** nenhum endpoint muda.

**Tech Stack:** React 19 + Vite, Chakra UI v3, react-router-dom, @tanstack/react-query (via `@/hooks/queries`), Vitest + Testing Library (jsdom), react-icons.

**Spec:** `docs/superpowers/specs/2026-12-15-home-sugestoes-cliente-design.md`

## Global Constraints

- **Onde:** branch `feat/home-vitrine` no worktree `.worktrees/home-vitrine`. O PR #201 continua aberto.
- **Idioma e cor:** interface em português do Brasil. O azul claro da marca nunca é cor de texto sobre fundo claro (`PRODUCT.md`). Sobre o fundo escuro do topo, pode.
- **Números:** só os que a API já devolve. Não há número inventado nem botão sem destino.
- **Funções que não existem:** foto do fechamento, QR code de pontos e faturamento aparecem com o selo `Em breve` e sem botão.
- **Formato dos números:**
  - `formatCompactCount` no topo e nos cards. De 1.000 para cima fica "2,6 mil".
  - `formatCount` em legenda, frases e ações ("1.644").
  - Nos testes, compare formas compactas com regex `\s`, porque o Intl usa NBSP: `/2,6\smil/`.
- **Campanhas:** `useCampaigns(companyId)` devolve as 10 mais recentes (a API ordena por `createdAt desc` e usa `limit=10` por padrão). "{n} criadas" usa `meta.total`. "{m} em andamento" conta dentro dessas 10.
- **Testes:** todo arquivo de teste chama `cleanup()` no `afterEach` e renderiza dentro de `<Provider>` (`@/components`).
- **Comandos:** rodam em `apps/lavperform-app` do worktree.
  - Teste: `yarn vitest run <caminho>`.
  - Lint dos arquivos tocados: `yarn eslint <arquivos>`.
  - Tipos: `yarn tsc -p tsconfig.app.json --noEmit`. Já há ~171 erros antigos; o critério é não haver erro em arquivo tocado.
- **Commits:** terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Loja com histórico, mas Não posso perder = 0 e nenhum contato sem compra.** O cartão "Prioridade de hoje" e o card "Contatos sem compra" somem. As ações começam pela primeira com número. Teste na Task 1 e na Task 6.
2. **Campanha sem `status` e sem `campaignMetric`.** Conta como 0 enviadas, e a situação vem de `resolveCampaignStatus`, que lê `active`. Nada quebra. Teste na Task 2.
3. **`?nova=1` sem `rfv`, ou com `rfv` vazio.** O formulário abre sem público. A URL fica limpa e o formulário não reabre quando a lista recarrega. Teste na Task 3.
4. **Erro da busca com dado em cache.** A Início continua com os números; não troca para a mensagem de erro. Teste na Task 6.
5. **A Início não busca dados em tempo real.** `useDashboardPerformance`, `useTodaySales`, `useTopBuyers`, `useDashboardDataFreshness` e `useIncentivizedSales` não são chamados na Início. Teste na Task 6.

---

### Task 1: Regras da versão base

**Files:**
- Create: `apps/lavperform-app/src/utils/dashboard/homeOverview.ts`
- Test: `apps/lavperform-app/src/utils/dashboard/homeOverview.spec.ts`

**Interfaces:**
- Consumes: `serializeRfvParam`, `RFV_SEARCH_PARAM` (`@/utils/customers/rfvSearchParam`); tipos `CustomerInsightSegment` e `DashCustomersInsightsProps` (`@/types`).
- Produces:
  - `type HomeVariant = 'base' | 'contacts' | 'empty'`
  - `type BaseGroupKey = 'good' | 'attention' | 'at_risk' | 'hibernating' | 'lost'`
  - `type BaseGroup = { key: BaseGroupKey; label: string; count: number; color: string }`
  - `type HomeAction = { id: string; emphasis: string; text: string; ctaLabel: string; href: string }`
  - `formatCount(n: number): string` e `formatCompactCount(n: number): string`
  - `segmentCount(segments: CustomerInsightSegment[], key: string): number`
  - `getHistoryCount(segments: CustomerInsightSegment[]): number`: soma tudo, menos `lead`.
  - `getHomeVariant(data: DashCustomersInsightsProps): HomeVariant`
  - `getBaseGroups(segments: CustomerInsightSegment[]): BaseGroup[]`
  - `getLostInsight(lost: number, history: number): { emphasis: string | null; text: string } | null`
  - `newCampaignHref(segments: string[]): string`
  - `getBaseActions(segments: CustomerInsightSegment[], leads: number): HomeAction[]`
  - `getBaseHeadline(inactive: number): string` e `getBaseSubtitle(active: number, novos: number): string`

Grupos, nesta ordem, com as cores (tokens Chakra):

| key | label | segmentos | color |
|---|---|---|---|
| good | Bons clientes | campeao, fiel, em_potencial, novo, promissor | green.600 |
| attention | Precisam de atenção | precisa_de_atencao, quase_dormente, nao_posso_perder | blue.300 |
| at_risk | Em risco | em_risco | orange.400 |
| hibernating | Hibernando | hibernando | gray.400 |
| lost | Perdidos | perdido | red.600 |

Ações, nesta ordem, só com contagem > 0:

| id | emphasis (plural / singular) | text (plural / singular) | ctaLabel | href |
|---|---|---|---|---|
| keep | `{n} clientes que você não pode perder` / `1 cliente que você não pode perder` | ` estão sumindo. Chame de volta com um cupom.` / ` está sumindo. Chame de volta com um cupom.` | Chamar de volta | `newCampaignHref(['nao_posso_perder'])` |
| cooling | `{n} clientes esfriando` / `1 cliente esfriando` | ` ({a} quase dormentes e {b} precisando de atenção).` Só entram as partes > 0. A parte singular é `1 quase dormente`. | Enviar cupom | `newCampaignHref(['quase_dormente', 'precisa_de_atencao'])` |
| at_risk | `{n} clientes em risco:` / `1 cliente em risco:` | ` campanha de reconquista antes que virem perdidos.` / ` campanha de reconquista antes que vire perdido.` | Criar campanha | `newCampaignHref(['em_risco'])` |
| leads | `{n} contatos nunca lavaram.` / `1 contato nunca lavou.` | ` Ofereça a primeira lavagem com desconto.` | Criar oferta | `newCampaignHref([])` |

- [ ] **Step 1: Write the failing test** `homeOverview.spec.ts`. Monte `segments` com o helper `seg(key, count)` e use os números do mock da Divina: campeao 86, fiel 15, em_potencial 55, novo 23, promissor 7, precisa_de_atencao 28, quase_dormente 48, nao_posso_perder 70, em_risco 374, hibernando 465, perdido 1644, lead 534.

```ts
expect(getHistoryCount(divina)).toBe(2815)
expect(getBaseGroups(divina).map((g) => [g.key, g.count])).toEqual([
  ['good', 186], ['attention', 146], ['at_risk', 374], ['hibernating', 465], ['lost', 1644],
])
expect(getHomeVariant({ ...insights, segments: divina })).toBe('base')
expect(getHomeVariant({ ...insights, segments: [seg('lead', 3534)], summary: { ...insights.summary, leads: 3534 } })).toBe('contacts')
expect(getHomeVariant({ ...insights, segments: [seg('lead', 0)], summary: { ...insights.summary, leads: 0 } })).toBe('empty')
expect(formatCount(1644)).toBe('1.644')
expect(formatCompactCount(665)).toBe('665')
expect(formatCompactCount(2629)).toMatch(/^2,6\smil$/)
expect(getLostInsight(1644, 2815)).toEqual({
  emphasis: 'Mais da metade da base está perdida.',
  text: 'Trazer de volta só 5% dos 1.644 perdidos já são 82 clientes lavando de novo.',
})
expect(getLostInsight(100, 2815)?.emphasis).toBeNull()
expect(getLostInsight(19, 2815)).toBeNull()
expect(newCampaignHref([])).toBe('/campaigns/recurring-campaigns?nova=1')
expect(newCampaignHref(['em_risco'])).toBe('/campaigns/recurring-campaigns?nova=1&rfv=em_risco')
const actions = getBaseActions(divina, 534)
expect(actions.map((a) => a.id)).toEqual(['keep', 'cooling', 'at_risk', 'leads'])
expect(actions[1].emphasis + actions[1].text).toBe('76 clientes esfriando (48 quase dormentes e 28 precisando de atenção).')
expect(getBaseActions([seg('nao_posso_perder', 1)], 0)).toEqual([
  expect.objectContaining({ emphasis: '1 cliente que você não pode perder', text: ' está sumindo. Chame de volta com um cupom.' }),
])
expect(getBaseActions([seg('quase_dormente', 0), seg('precisa_de_atencao', 5)], 0)[0].text).toBe(' (5 precisando de atenção).')
expect(getBaseActions([seg('campeao', 3)], 0)).toEqual([])
expect(getBaseHeadline(2629)).toMatch(/^2,6\smil clientes esperando para voltar a lavar$/)
expect(getBaseHeadline(1)).toBe('1 cliente esperando para voltar a lavar')
expect(getBaseSubtitle(665, 557)).toBe('Você tem 665 clientes ativos e 557 novos. Veja abaixo por onde começar.')
expect(getBaseSubtitle(1, 1)).toBe('Você tem 1 cliente ativo e 1 novo. Veja abaixo por onde começar.')
```

- [ ] **Step 2:** `yarn vitest run src/utils/dashboard/homeOverview.spec.ts`. Esperado: FAIL, o módulo não existe.
- [ ] **Step 3:** Implemente `homeOverview.ts`.
  - `formatCount` usa `Intl.NumberFormat('pt-BR')`.
  - `formatCompactCount` usa `{ notation: 'compact', maximumFractionDigits: 1 }` a partir de 1.000.
  - Os 5% de `getLostInsight` usam `Math.round(lost * 0.05)`. A frase só existe com `lost >= 20`. `emphasis` só existe quando `lost / history > 0.5`.
  - `newCampaignHref` monta com `URLSearchParams`: `nova=1` e, se houver segmentos, `RFV_SEARCH_PARAM` = `serializeRfvParam(segments)`. Antes de comparar o teste de dois segmentos, rode-o e confira o `%2C`.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: regras da Início com os números da base`.

### Task 2: Regras da versão contatos

**Files:**
- Create: `apps/lavperform-app/src/utils/dashboard/homeCampaigns.ts`
- Test: `apps/lavperform-app/src/utils/dashboard/homeCampaigns.spec.ts`

**Interfaces:**
- Consumes:
  - `HomeAction`, `formatCount`, `formatCompactCount` e `newCampaignHref` (Task 1);
  - `resolveCampaignStatus` e `sortCampaignsByCreatedAtDesc` (`@/components/features/campaigns/recurring-campaign/RecurringCampaignList/recurringCampaignList.utils`);
  - `formatCampaignCalendarDateBr` (`@/utils/date`);
  - os tipos `RecurringCampaign` e `RecurringCampaignStatus`.
- Produces:
  - `LOW_REACH = 0.1`
  - `campaignMessagesSent(c: RecurringCampaign): number`: soma `campaignMetric[].messagesSent`. Sem métricas, dá 0.
  - `getLiveCampaign(campaigns: RecurringCampaign[]): RecurringCampaign | null`: a mais recente com situação `IN_PROGRESS`.
  - `getRecentCampaigns(campaigns: RecurringCampaign[], limit = 4): RecurringCampaign[]`
  - `reachRatio(sent: number, base: number): number`: devolve 0 quando `base <= 0`.
  - `formatReach(ratio: number): string`: pt-BR, porcentagem com no máximo 1 casa.
  - `CAMPAIGN_STATUS_LABEL: Record<RecurringCampaignStatus, { label: string; palette: 'green' | 'gray' | 'blue' | 'red' }>`: Em andamento/green, Concluída/gray, Processando/blue, Falhou/red.
  - `formatCampaignPeriod(start: string, end: string | null, currentYear: number): string`
  - `getContactsHeadline(contacts: number): string`
  - `getContactsActions(campaigns: RecurringCampaign[], contacts: number): HomeAction[]`

- [ ] **Step 1: Write the failing test** `homeCampaigns.spec.ts`. Use o helper `campaign({ id, name, createdAt, status?, active?, startDate, endDate, sent? })`. Ele monta `campaignMetric: sent == null ? [] : [{ messagesSent: sent }]`, com um cast para `RecurringCampaign`.

```ts
expect(campaignMessagesSent(campaign({ sent: undefined }))).toBe(0)
expect(campaignMessagesSent({ ...campaign({}), campaignMetric: [{ messagesSent: 20 }, { messagesSent: 10 }] } as RecurringCampaign)).toBe(30)
const list = [
  campaign({ id: 'a', name: 'Criativos outubro', createdAt: '2026-10-01T12:00:00Z', status: 'COMPLETED', sent: 26 }),
  campaign({ id: 'b', name: 'Lavar cortina', createdAt: '2026-10-05T12:00:00Z', status: 'IN_PROGRESS', sent: 230 }),
  campaign({ id: 'c', name: 'Black Friday', createdAt: '2026-11-10T12:00:00Z', status: 'COMPLETED', sent: 22 }),
  campaign({ id: 'd', name: 'Sem status', createdAt: '2026-11-20T12:00:00Z', active: true, sent: undefined }),
  campaign({ id: 'e', name: 'Antiga', createdAt: '2026-09-01T12:00:00Z', status: 'COMPLETED', sent: 5 }),
]
expect(getLiveCampaign(list)?.id).toBe('d')
expect(getRecentCampaigns(list).map((c) => c.id)).toEqual(['d', 'c', 'b', 'a'])
expect(formatReach(reachRatio(230, 3534))).toBe('6,5%')
expect(reachRatio(10, 0)).toBe(0)
expect(formatCampaignPeriod('2026-10-06T00:00:00.000Z', '2027-01-01T00:00:00.000Z', 2026)).toBe('06/10 a 01/01/2027')
expect(formatCampaignPeriod('2026-10-06T00:00:00.000Z', null, 2026)).toBe('desde 06/10')
expect(getContactsHeadline(3534)).toMatch(/^3,5\smil contatos prontos para voltar a lavar$/)
expect(getContactsHeadline(1)).toBe('1 contato pronto para voltar a lavar')
const actions = getContactsActions(list, 3534)
expect(actions[0]).toEqual({ id: 'coupon-campaign', emphasis: 'Criar campanha com cupom', text: ' para medir quem volta.', ctaLabel: 'Criar campanha', href: '/campaigns/recurring-campaigns?nova=1' })
expect(actions[1]).toEqual({ id: 'reach', emphasis: 'Aumentar o alcance:', text: ' a Black Friday chegou a 22 dos 3.534 contatos.', ctaLabel: 'Revisar envio', href: '/campaigns/recurring-campaigns' })
expect(getContactsActions([campaign({ status: 'COMPLETED', sent: 900, createdAt: '2026-11-01T00:00:00Z' })], 3534)).toHaveLength(1)
expect(getContactsActions([], 3534)).toHaveLength(1)
```

- [ ] **Step 2:** `yarn vitest run src/utils/dashboard/homeCampaigns.spec.ts`. Esperado: FAIL.
- [ ] **Step 3:** Implemente `homeCampaigns.ts`.
  - **Situação da campanha:** sempre por `resolveCampaignStatus`.
  - **Período:** `formatCampaignCalendarDateBr` em cada data. Tire `/${currentYear}` do fim quando bater com o ano atual.
  - **Ação de alcance:** usa a campanha mais recente cuja situação seja `COMPLETED` e só existe quando `contacts > 0` e `reachRatio < LOW_REACH`.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: regras da Início para lojas só com contatos`.

### Task 3: Nova campanha aberta pelo link

**Files:**
- Modify: `apps/lavperform-app/src/components/features/campaigns/recurring-campaign/CreateRecurringCampaignForm/CreateRecurringCampaignForm.tsx`
- Test: `apps/lavperform-app/src/components/features/campaigns/recurring-campaign/CreateRecurringCampaignForm/CreateRecurringCampaignForm.test.tsx`
- Modify: `apps/lavperform-app/src/components/features/campaigns/recurring-campaign/RecurringCampaignList/RecurringCampaignList.tsx`
- Test: `apps/lavperform-app/src/components/features/campaigns/recurring-campaign/RecurringCampaignList/RecurringCampaignList.test.tsx`

**Interfaces:**
- Consumes: `parseRfvParam` e `RFV_SEARCH_PARAM`.
- Produces: `CreateRecurringCampaignForm` ganha as props opcionais `defaultOpen?: boolean` e `initialSegmentation?: string[]`. Sem elas, nada muda.

- [ ] **Step 1: Write the failing test** `CreateRecurringCampaignForm.test.tsx`.
  - Mocke:
    - `@/context/AuthContext` com `{ selectedCompany: { id: 'c1' } }`;
    - `@/hooks/queries` com `useCreateCampaign: () => ({ mutateAsync: vi.fn() })`;
    - `./CardResume` com `CardResume: ({ formData }) => <div data-testid="resume">{formData?.segmentation?.join('|') ?? 'vazio'}</div>`.
  - `it('abre já com o público escolhido')`: com `defaultOpen` e `initialSegmentation={['em_risco']}`, o texto `Nova campanha` aparece como título do drawer e `resume` mostra `em_risco`.
  - `it('fica fechado sem defaultOpen')`: `resume` não existe.
- [ ] **Step 2:** `yarn vitest run src/components/features/campaigns/recurring-campaign/CreateRecurringCampaignForm`. Esperado: FAIL.
- [ ] **Step 3:** No formulário, inicie os estados com as props:
  - `useState(defaultOpen ?? false)`;
  - `useState<FormDataProps | null>(() => initialSegmentation?.length ? ({ segmentation: initialSegmentation } as FormDataProps) : null)`.

  `handleClose` continua zerando tudo. O passo Detalhes já lê `formData.segmentation` antes do alvo sugerido pelo tipo.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Write the failing test** `RecurringCampaignList.test.tsx`.
  - Mocke:
    - `useCampaigns` com `{ data: { data: [], meta: { total: 0 } }, isLoading: false }`;
    - `useAuth`;
    - `../CreateRecurringCampaignForm/CreateRecurringCampaignForm` com um componente que renderiza `<div data-testid="create" data-open={String(!!defaultOpen)} data-rfv={(initialSegmentation ?? []).join('|')} />` e um botão `fechar` que chama `onClose`.
  - Renderize em `MemoryRouter`, com um espião de `useLocation` que mostra `location.search` em `data-testid="search"`.
  - `it('abre a nova campanha com o público do link')`: com `?nova=1&rfv=em_risco`, `create` tem `data-open="true"` e `data-rfv="em_risco"`, e `search` fica vazio.
  - `it('abre sem público com rfv vazio')`: com `?nova=1&rfv=`, `data-open="true"` e `data-rfv=""`.
  - `it('não reabre depois de fechar')`: clique em `fechar`. `data-open` passa a `"false"`.
  - `it('sem nova=1 fica fechado')`: com `/campaigns/recurring-campaigns`, `data-open="false"`.
- [ ] **Step 6:** `yarn vitest run src/components/features/campaigns/recurring-campaign/RecurringCampaignList`. Esperado: FAIL.
- [ ] **Step 7:** Em `RecurringCampaignList`:
  - Guarde o pedido em estado no primeiro render: `useState<string[] | null>(() => searchParams.get('nova') === '1' ? parseRfvParam(searchParams.get(RFV_SEARCH_PARAM)) : null)`.
  - Num `useEffect` de montagem, apague `nova` e `rfv` da URL com `setSearchParams(prev => …, { replace: true })`.
  - Passe `defaultOpen={preset !== null}`, `initialSegmentation={preset ?? undefined}` e `onClose={() => setPreset(null)}` às duas instâncias de `CreateRecurringCampaignForm`.
- [ ] **Step 8:** Rode os dois testes. Esperado: PASS.
- [ ] **Step 9:** Commit: `feat: link abre a nova campanha com o público escolhido`.

### Task 4: Peças de apresentação da Início

**Files (todos em `apps/lavperform-app/src/components/features/dashboard/HomeOverview/`):**
- Create: `HomeHero.tsx`, `HomeDataSources.tsx`, `HomeKpiRow.tsx`, `HomeNextActions.tsx`, `index.ts`
- Test: `HomeOverviewParts.test.tsx`

**Interfaces:**
- Consumes: `HomeAction` (Task 1).
- Produces:
  - `HomeHero({ eyebrow, title, subtitle, aside }: { eyebrow: string; title: string; subtitle: string; aside?: { label: string; value: string; caption: string } | null })`.
    - Usa o fundo escuro e a grade do `DashboardHeroBanner` atual.
    - O título é um `Heading` `as="h2"`.
    - O `aside` só renderiza quando vem.
  - `type DataSourceItem = { id: string; icon: IconType; title: string; status: 'active' | 'soon' | 'off'; description: string; action?: { label: string; href: string } }`
  - `HomeDataSources({ items }: { items: DataSourceItem[] })`.
    - Título `De onde vêm seus números`.
    - Selos: `Ativo` (green), `Em breve` (gray), `Não conectada` (orange).
    - O botão é um `Link` do router e só aparece quando há `action`.
  - `type KpiItem = { id: string; label: string; value: string; caption: string; icon: IconType; highlight?: boolean; muted?: boolean; badge?: string }`
  - `HomeKpiRow({ items }: { items: KpiItem[] })`. A grade é `{ base: 1, sm: 2, lg: 4 }`. `highlight` usa `bg.inverted` e `muted` usa `fg.muted` no valor.
  - `HomeNextActions({ subtitle, actions }: { subtitle: string; actions: HomeAction[] })`.
    - Título `O que fazer agora`.
    - Cada linha tem `emphasis` em negrito, seguido de `text`, e um botão `Link`.
    - A primeira linha usa botão `solid`; as demais, `outline`.
    - Sem ações, não renderiza nada.

- [ ] **Step 1: Write the failing test** `HomeOverviewParts.test.tsx`, com `MemoryRouter` e `Provider`.
  - `it('topo mostra o cartão ao lado só quando vem')`: com `aside`, aparecem `Prioridade de hoje` e `70`. Sem `aside`, `Prioridade de hoje` não aparece.
  - `it('fonte em breve não tem botão')`: um item `soon` mostra `Em breve` e nenhum `link`. Um item `off` com `action` mostra o link `Conectar` com `href="/integrations"`.
  - `it('cards mostram valor e legenda')`: `Faturamento` / `Em breve` / `com a foto do fechamento` aparecem. O selo `Baixo` aparece quando vem.
  - `it('ações levam para o link e a primeira é a principal')`: dois `HomeAction`. Os links têm os `href` das ações e o texto `76 clientes esfriando` aparece. Sem ações, `O que fazer agora` não aparece.
- [ ] **Step 2:** `yarn vitest run src/components/features/dashboard/HomeOverview`. Esperado: FAIL.
- [ ] **Step 3:** Implemente os quatro componentes e o `index.ts`, que reexporta os quatro e os tipos.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: peças da nova Início`.

### Task 5: Base e campanhas recentes

**Files (em `HomeOverview/`):**
- Create: `HomeBaseHealth.tsx`, `HomeRecentCampaigns.tsx`
- Test: `HomeBaseHealth.test.tsx`, `HomeRecentCampaigns.test.tsx`

**Interfaces:**
- Consumes:
  - da Task 1: `BaseGroup`, `formatCount`, `getLostInsight`;
  - já existentes: `CustomerSummaryWidget`, `customersHrefForSegment` (`@/utils/customers/rfvSearchParam`) e `resolveCampaignStatus`;
  - da Task 2: `campaignMessagesSent`, `reachRatio`, `formatReach`, `CAMPAIGN_STATUS_LABEL`, `formatCampaignPeriod`.
- Produces:
  - `HomeBaseHealth({ groups, history }: { groups: BaseGroup[]; history: number })`.
    - Título `Como está sua base de clientes` e subtítulo `{history} clientes com histórico, por momento de compra.`
    - Barra com `role="img"` e `aria-label` listando "label: count" de cada grupo. Segmentos com `flexGrow = count`; os de contagem zero não aparecem.
    - Legenda com ponto colorido, label e número.
    - Aviso de `getLostInsight`, quando houver.
    - Abaixo, o `CustomerSummaryWidget` com `onSegmentationToggle` → `navigate(customersHrefForSegment(seg))`.
  - `HomeRecentCampaigns({ campaigns, contacts, now }: { campaigns: RecurringCampaign[]; contacts: number; now?: Date })`.
    - Título `Campanhas recentes` e subtítulo `Quantas pessoas cada campanha alcançou na sua base.`
    - Uma linha por campanha: nome, selo da situação, período, `{enviadas} enviadas`, `{%} da base` e uma barra fina.
    - Sem campanhas, mostra `Nenhuma campanha ainda.`

- [ ] **Step 1: Write the failing test** `HomeBaseHealth.test.tsx`. Mocke `@/context/CustomerSummaryContext` com um chip `{ segmentation: 'em_risco', label: 'Em risco', count: 374, icon: '' }`.
  - `it('mostra grupos, legenda e o aviso dos perdidos')`: com os grupos da Divina e `history=2815`, aparecem:
    - `2.815 clientes com histórico, por momento de compra.`;
    - `1.644`;
    - `Mais da metade da base está perdida.`;
    - a barra (`getByRole('img')`), com `aria-label` contendo `Perdidos: 1.644`.
  - `it('clicar no chip abre Clientes filtrado')`: com a rota `/customers` e um espião de `location.search`, o valor fica `?rfv=em_risco`.
  - `it('sem perdidos suficientes não há aviso')`: com `lost=5`, o texto `perdidos já são` não aparece.
- [ ] **Step 2: Write the failing test** `HomeRecentCampaigns.test.tsx`. Use o helper `campaign` da Task 2 (copie-o).
  - `it('mostra cada campanha com situação, período e alcance')`: `Lavar cortina`, `Em andamento`, `06/10 a 01/01/2027`, `230` e `6,5% da base`, com `now=new Date('2026-12-15T12:00:00Z')` e `contacts=3534`.
  - `it('lista vazia')`: `Nenhuma campanha ainda.`
- [ ] **Step 3:** `yarn vitest run src/components/features/dashboard/HomeOverview`. Esperado: FAIL nos dois arquivos novos.
- [ ] **Step 4:** Implemente os dois componentes.
- [ ] **Step 5:** Rode o mesmo comando. Esperado: PASS em todos os arquivos da pasta.
- [ ] **Step 6:** Commit: `feat: base por momento e campanhas recentes na Início`.

### Task 6: Montar a Início e tirar o que saiu

**Files:**
- Create: `HomeOverview/HomeBaseView.tsx`, `HomeOverview/HomeContactsView.tsx`, `HomeOverview/HomeEmptyView.tsx`, `HomeOverview/HomeOverview.tsx`
- Modify: `HomeOverview/index.ts` (exporta `HomeOverview`), `apps/lavperform-app/src/components/features/dashboard/index.ts`
- Modify: `apps/lavperform-app/src/pages/dashboard/DashboardPage/index.tsx`
- Test: `apps/lavperform-app/src/pages/dashboard/DashboardPage/DashboardPage.test.tsx` (reescrito)
- Delete:
  - `DashboardBaseSnapshot/` (os 2 arquivos);
  - `DashboardPlatformShowcase/` (os 4 arquivos);
  - `DashboardHeroBanner/DashboardHeroBanner.tsx`;
  - `DashboardIncentivizedSalesPanel/DashboardIncentivizedSalesPanel.tsx`.

  Tire também os exports deles do `index.ts` de dashboard.

**Interfaces:**
- Consumes:
  - `useDashboardCustomersInsights(companyId)`;
  - `useCampaigns(companyId)`, só na versão contatos;
  - `useAuth().selectedCompany.name`;
  - as Tasks 1, 2, 4 e 5.
- Produces:
  - `HomeOverview()`: lê os dados, mostra o esqueleto ou o erro e escolhe a versão.
  - `Home` passa a ser `AppContentLayout` (título `Início`) com `<HomeOverview />`.

Conteúdo de cada versão, seguindo o spec:

- **Base**
  - `HomeHero`:
    - `eyebrow` = nome da loja em maiúsculas;
    - `title` = `getBaseHeadline(summary.inactiveCustomers)`;
    - `subtitle` = `getBaseSubtitle(activeCustomers, newCustomers)`;
    - `aside` = `{ label: 'Prioridade de hoje', value: formatCount(np), caption: 'clientes que você não pode perder estão sumindo' }` quando `np > 0`; senão `null`.
  - `HomeDataSources`:
    - `Base de clientes`: `active`, `{formatCount(history)} clientes com histórico de compra, separados por momento.`;
    - `Contatos sem compra`, só se `leads > 0`: `active`, `{formatCount(leads)} contatos que ainda não lavaram na {loja}.`;
    - `Foto do fechamento`: `soon`, `Vai mostrar o faturamento e os ciclos de cada dia.`;
    - `QR code de pontos`: `soon`, `Vai mostrar quem veio à loja e quantas vezes.`
  - `HomeKpiRow`:
    - `Clientes ativos` (highlight), `compraram recentemente`;
    - `Para reconquistar`, `clientes que pararam de vir`;
    - `Clientes novos`, `entraram na base`;
    - `Faturamento` (muted, valor `Em breve`), `com a foto do fechamento`.

    Os valores usam `formatCompactCount`.
  - Em grade `{ base: '1fr', xl: '1.6fr 1fr' }`:
    - `HomeBaseHealth`;
    - `HomeNextActions` (`Ações a partir da sua base de clientes.`, `getBaseActions(segments, leads)`).
- **Contatos**
  - `HomeHero`:
    - `title` = `getContactsHeadline(leads)`;
    - `subtitle` = `Sua base já está aqui. Crie uma campanha com cupom para ver quem volta.`;
    - `aside`, quando há campanha no ar = `{ label: 'Campanha no ar agora', value: nome, caption: '{formatCount(enviadas)} mensagens enviadas desde {dd/MM}' }`.
  - `HomeDataSources`:
    - `Contatos do WhatsApp`: `active`, `{formatCount(leads)} contatos importados da sua lavanderia.`;
    - `Campanhas`:
      - com `meta.total > 0`: `active`, `{total} criadas, {m} em andamento.`;
      - senão: `off`, `Nenhuma ainda.`, com a ação `{ label: 'Criar campanha', href: newCampaignHref([]) }`.

      Enquanto as campanhas carregam, o card mostra `Carregando…`.
    - Foto do fechamento e QR code de pontos, como na versão base.
  - `HomeKpiRow`:
    - `Contatos na base` (highlight), `vindos do WhatsApp da loja`;
    - `Mensagens enviadas`, `nas {k} campanhas mais recentes`;
    - `Alcance da campanha no ar`: `formatReach` e `{enviadas} de {contatos}`, com o selo `Baixo` abaixo de `LOW_REACH`. Sem campanha no ar, valor `—` e legenda `nenhuma campanha no ar`;
    - `Faturamento`, como na versão base.
  - Em grade:
    - `HomeRecentCampaigns`;
    - `HomeNextActions` (`Para a {loja} começar a medir quem volta.`, `getContactsActions(campaigns, leads)`).
- **Vazia**
  - `HomeHero`: `Sua base ainda está vazia` e `Conecte o sistema da sua lavanderia para ver quem volta a lavar.`
  - `HomeDataSources`:
    - `Base de clientes`: `off`, `Conecte o sistema da sua lavanderia para trazer o histórico de compra.`, ação `{ label: 'Conectar', href: '/integrations' }`;
    - foto e QR como `soon`.
- **Carregando e erro**
  - Sem `data` e sem `isError`: esqueletos (um de 200px para o topo e quatro de 96px).
  - Sem `data` e com `isError`: `Não foi possível carregar sua base agora.`
  - Com `data`, a versão aparece mesmo que `isError` seja verdadeiro.

- [ ] **Step 1: Write the failing test.** Reescreva `DashboardPage.test.tsx`.
  - Mocke `@/hooks/queries` com estes espiões, todos devolvendo `{ data: undefined }`:
    - `useDashboardPerformance`, `useTodaySales`, `useTopBuyers`, `useDashboardDataFreshness`, `useIncentivizedSales`;
    - `useDashboardCustomersInsights` → estado mutável `insightsState`;
    - `useCampaigns` → estado mutável `campaignsState`.
  - Mocke também `useAuth` (loja `Divina Lavanderia`), `useCustomerSummary` e `AppContentLayout`, como no teste atual.
  - Testes:
    - `it('base: manchete, prioridade, fontes, números e ações')`: com os números da Divina, aparecem:
      - `DIVINA LAVANDERIA`;
      - a manchete casando `/2,6\smil clientes esperando para voltar a lavar/`;
      - `Prioridade de hoje`, `De onde vêm seus números` e dois `Em breve` (fontes) mais o valor `Em breve` do Faturamento;
      - `Como está sua base de clientes`;
      - o link `Chamar de volta` com `href="/campaigns/recurring-campaigns?nova=1&rfv=nao_posso_perder"`.

      `useCampaigns` não é chamado.
    - `it('base sem Não posso perder e sem leads')`: `Prioridade de hoje` e `Contatos sem compra` não aparecem.
    - `it('contatos: campanhas recentes e campanha no ar')`: com histórico zero, 3534 leads e `campaignsState` com a lista da Task 2, aparecem:
      - a manchete casando `/3,5\smil contatos prontos/`;
      - `Campanha no ar agora`;
      - `Campanhas recentes`;
      - `Revisar envio`.
    - `it('vazia: leva para Integrações')`: com tudo zero, aparece o link `Conectar` com `href="/integrations"`.
    - `it('erro sem dado mostra mensagem; com dado mantém a tela')`.
    - `it('não busca dados em tempo real')`: os cinco espiões do tempo real não são chamados.
- [ ] **Step 2:** `yarn vitest run src/pages/dashboard/DashboardPage`. Esperado: FAIL.
- [ ] **Step 3:** Implemente as três versões, o `HomeOverview` e a nova `Home`. Depois apague os arquivos listados e os exports.
- [ ] **Step 4:** Rode o teste da página. Esperado: PASS. Depois rode `grep -rn "DashboardBaseSnapshot\|DashboardPlatformShowcase\|DashboardHeroBanner\|DashboardIncentivizedSalesPanel" src`. Esperado: nada.
- [ ] **Step 5:** Commit: `feat: Início com os números da loja`.

### Task 7: Vendas incentivadas em Relatórios

**Files:**
- Modify: `apps/lavperform-app/src/pages/customers/CustomerReportsPage/index.tsx`
- Test: `apps/lavperform-app/src/pages/customers/CustomerReportsPage/CustomerReportsPage.test.tsx`

**Interfaces:**
- Consumes: `IncentivizedSalesCard` (`@/components`) e `useAuth().selectedCompany.showIncentivizedSales`.

- [ ] **Step 1: Write the failing test.** No teste existente, mocke `IncentivizedSalesCard` como `<div>Vendas incentivadas</div>` em `@/components`.
  - `it('mostra vendas incentivadas quando a empresa usa')`: com `showIncentivizedSales: true`, o texto aparece.
  - `it('esconde quando a empresa não usa')`: com `false`, o texto não aparece.
- [ ] **Step 2:** `yarn vitest run src/pages/customers/CustomerReportsPage`. Esperado: FAIL.
- [ ] **Step 3:** Renderize `IncentivizedSalesCard` depois do `Resumo do dia`, só quando `showIncentivizedSales === true`.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: vendas incentivadas passam para Relatórios`.

## Verificação final

- **Suíte:** `yarn vitest run`. Esperado: tudo passa, exceto a falha antiga e conhecida `social-publishing.spec.tsx > detalhe do post > pede confirmação antes de cancelar`, que depende da data.
- **Lint:** `yarn eslint` nos arquivos tocados. Esperado: exit 0.
- **Tipos:** `yarn tsc -p tsconfig.app.json --noEmit 2>&1 | grep -E "utils/dashboard|HomeOverview|DashboardPage|RecurringCampaignList|CreateRecurringCampaignForm|CustomerReportsPage"`. Esperado: nada.
- **Build:** `npx vite build`. Esperado: exit 0.
- **Conflitos:** `git merge-tree --write-tree origin/main HEAD`. Esperado: sem conflitos.
