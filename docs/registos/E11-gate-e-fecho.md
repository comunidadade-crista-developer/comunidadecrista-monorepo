# E11.E.5 — Regressão final e fecho local

**Estado (26/12/2026):** preparado, não executado. Baseline funcional comunicada: 774 API + 75 E2E = 849 testes. Não confundir o fecho local da E11 com aprovação operacional do Preview ou autorização para abertura pública. E12 pode iniciar depois do fecho local, mantendo os controlos de alojamento como requisitos de entrega.

## Evidência acumulada

| Etapa                                     | Baseline API | Baseline E2E | Garantia principal                           |
| ----------------------------------------- | -----------: | -----------: | -------------------------------------------- |
| [A](E11-gate-integral.md)                 |          745 |           63 | Typecheck E2E                                |
| [B](E11-gate-b-sessoes.md)                |          749 |           69 | Concorrência e isolamento de sessões         |
| [C](E11-gate-c-identidade.md)             |          757 |           71 | Identidade duradoura e recuperação           |
| [D](E11-gate-d-integracao.md)             |          757 |           73 | Integração pública/privada e paginação       |
| [E.1–E.2](E11-gate-e-seguranca.md)        |          757 |           74 | Segurança transversal e dependências         |
| [E.3](E11-gate-e-pwa-update.md)           |          757 |           75 | Actualização real da PWA com outbox pendente |
| [E.4](E11-gate-e-autorizacao-producao.md) |          774 |           75 | Estado de conta, JWT e CORS                  |

Não somar repetições ou regressões dirigidas aos totais. E11.E.3: 181 aprovações acumuladas comunicadas, incluindo uma suite com 74 aprovados e um timeout Docker e uma suite posterior 75/75; dois timeouts anteriores sem diagnóstico individual. E11.E.4: 99 dirigidos, 774 API, 75 E2E; Drizzle sem drift, auditorias sem avisos conhecidos.

## Revisão de CI e âmbito

A configuração inspeccionada em `.github/workflows/ci.yml` usa instalação frozen, formatação, lint, tipos normais e E2E, verificação Drizzle, `pnpm test:ci`, build e auditoria com limiar high. O script web `test:ci` não executa Playwright; os E2E são um gate local separado. `.github/workflows/codeql.yml` configura análise JS/TS security-extended, mas não foi verificado o resultado de nenhuma execução remota. Não alterar CI nesta intervenção documental; antes da entrega, verificar os checks do commit exacto e conservar a execução E2E explícita. Não confundir limiar high com auditoria completa limpa.

A revisão refere-se ao ZIP disponível reconstruído com os patches E11.E.2 fase 1, E11.E.3 e E11.E.4. O lockfile final e a configuração local de formatação não estão nessa cópia; as versões finais e resultados foram comunicados pelo operador. Não substituir esses ficheiros por versões reconstruídas.

## Procedimento final local

Executar a partir da raiz do monorepo, como utilizador normal, com Node/pnpm do projecto. Não alterar DEV nem produção, não executar suites DB em paralelo. Guardar logs fora do repositório ou em caminhos deliberadamente excluídos, sem segredos.

```bash
node -v
pnpm -v
git status --short
git diff --check
pnpm install --frozen-lockfile
pnpm --filter @comunidade/shared build
pnpm typecheck
pnpm --filter @comunidade/web typecheck:e2e
pnpm lint
pnpm build
pnpm format:check
pnpm --filter @comunidade/api exec drizzle-kit check
pnpm --filter @comunidade/api exec drizzle-kit generate --name=e11_final_drift_check
pnpm audit --prod
pnpm audit --audit-level=high
pnpm audit
```

Verificar ausência de novas migrações e alterações inesperadas; uma falha interrompe o procedimento até diagnóstico. Não apagar ou regenerar lockfile para contornar falhas. Confirmar ambientes TEST/E2E isolados com `pnpm docker:test:up` e os checks existentes. Repetir as fronteiras mais críticas:

