# Telefones bloqueados: importar arquivo, paginar e buscar

Data: 2026-12-09 · Tamanho: mudança pequena · Base: PR #183 (e02516a)

## Por quê

A lista de telefones bloqueados do agente de IA (aba Filtros) hoje é um campo de
tags: cada número é digitado um a um, e a lista toda aparece de uma vez. Lavanderias
querem bloquear muitos números de uma vez (lista exportada de outro sistema) e
conferir se uma pessoa já está bloqueada.

## Objetivos

- Importar um arquivo **.csv** ou **.xlsx** com vários telefones de uma vez.
- Lista paginada, **mais recentes primeiro**.
- Busca por número para saber se alguém já está na lista.

## Fora do escopo

- Tabela própria por número com data de inclusão (avaliado e descartado; ver Abordagens).
- Arquivo .xls antigo (Excel 97–2003).
- Mudar a pergunta do assistente (wizard) ou a checagem no lavai-agent.

## Abordagens

| | Abordagem | Troca |
|---|---|---|
| A | Tabela `agent_blocked_phones` (um registro por número, com `createdAt`), paginação e busca no servidor | Aguenta listas enormes e edições simultâneas; mexe nas três camadas e exige migração |
| **B (escolhida)** | **Modelo do foodchat**: mantém `blocked_phones TEXT[]`; busca, paginação e importação no navegador; limite de 2000 números | Sem migração e o dado continua igual ao de hoje; regrava a lista inteira ao salvar |

Escolhida B porque já funciona bem no foodchat (`apps/web/src/features/ai-agent/components/blocked-phones-input.tsx`)
e o lavperform já guarda o dado do mesmo jeito. Com o limite de 2000, a lista é pequena o bastante para o navegador.

## Design

**Dado:** nada muda no banco. O array continua na ordem em que os números entram; o mais recente é o último.

**Componente novo `BlockedPhonesInput`** (Chakra, substitui o `TagsInput` do campo na `FiltersTab`), portado do foodchat:

- Campo com máscara `(11) 99999-9999`; Enter adiciona. Rejeita inválido e repetido
  (mesmo celular com ou sem o nono dígito conta como repetido).
- Botão **Importar arquivo** (`.csv`, `.xlsx`). Só **acrescenta** à lista. Resumo depois:
  "X números adicionados · Y já estavam na lista · Z inválidos ignorados (amostra)".
  Se os novos estourarem o limite de 2000, nada é importado e a mensagem diz quantos cabem.
- Lista em ordem inversa (mais recentes primeiro), 50 por página, botão X para remover.
- Busca pelos dígitos; um número completo também acha a versão com ou sem o nono dígito.
  Contador "N encontrados de M".
- Depois de adicionar ou importar, a busca é limpa e a lista volta para a página 1.
- As mudanças valem ao clicar em **Salvar** da aba, como hoje.

**Leitura do arquivo (diferente do foodchat):**

- Se a primeira linha tiver uma coluna cujo nome contenha telefone, celular, whatsapp,
  fone ou phone (sem considerar maiúsculas e acentos), só essa coluna é lida e a primeira linha é ignorada.
- Senão, lê só a **primeira coluna** de todas as linhas. Uma célula sem dígitos (cabeçalho) é ignorada.
- Isso evita que CPF ou outros números de 11 dígitos de outras colunas entrem como celular.
- CSV: separador vírgula, ponto e vírgula ou tab, detectado pelo papaparse (já instalado no app).
- XLSX: primeira aba, lida no navegador com `read-excel-file` (pequena, só .xlsx),
  carregada sob demanda (`import()`) para não pesar o bundle da página.

**Formato gravado:** igual ao de hoje (dígitos com DDI, `5511999998888`), reaproveitando
`normalizePhoneList` e `formatPhone` de `phone-list.ts`. Número estrangeiro com "+" continua aceito.

**Limite de 2000:** `@ArrayMaxSize(2000)` em `blockedPhones` no DTO da api
(`UpdateFilterConfigDto`) e no do lavai-agent (`UpdateAgentFilterConfigDto`).

## Decisões minhas (podem ser corrigidas)

- Biblioteca `read-excel-file` para .xlsx em vez de SheetJS (o pacote `xlsx` do npm está
  desatualizado e com alertas de segurança) ou exceljs (pesada no navegador).
- 50 por página e limite de 2000, como no foodchat.
- Leitura e validação puras em `phone-list.ts` (com testes vitest); o componente fica só com a tela.

## Para quem for construir

- Layout exato do componente dentro da aba Filtros, seguindo os componentes Chakra já usados nela.
- Componente de paginação: reaproveitar um existente no app, se houver.
