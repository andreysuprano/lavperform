# Telefones bloqueados: importar arquivo, paginar e buscar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na aba Filtros do agente de IA, trocar o campo de tags de "Telefones bloqueados" por um componente com importação de .csv/.xlsx, busca e lista paginada (mais recentes primeiro), no modelo do foodchat.

**Architecture:** O dado continua em `blocked_phones TEXT[]` (dígitos com DDI, ordem de inclusão). Toda a leitura de arquivo, busca e paginação roda no navegador; funções puras em `phone-list.ts` e `blocked-phones-file.ts`, tela em `BlockedPhonesInput.tsx`. A api e o lavai-agent só ganham o limite de 2000 números no DTO.

**Tech Stack:** React + Chakra UI v3 + react-hook-form, vitest + Testing Library (app); NestJS + class-validator + jest (api e lavai-agent); papaparse (já instalado) e `read-excel-file` (novo).

**Spec:** `docs/superpowers/specs/2026-12-09-telefones-bloqueados-lista-design.md`

## Global Constraints

- Banco não muda. Formato gravado: dígitos com DDI (`5511999998888`), o mais recente no fim do array.
- Limite: `MAX_BLOCKED_PHONES = 2000`. Página: `BLOCKED_PHONES_PAGE_SIZE = 50`.
- Arquivos aceitos: `.csv` e `.xlsx` (não .xls antigo). Importar só **acrescenta**.
- Coluna lida: a da primeira linha cujo nome normalizado (minúsculas, sem acento) contém `telefone`, `celular`, `whatsapp`, `fone` ou `phone`; senão a primeira coluna de todas as linhas.
- Mesmo celular com ou sem o nono dígito é o mesmo número (repetido na importação, no campo e na busca).
- Mudanças só valem ao clicar em "Salvar filtros" (já existente).
- Textos da tela em pt-BR, exatamente como nos passos.
- Instalar dependência com yarn 4 (`yarn workspace @lavperform/app add read-excel-file`); nada de npm.

## Review Focus

1. Célula numérica de .xlsx (`11999998888` como número) precisa virar texto e entrar como telefone — teste na Task 2.
2. CSV salvo pelo Excel pt-BR: separador `;`, BOM no início, cabeçalho "Celular" com maiúscula — teste na Task 2.
3. Planilha com CPF numa coluna e telefone em outra: o CPF não entra — teste na Task 2.
4. Importação que passaria de 2000: nada entra e a mensagem diz quantos cabem — teste na Task 3.
5. Remover o único número da última página não deixa a tela numa página vazia — teste na Task 3.

---

### Task 1: Funções puras da lista em `phone-list.ts`

**Files:**
- Modify: `apps/lavperform-app/src/whitelabel/components/ai-agent/phone-list.ts`
- Test: `apps/lavperform-app/src/whitelabel/components/ai-agent/phone-list.spec.ts`

**Interfaces:**
- Consumes: `normalizePhoneList`, `formatPhone` (já existem no arquivo).
- Produces:
  - `export const MAX_BLOCKED_PHONES = 2000`
  - `export const BLOCKED_PHONES_PAGE_SIZE = 50`
  - `export function maskBrPhone(value: string): string` — máscara de digitação `(11) 99999-9999` / `(11) 9999-9999`, no máximo 11 dígitos (portar do foodchat `apps/web/src/features/ai-agent/lib/blocked-phones.ts`).
  - `export function isSamePhone(a: string, b: string): boolean`
  - `export function searchBlockedPhones(values: string[], query: string): string[]`
  - `export interface BlockedPhonesImport { added: string[]; duplicates: number; invalid: string[] }`
  - `export function mergeBlockedPhones(existing: string[], cells: string[]): BlockedPhonesImport`

- [ ] **Step 1: Escrever os testes que falham** (acrescentar ao spec existente)

