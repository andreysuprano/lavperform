# Início como vitrine — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Início mostra a base e vende os recursos da plataforma. Os números do dia vão para Clientes → Relatórios, e o selo de dados vai para Integrações.

**Architecture:** Só frontend, em `apps/lavperform-app`. Os componentes do dia (`DashboardOpsMetrics`, `DashboardTopCustomersRank`, `DashboardTodaySales`) mudam de página. A Início ganha dois componentes novos: `DashboardBaseSnapshot` e `DashboardPlatformShowcase`. O filtro RFV de Clientes passa a ler e gravar `?rfv=` na URL. Nenhum endpoint muda.

**Tech Stack:** React 19 + Vite, Chakra UI v3, react-router-dom, @tanstack/react-query (via `@/hooks/queries`), Vitest + Testing Library (jsdom), react-icons.

**Spec:** `docs/superpowers/specs/2026-12-15-home-vitrine-design.md`

## Global Constraints

- Branch `feat/home-vitrine` no worktree `.worktrees/home-vitrine`, criada de `origin/main`.
- Interface em português do Brasil. O azul claro da marca nunca é cor de texto sobre fundo claro (`PRODUCT.md`).
- Visibilidade da vitrine com as mesmas regras do menu: `companyHasTrafficRead(selectedCompany?.permissions)` (`@/utils/tracking/traffic-access`) e `useWhitelabelActive().isActive` (`@/whitelabel/hooks`).
- Os relatórios vão como estão. Nenhuma regra muda: ciclos só no self-service, o botão de mostrar e ocultar as compras do dia e o seletor de mês do ranking.
- Rota nova `/customers/reports`, rótulo de menu "Relatórios".
- Textos fixos:
  - subtítulo da saudação: `Sua base, seus resultados e tudo o que a plataforma faz por você.`
  - seções da Início: `Sua base hoje` e `Explore a plataforma`
- Todo arquivo de teste chama `cleanup()` no `afterEach` e renderiza dentro de `<Provider>` (`@/components`), como em `DashboardOpsMetrics.test.tsx`.
- Comandos rodam em `apps/lavperform-app` do worktree. Teste: `yarn vitest run <caminho>`. Tipos: `yarn tsc -p tsconfig.app.json --noEmit`.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **`?rfv=` vazio, repetido ou com espaços.** Clientes abre sem quebrar e ignora o que estiver vazio ou repetido. Teste na Task 1.
2. **Desmarcar um segmento depois de chegar pelo link.** A URL acompanha a tela. Ao recarregar, aparece o que estava na tela, não o filtro antigo. Teste na Task 1.
3. **Erro ao carregar a base na Início.** Aparece uma mensagem, não cards zerados que pareçam a base real. Teste na Task 2.
4. **Empresa sem lista de permissões (`permissions` indefinido).** A vitrine mostra Tráfego, igual ao menu (`companyHasTrafficRead` devolve `true`). Teste na Task 3.
5. **A Início não busca dados em tempo real.** `useDashboardPerformance`, `useTodaySales`, `useTopBuyers` e `useDashboardDataFreshness` não são chamados na Início. Teste na Task 6.

---

### Task 0: Preparar o worktree

- [ ] **Step 1:** Na raiz do worktree, rode `yarn install`. Esperado: termina sem erro e cria `node_modules`.
- [ ] **Step 2:** Em `apps/lavperform-app`, rode `yarn vitest run src/components/features/dashboard`. Esperado: os testes atuais passam (`DashboardOpsMetrics`, `DashboardDataFreshness`).

### Task 1: Filtro RFV de Clientes na URL

**Files:**
- Create: `apps/lavperform-app/src/utils/customers/rfvSearchParam.ts`
- Test: `apps/lavperform-app/src/utils/customers/rfvSearchParam.spec.ts`
- Modify: `apps/lavperform-app/src/pages/customers/CustomersPage/index.tsx`
- Test: `apps/lavperform-app/src/pages/customers/CustomersPage/CustomersPage.test.tsx`

