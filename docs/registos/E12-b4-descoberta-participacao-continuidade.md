# E12.B.4 — Descoberta, participação e continuidade

## Objectivo

Reduzir o esforço necessário para retomar o estudo bíblico e tornar a passagem
entre a página inicial e o conteúdo seguinte mais directa, sem criar progresso
no servidor nem alterar a privacidade dos dados locais.

## Diagnóstico

- A biblioteca já disponibiliza pesquisa, filtros por Evangelho e progresso.
- O detalhe de cada ensinamento já permite marcar a leitura e abrir a comunhão
  contextual.
- O perfil já apresenta totais de leitura e entendimentos.
- A página inicial encaminhava para a biblioteca, mas não sugeria um ensinamento
  concreto com base no progresso local.
- A Comunhão já distingue estados vazios, filtros e publicações pendentes; não
  foi duplicada essa funcionalidade nesta intervenção.

## Alterações

- Adicionado à página inicial um cartão que sugere o primeiro ensinamento ainda
  não marcado como lido, respeitando a ordem da biblioteca.
- A sugestão usa os dados e o progresso já existentes, através dos hooks actuais.
- O progresso continua isolado por conta e guardado localmente; não é enviado
  para a API nem introduz uma nova tabela ou migração.
- Quando todos os ensinamentos estão marcados como lidos, o cartão encaminha
  para a biblioteca para permitir revisão e aprofundamento.
- Se os dados ou o progresso ainda estiverem a carregar, o cartão não aparece
  prematuramente nem apresenta uma recomendação incorrecta.
- Adicionado teste E2E para confirmar que a sugestão abre o ensinamento e mostra
  a respectiva área de progresso.

## Decisões e limites

- A recomendação é determinística: primeiro ensinamento ainda não marcado como
  lido, segundo a ordem fornecida pela biblioteca.
- Não se interpreta «entendimento publicado» como sinónimo de «lido».
- Não se cria histórico de navegação, notificações novas ou pontuação de
  participação.
- A sugestão depende do progresso local já existente e acompanha o isolamento
  por conta implementado anteriormente.

## Validação

A validação automatizada completa deve ser executada no ambiente local do
projecto. Este registo não declara testes de build, typecheck ou E2E executados
nesta sessão.

## Ajuste visual complementar

- Acrescentada separação vertical de `1.5rem` após o cartão de progresso na
  página inicial, evitando que fique visualmente colado ao vídeo sugerido.
- A alteração limita-se ao espaçamento do cartão; não modifica a lógica de
  progresso, a navegação ou o comportamento responsivo dos cartões.

## Feedback de participação e sincronização

- Quando uma partilha criada localmente é confirmada pelo servidor, a
  aplicação apresenta uma notificação de sucesso.
- A mensagem distingue uma publicação disponível no feed de uma partilha
  aceite e encaminhada para revisão, evitando sugerir que conteúdo moderado
  já está público.
- A confirmação só é apresentada após o evento `op.applied`, nunca quando a
  operação é apenas guardada na fila local.
- O evento continua limitado à conta activa, preservando o isolamento entre
  contas.
- Os testes E2E online e offline verificam a confirmação após a sincronização.