```ts
describe('isSamePhone', () => {
  it('trata celular com e sem o nono dígito como o mesmo', () => {
    expect(isSamePhone('5511999998888', '551199998888')).toBe(true)
    expect(isSamePhone('5511999998888', '5511999997777')).toBe(false)
  })
})

describe('searchBlockedPhones', () => {
  const list = ['5511999990001', '5541988887777', '5511999998888'] // ordem de inclusão
  it('sem busca devolve do mais recente ao mais antigo', () => {
    expect(searchBlockedPhones(list, '')).toEqual(['5511999998888', '5541988887777', '5511999990001'])
  })
  it('filtra pelos dígitos, ignorando a máscara', () => {
    expect(searchBlockedPhones(list, '(41) 98888')).toEqual(['5541988887777'])
  })
  it('número completo acha a versão sem o nono dígito', () => {
    expect(searchBlockedPhones(list, '(11) 9999-8888')).toEqual(['5511999998888'])
  })
})

describe('mergeBlockedPhones', () => {
  it('padroniza, conta repetidos (inclusive nono dígito) e separa inválidos', () => {
    expect(
      mergeBlockedPhones(['5511999998888'], ['(11) 9999-8888', '41 98888-7777', '41988887777', '123', 'Maria']),
    ).toEqual({ added: ['5541988887777'], duplicates: 2, invalid: ['123'] })
  })
})

describe('maskBrPhone', () => {
  it('aplica a máscara enquanto digita', () => {
    expect(maskBrPhone('11999998888')).toBe('(11) 99999-8888')
    expect(maskBrPhone('1133334444')).toBe('(11) 3333-4444')
    expect(maskBrPhone('119')).toBe('(11) 9')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `yarn workspace @lavperform/app test src/whitelabel/components/ai-agent/phone-list.spec.ts`
Expected: FAIL (funções não exportadas)

- [ ] **Step 3: Implementar em `phone-list.ts`**

- `isSamePhone`: compara uma chave de identidade — dígitos; se começa com `55` e o número local (depois do DDD) tem 9 dígitos começando com `9`, remove esse `9`.
- `searchBlockedPhones`: inverte a cópia; sem dígitos na busca devolve tudo; senão mantém quem contém os dígitos buscados **ou**, quando `normalizePhoneList(query).phones[0]` existe, `isSamePhone` com ele.
- `mergeBlockedPhones`: ignora célula sem nenhum dígito (cabeçalho, nome); normaliza cada uma com `normalizePhoneList([cell])`; inválida vai em `invalid` com o texto original aparado; repetida (contra `existing` e contra o que já entrou do arquivo, via `isSamePhone`) soma em `duplicates`; o resto entra em `added` na ordem do arquivo.

- [ ] **Step 4: Rodar e ver passar**

Run: `yarn workspace @lavperform/app test src/whitelabel/components/ai-agent/phone-list.spec.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/lavperform-app/src/whitelabel/components/ai-agent/phone-list.ts apps/lavperform-app/src/whitelabel/components/ai-agent/phone-list.spec.ts
git commit -m "feat(ia): busca, deduplicação e máscara da lista de bloqueados"
```

---

### Task 2: Leitura de .csv e .xlsx em `blocked-phones-file.ts`

**Files:**
- Create: `apps/lavperform-app/src/whitelabel/components/ai-agent/blocked-phones-file.ts`
- Test: `apps/lavperform-app/src/whitelabel/components/ai-agent/blocked-phones-file.spec.ts`
- Modify: `apps/lavperform-app/package.json` e `yarn.lock` (dependência `read-excel-file`)

**Interfaces:**
- Produces:
  - `export const BLOCKED_PHONES_ACCEPT = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'`
  - `export function phoneCellsFromRows(rows: unknown[][]): string[]` — aplica a regra de coluna e devolve as células como texto.
  - `export async function readPhoneCells(file: File): Promise<string[]>` — lê o arquivo e chama `phoneCellsFromRows`. Lança `Error('Formato não suportado. Envie um arquivo .csv ou .xlsx.')` para outra extensão.

