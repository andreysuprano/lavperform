# Google Meu Negócio no LavPerform

**Data:** 2026-12-29  
**Status:** Aprovado em conversa  
**Contexto:** O Food-CRM mantém a API única de Google Meu Negócio e Google Ads em [Food-CRM/google-my-business](https://github.com/Food-CRM/google-my-business). A API já está publicada. A URL pública atual é `https://gmb-api.eefvku.easypanel.host`. A web de exemplo fica em `https://gmb-web.eefvku.easypanel.host` e já encaminha `/v1` para o hostname interno `gmb_api:3000`. O LavPerform ganha a interface e o vínculo por loja, sem copiar a lógica do Google.

## Objetivo

1. Colocar no menu, abaixo de Tráfego, o item **Google Meu Negócio** com Conexão, Relatórios, Avaliações e Posts.
2. Deixar o app falar só com a API do LavPerform. A API do LavPerform guarda a chave da loja e chama a API do Food-CRM.
3. Dar a cada loja o próprio tenant, criado no clique em **Conectar conta Google**.
4. Cobrir conexão Google, escolha de perfil e conta Ads, relatórios do perfil, relatórios de Ads, avaliações e posts.
5. Fazer dessa área o caminho do Google no produto. Integrações e o gerador social deixam de ser esse caminho.

## Decisões

| Regra | Valor |
|---|---|
| API do Google | Só `Food-CRM/google-my-business` |
| Quem o app chama | Só a API do LavPerform |
| Quem guarda a `X-Api-Key` | API do LavPerform, criptografada por loja |
| Tenant | Um por loja (`companyId`) |
| Quando o tenant nasce | No clique em **Conectar conta Google** |
| Quem vê o menu | Qualquer usuário logado da loja |
| Menu | Item **Google Meu Negócio** abaixo de Tráfego, com submenu |
| Rotas | `/google-meu-negocio`, `/google-meu-negocio/relatorios`, `/google-meu-negocio/avaliacoes`, `/google-meu-negocio/posts` |
| URL da API Google em produção | `GMB_API_URL` no hostname interno do serviço; a web publicada já usa `http://gmb_api:3000` |
| URL da API Google em desenvolvimento | `GMB_API_URL=http://localhost:3000` |
| Callback OAuth do Google | URL pública da API do Food-CRM |
| Retorno depois do OAuth | App LavPerform em `/google-meu-negocio` |
| Tela antiga `/social/google` | Continua no código, oculta com Redes Sociais |
| Fora de escopo | Reabrir Redes Sociais; publicar pelo gerador social; card Google em Integrações; iframe da web de exemplo; chave no navegador; tenant compartilhado entre lojas |

## Abordagem

A API do LavPerform funciona como ponte. O login da loja autentica o usuário. A ponte confere `UserCompany`, lê a chave da loja e encaminha a chamada com `X-Api-Key`. Tokens do Google, localizações sincronizadas, cache de avaliações e posts ficam no banco da API do Food-CRM.

Descartado: o app chamar a API do Food-CRM direto (a chave iria ao navegador e o CORS hoje só libera a web de exemplo) e embutir a web de exemplo (login e layout diferentes do LavPerform).

## Componentes

### App (`apps/lavperform-app`)

- `MENU_ITEMS`: item **Google Meu Negócio** imediatamente abaixo de Tráfego, com os quatro links do submenu.
- Página **Mais**: o mesmo item entra na seção de marketing, abaixo de Tráfego.
- Quatro páginas novas em `src/pages/google-business/`, no layout `AppContentLayout` e no modo celular do app.
- Cliente HTTP novo em `src/services/`, usando o `client` já autenticado do LavPerform.
- Título de celular e testes de menu acompanham as rotas novas.

As telas seguem o roteiro da web de exemplo e o visual do LavPerform:

- **Conexão:** botão **Conectar conta Google**, lista de contas, desconectar, seleção de localização e de conta Ads.
- **Relatórios:** período, métricas do perfil e tabela de campanhas Ads.
- **Avaliações:** lista, responder e apagar resposta.
- **Posts:** criar ou agendar (padrão, evento, oferta), listar e excluir.

### API do LavPerform (`apps/api-lavperform`)

Módulo `google-meu-negocio`:

- Rotas autenticadas em `/google-meu-negocio/companies/:companyId/...`.
- Guard ou checagem `UserCompany`, no mesmo critério de `social-publishing`.
- Cliente HTTP para `GMB_API_URL`.
- Criptografia da chave com o mesmo `TokenCipher` já usado em tokens de integração.
- Variável `GMB_API_URL` em `.env.example`.

Rotas da ponte, todas por `companyId`:

| Ação | Ponte LavPerform | API Food-CRM |
|---|---|---|
| Estado da área | `GET .../status` | conexões + seleção local |
| Iniciar OAuth | `POST .../oauth/start` | cria tenant só se a loja ainda não tiver chave gravada, depois `POST /v1/google/oauth/start` |
| Listar conexões | `GET .../connections` | `GET /v1/google/connections` |
| Desconectar | `DELETE .../connections/:id` | `DELETE /v1/google/connections/:id` |
| Localizações | `GET .../connections/:id/locations` | `GET /v1/google/connections/:id/locations` |
| Contas Ads | `GET .../connections/:id/ads-customers` | `GET /v1/google/connections/:id/ads-customers` |
| Gravar seleção | `PUT .../selection` | só banco local |
| Relatório do perfil | `GET .../reports/business-profile` | `GET /v1/reports/business-profile` |
| Relatório Ads | `GET .../reports/google-ads` | `GET /v1/reports/google-ads` |
| Avaliações | `GET/PUT/DELETE .../locations/:locationId/reviews...` | `/v1/locations/:locationId/reviews...` |
| Posts | `GET/POST/PATCH/DELETE .../locations/:locationId/posts...` | `/v1/locations/:locationId/posts...` |

`GET .../status` devolve se a integração está configurada, se a loja já tem tenant, conexões, seleção e o estado **Precisa de atenção** quando a API do Food-CRM indicar token revogado ou 403.

### Banco do LavPerform

Modelo `CompanyGoogleBusiness`, um registro por loja:

- `companyId` único
- `gmbTenantId`
- `encryptedApiKey`
- `connectionId` opcional
- `locationId` opcional
- `adsCustomerId` opcional
- `createdAt`, `updatedAt`

A chave em claro só existe na resposta da criação do tenant e na memória da ponte.

### API do Food-CRM (`google-my-business`)

Dois ajustes, sem mudar o contrato das rotas já usadas pela web de exemplo:

1. **Criar tenant para o LavPerform.** `POST /v1/internal/tenants` autenticado por `GMB_SERVICE_KEY` no header `X-Service-Key`. Corpo: `{ "externalId": "<companyId>", "name": "<nome da loja>" }`. `externalId` é único. A primeira chamada cria tenant, usuário técnico e API key, e devolve `{ tenantId, apiKey }`. A ponte só chama esse endpoint quando a loja ainda não tem chave gravada. Se a chave local sumir, a ponte chama de novo: o mesmo `externalId` devolve o mesmo `tenantId` e uma API key nova, invalidando a anterior. A API do LavPerform grava a chave nova.
2. **Retorno do OAuth.** `POST /v1/google/oauth/start` aceita `returnUrl` opcional. A URL precisa começar com uma origem listada em `OAUTH_RETURN_URLS`. Sem `returnUrl`, o callback continua redirecionando para `WEB_ORIGIN/connections`. Com `returnUrl` válida, o callback redireciona para essa URL com `connected=1` ou `error=...`.

`WEB_ORIGIN` da web de exemplo permanece. `OAUTH_RETURN_URLS` inclui a origem do app LavPerform (`APP_PUBLIC_URL`, em produção `https://app.lavperform.cloud`).

## Fluxo

1. A loja abre **Conexão**. Sem `GMB_API_URL`, a tela diz que a integração ainda não está configurada.
2. **Conectar conta Google:** a ponte cria ou reaproveita o tenant, grava a chave e devolve a URL do Google. O `returnUrl` é `{APP_PUBLIC_URL}/google-meu-negocio`.
3. O Google volta no callback público da API do Food-CRM. A API grava o refresh token, sincroniza localizações e contas Ads e redireciona para o app.
4. A loja escolhe localização e, se quiser, conta Ads. Relatórios, avaliações e posts usam essa seleção.
5. Trocar de loja troca o tenant. Cada empresa vê só a própria conexão.
6. **Desconectar** apaga a conexão na API do Food-CRM e limpa `connectionId`, `locationId` e `adsCustomerId`. O tenant e a chave permanecem.

## Erros

| Situação | Comportamento |
|---|---|
| Sem conexão | Relatórios, Avaliações e Posts pedem para conectar em Conexão |
| Sem localização | Pedem para escolher o perfil |
| Sem conta Ads | O bloco Ads pede a seleção; o relatório do perfil segue |
| Falha de OAuth | Volta para Conexão com a mensagem |
| 403, cota 0 ou token revogado | **Precisa de atenção**, com **Tentar de novo** e **Reconectar** |
| Avaliação ou post recusado | Erro na ação; o texto digitado permanece |
| API Food-CRM fora ou `GMB_API_URL` vazia | Área nova indisponível; o resto do LavPerform segue |
| Usuário de outra loja | 403 |
| Troca de loja no formulário | Descarta o rascunho da loja anterior |

## Testes

**App**

- Menu novo abaixo de Tráfego, com os quatro links.
- Página Mais com o mesmo item.
- Rotas das quatro telas.
- Sem conexão, sem localização, sem Ads.
- Relatório com e sem Ads.
- Responder e apagar avaliação.
- Criar e excluir post.
- Troca de loja.

**API do LavPerform**

- Cria tenant só no clique de conectar.
- Reaproveita tenant e chave já gravados, sem chamar de novo o endpoint interno.
- Recusa usuário de outra loja.
- Criptografa a chave.
- Encaminha cada rota com `X-Api-Key`.
- Erro claro quando a API do Food-CRM falha ou `GMB_API_URL` está vazia.

**API do Food-CRM**

- `POST /v1/internal/tenants` exige `X-Service-Key`.
- Mesmo `externalId` reaproveita o tenant e troca a chave.
- Callback com `returnUrl` permitida volta ao LavPerform.
- Callback sem `returnUrl` continua voltando para a web de exemplo.
- `returnUrl` fora da lista é recusada.

**Manual**

Com a API publicada: conectar conta de teste, escolher perfil, abrir relatório, responder avaliação e criar post. Sem acesso real ao Google, o fluxo para no consentimento e a tela mostra o erro de conexão.

## Ambientes

| Onde | `GMB_API_URL` |
|---|---|
| API LavPerform em produção (Easypanel) | hostname interno do serviço da API Google; a web publicada já usa `http://gmb_api:3000` |
| API LavPerform local | `http://localhost:3000` |
| Documentação e conferência pública | `https://gmb-api.eefvku.easypanel.host` |

A API do Food-CRM em produção precisa de `GMB_SERVICE_KEY` e `OAUTH_RETURN_URLS`. O Google Cloud continua com o redirect público do callback.