```bash
pnpm --filter @comunidade/api test test/services/admin-locks.test.ts test/services/admin-roles.test.ts test/routes/account.deletion.test.ts test/routes/account.password.test.ts test/routes/auth.refresh.test.ts test/routes/sync.test.ts test/routes/posts.test.ts test/auth/jwt-rotation.test.ts test/auth/rate-limit.test.ts test/env.test.ts test/server.limits.test.ts
pnpm --filter @comunidade/web test:e2e session-races.spec.ts account-isolation.spec.ts sync-recovery.spec.ts security-boundaries.spec.ts pwa-update.spec.ts --repeat-each=2 --workers=1 --trace=retain-on-failure
```

O grupo E2E acima contém 17 casos por repetição (34 execuções esperadas): 6 sessões, 4 isolamento, 5 recuperação, 1 segurança e 1 actualização PWA. Não aumentar timeouts ou omitir asserções em caso de falha; conservar stack, trace e contexto. O timeout `spawnSync docker ETIMEDOUT` observado anteriormente não demonstrou perda de dados, mas a causa raiz permanece desconhecida. Monitorizar recursos (ex.: `vmstat 2`) se voltar a ocorrer.

```bash
pnpm --filter @comunidade/api test
pnpm --filter @comunidade/web test:e2e --trace=retain-on-failure
pnpm format:check
git diff --check
git status --short
```

Objectivo: 774/774 API e 75/75 E2E. Não registar aprovação antes de receber resultados reais. Uma auditoria com novos avisos exige classificação e decisão explícita, não ocultação.

## Riscos residuais e controlos de entrega

| Risco/limite                                                            | Tratamento                                                                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| JWT em localStorage; logout offline não revoga imediatamente JWT remoto | CSP efectiva, TTL existente e revisão de XSS; não prometer revogação instantânea                                   |
| IndexedDB retido e sem encriptação por conta                            | Isolamento lógico, informação de privacidade; limpar dados pode perder outbox                                      |
| Web Locks e corridas de pedidos já iniciados                            | Garantias limitadas aos browsers/cenários testados; falhar fechado quando aplicável                                |
| Identidade de criação e migration 0008                                  | Migration antes dos novos escritores; evitar coexistência de escritores antigos; sem tombstone perpétua após purga |
| Redis indisponível                                                      | Fallback por processo, não distribuído; avaliar antes de escalar                                                   |
| Override Workbox/Glob e dois packages esbuild-kit descontinuados        | Rever upstream e auditorias futuras; não forçar novas majors sem evidência                                         |
| PWA                                                                     | Chromium e dois builds testados; outros browsers, schemas e alojamento não demonstrados                            |
| Timeout Docker                                                          | Monitorizar; não atribuir a RAM sem métricas; avaliar helper assíncrono se recorrente                              |
| Produção                                                                | Checklist E11.E.4: TLS, CSP, CORS, IP real, cache, segredos, migrations, backup/restauro, rollback e upgrade PWA   |
| CI                                                                      | Confirmar checks remotos do commit e E2E explícito; não declarar CodeQL aprovado sem resultado                     |

## Critérios de aceitação e transição

- [ ] Patch documental aplicado, links e formatação revistos.
- [ ] Instalação frozen, tipos, lint, build, formatação e Git limpos.
- [ ] Drizzle sem drift; auditorias registadas e riscos classificados.
- [ ] Regressões críticas aprovadas, incluindo repetições; falhas anteriores conservadas no histórico.
- [ ] Suites integrais 774/774 e 75/75 aprovadas no estado final.
- [ ] Riscos residuais revistos e aceites para fecho local; controlos de produção transportados para entrega E12.

Após evidências, actualizar o estado deste registo, o índice e o plano de construção; registar commit, data e resultados reais. Não marcar a lista antecipadamente. E12 começa pela revisão visual e acessibilidade (T12.1–T12.3), sem alterar os contratos de sessão, sincronização e autorização sem regressões correspondentes. T12.4–T12.9 e o checklist de alojamento continuam requisitos de entrega, incluindo Lighthouse, documentação, backups, monitorização, smoke e release. Não publicar/taguear antes dos gates respectivos.