**Interfaces:**
- Produces:
  - `RFV_SEARCH_PARAM = 'rfv'`
  - `parseRfvParam(value: string | null): string[]`
  - `serializeRfvParam(segmentations: string[]): string | null`. Devolve `null` com a lista vazia.
  - `customersHrefForSegment(segmentation: string): string`. Devolve `/customers?rfv=<encodeURIComponent(segmentation)>`.

- [ ] **Step 1: Write the failing test** `rfvSearchParam.spec.ts`

```ts
expect(parseRfvParam(null)).toEqual([])
expect(parseRfvParam('')).toEqual([])
expect(parseRfvParam(' Campeões , ,Leais,Campeões ')).toEqual(['Campeões', 'Leais'])
expect(serializeRfvParam([])).toBeNull()
expect(serializeRfvParam(['Campeões', 'Leais'])).toBe('Campeões,Leais')
expect(customersHrefForSegment('Em risco')).toBe('/customers?rfv=Em%20risco')
```

- [ ] **Step 2:** `yarn vitest run src/utils/customers/rfvSearchParam.spec.ts`. Esperado: FAIL, módulo não existe.
- [ ] **Step 3:** Implemente as quatro funções em `rfvSearchParam.ts`. O parse separa por vírgula, faz trim, descarta vazios e remove repetidos mantendo a ordem.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Write the failing test** `CustomersPage.test.tsx`
  - Mocke `../DetailClientsPage`: `CustomerTableSection` renderiza `<div data-testid="table">{rfvClassifications?.join('|') ?? 'all'}</div>`.
  - Mocke `@/components` mantendo o original e trocando:
    - `AppContentLayout` por um que renderiza só os `children`;
    - `CustomerSummaryWidget` por botões, um por segmento (`Campeões`, `Leais`), que chamam `onSegmentationToggle`.
  - Renderize dentro de `MemoryRouter` com `initialEntries`.
  - `it('aplica o filtro vindo de ?rfv=')`: com `/customers?rfv=Campeões`, a tabela mostra `Campeões`.
  - `it('desmarca e grava na URL')`: com `/customers?rfv=Campeões`, clique em `Campeões`. A tabela mostra `all`. Clique em `Leais`. A tabela mostra `Leais`. Confira a URL com um `useLocation` espião que renderiza `location.search` num `data-testid="search"`: o valor é `?rfv=Leais`.
- [ ] **Step 6:** `yarn vitest run src/pages/customers/CustomersPage`. Esperado: FAIL.
- [ ] **Step 7:** Em `CustomersPage`, troque o `useState` por `useSearchParams`:
  - a seleção vem de `parseRfvParam(searchParams.get(RFV_SEARCH_PARAM))`;
  - o toggle grava com `serializeRfvParam` usando `setSearchParams(..., { replace: true })`;
  - quando o valor é `null`, o parâmetro sai da URL.
- [ ] **Step 8:** Rode os dois testes. Esperado: PASS.
- [ ] **Step 9: Commit** `feat: guarda o filtro RFV de Clientes na URL`

### Task 2: Bloco "Sua base hoje"

**Files:**
- Create: `apps/lavperform-app/src/components/features/dashboard/DashboardBaseSnapshot/DashboardBaseSnapshot.tsx`
- Test: `.../DashboardBaseSnapshot/DashboardBaseSnapshot.test.tsx`
- Modify: `apps/lavperform-app/src/components/features/dashboard/index.ts`. Adiciona o export.

**Interfaces:**
- Consumes:
  - `customersHrefForSegment` (Task 1);
  - `useDashboardCustomers(companyId)` → `{ data?: DashCustomersProps, isLoading, isError }`;
  - `CustomerSummaryWidget` (`onSegmentationToggle?: (segmentation: string) => void`);
  - `MetricCard` (`label`, `value`, `valueType: 'number'`, `icon`, `size="sm"`).
