# Gate E11 — validação integral

**Estado:** etapas A, [B](E11-gate-b-sessoes.md), [C](E11-gate-c-identidade.md) e [D](E11-gate-d-integracao.md) validadas; [E](E11-gate-e-seguranca.md) em revisão; gate integral aberto para a [regressão final E11.E.5](E11-gate-e-fecho.md). Baseline local: 774/774 API (62 ficheiros), 75/75 E2E, 849 no total (E11.E.4). Gate administrativo fechado com os riscos residuais registados no [complementar](E11.6-gate-complementar.md).

## Etapa A — qualidade das ferramentas

O erro da cobertura JS evidenciou que o tsconfig web não inclui os testes. Novo `tsconfig.e2e.json` estende o tsconfig web, conserva strict, noUncheckedIndexedAccess e noUnused*, acrescenta tipos Node e inclui todos os testes/helpers e playwright.config.ts. Imports transitivos também são verificados. Não acrescenta dependências nem altera o runtime. Comando `pnpm --filter @comunidade/web typecheck:e2e`. Executar após shared build. Não se presume que a suite compile: o ambiente de preparação não tem pnpm nem node_modules. Corrigir os diagnósticos reais sem silenciar o compilador. Integrar na CI após validação local; não activar um gate CI ainda não validado. Não alterar a configuração normal de build.

A etapa A passou localmente sem diagnósticos e com 63/63 E2E. O comando E2E passou a integrar a CI na etapa B.

## Revisão inicial (histórico) e pendências

- Autenticação: `useAuth.bootstrap` escreve os tokens após o refresh sem o compare-and-set que `api/client.ts` usa em `ensureRefreshed`; também limpa tokens incondicionalmente no catch. Investigar resposta tardia e concorrência entre separadores/sessões. `BootstrapGate` restringe o acesso durante bootstrap no mesmo separador, mas não resolve por si só a concorrência entre separadores. Não se declara exploração confirmada. Preparar testes com resposta retida e mudança de sessão antes de corrigir.
- Sincronização: `outboxRecovery.ts` recupera operações syncing sob Web Locks por proprietário; `usePendingPosts.ts` distingue pendentes locais, `createdPostEffect.ts` deduplica por ID confirmado. O intervalo E10 entre commit remoto e reconciliação continua possível: não deduplicar por título ou conteúdo. Investigar identidade estável e custo de alteração do contrato, sem alterar o protocolo sem evidência e decisão.
- Administração: `api/admin.ts` verifica proprietário e ligação antes/depois da consulta, no-store; as garantias de runtime foram testadas no gate anterior. Não modificar nesta etapa.
- Rever integralmente conta, perfil, suporte, contribuição, caches, PWA, dependências e fronteiras API na etapa B. Não considerar estas áreas novamente validadas só por inspecção parcial.

## Validação e fecho

1. Shared build, typecheck aplicação e E2E. Corrigir erros e repetir; verificar lint/build e integrar typecheck E2E na CI após verde.
2. Investigar e testar as corridas de sessão e sincronização; rever ADRs e privacidade, executar regressões específicas e suites integrais. Não alterar DEV/produção; TEST e E2E separados.
3. Executar auditoria de dependências e registar resultados reais; distinguir achados de riscos aceites. Preview remoto continua pendente antes da entrega.
4. Consolidar evidências e aceitar limitações antes de fechar E11. E12 não iniciada.

Nenhum código de produção foi alterado nesta etapa A. Não foram executados typecheck integral, lint, build, PostgreSQL ou Playwright no ambiente de preparação.

## Etapas B e C

B validada localmente em 23/12/2026, incluindo typecheck E2E, 6/6 corridas e 18/18 repetidas, 25/25 regressões web, 45/45 regressões API e os dois logs 2/2 de bloqueios. A C reutiliza a chave de criação existente na outbox, com associação duradoura em posts, exposição exclusiva ao autor e reconciliação visual não destrutiva. C validada localmente em 24/12/2026: Drizzle sem drift, 757/757 API, 71/71 E2E, 125 execuções E2E nos seis grupos após o último fix. D acrescenta cobertura de integração sem alterações de produção; E permanece pendente.

## Etapas D e E

D validada em 25/12/2026, com 127 execuções acumuladas após o fix textual e 73/73 E2E integrais. E em revisão; ver registo específico. Não fechar antes da validação real e revisão dos riscos.

E11.E.1 e E11.E.2 validadas localmente: 831 testes (757 API, 74 E2E), auditorias completa e de produção sem avisos conhecidos detectados com Glob 14.0.8. Ver [registo de segurança e metodologia de dependências](E11-gate-e-seguranca.md). [E11.E.3 — actualização PWA](E11-gate-e-pwa-update.md) preparada, aguardando validação local; objectivo de 75 E2E. E11.E.4, configuração efectiva e Preview remoto, revisão dos riscos e fecho integral continuam pendentes.

E11.E.3 validada localmente em 26/12/2026 (1/1, 3/3, 7/7, 21/21, suite integral 74 aprovados + 1 timeout Docker, depois 75/75). Ver [actualização PWA](E11-gate-e-pwa-update.md) para os limites e risco de infraestrutura. [E11.E.4](E11-gate-e-autorizacao-producao.md) em validação: endurecimento das leituras personalizadas, expiração JWT e configuração CORS, e roteiro de verificação no alojamento. Não declarar CI/Preview ou produção validados sem evidências.

E11.E.4 validada funcionalmente em 26/12/2026: 99/99 dirigidos, 774/774 API, 75/75 E2E, Drizzle sem drift, auditorias sem avisos conhecidos. Ver [autorização e produção](E11-gate-e-autorizacao-producao.md). E11.E.5 preparada para fecho local, não ainda executada; a aprovação operacional do Preview e a abertura pública são gates distintos.
