# E12.A.3b — Apagamento seguro da conta

## Baseline e âmbito

Baseline validada: 798 backend + 101 E2E = 899. A interface do Perfil
passa a permitir solicitar apagamento, online, com escolha explícita do
destino das partilhas, frase de confirmação e código de recuperação
(preferencial) ou palavra-passe. O contrato antigo por palavra-passe
continua compatível. A frase não substitui a autorização criptográfica.

## Segurança e continuidade

- Ambos os métodos partilham limites por IP e conta. O código é verificado
  contra o hash da conta autenticada, sem pesquisa HMAC. A geração das
  credenciais e a geração de acesso são revalidadas sob lock PostgreSQL.
- A migration 0010 acrescenta `users.access_epoch` (UUID opcional) e
  atribui uma geração às contas já em apagamento. Ao solicitar apagamento,
  a geração muda uma vez. Login e refresh obtêm a geração na transacção
  de emissão; os JWT anteriores não voltam a ser válidos após reactivação.
  A geração também integra a autorização de recuperação. JWT legados
  sem geração continuam compatíveis com contas cuja coluna é nula.
- A repetição autenticada do pedido pendente com credencial válida conserva
  a data e a decisão originais; não autoriza novo apagamento após reactivação
  com token antigo. O último administrador continua protegido.
- Login/recuperação respeitam o prazo mesmo antes da purga física. A data
  resulta da configuração de dias e da data do pedido; manter a configuração
  estável enquanto houver pedidos pendentes.
- A cache do feed é invalidada no pedido e na reactivação. Os eventos da
  outbox do servidor permitem repetir a invalidação. Antes de servir uma
  página em cache, consulta-se em lote a visibilidade e identidade pública
  dos autores/posts na BD; uma página incompatível é reconstruída.
- O pedido não entra na outbox do cliente, não é repetido automaticamente
  após 401, e uma resposta perdida não é apresentada como confirmação.
  O diálogo avisa sobre operações locais por sincronizar e exige aceitar
  o risco. A resposta confirmada só termina a geração de sessão que
  iniciou o pedido. Não se apaga o IndexedDB nem os dados de outra conta.

## Operação e riscos residuais

Aplicar migration 0010 antes da API nova; evitar coexistência de processos
backend antigos e novos. A migration não identifica tokens emitidos antes
de apagamentos e reactivações já concluídos no passado: considerar drenagem
do TTL ou rotação das chaves antes da abertura ao público. Não se promete
cancelar pedidos já autorizados e em execução. A purga não remove dados
locais de todos os dispositivos, nem texto pessoal escrito em publicações
conservadas. Uma falha Redis pode atrasar a inclusão de conteúdo restaurado
até nova invalidação/TTL, mas a verificação de visibilidade impede servir
uma página antiga incompatível com os dados consultados. Não se consegue
retirar respostas anteriormente entregues ou leituras já em curso.
A consulta de geração por PK em pedidos autenticados e a consulta de
metadados em lote nos hits de cache acrescentam custo; medir em ambiente
representativo antes de produção. Sem novas dependências ou lockfile.

## Validação

13 novos testes backend previstos: 8 HTTP, 2 locks reais, 2 cache, 1
migration. Quatro E2E: fluxo confirmado, perda de resposta, fila local e
mudança de sessão durante resposta tardia. Objectivo: 811 + 105 = 916.
Executar typecheck, lint, build, Prettier, Drizzle check/generate, regressões
de autenticação/cache/perfil/sync, repetições de concorrência e E2E, suites
integrais e auditorias. Testar DEV apenas depois de confirmar base e
migration. A execução real está pendente; a transpilação sintáctica e a
verificação estrutural do snapshot não substituem estas verificações.

## Validação local comunicada em 27/12/2026

Drizzle check e geração sem alterações: 11 tabelas, users com 18 colunas e
4 índices. Regresso backend 150/150; locks 6/6 em três repetições; novos
E2E 4/4 e 12/12 em repetição. Suites integrais 811/811 (64 ficheiros,
230,67 s) e 105/105 (12,6 min). Três auditorias pnpm sem vulnerabilidades
conhecidas. Migration aplicada em DEV e revisão manual 17/17 aprovada.
Baseline funcional: 916 testes. Medições operacionais e riscos residuais
continuam em aberto.