- Produces: `DashboardBaseSnapshot(): JSX.Element`, sem props.

O bloco tem:
- o título `Sua base hoje` (Heading `size="md"`, igual ao antigo "Resumo do dia");
- uma grade de quatro `MetricCard`, nesta ordem:

  | Rótulo | Campo | Ícone |
  |---|---|---|
  | `Total de clientes` | `totalCustomers` | `LuUsers` |
  | `Clientes ativos` | `activeCustomers` | `LuUserRoundCheck` |
  | `Reconquista` | `inactiveCustomers` | `LuUserRoundMinus` |
  | `Novos` | `newCustomers` | `LuUserRoundPlus` |

- abaixo, o rótulo `Segmentação RFV` e o `CustomerSummaryWidget`. O `onSegmentationToggle` chama `navigate(customersHrefForSegment(seg))`.

Carregando, mostra 4 `Skeleton` de 96px. Com erro, mostra `Não foi possível carregar a base agora.` em `fg.muted`, sem os cards.

- [ ] **Step 1: Write the failing test** `DashboardBaseSnapshot.test.tsx`
  - Mocke `@/hooks/queries`, `@/context/AuthContext` e `MetricCard`, como em `DashboardOpsMetrics.test.tsx`.
  - Mocke `@/context/CustomerSummaryContext` com `customersSummary: [{ segmentation: 'Em risco', label: 'Em risco', count: 3, icon: '' }]`.
  - Renderize em `MemoryRouter` com um `Routes` que tenha `/customers` mostrando `location.search`.
  - `it('mostra os quatro números da base em ordem')`: os textos dos cards são `['Total de clientes:40', 'Clientes ativos:10', 'Reconquista:3', 'Novos:2']`.
  - `it('leva ao segmento em Clientes')`: clicar em `Em risco` leva a `?rfv=Em%20risco`.
  - `it('mostra aviso em vez de zeros no erro')`: com `{ isError: true, data: undefined }`, aparece `Não foi possível carregar a base agora.` e nenhum `metric-card`.
- [ ] **Step 2:** `yarn vitest run src/components/features/dashboard/DashboardBaseSnapshot`. Esperado: FAIL.
- [ ] **Step 3:** Implemente o componente e o export.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: mostra a base de hoje na Início`

### Task 3: Vitrine "Explore a plataforma"

**Files:**
- Create: `apps/lavperform-app/src/components/features/dashboard/DashboardPlatformShowcase/platformShowcaseItems.ts`
- Test: `.../DashboardPlatformShowcase/platformShowcaseItems.spec.ts`
- Create: `.../DashboardPlatformShowcase/DashboardPlatformShowcase.tsx`
- Test: `.../DashboardPlatformShowcase/DashboardPlatformShowcase.test.tsx`
- Modify: `apps/lavperform-app/src/components/features/dashboard/index.ts`

**Interfaces:**
- Produces:
  - `type ShowcaseItem = { id: string; title: string; description: string; cta: string; href: string; icon: IconType }`
  - `getPlatformShowcaseItems(opts: { hasTrafficRead: boolean; isWhitelabelActive: boolean }): ShowcaseItem[]`
  - `DashboardPlatformShowcase(): JSX.Element`, sem props.

Itens, nesta ordem e com estes textos:

| id | title | description | cta | href | icon | quando |
|---|---|---|---|---|---|---|
| `campaigns` | Campanhas de fidelização | Traga o cliente de volta com mensagens automáticas no WhatsApp. | Criar campanha | `/campaigns/recurring-campaigns` | `LuCalendarSync` | sempre |
| `ai-agent` | Agente de IA | Atendimento no WhatsApp a qualquer hora, com a cara da sua lavanderia. | Configurar agente | `/whitelabel/ai-agent` | `LuBot` | white-label ativo |
| `channels` | Canais de comunicação | Conecte o WhatsApp e fale com toda a base num só lugar. | Ver canais | `/channels` | `LuRadio` | sempre |
| `traffic` | Tráfego pago | Veja quantos clientes e vendas seus anúncios trazem. | Ver tráfego | `/trafego` | `LuMegaphone` | `hasTrafficRead` |
| `landing-page` | Landing Page | Uma página da sua lavanderia pronta para receber clientes. | Montar página | `/whitelabel/landing-page` | `RiPagesLine` | white-label ativo |
| `academy` | Academy | Aulas curtas para vender mais com a plataforma. | Assistir aulas | `ACADEMY_MENU_ITEM.href` | `PiMonitorPlay` | sempre |

O componente:
- mostra o título `Explore a plataforma` e uma grade `{ base: 1, md: 2, xl: 3 }`;
- tem um card por item, todo clicável (`RouterLink`), com o ícone na caixa `colorPalette.subtle`, o título, a descrição e o CTA com `LuArrowRight`;
- segue o estilo de card de `DashboardQuickLinks`, inclusive a superfície no celular (`useShellMode`, `shellDark`);
- lê as opções de `useAuth().selectedCompany?.permissions` → `companyHasTrafficRead` e de `useWhitelabelActive().isActive`.

- [ ] **Step 1: Write the failing test** `platformShowcaseItems.spec.ts`

```ts
const ids = (o) => getPlatformShowcaseItems(o).map((i) => i.id)
expect(ids({ hasTrafficRead: true, isWhitelabelActive: true }))
  .toEqual(['campaigns', 'ai-agent', 'channels', 'traffic', 'landing-page', 'academy'])