- [ ] **Step 1: Instalar a dependência**

Run: `yarn workspace @lavperform/app add read-excel-file`
Expected: `package.json` do app com `read-excel-file`. Conferir no README da versão instalada o import do navegador (default export que recebe `File` e devolve as linhas da primeira aba).

- [ ] **Step 2: Escrever os testes que falham**

```ts
describe('phoneCellsFromRows', () => {
  it('usa a coluna de telefone pelo cabeçalho e ignora o CPF', () => {
    expect(
      phoneCellsFromRows([
        ['Nome', 'CPF', 'Celular'],
        ['Ana', '12345678901', '(11) 99999-8888'],
        ['Bia', '98765432100', '41988887777'],
      ]),
    ).toEqual(['(11) 99999-8888', '41988887777'])
  })
  it('reconhece cabeçalho com acento e maiúsculas (WhatsApp)', () => {
    expect(phoneCellsFromRows([['Cliente', 'WhatsApp'], ['Ana', '11999998888']])).toEqual(['11999998888'])
  })
  it('sem cabeçalho conhecido lê só a primeira coluna, inclusive a primeira linha', () => {
    expect(phoneCellsFromRows([['11999998888', 'x'], ['41988887777', 'y']])).toEqual(['11999998888', '41988887777'])
  })
  it('converte número da planilha em texto e pula células vazias', () => {
    expect(phoneCellsFromRows([['telefone'], [11999998888], [null], ['']])).toEqual(['11999998888'])
  })
})

describe('readPhoneCells', () => {
  it('lê CSV do Excel pt-BR com ponto e vírgula e BOM', async () => {
    const file = new File(['﻿Nome;Celular\r\nAna;(11) 99999-8888\r\n'], 'lista.csv', { type: 'text/csv' })
    await expect(readPhoneCells(file)).resolves.toEqual(['(11) 99999-8888'])
  })
  it('lê .xlsx pela biblioteca', async () => {
    // vi.mock('read-excel-file', ...) devolvendo [['Telefone'], [11999998888]]
    const file = new File(['x'], 'lista.xlsx')
    await expect(readPhoneCells(file)).resolves.toEqual(['11999998888'])
  })
  it('recusa outra extensão', async () => {
    await expect(readPhoneCells(new File(['x'], 'lista.xls'))).rejects.toThrow('Formato não suportado')
  })
})
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `yarn workspace @lavperform/app test src/whitelabel/components/ai-agent/blocked-phones-file.spec.ts`
Expected: FAIL (módulo não existe)

- [ ] **Step 4: Implementar `blocked-phones-file.ts`**

- Cabeçalho: normalizar com `normalize('NFD')`, remover diacríticos e BOM, minúsculas; procurar a coluna que contém uma das palavras dos Global Constraints.
- CSV: `Papa.parse<string[]>(await file.text(), { skipEmptyLines: true })` (sem `header`, detecção automática de separador).
- XLSX: `const { default: readXlsxFile } = await import('read-excel-file')` dentro da função, para carregar sob demanda.
- Extensão decidida por `file.name` em minúsculas.

- [ ] **Step 5: Rodar e ver passar**

Run: `yarn workspace @lavperform/app test src/whitelabel/components/ai-agent/blocked-phones-file.spec.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/lavperform-app/package.json yarn.lock apps/lavperform-app/src/whitelabel/components/ai-agent/blocked-phones-file.ts apps/lavperform-app/src/whitelabel/components/ai-agent/blocked-phones-file.spec.ts
git commit -m "feat(ia): lê telefones de arquivo csv e xlsx"
```

---

### Task 3: Componente `BlockedPhonesInput` na aba Filtros

**Files:**
- Create: `apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/BlockedPhonesInput.tsx`
- Test: `apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/BlockedPhonesInput.test.tsx`
- Modify: `apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/FiltersTab.tsx` (bloco do `Controller name="blockedPhones"` e o estado `invalidBlocked`)

**Interfaces:**
- Consumes: Task 1 (`MAX_BLOCKED_PHONES`, `BLOCKED_PHONES_PAGE_SIZE`, `maskBrPhone`, `isSamePhone`, `searchBlockedPhones`, `mergeBlockedPhones`, `formatPhone`, `normalizePhoneList`), Task 2 (`readPhoneCells`, `BLOCKED_PHONES_ACCEPT`).
- Produces: `export function BlockedPhonesInput(props: { values: string[]; onChange: (values: string[]) => void }): JSX.Element`

Comportamento e textos (portados de `foodchat/apps/web/src/features/ai-agent/components/blocked-phones-input.tsx`, em Chakra):
- Campo `type="tel"` com `maskBrPhone`, placeholder `(11) 99999-9999`; Enter adiciona ao **fim** do array.
  Erros: `Informe DDD + número, ex.: (11) 99999-9999.` · `{formatado} já está na lista.` · `A lista aceita até 2000 números.`
- Botão `Importar arquivo` com `<input type="file" accept={BLOCKED_PHONES_ACCEPT} hidden>`; o valor do input é limpo depois de cada escolha.
  - Arquivo sem nenhum telefone/repetido/inválido: `Nenhum telefone encontrado no arquivo.`
  - Erro de leitura: a mensagem do `Error` lançado, ou `Não foi possível ler o arquivo.`
  - Excede o limite: `O arquivo traria {N} números novos, mas a lista aceita até 2000 (cabem mais {M}). Nada foi importado.`
  - Sucesso: `{N} número(s) adicionado(s) · {D} já estava(m) na lista · {I} inválido(s) ignorado(s) ({até 3 exemplos}…). Clique em Salvar filtros para aplicar.` (omite as partes com zero; singular/plural como no foodchat).
- Depois de adicionar ou importar: limpa a busca e volta à página 1.
- Busca (só aparece com lista não vazia): placeholder `Buscar na lista, ex.: 99999-0000`; contador `{n} encontrado(s) de {total}` com busca, `{total} número(s)` sem busca; nenhum resultado: `Nenhum número da lista corresponde a “{busca}”.`
- Lista: texto `Mais recentes primeiro.`, chips com `formatPhone` e botão X (`aria-label="Remover {formatado}"`), 50 por página com Chakra `Pagination` (ver uso em `components/features/audiences/AudienceBuilder/steps/ReviewStep.tsx`); página atual = `min(page, totalPages)`.
- Na `FiltersTab`: o `Controller` passa `field.value`/`field.onChange` ao componente; mantém o `Field.Label` "Telefones bloqueados" e o helper `O agente não responde nada a esses números, nem a saudação.`; remove `invalidBlocked` e o import de `TagsInput` só se ficar sem uso (os outros campos ainda o usam).

- [ ] **Step 1: Escrever os testes que falham** (render dentro de `<Provider>` de `@/components`, como em `PersonaTab.test.tsx`; `readPhoneCells` mockado com `vi.mock('../blocked-phones-file', ...)` mantendo `BLOCKED_PHONES_ACCEPT`)

```tsx
it('adiciona pelo campo e mostra o novo primeiro', ...)
// values ['5511999990001'], digita "41988887777" + Enter → onChange(['5511999990001', '5541988887777'])

