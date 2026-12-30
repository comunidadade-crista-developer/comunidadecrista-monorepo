# E12.B.3 — Experiência de acolhimento e orientação

## Objectivo

Ajudar uma pessoa que entra pela primeira vez na Comunidade Cristã a compreender
as áreas principais e a escolher um próximo passo, sem impor um percurso
obrigatório nem depender de ligação à Internet.

## Alterações

- Introduzido um cartão de orientação na página inicial, com ligações directas
  para Ensinamentos, Comunhão e Perfil.
- A orientação pode ser dispensada e a escolha fica guardada localmente por
  conta, sem enviar dados para o servidor. Se o armazenamento local não estiver
  disponível, continua a ser possível dispensar o cartão na sessão actual.
- Os estados vazios da Comunhão distinguem ausência de conteúdo de filtros sem
  resultados e permitem limpar a selecção quando necessário.
- Os estados vazios da biblioteca de ensinamentos explicam melhor a ausência de
  resultados e disponibilizam uma acção para limpar a pesquisa e os filtros.
- Os estados vazios passaram a ser anunciados como actualizações de estado para
  tecnologias de apoio.

## Decisões e limites

- Não foi criado um assistente passo a passo nem uma sequência obrigatória.
- Não se regista progresso de onboarding no servidor.
- A orientação é apresentada na página inicial autenticada e não bloqueia o
  acesso às restantes áreas.
- A introdução em vídeo mantém-se opcional e respeita as condições existentes
  de disponibilidade de rede, dados e movimento reduzido.

## Testes adicionados

- Verificação dos três destinos de orientação, dispensa persistente e isolamento
  da preferência entre contas no mesmo navegador.
- Verificação de que uma pesquisa sem resultados na biblioteca pode ser limpa e
  que os 71 ensinamentos voltam a ser apresentados.

## Validação

A validação automatizada deve ser executada no ambiente local do projecto com
as dependências e a infraestrutura E2E disponíveis. Este registo não declara
execuções que não tenham sido realizadas nesse ambiente.
