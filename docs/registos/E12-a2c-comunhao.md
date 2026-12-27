# E12.A.2c — Comunhão e publicações

Data: 27-12-2026. Implementação preparada; validação integral e visual pendentes.

## Consolidação da E12.A.2b

O primeiro lote de testes da biblioteca teve três aprovações e um timeout ao
procurar a etiqueta exacta «Evangelho». Foi recomendada a associação explícita
das etiquetas com `htmlFor` e `id`, sem alargar timeouts. Depois da correcção
local foram comunicados 1/1 no cenário isolado,
12/12 repetições, 21/21 regressões dirigidas e 2/2 nas fronteiras PWA.
A suite integral foi reservada para execução conjunta com a E12.A.2c.

O ambiente DEV tinha apenas dois cartões experimentais (`a` e `b`),
confirmados por consulta PostgreSQL de leitura. A revisão visual posterior
mostrou 73 de 73 cartões após disponibilização da colecção (71 ensinamentos e
os dois cartões experimentais preservados), com pesquisa e filtros acima da
região de rolagem, três colunas em desktop e uma em mobile. O operador
confirmou a revisão visual. Não se propõe eliminar os cartões experimentais
sem verificar referências, nem limpar IndexedDB ou dados da aplicação.

Baseline integral anterior: 798 backend + 93 E2E = 891. A E12.A.2b acrescentou
quatro E2E (97 previstos), já aprovados nas execuções dirigidas. A suite
integral de 97 não foi ainda comunicada.

## Alterações nesta intervenção

- `/explore`: composição numa coluna de leitura com filtros laterais a partir
  de 1280 CSS px. Abaixo desse limiar, largura máxima de leitura de 48rem e
  controlos acima do feed; a lista mantém a ordem existente.
- A partir de 1280 x 740 CSS px, rolagem própria da lista com compositor e
  filtros fora da região de rolagem. A região é identificável e focável por
  teclado. Ecrãs baixos e dispositivos menores conservam a rolagem natural da
  página. Um painel lateral excepcionalmente alto pode ter rolagem própria.
- Seleccionar outro filtro reinicia a posição interna; não há reposicionamento
  explícito quando chegam respostas, sincronizações ou novas páginas.
- Espaçamento de 16/24 px na lista; cartões confirmados e pendentes com maior
  legibilidade, quebra de palavras longas e acções que podem mudar de linha.
- Amém à esquerda com texto, contador dedicado, área mínima de 44 px e
  `aria-pressed` existente; partilha à direita quando há largura suficiente.
  Mantém-se a grafia «Amém» já usada nos restantes fluxos e mensagens.
- A Comunhão contextual mantém o layout vertical. Os cartões e o botão Amém
  são partilhados, pelo que o polimento também se reflecte noutras páginas que
  os utilizam. Não foi alterada a partilha pública nem o seu critério de acesso.

## Fronteiras preservadas

Sem alterações aos endpoints, filtros enviados à API, cursores, ordenação,
reconciliação, cache por proprietário, idempotência, outbox, migrations,
configuração Workbox, dependências ou lockfile. Mantém-se «Ver mais»; não
introduzir scroll infinito nem virtualização nesta etapa. As asserções
numéricas existentes continuam exactas, agora dirigidas ao contador dentro do
botão Amém. Mantêm-se as asserções de estado acessível e confirmação da API.

## Validação prevista

Dois novos testes em `communion-experience.spec.ts`, usando contas e
publicações reais do ambiente E2E isolado. O primeiro controla apenas o tamanho
real da página e injecta HTTP 503 para os pedidos da página seguinte: demonstra
rolagem por teclado, posição dos controlos, preservação da primeira página,
retry com o mesmo cursor, ausência de duplicados e reflow. O segundo usa o
build de preview com Service Worker, mede as acções e verifica Amém e
publicação pendente offline, reload e confirmação pelo servidor após reconexão.

Executar verificações estáticas, os dois novos testes isolados e repetidos,
regressões de composição, filtros, partilha, sessões/isolamento, administração,
perfil, reconciliação, actualização PWA e segurança; finalmente a suite integral
frontend (99 testes previstos). Backend não alterado; última suite 798/798.
Nova baseline prevista: 897, não aprovada até execução integral.

Revisão manual: temas claro e escuro, menu recolhido/expandido, desktop alto e
baixo, tablet e mobile, zoom 200%, teclado virtual, publicações longas, botão
Ver mais, acções e estados pendentes. A adaptação visual não garante por si só
WCAG AA. A ancoragem natural do browser pode variar se o conteúdo alterar de
altura; não há promessa de posição exacta durante toda a sincronização.