it('recusa repetido sem o nono dígito', ...)
// values ['5511999998888'], digita "1199998888" + Enter → onChange não chamado; texto "+55 (11) 99999-8888 já está na lista."

it('importa e resume', ...)
// readPhoneCells → ['11999998888', '41988887777', '123'], values ['5511999998888']
// → onChange(['5511999998888', '5541988887777']); texto contém "1 número adicionado · 1 já estava na lista · 1 inválido ignorado (123)"

it('não importa nada quando passa de 2000', ...)
// values com 1999 números gerados, readPhoneCells → 2 novos
// → onChange não chamado; texto "O arquivo traria 2 números novos, mas a lista aceita até 2000 (cabem mais 1). Nada foi importado."

it('pagina de 50 em 50, mais recentes primeiro', ...)
// values com 51 números; primeira página mostra o 51º primeiro e 50 chips; página 2 mostra o 1º

it('volta uma página ao remover o único número da última', ...)
// values com 51, vai à página 2, remove → rerender com 50 → mostra a página 1 com 50 chips

it('busca encontra pelo número sem máscara', ...)
// digita "98888" na busca → só o chip correspondente e "1 encontrado de N"
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `yarn workspace @lavperform/app test src/whitelabel/components/ai-agent/tabs/BlockedPhonesInput.test.tsx`
Expected: FAIL (componente não existe)

