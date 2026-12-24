# Gate E11.B — sessões concorrentes

**Estado:** validada localmente; gate B fechado com os riscos abaixo mantidos. Baseline E11.A confirmada pelo utilizador: typecheck E2E sem erros e 63/63 E2E; 745/745 API da E11.6. Integração do typecheck E2E na CI nesta intervenção.

## Decisões

- Uma geração local `cc:session` distingue logins, mesmo do mesmo UUID. Migração lazy da sessão legada sob lock; logout altera a geração. A geração não é um segredo, não é enviada à API e não altera a autorização do servidor. Continuam a existir `cc:access`, `cc:refresh` e `cc:user`.
- `comunidade-crista:session:write`: exclusão mútua para snapshots e alterações locais cooperantes. Não manter o lock durante pedidos de rede. `comunidade-crista:session:refresh:<geração>`: serializa refreshes dessa geração, reutilizando a rotação confirmada por outro separador. A geração não muda ao renovar. Refresh recebe explicitamente a credencial capturada; timeout de 60s de tempo activo, sem retry automático do próprio refresh. Timeout e falhas transitórias preservam credenciais.
- Bootstrap e interceptor partilham o mecanismo. Cada pedido autenticado captura a geração e o refresh que acompanhou o access enviado. Antes de enviar/repetir e depois de receber resposta (incluindo erro e parsing), confirmar a geração. Um refresh 401 só termina a sessão se continuar a corresponder à credencial que o iniciou. Uma resposta antiga não pode usar os tokens de outra sessão. Pedidos administrativos de escrita continuam com `skipAuthRetry`.
- Login/registo: a primeira confirmação que substitui a geração vence; uma resposta posterior da geração anterior é recusada. Revogação best effort da família rejeitada ou substituída. Logout local só limpa credenciais se o separador ainda estiver vinculado à geração corrente. Outros separadores invalidam memória, composer, recuperação transitória, SyncManager e caches React Query via store de autenticação, sem apagar outbox/progresso Dexie. Não adoptar automaticamente outra conta num separador que perdeu a sessão: requer login explícito ou reabertura/recarga que faça bootstrap da sessão partilhada.
- `getActiveOwnerId` exige a geração vinculada, mesmo para o mesmo UUID. Alteração de username e perda de papel admin actualizam cache partilhada sob o mesmo lock e com a geração capturada. Alteração de password só faz logout da sessão que iniciou a operação. A administração é remontada por geração. Repetições automáticas de consultas não devem insistir após `account_changed`.
- No backend `logoutByHash` bloqueia a conta e depois o token, tal como `rotate`, e revoga a família mesmo se a credencial apresentada já foi rodada (desde que não expirada). Credencial desconhecida/expirada: no-op, resposta 200. A família de outro login permanece intacta. Não altera a janela de tolerância nem o contrato HTTP. Não há migrações ou dependências novas.

## Cenários e critérios de aceitação

API: dois testes HTTP (logout de token rodado com descendentes, preservação de família independente; credencial antiga expirada) e dois testes determinísticos de repositório (rotação primeiro, logout primeiro). Os testes de bloqueio usam três ligações independentes e `pg_blocking_pids` antes de libertar a transacção, com timeouts e drenagem das operações. Só TEST. Esperado: 4 novos testes, 749/749 API em 60 ficheiros.

E2E: seis cenários em `session-races.spec.ts`: bootstrap 200 tardio com conta diferente, bootstrap 401 tardio real com conta diferente, 200 tardio com novo login da mesma conta, dois bootstraps com lock pendente observado, mutação PATCH com 401 real retido e notificação storage/foco atrasada, login 200 tardio. Contexto partilhado Chromium, preview, SW bloqueado para intercepção determinística; não imprimir credenciais nas asserções de snapshots. Esperado 6/6 específicos, 18/18 em três repetições, 69/69 integral. Repetir igualmente regressões de password, nome, isolamento, sincronização interrompida e administração, incluindo cenários PWA com SW activo.

Executar shared build, typecheck e lint/build API/web, typecheck:e2e, suites específicas e integrais. Não executar suites DB em paralelo. Não considerar o gate validado sem resultados reais.

## Limites e riscos

Web Locks e contexto seguro são requisitos (já usados na outbox); sem lock não se autoriza uma nova sessão. A coordenação é entre versões cooperantes da mesma origem/perfil de navegador, não entre dispositivos ou versões antigas ainda abertas. As chaves localStorage não constituem uma transacção atómica perante crash/quota/alterações manuais; as leituras/escritas cooperantes são protegidas e a geração invalida os pedidos antigos. A UI pode manter estado antigo até receber storage/foco; as verificações de geração no cliente HTTP e proprietário não dependem dessa notificação. O bootstrap espera a conclusão do refresh ou timeout, sem bloquear login de outra geração. O timeout não é garantia de limite de relógio de parede num separador suspenso. XSS continua fora desta mitigação; JWT emitido conserva validade até expirar. Operações já aceites pelo servidor não são desfeitas; a revogação remota é best effort e não é garantida offline. Uma resposta de refresh perdida após commit pode ainda provocar nova autenticação se o reenvio ocorrer fora da tolerância. Não alterámos as garantias do servidor relativas a idempotência, nem os caches Dexie por proprietário.

A identidade estável de criação das publicações (E11.C) está aprovada e fica separada. A revisão integral da conta e restantes fronteiras da E11 permanece aberta.


## Validação comunicada em 23/12/2026

- API: 749/749 em 60 ficheiros (200,26 s); regressões específicas 45/45; dois logs independentes de locks 2/2 (3,98 s e 5,92 s). Não se registam repetições adicionais não demonstradas.
- Web: typecheck E2E sem erros; corridas de sessão 6/6 (1,1 min), três repetições 18/18 (2,1 min), regressões transversais 25/25 (3,8 min), integral 69/69 (6,3 min).
- Baseline conjunta 818 testes. Execução da CI remota não confirmada. A etapa C trata a identidade de criação; não altera o protocolo de sessão.
