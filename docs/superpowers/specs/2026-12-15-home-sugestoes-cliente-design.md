# Início com os números da loja (sugestões do cliente)

Data: 2026-12-15
Status: aprovado
Substitui, na Início, parte de `2026-12-15-home-vitrine-design.md`. A saída dos relatórios do dia para Clientes → Relatórios e o selo em Integrações continuam valendo.

## Por quê

O cliente mandou dois mocks da Início, um para a Divina e outro para a Essência. A ideia é a Início falar com o dono usando os números da própria loja. Em vez de uma vitrine genérica, a tela mostra:

- uma manchete com quantos clientes podem voltar;
- os números da base agrupados por momento;
- uma lista "O que fazer agora", em que cada ação leva direto para criar a campanha.

A tela muda conforme a loja:

- com histórico de compra (Divina), mostra a base;
- só com contatos do WhatsApp (Essência), mostra as campanhas.

## Objetivos

- Fazer o dono agir hoje sobre a base: cada ação aponta o número da loja e abre a criação de campanha.
- Mostrar de onde vêm os números e apresentar as próximas fontes de dados (foto do fechamento, QR code de pontos) como "Em breve".
- Continuar sem nada em tempo real na Início.

## Fora de escopo

- Construir a foto do fechamento, o QR code de pontos, o faturamento ou a medição de retorno por cupom no balcão. Nada disso existe no código.
- Mudar endpoints ou cálculos da API.
- Mudar o menu lateral ou o cabeçalho, que já batem com o mock.

## Anti-objetivos

- Botão que leva a lugar nenhum. Uma função que não existe aparece como "Em breve", sem botão.
- Número inventado: tudo vem do que a API já devolve.
- Perder um relatório. As vendas incentivadas saem do topo da Início e vão para Clientes → Relatórios.

## Abordagens

1. **Montar com os dados que já existem; o que não existe vira "Em breve" (escolhida).** É honesto e ainda vende a ideia. Quando a função existir, o card ganha "Ativar".
2. **"Quero ativar" abre conversa com o time.** Vende mais, mas promete algo que ainda não existe.
3. **Deixar foto e QR code de fora até existirem.** A tela fica mais enxuta, mas perde o argumento principal do mock.

## Desenho

### Qual versão aparece

A decisão usa a resposta de `useDashboardCustomersInsights`:

- **Base:** a loja tem pelo menos um cliente em algum segmento RFV. "Histórico" é a soma dos segmentos, sem contar `lead`.
- **Contatos:** a loja não tem histórico, mas tem contatos sem compra (`summary.leads > 0`).
- **Vazia:** a loja não tem nenhum dos dois.

### Grupos da base

| Grupo | Segmentos RFV | Cor |
|---|---|---|
| Bons clientes | campeao, fiel, em_potencial, novo, promissor | verde |
| Precisam de atenção | precisa_de_atencao, quase_dormente, nao_posso_perder | azul claro |
| Em risco | em_risco | laranja |
| Hibernando | hibernando | cinza |
| Perdidos | perdido | vermelho |

Os números dos cards vêm do `summary` com as definições que o sistema já usa:

- Clientes ativos = `activeCustomers`
- Para reconquistar = `inactiveCustomers`
- Clientes novos = `newCustomers`

### Versão base (Divina)

1. **Topo escuro.**
   - O nome da loja em maiúsculas, como sobretítulo.
   - A manchete "{Para reconquistar} clientes esperando para voltar a lavar".
   - A linha "Você tem {ativos} clientes ativos e {novos} novos. Veja abaixo por onde começar."
   - Ao lado, o cartão "Prioridade de hoje", com o número de Não posso perder e a frase "clientes que você não pode perder estão sumindo". O cartão some quando esse número é zero.
2. **De onde vêm seus números.**
   - Base de clientes ("Ativo", "{histórico} clientes com histórico de compra, separados por momento.").
   - Contatos sem compra ("Ativo", "{leads} contatos que ainda não lavaram na {loja}."). Só aparece se houver leads.
   - Foto do fechamento ("Em breve", "Vai mostrar o faturamento e os ciclos de cada dia.").
   - QR code de pontos ("Em breve", "Vai mostrar quem veio à loja e quantas vezes.").
3. **Quatro números.**
   - Clientes ativos, em destaque escuro, com a legenda "compraram recentemente".
   - Para reconquistar, com a legenda "clientes que pararam de vir".
   - Clientes novos, com a legenda "entraram na base".
   - Faturamento, com o valor "Em breve" e a legenda "com a foto do fechamento".