expect(ids({ hasTrafficRead: false, isWhitelabelActive: false }))
  .toEqual(['campaigns', 'channels', 'academy'])
expect(getPlatformShowcaseItems({ hasTrafficRead: true, isWhitelabelActive: true })
  .find((i) => i.id === 'campaigns')).toMatchObject({ href: '/campaigns/recurring-campaigns', cta: 'Criar campanha' })
```

- [ ] **Step 2:** `yarn vitest run src/components/features/dashboard/DashboardPlatformShowcase`. Esperado: FAIL.
- [ ] **Step 3:** Implemente `platformShowcaseItems.ts`.
- [ ] **Step 4: Write the failing test** `DashboardPlatformShowcase.test.tsx`
  - Mocke `@/context/AuthContext` e `@/whitelabel/hooks`.
  - `it('mostra Tráfego quando a empresa não tem lista de permissões')`: com `permissions: undefined`, existe o link `Tráfego pago` com `href="/trafego"`.
  - `it('esconde Tráfego sem traffic.read')`: com `permissions: ['customers.read']`, não há `Tráfego pago`.
  - `it('esconde Agente de IA e Landing Page sem white-label')`: com `isActive: false`, não há esses dois títulos.
- [ ] **Step 5:** Implemente `DashboardPlatformShowcase.tsx` e o export.
- [ ] **Step 6:** Rode o mesmo comando. Esperado: PASS nos dois arquivos.
- [ ] **Step 7: Commit** `feat: apresenta os recursos da plataforma na Início`

### Task 4: Clientes → Relatórios

**Files:**
- Modify: `apps/lavperform-app/src/components/features/dashboard/DashboardOpsMetrics/DashboardOpsMetrics.tsx`. Ficam só os cards do dia.
- Modify: `.../DashboardOpsMetrics/DashboardOpsMetrics.test.tsx`
- Create: `apps/lavperform-app/src/pages/customers/CustomerReportsPage/index.tsx`
- Test: `apps/lavperform-app/src/pages/customers/CustomerReportsPage/CustomerReportsPage.test.tsx`
- Modify: `apps/lavperform-app/src/routes/private.routes.tsx`
- Modify: `apps/lavperform-app/src/utils/constants/appMenuLinks.ts`
- Modify: `apps/lavperform-app/src/utils/constants/appMenuLinks.spec.ts`

**Interfaces:**
- Produces: `CustomerReportsPage(): JSX.Element` exportada por nome, carregada em `lazy()` como as outras páginas.

**O que muda em cada arquivo:**
- **`DashboardOpsMetrics`:** sai `useDashboardCustomers` e saem os cards Clientes ativos, Reconquista e Novos.
  - Ficam `Vendas do dia` (R$), `Vendas do dia` (quantidade) e `Ciclos do dia` (só no self-service).
  - As colunas passam a ser `{ base: 1, sm: 2, md: 3 }` no self-service e `{ base: 1, sm: 2 }` nos outros.
- **`CustomerReportsPage`:**
  - usa `AppContentLayout` com `icon={<LuFileChartColumn />}` e `title="Relatórios"`;
  - tem um `Stack gap={8}` com:
    1. Heading `Resumo do dia`, com o subtítulo `Números que importam agora na operação.` e `DashboardOpsMetrics`;
    2. `DashboardTopCustomersRank`;
    3. `DashboardTodaySales`.
- **Rota:** `/customers/reports` vai para `CustomerReportsPage`.
- **Menu:** em Clientes, logo depois de `Base de clientes`, entra `{ label: 'Relatórios', href: '/customers/reports', icon: LuFileChartColumn }`.

- [ ] **Step 1: Write the failing tests**
  - Em `DashboardOpsMetrics.test.tsx`:
    - self-service: os cards são `['Vendas do dia', 'Vendas do dia', 'Ciclos do dia']`;
    - outros modelos: os cards são `['Vendas do dia', 'Vendas do dia']`;
    - o mock não precisa mais de `useDashboardCustomers`.
  - Em `appMenuLinks.spec.ts`, `it('Clientes tem Relatórios depois de Base de clientes')`: os `href` dos links de Clientes são `['/customers/insights', '/customers/CustomerBase', '/customers/reports', '/customers/audiences', '/customers/custom-send-lists', '/customers/clientDetails']`.
  - `CustomerReportsPage.test.tsx`:
    - mocke `@/components` mantendo o original e trocando:
      - `AppContentLayout` por um que renderiza `title` e `children`;
      - `DashboardOpsMetrics`, `DashboardTopCustomersRank` e `DashboardTodaySales` por `<div>` com o próprio nome;
    - `it('mostra o resumo do dia, o ranking e as compras do dia')`: os três aparecem nessa ordem, depois de `Resumo do dia`.
- [ ] **Step 2:** `yarn vitest run src/components/features/dashboard/DashboardOpsMetrics src/utils/constants src/pages/customers/CustomerReportsPage`. Esperado: FAIL.
- [ ] **Step 3:** Faça as quatro mudanças da lista acima.
- [ ] **Step 4:** Rode o mesmo comando e também `src/components/layout/AppLayout/AppSidebar.test.tsx`. Esperado: PASS. O teste da sidebar não confere sub-itens de Clientes; se algum conferir, atualize-o com `Relatórios`.
- [ ] **Step 5: Commit** `feat: leva os relatórios do dia para Clientes`

### Task 5: Selo de dados em Integrações

**Files:**
- Modify: `apps/lavperform-app/src/pages/settings/IntegrationPage/index.tsx`
- Test: `apps/lavperform-app/src/pages/settings/IntegrationPage/IntegrationPage.test.tsx`

- [ ] **Step 1: Write the failing test** `IntegrationPage.test.tsx`
  - Mocke `@/components` mantendo o original e trocando:
    - `AppContentLayout` por um que renderiza só os `children`;
    - `CompanyIntegrationList` por `<div>lista</div>`.
  - Mocke `@/context/AuthContext` e `useDashboardDataFreshness` com `{ data: { lastReceivedAt: new Date().toISOString(), lastSourceName: 'VM Lav', connectedSources: ['VM Lav'] } }`.
  - `it('mostra o selo acima da lista')`: o texto `/^Dados atualizados em .* · VM Lav$/` aparece antes de `lista` no documento (`compareDocumentPosition`).
- [ ] **Step 2:** `yarn vitest run src/pages/settings/IntegrationPage`. Esperado: FAIL.
- [ ] **Step 3:** Em `IntegrationPage`, envolva o conteúdo em `Stack gap={4}`, com `DashboardDataFreshness` antes de `CompanyIntegrationList`. O selo continua sumindo sozinho quando não há o que mostrar.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: mostra a última atualização de dados em Integrações`

