# Compartilhar instância de WhatsApp entre lojas

**Data:** 2026-12-23  
**Status:** Aprovado em conversa  
**Contexto:** Cada loja tem hoje uma instância própria (`WhatsappInstance.companyId` único). Redes como a Lavie Express precisam que várias lojas usem o mesmo número. O Andrey pediu isso no gerenciador de WhatsApp do admin, cobrindo o que já funciona hoje.

## Objetivo

Permitir que o admin vincule lojas à instância de WhatsApp de outra loja. As lojas vinculadas disparam campanha, aparecem conectadas e usam o mesmo número. O atendimento continua no agente da loja dona.

## Decisões de produto

| Regra | Valor |
|-------|-------|
| Onde configura | Admin, página de WhatsApp da empresa |
| Dona da instância | A loja que já possui o `WhatsappInstance` |
| Quem conecta, lê QR e desconecta | Só a loja dona e o admin |
| Loja vinculada no app | Só leitura: status, telefone e aviso de que o agente é da unidade dona |
| Agente no número | O agente ativo da loja dona |
| Agentes das outras lojas | Continuam existindo; não atendem esse WhatsApp enquanto o share estiver ativo |
| Clientes visíveis ao agente | Todas as lojas do grupo |
| Desempate de telefone | Loja com `lastOrderDate` mais recente |
| Sem compra em nenhum cadastro | Cadastro da loja dona, se existir; senão, o `createdAt` mais antigo |
| Loja destino com instância própria | Aviso, confirmação e só então exclusão da instância antiga |
| Loja destino já vinculada a outro número | Aviso, confirmação e troca do share |
| Parceiros diferentes | Aviso; o vínculo segue permitido |
| Desvincular | A loja fica sem WhatsApp até conectar instância própria |
| Fora de escopo | Juntar bases de clientes; agente novo do grupo; QR na loja vinculada; restringir o vínculo ao mesmo parceiro |

## Abordagem

A instância continua da loja dona. Uma tabela `WhatsappInstanceShare` liga as outras lojas a essa instância. Um resolvedor único responde qual WhatsApp a loja usa.

Descartado: copiar o mesmo token em várias linhas de `WhatsappInstance` (status e limpeza divergem) e tornar a instância N:N sem dono (migração maior sem ganho para o admin).

## Modelo

`WhatsappInstance` não muda: continua 1:1 com a loja dona.

Novo modelo:

```prisma
model WhatsappInstanceShare {
  id                 String           @id @default(uuid())
  companyId          String           @unique
  company            Company          @relation(...)
  whatsappInstanceId String
  whatsappInstance   WhatsappInstance @relation(..., onDelete: Cascade)
  createdAt          DateTime         @default(now())
  updatedAt          DateTime         @updatedAt

  @@index([whatsappInstanceId])
}
```

Uma loja só pode estar em um WhatsApp: ou tem instância própria, ou tem um share. A loja dona não ganha linha de share.

Grupo da instância = loja dona + `companyId` dos shares daquela instância.

## Resolvedor

`WhatsappInstanceResolver.resolveForCompany(companyId)` devolve:

- `instance`: a instância própria ou a da dona do share
- `role`: `owner` \| `shared` \| `none`
- `ownerCompany`: `{ id, name }` quando houver instância
- `sharedCompanies`: lojas vinculadas, preenchido para a dona

`findByCompanyId` continua significando “instância própria desta loja”. Todo fluxo que pergunta “qual WhatsApp esta loja usa?” passa pelo resolvedor.

Papéis:

| Fluxo | Dona | Vinculada |
|-------|------|-----------|
| Status, telefone, snapshot | Resolvedor | Resolvedor |
| Campanha / envio | Token da instância | Token da instância compartilhada |
| Contatos e conversas do WhatsApp | Resolvedor | Resolvedor |
| Criar instância, QR, reconectar, excluir | Permitido | Recusado |
| Webhook do agente | Continua na dona | Não registra webhook próprio nesse número |

A loja vinculada que chamar criar/QR/excluir recebe erro claro: o WhatsApp é compartilhado e só a loja dona gerencia a conexão.

Se a loja vinculada tentar criar instância pelo app ou pelo link público de conexão, a API recusa enquanto o share existir.

## Admin

Na página `/whatsapp/company/:companyId`:

**Loja dona com instância**

- Lista as lojas vinculadas (nome, e-mail).
- Ação **Compartilhar com outra loja**: busca empresa, mostra preview do estado atual da destino e confirma.
- Preview informa: já tem instância própria; já compartilha outro número; parceiro diferente da dona.
- Confirmar com instância própria exclui a instância antiga pelo fluxo atual (`deleteInstance`) e só então cria o share. Se a exclusão falhar, o share não é criado.
- Confirmar com share antigo remove o share antigo e cria o novo.

**Loja vinculada**

- Mostra que o WhatsApp é compartilhado, nome da dona, status, telefone e “agente em uso: unidade {nome da dona}”.
- Ação **Desvincular**, com confirmação. Remove o share. A loja fica sem WhatsApp.
- Não oferece gerar link de conexão enquanto o share existir.

**Bloqueios**

- Dona sem instância: não compartilha.
- Destino igual à dona: recusa.
- Destino que já é dona de instância com shares ativos: recusa; primeiro é preciso desvincular o grupo dela.
- Dona com shares ativos: não desvincula a si mesma. Para encerrar o grupo, desvincula as outras ou exclui/desconecta pela dona.

Endpoints admin novos, autenticados como o restante de `/admin/whatsapp`:

