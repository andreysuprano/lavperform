# Redes Sociais (Meta) no LavPerform

**Data:** 2026-12-30  
**Status:** Aprovado em conversa  
**Contexto:** O Food-CRM mantém em [Food-CRM/meta-scheduler](https://github.com/Food-CRM/meta-scheduler) a API que cria, agenda e publica posts no Facebook e no Instagram. A API ainda não está publicada. O LavPerform ganha a interface e o vínculo por loja, no mesmo modelo do Google Meu Negócio.

## Decisões

| Regra | Valor |
|---|---|
| API da Meta | Só `Food-CRM/meta-scheduler` |
| Quem o app chama | Só a API do LavPerform |
| Quem guarda a `X-Api-Key` | API do LavPerform, criptografada por loja com `TokenCipher` |
| Conta no meta-scheduler | Uma por loja, criada no primeiro clique em **Conectar** |
| Quem vê o menu | Qualquer usuário logado da loja, quando `META_SCHEDULER_API_URL` e `META_SCHEDULER_SERVICE_KEY` estão definidas |
| Menu | **Redes Sociais**, com o logo da Meta, abaixo de Google Meu Negócio |
| Submenu | Conexão, Posts, Calendário |
| Rotas | `/redes-sociais`, `/redes-sociais/posts`, `/redes-sociais/posts/novo`, `/redes-sociais/posts/:postId`, `/redes-sociais/calendario` |
| Seleção | Uma página do Facebook por loja; o Instagram vinculado vem junto. Com uma única página, ela é escolhida sozinha |
| Fora de escopo | Módulo antigo `/social` e gerador por IA; métricas de alcance; comentários; iframe da web de exemplo |

## meta-scheduler

- `POST /internal/tenants` com `X-Service-Key` (`META_SCHEDULER_SERVICE_KEY`) e corpo `{ externalId, name }`. Cria ou reaproveita um usuário técnico e devolve `{ tenantId, apiKey }`. Uma nova chamada troca a chave. O LavPerform envia `externalId = lavperform:<companyId>`.
- As rotas autenticadas aceitam `X-Api-Key` além do JWT.
- `POST /auth/meta/start` aceita `returnUrl`, validada contra `OAUTH_RETURN_URLS` (origens separadas por vírgula). O callback volta com `connected=1`, `error=cancelled` ou `error=failed`. `GET /auth/meta` continua funcionando para a web de exemplo.
- `DELETE /accounts/:id` cancela os agendamentos da conexão e apaga a conexão.
- `DELETE /posts/:id` apaga o post. Posts publicados e posts agendados nativamente no Facebook são apagados também na Meta.
- Páginas e contas do Instagram trazem `pictureUrl`. Destinos publicados trazem `permalink`.
- Correções: a edição confere se os destinos pertencem ao usuário; a nova tentativa automática espera o horário agendado; vídeo avulso do Instagram é publicado como Reels; o token de `state` do OAuth não vale como login.

## API do LavPerform

Módulo `meta-social`, rotas em `/meta-social/companies/:companyId`, protegidas por JWT e `CompanyAccessGuard`.

| Rota | Uso |
|---|---|
| `GET availability` | `{ available }`, sem chamar o meta-scheduler |
| `GET status` | Conexões, página escolhida e aviso de acesso expirado |
| `POST oauth/start` | Cria a conta se preciso e devolve a URL da Meta |
| `DELETE connections/:id` | Desconecta e limpa a seleção |
| `PUT selection` | Grava a página escolhida |
| `GET/POST media` | Lista e envia mídias (até 100 MB) |
| `GET/POST posts` | Lista e cria. A criação recebe um item por rede e usa sempre a página escolhida |
| `GET/PATCH/DELETE posts/:id` | Detalhe, edição e exclusão |
| `POST posts/:id/publish`, `POST posts/:id/cancel` | Publicar agora e cancelar |

Modelo `CompanyMetaSocial`: `companyId`, `schedulerTenantId`, `encryptedApiKey`, `connectionId`, `facebookPageId`, `createdAt`, `updatedAt`.

Erros viram `{ statusCode, code, message, action }`, nunca 401, e o motivo original vai para o log. Falhas de publicação são traduzidas para português.

## Telas

- **Conexão:** conectar, escolher a página em cards com foto, aviso de acesso expirado e desconexão com confirmação.
- **Posts:** quatro cards (Agendados, Publicados, Rascunhos, Com falha) que filtram a lista; busca por texto; filtros de status, rede e formato; ordenação por data; miniatura, status e formato em português.
- **Calendário:** mês com navegação; dia futuro abre a criação com a data preenchida; no celular, a lista do dia escolhido.
- **Novo post:** redes (Facebook, Instagram ou ambas), formato (Feed, Reels, Story), mídias novas ou já enviadas, legenda com contador, link para post de texto do Facebook, prévia e as ações publicar agora, agendar e salvar rascunho. PNG e WebP viram JPEG no navegador. Publicar nas duas redes cria um post por rede.
- **Detalhe:** editar legenda e horário, publicar agora, duplicar, cancelar e excluir; resultado por rede, motivo da falha e link do post. Publicar, cancelar e excluir pedem confirmação.
- **Home:** números dos posts e próximos agendamentos, ou convite para conectar.

## Erros

| Situação | Comportamento |
|---|---|
| Serviço não configurado | Menu e card da home ocultos; a rota avisa que a área está indisponível |
| Sem conexão ou sem página | As telas levam para Conexão |
| Login cancelado ou com falha | Mensagem em Conexão |
| Acesso expirado | Aviso com **Reconectar** |
| Post recusado | Erro no formulário, que mantém o preenchimento |
| Uma das redes falha na criação | A tela informa qual foi criada e mantém só a que faltou |
| Troca de loja | Formulário e filtros voltam ao início |

## Testes

Testes unitários no meta-scheduler, na API do LavPerform e no app. Conferência das telas no navegador com dados simulados. O teste com a Meta real acontece quando o serviço for publicado.