- [ ] **Step 3: Implementar `BlockedPhonesInput.tsx` e trocar o campo na `FiltersTab.tsx`**

- [ ] **Step 4: Rodar os testes do app, o typecheck e o lint**

Run: `yarn workspace @lavperform/app test` → Expected: tudo PASS
Run: `yarn workspace @lavperform/app tsc --noEmit` → Expected: sem erros
Run: `yarn workspace @lavperform/app eslint src/whitelabel/components/ai-agent` → Expected: sem erros

- [ ] **Step 5: Commit**

```bash
git add apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/BlockedPhonesInput.tsx apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/BlockedPhonesInput.test.tsx apps/lavperform-app/src/whitelabel/components/ai-agent/tabs/FiltersTab.tsx
git commit -m "feat(ia): importação, busca e paginação dos telefones bloqueados"
```

---

### Task 4: Limite de 2000 números na api e no lavai-agent

**Files:**
- Modify: `apps/api-lavperform/src/ai-agent/application/dto/update-filter-config.dto.ts` (campo `blockedPhones`)
- Modify: `apps/lavai-agent/src/application/agent/dtos/update-agent-filter-config.dto.ts` (campo `blockedPhones`)
- Test: `apps/api-lavperform/test/unit/ai-agent/update-filter-config.dto.spec.ts` (novo)
- Test: `apps/lavai-agent/src/application/agent/dtos/update-agent-filter-config.dto.spec.ts` (novo)

**Interfaces:**
- Produces: `@ArrayMaxSize(2000)` em `blockedPhones` nos dois DTOs; descrição Swagger acrescenta "Até 2000 números."

- [ ] **Step 1: Escrever os testes que falham** (padrão de `test/unit/ai-agent/update-journey-config.dto.spec.ts`), um por DTO:

```ts
const phones = (n: number) => Array.from({ length: n }, (_, i) => `55119${String(i).padStart(8, '0')}`);

it('aceita 2000 telefones bloqueados', async () => {
  expect(await validate(plainToInstance(Dto, { blockedPhones: phones(2000) }))).toHaveLength(0);
});
it('recusa 2001', async () => {
  const errors = await validate(plainToInstance(Dto, { blockedPhones: phones(2001) }));
  expect(errors.some((e) => e.property === 'blockedPhones')).toBe(true);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `yarn workspace @lavperform/api test test/unit/ai-agent/update-filter-config.dto.spec.ts`
Run: `yarn workspace @lavperform/lavai-agent test src/application/agent/dtos/update-agent-filter-config.dto.spec.ts`
Expected: o teste "recusa 2001" FAIL nos dois

- [ ] **Step 3: Adicionar `@ArrayMaxSize(2000)` nos dois DTOs**

- [ ] **Step 4: Rodar e ver passar** (mesmos comandos) → Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api-lavperform/src/ai-agent/application/dto/update-filter-config.dto.ts apps/api-lavperform/test/unit/ai-agent/update-filter-config.dto.spec.ts apps/lavai-agent/src/application/agent/dtos/update-agent-filter-config.dto.ts apps/lavai-agent/src/application/agent/dtos/update-agent-filter-config.dto.spec.ts
git commit -m "feat(ia): limita a lista de telefones bloqueados a 2000"
```