- `GET /admin/whatsapp/instances/company/:companyId` passa a resolver a instância (própria ou compartilhada) e incluir `role`, `ownerCompany` e `sharedCompanies`. Loja vinculada deixa de aparecer como “sem instância”.
- `POST /admin/whatsapp/instances/company/:companyId/shares` body `{ targetCompanyId, confirmReplace?: boolean }`.
- `DELETE /admin/whatsapp/instances/company/:companyId/shares/:shareCompanyId`.

`confirmReplace` precisa ser `true` quando a destino já tem instância própria ou share. Sem isso, a API devolve conflito com o motivo, para o admin mostrar o aviso.

Parceiro diferente não exige flag extra: o preview já traz `differentBusinessPartner: true` e a UI mostra o aviso antes de confirmar.

## App do cliente

`GET /whatsapp/companies/:companyId/instances/status` inclui `phoneNumber` como hoje e também `role`, `ownerCompanyName` e `agentOwnerName` quando `role = shared`.

Na loja vinculada:

- Header e cards mostram conectado/desconectado e o número, iguais aos da dona.
- Texto: o WhatsApp e o agente em uso são da unidade {nome da dona}.
- Botões de conectar, QR e desconectar não aparecem.
- Importar contatos do WhatsApp usa a instância compartilhada.
- Campanhas da loja vinculada enviam pelo token compartilhado.
- Telas do agente local mostram o mesmo aviso. Editar o agente local não altera o atendimento desse número.

A loja dona segue o fluxo atual.

## Snapshot, webhook e limpeza

Quando o status da instância muda (webhook `connection`, reconcile de 30 min, leitura de status que persiste número), o snapshot `WhatsappCompanyConnection` é gravado na dona e em cada loja vinculada, com o mesmo token, nome, status e telefone last-known.

A lista de desconectados do admin passa a mostrar cada loja do grupo.

O cron de webhook do agente continua varrendo `WhatsappInstance` e reaplicando o webhook só na empresa dona (`instance.companyId`).

Se a instância da dona for excluída (admin, app ou limpeza de 1 dia na UAZAPI), os shares caem junto (`onDelete: Cascade`). As lojas vinculadas ficam sem WhatsApp e o snapshot delas vai para `absent`.

Reconcile e listener localizam a instância por token/nome, como hoje. Em seguida replicam o snapshot para o grupo.

## Agente e clientes

O webhook de mensagens permanece em `/webhooks/{overAgentCompanyId da dona}/{agentId}`.

Consultas de cliente por telefone usadas no atendimento desse agente passam a buscar no grupo:

1. Normaliza o telefone com a mesma regra já usada no cadastro.
2. Busca `Customer` com esse telefone nas lojas do grupo.
3. Zero cadastros: segue o fluxo atual de cliente desconhecido, no contexto da dona.
4. Um cadastro: usa esse, inclusive `companyId` de origem.
5. Vários: escolhe o de maior `lastOrderDate`. Empate de data: o mais recente `createdAt`.
6. Nenhum tem `lastOrderDate`: usa o da loja dona, se existir; senão, o `createdAt` mais antigo.

Pedidos, histórico e jornada da conversa seguem o cadastro escolhido. Não há merge de clientes.

O prompt, horários e endereço continuam sendo os da loja dona, porque o agente é o dela. Isso é consequência aceita de um único agente no número.

Onde hoje a criação/ativação de agente exige instância da empresa, a loja vinculada conta como tendo WhatsApp via resolvedor. O webhook, porém, só é gravado na instância quando a empresa é a dona.

`purchase-complete` e qualquer lookup por telefone no motor, quando o agente for o da dona de um grupo, usam o mesmo resolvedor de cliente.

## Erros

| Situação | Resultado |
|----------|-----------|
| Destino = dona | 400 |
| Dona sem instância | 400 |
| Destino é dona de grupo com shares | 409 |
| Destino tem instância ou share e `confirmReplace` falso | 409 com motivo |
| Falha ao excluir instância antiga | Share novo não é criado; destino permanece como estava |
| Loja vinculada pede QR, cria ou exclui instância | 409 |
| Desvincular loja que não está no grupo | 404 |
| Parceiros diferentes | 200 após confirmação da UI; só aviso |

## Testes

Backend:

- Loja com instância própria resolve a si mesma.
- Loja vinculada resolve a instância da dona.
- Campanha da loja vinculada envia pelo token compartilhado.
- Status e snapshot da dona replicam para as lojas do grupo.
- Share com instância própria exige `confirmReplace` e exclui a antiga.
- Falha na exclusão da antiga não cria share.
- Desvincular deixa a loja sem WhatsApp.
- Preview marca parceiro diferente e o POST ainda cria o share.
- Destino dona de outro grupo com shares é recusada.
- Loja vinculada não obtém QR nem exclui a instância.
- Cliente por telefone: um cadastro; vários com última compra; vários sem compra (dona, depois o mais antigo).
- Excluir instância da dona remove os shares.

Admin:

- Dona lista vinculadas e compartilha.
- Destino com instância própria mostra aviso e só segue na confirmação.
- Loja vinculada mostra dona, status, telefone e agente da unidade dona.
- Desvincular pede confirmação.

App:

- Loja vinculada vê conectado/número e o aviso da unidade dona.
- Loja vinculada não vê conectar, QR nem desconectar.
- Loja dona mantém o fluxo atual.

## Fora deste ciclo

- Unificar cadastro de clientes entre lojas.
- Agente novo no nível do grupo.
- Loja vinculada reconectar o QR.
- Impedir vínculo entre parceiros diferentes.
