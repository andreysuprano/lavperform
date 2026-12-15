# Início como vitrine da plataforma

Data: 2026-12-15
Status: aprovado

## Por quê

A Início hoje é um painel do dia: vendas, ciclos, ranking e compras que mudam a cada venda sincronizada. Quando a integração atrasa, o dono vê números parados e desconfia da plataforma. A Início passa a mostrar a base como está e a vender o que a plataforma faz. Os números do dia viram relatórios em Clientes. O que fala de trazer dados vai para Integrações.

## Objetivos

- Início sem nada que dependa de atualização em tempo real.
- Início mostra o retrato da base e apresenta os recursos da plataforma.
- Os relatórios do dia continuam existindo, dentro de Clientes.
- O selo "Dados atualizados em…" fica em Integrações.

## Fora de escopo

- Mudar os cálculos, endpoints ou a API.
- Criar relatórios novos. Os que saem da Início vão como estão.
- Redesenhar Integrações além de receber o selo.

## Anti-objetivos

- Perder um relatório que existe hoje.
- Mostrar na vitrine um recurso que a empresa não acessa (Tráfego sem permissão, Agente de IA e Landing Page fora do white-label).

## Abordagens

1. **Reorganizar componentes que já existem (escolhida).** Os componentes do dia mudam de página sem mudar por dentro. A Início ganha só a vitrine e o bloco da base. É pouco código e não muda nenhum número.
2. **Início dinâmica por estado da conta.** A vitrine mostraria só o que a empresa ainda não usa, como "Você ainda não tem campanha ativa". Vende melhor, mas precisa consultar o estado de cada recurso. Fica para depois.
3. **Relatórios em abas dentro da página Clientes.** Misturaria os relatórios com a tabela da base. Uma página própria no submenu é mais fácil de achar.

## Desenho

### Início (`/dashboard`)

1. **Saudação.** Fica como está, com um subtítulo novo, sem citar vendas do dia: "Sua base, seus resultados e tudo o que a plataforma faz por você." O painel de vendas incentivadas continua, porque mostra o resultado gerado pela plataforma.
2. **"Sua base hoje".** São quatro cards: Total de clientes, Clientes ativos, Reconquista e Novos (todos vêm de `useDashboardCustomers`). Abaixo, a Segmentação RFV. Clicar num segmento abre Clientes (`/customers`) já filtrado por ele.
3. **"Explore a plataforma".** Substitui os Atalhos. Cada recurso ganha um card com ícone, nome, uma linha de benefício e um botão:
   - Campanhas de fidelização → `/campaigns/recurring-campaigns`
   - Agente de IA → `/whitelabel/ai-agent` (só com white-label ativo)
   - Canais / WhatsApp → `/channels`
   - Tráfego → `/trafego` (só com `traffic.read`)
   - Landing Page → `/whitelabel/landing-page` (só com white-label ativo)
   - Academy → `/academy`

   A visibilidade segue as mesmas regras do menu (`useAppMenuItems`, `companyHasTrafficRead`, `useWhitelabelActive`).

Saem da Início: os cards "Resumo do dia" (vendas e ciclos do dia), o selo de dados, o ranking "Quem mais gasta / Quem mais compra" e a tabela "Compras do dia".

```
┌ Bom dia, Ana ─────────────────────────────┬ Vendas incentivadas ┐
│ Sua base, seus resultados e tudo o que…   │ R$ 12.340           │
└───────────────────────────────────────────┴─────────────────────┘
Sua base hoje
[Total 4.210] [Ativos 1.380] [Reconquista 920] [Novos 64]
Segmentação RFV  [Campeões 120] [Leais 340] [Em risco 210] …

Explore a plataforma
[Campanhas]  [Agente de IA]  [Canais]
[Tráfego]    [Landing Page]  [Academy]
```

### Clientes → Relatórios (`/customers/reports`)

Item novo no submenu de Clientes, "Relatórios". A página tem, nesta ordem e do jeito que estão hoje: o resumo do dia (Vendas do dia, Ciclos do dia), o ranking do mês e Compras do dia. As regras atuais continuam valendo: ciclos só no self-service, a lista de compras do dia com o botão de mostrar e ocultar, e o seletor de mês do ranking.

Os cards de base (Ativos, Reconquista, Novos) não se repetem aqui, porque já estão na Início e em Clientes.

### Integrações (`/integrations`)

O selo "Dados atualizados em 02/12 às 14:32 · VM Lav" (`DashboardDataFreshness`) vai para o topo da página, acima da lista de integrações. Os estados e o texto continuam os mesmos.

## Testes

- A Início não renderiza vendas do dia, ciclos, ranking, compras do dia nem o selo.
- A Início renderiza "Sua base hoje" e "Explore a plataforma".
- A vitrine esconde Tráfego sem `traffic.read` e esconde Agente de IA e Landing Page sem white-label.
- Relatórios renderiza o resumo do dia, o ranking e as compras do dia.
- Integrações renderiza o selo.
- O menu de Clientes tem o item "Relatórios".
- Clicar num segmento RFV na Início leva a Clientes com o filtro aplicado.

## Decisões minhas

- O subtítulo da saudação e as linhas de benefício da vitrine. O texto final pode ser trocado na revisão.
- O nome "Relatórios" e a rota `/customers/reports`.
- O filtro de segmento vai na URL (`/customers?rfv=…`), para o clique na Início funcionar.

## Para quem for construir

Nomes dos componentes novos, o título no celular (`phoneTitle.ts`) para a rota nova e o skeleton de carregamento da página Relatórios.