4. **Como está sua base de clientes.**
   - O subtítulo "{histórico} clientes com histórico, por momento de compra."
   - Uma barra com os 5 grupos e uma legenda com cada número.
   - Uma frase sobre os perdidos, só quando há 20 ou mais: "Trazer de volta só 5% dos {perdidos} perdidos já são {5%} clientes lavando de novo." Quando os perdidos passam de metade do histórico, a frase começa com "Mais da metade da base está perdida."
   - Abaixo, os chips RFV que já existem; clicar abre Clientes filtrado.
5. **O que fazer agora**, com o subtítulo "Ações a partir da sua base de clientes." Só entram as ações cujo número passa de zero, nesta ordem:
   1. Não posso perder → "Chamar de volta" (botão cheio).
   2. Esfriando (quase dormente + precisa de atenção) → "Enviar cupom".
   3. Em risco → "Criar campanha".
   4. Contatos sem compra → "Criar oferta".

   Cada botão abre a criação de campanha. Nas três primeiras, o público já vem escolhido. Na última, o dono escolhe o público, porque lead não é segmento RFV de campanha.

### Versão contatos (Essência)

1. **Topo.**
   - A manchete "{contatos} contatos prontos para voltar a lavar" e a linha "Sua base já está aqui. Crie uma campanha com cupom para ver quem volta."
   - Ao lado, "Campanha no ar agora": o nome da campanha em andamento mais recente e "{enviadas} mensagens enviadas desde {início}". O cartão some se nenhuma campanha estiver em andamento.
2. **De onde vêm seus números.**
   - Contatos do WhatsApp ("Ativo", "{contatos} contatos importados da sua lavanderia.").
   - Campanhas ("Ativo", "{n} criadas, {m} em andamento."). Sem campanhas, o card mostra "Nenhuma ainda" e o botão "Criar campanha".
   - Foto do fechamento e QR code de pontos, ambos "Em breve".
3. **Quatro números.**
   - Contatos na base (destaque), com a legenda "vindos do WhatsApp da loja".
   - Mensagens enviadas, com a legenda "nas {k} campanhas mais recentes".
   - Alcance da campanha no ar: a porcentagem, mais "{enviadas} de {contatos}" e o selo "Baixo" abaixo de 10%. Sem campanha no ar, mostra "—".
   - Faturamento, com o valor "Em breve".
4. **Campanhas recentes:** as 4 últimas por data de criação. Cada uma mostra:
   - o nome;
   - a situação: Em andamento, Concluída, Processando ou Falhou;
   - o período, no formato "06/10 a 01/01/2027", com o ano só quando não é o ano atual;
   - as mensagens enviadas e a % da base.

   Não há coluna "Retornos" nem o aviso sobre cupom no balcão.
5. **O que fazer agora**, com o subtítulo "Para a {loja} começar a medir quem volta."
   - "Criar campanha com cupom para medir quem volta." (botão cheio "Criar campanha").
   - Se a campanha concluída mais recente chegou a menos de 10% dos contatos: "Aumentar o alcance: a {campanha} chegou a {enviadas} dos {contatos} contatos." O botão "Revisar envio" leva à lista de campanhas.

### Versão vazia

- **Topo:** a manchete "Sua base ainda está vazia" e a linha "Conecte o sistema da sua lavanderia para ver quem volta a lavar."
- **De onde vêm seus números:**
  - Base de clientes, com o selo "Não conectada" e o botão "Conectar", que leva para `/integrations`.
  - Foto do fechamento e QR code de pontos, ambos "Em breve".

### Carregamento e erro

- Enquanto carrega, aparecem esqueletos.
- Se a busca falhar e não houver dado em cache, aparece "Não foi possível carregar sua base agora.".
- Com dado em cache, a tela continua mostrando o dado mesmo se a nova busca falhar.

### Criação de campanha pela URL

- `/campaigns/recurring-campaigns?nova=1` abre o formulário "Nova campanha".
- `&rfv=a,b` já preenche o público RFV do formulário, usando o mesmo parâmetro `rfv` de Clientes.
- Os parâmetros saem da URL assim que são lidos. Assim o formulário não reabre sozinho.

### O que sai

- **Da Início:** "Sua base hoje", "Explore a plataforma", a saudação com avatar e o painel de vendas incentivadas do topo.
- **Vendas incentivadas:** passam para Clientes → Relatórios (`IncentivizedSalesCard`), só para empresas com `showIncentivizedSales`.

## Números com muitas casas

- **Manchete e cards:** de 1.000 para cima, o número aparece compacto ("2,6 mil"). Abaixo disso, aparece inteiro.
- **Legenda, frases e ações:** sempre o número inteiro com ponto ("1.644").

## O que fica para quem constrói

- O estilo visual segue o mock com os tokens do Chakra do projeto. O azul claro da marca nunca é texto sobre fundo claro.
- O singular ("1 cliente") é tratado nos textos das ações e da manchete.
