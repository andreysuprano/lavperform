# Selo "Dados atualizados em" na home

Data: 2026-12-02
Status: aguardando revisão

## Por quê

O dono da lavanderia precisa saber se os números da home estão atualizados. O selo mostra a data e a hora em que a última informação chegou à plataforma e de onde ela veio.

## O que conta como "informação que chegou"

- Venda nova gravada, de qualquer origem: VM Lav, Agidez, Cicclo, Maxlav, L2, Windel, Waymoney, SWL, Hybex, LaundryKit, webhook e API aberta. Todas passam por `OrderService.create`.
- Cliente novo ou alterado vindo da sincronização de clientes da SWL, que traz cliente sem venda.

Não conta:

- venda repetida que a fila ignora (`already_received`, `skipped`, `P2002`);
- sincronização que roda e não traz nada novo;
- mudança de configuração da integração.

## Abordagens

1. **Registro por empresa (escolhida).** Uma tabela nova guarda a hora e a origem da última informação, com uma linha por empresa. A home só lê essa linha. Para não pesar quando chegam muitas vendas juntas, a hora é gravada no máximo uma vez por minuto por empresa.
2. **Campo em cada venda.** `receivedAt` no `Order`, e a home pega o máximo. Mexe na maior tabela, não cobre cliente da SWL sem venda e deixa as vendas antigas sem hora.
3. **Usar o que já existe.** Descartada. `Order.createdAt` é a hora da venda informada pelo parceiro, não a hora da chegada, e a reimportação de 90 dias traz vendas antigas. `PublicApiKey.lastUsedAt` conta qualquer chamada.

## Desenho

### Dados

Tabela nova `company_data_freshness`:

| campo | tipo | nota |
|---|---|---|
| `companyId` | uuid, PK, FK `Company` (cascade) | |
| `lastReceivedAt` | timestamp | hora em que a última informação foi gravada |
| `lastPartnerId` | uuid?, FK `Partner` (set null) | `null` = API aberta sem parceiro |
| `updatedAt` | timestamp | |

Decisão minha: tabela separada em vez de colunas em `Company`. Assim a gravação frequente não mexe em `Company.updatedAt` nem na linha da empresa.

A tabela nasce vazia. A hora de chegada das vendas antigas não existe, então não há como preencher o passado.

### Gravação

- `OrderService.create` já emite `order.created`. O evento passa a levar também `partnerId`. Um listener novo grava a chegada.
- Na SWL, depois de processar a lista de clientes, se ela não veio vazia, grava a chegada com o `partnerId` da SWL.
- Gravação com upsert condicional em SQL: insere se não existe. Atualiza só se `lastReceivedAt` for nulo ou tiver mais de 1 minuto. Em todos os casos a hora é `now()` do banco.
- Erro ao gravar é logado e não derruba a venda nem o job.

### Leitura

`GET /dashboard/data-freshness/:companyId`, com a mesma proteção das outras rotas de `dashboard`:

```json
{
  "lastReceivedAt": "2026-12-02T17:32:00.000Z",
  "lastSourceName": "VM Lav",
  "connectedSources": ["VM Lav"]
}
```

- `lastSourceName`: nome do `Partner` de `lastPartnerId`, ou "API aberta" quando ele é nulo e há registro.
- `connectedSources`: nomes dos parceiros com `DigitalMenuIntegration` ativa da empresa, mais "API aberta" se há `PublicApiKey` `ACTIVE`.

### Tela

Na home ([DashboardPage](../../../apps/lavperform-app/src/pages/dashboard/DashboardPage/index.tsx)), à direita do título "Resumo do dia". No celular, desce para baixo do subtítulo.

```
Resumo do dia                        ◷ Dados atualizados em 02/12 às 14:32 · VM Lav
Números que importam agora na operação.
```

Estados:

- **Com registro:** `Dados atualizados em 02/12 às 14:32 · VM Lav`. Hora no fuso do navegador. O ano aparece só se não for o ano corrente.
- **Integração conectada, sem registro ainda:** `Aguardando os primeiros dados · VM Lav`. Com mais de uma conectada, os nomes vêm separados por vírgula.
- **Nada conectado e sem registro:** o selo não aparece.
- **Carregando ou com erro:** o selo não aparece. Ele não bloqueia o resto da home.

Visual neutro: texto `fg.muted`, sem verde ou vermelho por idade do dado. O azul claro da marca não é usado como cor de texto.

## Fora de escopo

- Cor ou alerta quando o dado está velho.
- Hora da última tentativa de sincronização, com ou sem sucesso.
- Histórico de chegadas por integração.
- Mudanças na tela de Integrações.

## Testes

- Repositório: upsert cria a linha, não atualiza dentro de 1 minuto e atualiza depois.
- Listener: `order.created` grava com `partnerId`; erro na gravação não propaga.
- SWL: lista de clientes vazia não grava; lista com clientes grava.
- Rota: os três estados (com registro, conectado sem registro, nada conectado) e "API aberta" quando `lastPartnerId` é nulo.
- Front: renderiza cada estado e o formato da data.

## Para quem for construir

Nome da migration, índice extra (a PK já cobre a leitura), chave do react-query e nome do componente.
