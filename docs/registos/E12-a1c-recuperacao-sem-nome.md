# E12.A.1c — Recuperação sem nome de utilizador

## Baseline

E12.A.1b validada funcionalmente pelo mantenedor: política da palavra-passe
44/44 (execução total 1,05 s), regressões de autenticação
18/18 (2,2 min), repetição 12/12 (1,8 min), backend integral 778/778 em 62
ficheiros (202,85 s), frontend integral 87/87 (9,9 min). Build integral
aprovado. Baseline de referência: 865 testes. Auditoria/Drizzle após A.1b não
explicitamente comunicados; voltar a verificá-los nesta intervenção.

O ZIP disponível nesta execução inclui A.1a mas não A.1b (ausência de
`RegisterCredentials` e `register-steps.spec.ts`). Reconstrução da baseline
com aplicação limpa do patch A.1b; não reaplicar esse patch no ambiente do
mantenedor onde já foi integrado.

## Decisão e fronteiras de segurança

- Manter os códigos Base32 aleatórios de 80 bits e o hash Argon2 existente.
  A migration 0009 acrescenta `users.recovery_lookup` (text nullable),
  índice único B-tree e `recovery_lookup_blocked` (boolean false). O índice
  recebe HMAC-SHA-256 do código canónico, com domínio `recovery-lookup:v1:`
  e chave de 32 bytes. Não guardar o código original nem efectuar varrimento
  de contas. Pesquisa por igualdade indexada, seguida sempre de Argon2;
  sentinela se não existir correspondência, sem prometer tempos idênticos.
- `POST /auth/recover/verify` mantém o contrato com nome; no modo `code`
  admite omiti-lo e devolve `username` apenas nessa modalidade quando o
  código válido corresponde a uma conta pesquisável. O modo `questions`
  continua a exigir nome. Sem acesso normal à conta: JWT de recuperação
  conserva audiência, finalidade, método e `jti`. Erros genéricos 401,
  limites existentes por IP (comuns aos modos), IP+chave e chave de código
  derivada, sem devolver pontos por tentativas de pesquisa sem nome. Redis
  indisponível mantém o fallback por processo. Respostas `no-store` pelo
  hook existente, redacção de campos de recuperação acrescentada ao logger.
- Cadastro, reset imediato e aplicação do reset pendente rodam hash e índice
  conjuntamente. Alteração autenticada da palavra-passe mantém código e
  índice. Os utilizadores antigos começam sem índice: verificação legítima
  com nome e código indexa condicionalmente o mesmo hash, ou a rotação
  legítima do código gera um novo índice. Não há backfill a partir de hashes.
- Colisão conhecida entre códigos legados: preservar método com nome,
  bloquear pesquisa sem nome das duas contas e invalidar sessões anteriores
  à marcação; só código novo retira o bloqueio. Um código duplicado ainda
  não detectado em conta sem índice não pode ser identificado por hashes
  com salt; risco probabilístico residual da entropia de 80 bits. Colisão
  de índice em criação/reset impede a escrita (transacção não aceite); não
  mostrar um código de uma escrita falhada.
- Associar o JWT à impressão SHA-256 de hashes de palavra-passe e código e
  estado de bloqueio de pesquisa, sem incluir hashes Argon2 no JWT. Validar
  a geração, existência da conta e validade temporal novamente sob lock
  PostgreSQL `FOR UPDATE`, antes de consumir o `jti` e alterar credenciais
  ou criar recuperação pendente. Uma sessão antiga não pode ganhar depois
  de uma mudança efectiva, mesmo se ficou à espera do lock. Sessões legadas
  sem geração são recusadas no reset e devem ser obtidas de novo. Manter
  a política de cancelamento/atraso das perguntas; antes da mudança efectiva
  pedidos distintos de recuperação por perguntas continuam sujeitos à
  política existente. Conta em período de recuperação de apagamento mantém
  a política anterior de restauro por login; conta apagada não é revelada.
- Não invalidar pedidos de leitura já concluídos antes da mudança; esta
  garantia não substitui a política de expiração de access JWT existente.

## Interface

Em `/recover`, ligação abaixo do nome de utilizador abre etapa de código.
Após verificação: mostrar nome, opção de entrar com palavra-passe existente
ou redefini-la. O nome é mostrado mas não colocado na URL; o campo do login
continua normal. Código e sessão de recuperação só em memória da rota;
limpar a sessão ao recomeçar/concluir, não persistir em localStorage,
sessionStorage, IndexedDB ou parâmetros. Ajuda explica o percurso e a
limitação de contas antigas. Erros PT-PT, foco no título, botão Voltar,
limitação de tamanho do código, sem alteração visual global.

## Configuração e deployment

1. Gerar `RECOVERY_LOOKUP_SECRET` com `openssl rand -hex 32` (não divulgar
   nem guardar no Git). Valor estável por ambiente, diferente de outros
   segredos, guardado no cofre/backend. Obrigatório em produção; opcional
   em dev sem pesquisa sem nome. Test e E2E têm valores exclusivamente
   de teste fixados pela infraestrutura, não reutilizar em DEV/produção.
2. Aplicar migration 0009 com a ligação de migrações adequada; validar
   Drizzle e backup antes de produção. Não correr migration na BD errada.
3. Actualizar todas as instâncias API com a mesma chave, sem escritores
   antigos a rodar códigos; só depois publicar o frontend. Chaves de
   lookup diferentes entre instâncias não são suportadas. Não retirar a
   migration enquanto uma API nova estiver em execução.
4. Se for necessário trocar a chave, índices anteriores deixam de ser
   pesquisáveis até verificação legítima com nome e código ou rotação do
   código. Não há pesquisa por chave anterior. O método com nome permanece
   disponível; planear comunicação e reindexação gradual. Perda do segredo
   tem o mesmo efeito. Não apagar hashes nem tentar recuperar códigos a
   partir deles. Não prometer recuperação sem nome para contas não indexadas.
5. Não confundir posse do código com login: só se devolve sessão curta de
   recuperação; não emitir tokens normais, não persistir a sessão local.

## Validação a executar

- Testes unitários de HMAC/geração e configuração; rate limit com Redis
  indisponível e baldes partilhados/por código.
- HTTP real com BD de teste: cadastro, compatibilidade legada, inexistência
  e apagamento, divergência entre índice/hash, colisão, rotação dos códigos,
  alteração autenticada de palavra-passe, JWT legado, concorrência, 429,
  funcionamento sem segredo em dev e troca de segredo. Teste PostgreSQL
  com `pg_blocking_pids` prova revalidação da geração após espera real.
- Migration testada em tabela TEMP com hashes legados e índice único;
  snapshot preparado a partir do 0008 e sujeito a `drizzle-kit check` e
  `generate` local (não gerado pela ferramenta neste ambiente).
- E2E: recuperar nome sem alterar a palavra-passe nem persistir credenciais,
  erro genérico e recuperação completa com código válido. Repetir testes
  de autenticação, cadastro e ambas as suites integrais.

Sem novas dependências nem alterações ao lockfile. Testes e migração reais
pendentes de execução no ambiente do mantenedor. Não validar produção nem
compatibilidade com outros browsers apenas através deste registo.
