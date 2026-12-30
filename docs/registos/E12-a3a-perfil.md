# E12.A.3a — Experiência visual do Perfil

## Baseline e encerramento das intervenções anteriores

Validação comunicada em 27/12/2026:

- E12.A.2b: após correcção da associação explícita das etiquetas dos filtros,
  cenário isolado 1/1, repetição 12/12, regressões 21/21 e PWA 2/2.
  DEV inicialmente tinha dois cartões experimentais. O seed carregou os 71
  ensinamentos e conservou os dois existentes (73 no total). Revisão visual
  confirmada pelo responsável; não houve eliminação de dados.
- E12.A.2c: novos cenários 2/2, repetição 6/6, regressões conjuntas 37/37,
  fronteiras PWA 2/2 e suite integral 99/99 (11,1 minutos). Capturas confirmam
  rolagem desktop, Amém à esquerda, partilha à direita e transição visual
  da publicação pendente para confirmada.
- Baseline integral: 798 backend (última execução na E12.A.1c) + 99 frontend
  = 897 testes. Não repetir o backend por uma alteração exclusivamente visual
  sem necessidade; gate de apagamento posterior exigirá nova validação integral.

## Alterações

- Perfil: duas colunas a partir de 80rem, identidade e estudo primeiro na ordem
  do DOM, gestão da actividade, segurança, administração condicional e sessão
  depois. Uma coluna em mobile/tablet. Conservar AuthorCredit.
- Históricos: largura máxima de 56rem no desktop, controlos e totais fora da
  lista, região identificada e focável. Rolagem interna a partir de 80rem de
  largura e 56,25rem de altura; rolagem natural abaixo desses limites.
  O documento não fica bloqueado se o conteúdo ampliado exigir mais espaço.
  A mudança explícita de filtro/pesquisa reinicia a rolagem interna; a
  paginação e a sincronização não a reiniciam deliberadamente.
- Preservar a consulta por proprietário, cache, outbox, cursores, estados,
  autorização e diálogos existentes. Não introduzir virtualização.
- Contraste: fundos opacos para Badge success (#166534), warning (#92400e),
  danger (#991b1b), info (#1e40af), com branco (respectivamente 7,13:1,
  7,09:1, 8,31:1, 8,72:1). Neutral usa o texto principal do tema. Não mudar os
  tokens globais de estado (também utilizados fora das badges).
  Alteração de Badge é transversal; validar administração e Comunhão.
- Avatar redundante no cabeçalho privado deixa de ser anunciado; o nome
  continua exposto no título. Etiqueta do filtro de denúncias explicitamente
  associada ao select. Não alterar o protocolo de autenticação.

## Validação a realizar

Dois novos cenários em `profile-experience.spec.ts`:

1. Disposição responsiva, ordem de conteúdo, acções da conta e reabertura
   offline com as alterações de credenciais desactivadas.
2. 100 partilhas próprias em estados diferentes, 50 denúncias próprias,
   paginação real (20 por página), unicidade, contraste renderizado das
   badges, rolagem por teclado, reflow mobile e isolamento ao mudar de conta.

O helper SQL usa exclusivamente o container postgres-e2e do compose TEST,
confirma base e utilizador, restringe os nomes a duas contas E2E distintas,
insere dados sintéticos numa transacção e remove os seus registos no finally.
A versão de cache do feed é invalidada no Redis E2E antes/depois; a fixture
não pretende testar criação nem moderação. Não executar sobre DEV/produção.
As regressões existentes de perfil e integração cobrem operações locais,
falhas de página seguinte, retiradas e acesso privado offline.

Verificações auxiliares: contraste calculado, transpilação sintáctica e
Chromium com HTML representativo e o CSS novo, seis dimensões, sem overflow
horizontal; nas duas dimensões largas, PageDown desloca a lista e não o
documento. Não equivalem a typecheck integral ou execução da aplicação.

Objectivo após suite integral: 101 E2E + 798 backend = 899 testes.

## Fora do âmbito

Apagamento da conta (E12.A.3b): confirmação por código ou palavra-passe,
frase explícita, destino das partilhas, revalidação sob lock e sessão/outbox.
Não introduzir um botão destrutivo sem implementação completa e gate próprio.

## Encerramento — 27/12/2026

Validação comunicada por Gekko: 2/2 novos cenários, 6/6 repetições,
30/30 regressões e 101/101 suite integral frontend (11,5 min).
Revisão visual aprovada. Última suite backend: 798/798. Baseline: 899.
A execução isolada das fronteiras PWA não foi comunicada nesta etapa.
