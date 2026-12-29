# Google Meu Negócio: relatórios, home e agente de avaliações

**Data:** 2026-12-29  
**Status:** Aprovado em conversa

## Objetivo

1. Completar os relatórios com Site no gráfico, Busca, Maps, Mensagens e palavras buscadas.
2. Usar o logo do Google nas telas da área e na home.
3. Na home, mostrar os números à esquerda e o feed das avaliações à direita.
4. Ligar um agente que, a cada 6 horas, responde no Google as avaliações novas boas e deixa as ruins para a loja.

## Decisões

| Regra | Valor |
|---|---|
| Quem publica a resposta | A IA publica direto no Google |
| Nota para a IA | 4 ou 5 estrelas |
| Texto bom | Comentário positivo, ou avaliação sem comentário |
| Reclamação com 4 ou 5 estrelas | Vai para a fila da loja |
| 1, 2 ou 3 estrelas | Vai para a fila da loja |
| Quais avaliações a IA trata | Só as criadas depois que o agente foi ligado |
| Configuração | Ligar/desligar e tom da resposta. A regra de estrelas fica fixa |
| Onde configura e vê a fila | Tela de Avaliações |
| Intervalo | A cada 6 horas |
| Falha da IA | A avaliação fica sem resposta e volta no próximo ciclo |
| Dúvida na leitura do texto | Vai para a fila da loja |
| API do Google | Só Food-CRM `google-my-business` |
| Quem o app chama | Só a API do LavPerform |

## Arquitetura

A API do LavPerform guarda, por loja, se o agente está ligado, o tom e a data em que foi ligado. A rotina de 6 horas percorre lojas com agente ativo e perfil escolhido, pede as avaliações com atualização forçada e trata só as novas sem resposta.

A API do Food-CRM continua sendo a porta do Google. Ela passa a pedir `MESSAGING_CLICKS`, lista palavras buscadas e aceita `refresh=true` na lista de avaliações.

## Telas

- **Avaliações:** card do agente no topo; seção **Precisam da sua resposta**; lista completa abaixo.
- **Home:** título **Google Meu Negócio** com logo; números à esquerda; feed com rolagem à direita, da mais recente para a mais antiga. No celular, números em cima e feed embaixo.
- **Relatórios:** gráfico com Impressões, Ligações, Rotas e Site; cards de Impressões, Busca, Maps, Ligações, Rotas, Site e Mensagens; lista de palavras buscadas do mês.
- **Logo:** título da home e telas de Conexão, Relatórios e Avaliações.

## Fora de escopo

Cardápio, agendamento, posts, resposta automática de avaliações antigas e escolha da nota mínima pela loja.