### Task 6: Montar a nova Início

**Files:**
- Modify: `apps/lavperform-app/src/pages/dashboard/DashboardPage/index.tsx`
- Modify: `apps/lavperform-app/src/components/features/dashboard/DashboardHeroBanner/DashboardHeroBanner.tsx`. Só o subtítulo.
- Delete: `apps/lavperform-app/src/components/features/dashboard/DashboardQuickLinks/DashboardQuickLinks.tsx` e o export em `components/features/dashboard/index.ts`
- Test: `apps/lavperform-app/src/pages/dashboard/DashboardPage/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `DashboardBaseSnapshot` (Task 2), `DashboardPlatformShowcase` (Task 3).

A `Home` fica assim: `AppContentLayout` (título `Início`) → `Stack gap={8}` com `DashboardHeroBanner`, `DashboardBaseSnapshot` e `DashboardPlatformShowcase`, nessa ordem. Saem:
- o Heading `Resumo do dia`;
- `DashboardDataFreshness`;
- `DashboardOpsMetrics`;
- o `CustomerSummaryWidget` solto, que agora está dentro do snapshot;
- `DashboardQuickLinks`;
- `DashboardTopCustomersRank`;
- `DashboardTodaySales`.

- [ ] **Step 1: Write the failing test** `DashboardPage.test.tsx`
  - Mocke `@/hooks/queries` com `vi.fn()` para:
    - `useDashboardPerformance`, `useTodaySales`, `useTopBuyers` e `useDashboardDataFreshness`;
    - `useDashboardCustomers`, devolvendo dados;
    - `useIncentivizedSales`, devolvendo `{ data: undefined }`.
  - Mocke `@/context/AuthContext` com uma empresa sem `showIncentivizedSales`, `@/whitelabel/hooks` e `@/context/CustomerSummaryContext`.
  - Mocke `AppContentLayout` (mantendo o resto de `@/components`) por um que renderiza só os `children`. Renderize em `MemoryRouter`.
  - `it('mostra a base e a vitrine')`: existem `Sua base hoje` e `Explore a plataforma`.
  - `it('não mostra nada do dia')`: não existem `Resumo do dia`, `Vendas do dia`, `Compras do dia`, `Quem mais gasta` nem `/Dados atualizados|Aguardando/`.
  - `it('não busca dados em tempo real')`: os quatro `vi.fn()` de tempo real têm `not.toHaveBeenCalled()`.
- [ ] **Step 2:** `yarn vitest run src/pages/dashboard`. Esperado: FAIL.
- [ ] **Step 3:** Remonte a `Home` e troque o subtítulo em `DashboardHeroBanner` por `Sua base, seus resultados e tudo o que a plataforma faz por você.` Apague `DashboardQuickLinks` e o export dele.
- [ ] **Step 4:** Rode o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Verificação geral em `apps/lavperform-app`:
  - `yarn vitest run`: tudo PASS;
  - `yarn tsc -p tsconfig.app.json --noEmit`: sem erros;
  - `yarn eslint src/pages/dashboard src/pages/customers src/pages/settings/IntegrationPage src/components/features/dashboard src/utils/customers src/utils/constants`: sem erros.
- [ ] **Step 6:** Suba o app (`yarn dev` na raiz) e abra `/dashboard`, `/customers/reports`, `/integrations` e `/customers?rfv=<um segmento real>`, no desktop e no celular (largura 390px). Confira que cada tela mostra o que o spec descreve.
- [ ] **Step 7: Commit** `feat: transforma a Início em vitrine da plataforma`
