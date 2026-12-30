# Registos de fase

Um registo por feature refactorada ou revista (check → fix → refactory → update). Serve para
quem chegar depois perceber **o que mudou, porquê, que decisões se tomaram e o que ficou por
fazer**, sem ler o histórico de commits.

Cada registo segue o modelo abaixo e vive em `docs/registos/<fase>-<assunto>.md`.

## Modelo

1. **Contexto** — o que a feature faz e de onde veio (branch, versão antiga).
2. **Check** — o que se encontrou ao rever (bugs, riscos, desvios do plano).
3. **Decisões** — alternativas, escolha e porquê (quem decidiu).
4. **Alterações** — ficheiros e comportamento novo.
5. **Segurança e privacidade** — o que foi considerado.
6. **Testes** — o que cobrem e o que ficou por cobrir.
7. **Operação** — variáveis de ambiente, comandos, passos de deploy.
8. **Pendente** — o que ficou por fazer.

## Índice

<<<<<<< HEAD

| Fase                    | Assunto                                                                                                   | Estado                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| E3                      | [Gospel cards e cache](E3-gospel-cards-cache.md)                                                          | Feito                                      |
| E4-a                    | [Base de posts, denúncias e filtro](E4a-base-posts-denuncias.md)                                          | Feito                                      |
| E4-b                    | [Repositórios e serviços de posts](E4b-servicos-posts.md)                                                 | Feito                                      |
| E4-c                    | [Rotas, cache do feed e /sync](E4c-rotas-cache-sync.md)                                                   | Feito                                      |
| E4-d                    | [Documentação: ADRs, arquitectura, API](E4d-documentacao.md)                                              | Feito                                      |
| E5+E6                   | [`/sync`, worker e administração (ADR-015)](E5-E6-sync-worker-admin.md)                                   | Feito                                      |
| RB-a                    | [Endurecimento do backend](RB-a-hardening.md)                                                             | Feito                                      |
| RB-b                    | [Migrações em produção e tolerância no refresh](RB-b-migracoes-refresh.md)                                | Feito                                      |
| RB-c                    | [Revisão do backend](RB-revisao-backend.md) e [versões para o deploy](../runbooks/versoes-e-seguranca.md) | Feito                                      |
| RB-d                    | [Plano de deploy, runbooks por serviço e gestão](RB-d-plano-deploy.md)                                    | Feito                                      |
| RB-e                    | [Postgres 17 e contacto de segurança](RB-e-postgres17.md)                                                 | Feito                                      |
| RB-f                    | [CI, CodeQL e build do web](RB-f-ci-codeql-build-web.md)                                                  | Feito                                      |
| RB-g                    | [Diagnóstico do seed e estado do deploy](RB-g-seed-diagnostico-estado-deploy.md)                          | Feito                                      |
| RB-h                    | [Logging do worker e benchmark do argon2](RB-h-logging-worker-benchmark-argon2.md)                        | Feito                                      |
| RB-i                    | [Etapa 5 fechada: Render, benchmark e branch da Neon](RB-i-etapa5-render.md)                              | Feito                                      |
| RB-j                    | [Etapa 6: IP real atrás do Render](RB-j-etapa6-ip-real.md)                                                | Feito                                      |
| RB-k                    | [Etapa 7: _script_ de smoke repetível](RB-k-smoke-script.md)                                              | Feito                                      |
| RB-n                    | [Etapa 7 fechada: smoke e primeiro admin](RB-n-etapa7-fechada.md)                                         | Feito                                      |
| RB-o                    | [Etapa 8: desenho do backup e da monitorização](RB-o-etapa8-backup.md)                                    | Feito                                      |
| RB-p                    | [Etapa 8: backup e cron validados](RB-p-etapa8-backup-cron.md)                                            | Feito                                      |
| RB-q                    | [Etapa 9: go/no-go e pontos de revisão](RB-q-etapa9-preparacao.md)                                        | Feito                                      |
| E10c.3b                 | [Isolamento do cache dos feeds](E10c.3b-isolamento-cache-feeds.md)                                        | Validado                                   |
| E10c.3c                 | [Perfil, logout e progresso por conta](E10c.3c-perfil-logout-progresso.md)                                | Validado                                   |
| E10c.4                  | [Recuperação de operações interrompidas](E10c.4-recuperacao-envios.md)                                    | Validado                                   |
| E10c.5                  | [Reconciliação de Amém e eliminação](E10c.5-reconciliacao-posts.md)                                       | Validado                                   |
| E10c.6–E10d.2           | [Fecho da sincronização, denúncias e isolamento de ambientes](E10d.2-validacao-e-ambientes.md)            | Validado                                   |
| E10d.2                  | [Denúncias e retirada](E10d.2-denuncias.md)                                                               | Validado                                   |
| E10d.3                  | [Filtros da comunhão](E10d.3-filtros-comunhao.md)                                                         | Validado                                   |
| E10d.4                  | [Comunhão contextual e progresso automático](E10d.4-comunhao-contextual.md)                               | Validado                                   |
| E10d.5                  | [Partilha externa e destinos públicos](E10d.5-partilha-externa.md)                                        | Validado                                   |
| E10d.6                  | [Fixação da própria partilha recente](E10d.6-fixacao-partilha.md)                                         | Validado                                   |
| E10                     | [Gate final de escrita e sincronização](E10-gate-final.md)                                                | Validado                                   |
| E11.1a                  | [Perfil: alteração do nome de utilizador](E11.1a-nome-utilizador.md)                                      | Validado                                   |
| E11.1b                  | [Perfil: alteração da palavra-passe e sessões](E11.1b-palavra-passe.md)                                   | Validado                                   |
| E11.2                   | [Gestão das próprias partilhas](E11.2-gestao-partilhas.md)                                                | Validado                                   |
| E11.2a / E11.3          | [Subpáginas do Perfil e gestão das denúncias](E11.3-subpaginas-denuncias.md)                              | Validado                                   |
| E11.4                   | [Suporte e perguntas frequentes](E11.4-suporte.md)                                                        | Validado                                   |
| E11.5                   | [Contribuir](E11.5-contribuir.md)                                                                         | Validado                                   |
| E11.6                   | [Plano de administração e moderação](E11.6-plano-administracao.md)                                        | Aprovado                                   |
| E11.6a                  | [Infraestrutura administrativa](E11.6a-infraestrutura-admin.md)                                           | Validada — 735 API / 54 E2E                |
| E11.6b                  | [Fila de revisão e detalhe](E11.6b-fila-revisao.md)                                                       | Validada — 56 E2E                          |
| E11.6c                  | [Aprovação e rejeição](E11.6c-decisoes-moderacao.md)                                                      | Validada                                   |
| E11.6d                  | [Gestão administrativa das denúncias](E11.6d-gestao-denuncias.md)                                         | Validada — 737 API / 60 E2E                |
| E11.6e                  | [Auditoria administrativa](E11.6e-auditoria.md)                                                           | Validada (738 API, 61 E2E)                 |
| Gate E11.6              | [Segurança e regressão administrativa](E11.6-gate.md)                                                     | Validado (740 API / 62 E2E / 27 repetidos) |
| Gate E11.6 complementar | [Concorrência, benchmark e bundles](E11.6-gate-complementar.md)                                           | Validado (745 API / 63 E2E)                |
| Gate E11.A              | [Ferramentas e validação integral](E11-gate-integral.md)                                                  | Validado (typecheck E2E, 63/63 E2E)        |
| Gate E11.B              | [Sessões concorrentes](E11-gate-b-sessoes.md)                                                             | Validado: 749/749 API, 69/69 E2E           |
| Gate E11.C              | [Identidade estável de criação](E11-gate-c-identidade.md)                                                 | Validado: 757/757 API, 71/71 E2E           |
| Gate E11.D              | [Integração funcional](E11-gate-d-integracao.md)                                                          | Validada localmente (73/73 E2E)            |
| Gate E11.E              | [Segurança transversal](E11-gate-e-seguranca.md)                                                          | E1–E4 validadas funcionalmente             |
| Gate E11.E.3            | [Actualização real da PWA](E11-gate-e-pwa-update.md)                                                      | Validada localmente (75/75 E2E)            |
| Gate E11.E.4            | [Autorização e produção](E11-gate-e-autorizacao-producao.md)                                              | Validada funcionalmente (774 API, 75 E2E)  |
| Gate E11.E.5            | [Regressão final e fecho local](E11-gate-e-fecho.md)                                                      | Validada localmente (774 API / 75 E2E)     |
| E12.B.3                 | [Experiência de acolhimento e orientação](E12-b3-acolhimento-orientacao.md)                               | Em validação                               |

## E12 — Polimento e entrega

- [E12.A.1a — Experiência de autenticação](E12-a1a-experiencia-auth.md).
- [E12.A.1b — Registo por etapas](E12-a1b-registo-etapas.md).
- [E12.A.1c — Recuperação sem nome](E12-a1c-recuperacao-sem-nome.md).
- [E12.A.2a — Início, suporte e contribuir](E12-a2a-home-suporte-contribuir.md).
- [E12.A.2b — Ensinamentos](E12-a2b-ensinamentos.md).
- [E12.A.2c — Comunhão](E12-a2c-comunhao.md).
- [E12.A.3a — Perfil](E12-a3a-perfil.md).
- [E12.A.3b — Apagamento de conta](E12-a3b-apagamento-conta.md).
- [E12.A.4 — Administração](E12-a4-administracao.md): validada, 106/106 E2E.
- [E12.B — Comunicação e documentação](E12-b-comunicacao-documentacao.md): em curso.
- [E12.B.2 — Identidade linguística e comunicação](E12-b2-identidade-linguistica.md): preparada para validação local.
- [E12.C — Revisão do frontend](E12-c-revisao-frontend.md): autenticação, conta e sessões.
- [Colaboração assistida por IA](../equipa-sintetica/README.md).
  \=======
  | Fase  | Assunto                                                                                                   | Estado |
  | ----- | --------------------------------------------------------------------------------------------------------- | ------ |
  | E3    | [Gospel cards e cache](E3-gospel-cards-cache.md)                                                          | Feito  |
  | E4-a  | [Base de posts, denúncias e filtro](E4a-base-posts-denuncias.md)                                          | Feito  |
  | E4-b  | [Repositórios e serviços de posts](E4b-servicos-posts.md)                                                 | Feito  |
  | E4-c  | [Rotas, cache do feed e /sync](E4c-rotas-cache-sync.md)                                                   | Feito  |
  | E4-d  | [Documentação: ADRs, arquitectura, API](E4d-documentacao.md)                                              | Feito  |
  | E5+E6 | [`/sync`, worker e administração (ADR-015)](E5-E6-sync-worker-admin.md)                                   | Feito  |
  | RB-a  | [Endurecimento do backend](RB-a-hardening.md)                                                             | Feito  |
  | RB-b  | [Migrações em produção e tolerância no refresh](RB-b-migracoes-refresh.md)                                | Feito  |
  | RB-c  | [Revisão do backend](RB-revisao-backend.md) e [versões para o deploy](../runbooks/versoes-e-seguranca.md) | Feito  |
  | RB-d  | [Plano de deploy, runbooks por serviço e gestão](RB-d-plano-deploy.md)                                    | Feito  |
  | RB-e  | [Postgres 17 e contacto de segurança](RB-e-postgres17.md)                                                 | Feito  |
  | RB-f  | [CI, CodeQL e build do web](RB-f-ci-codeql-build-web.md)                                                  | Feito  |
  | RB-g  | [Diagnóstico do seed e estado do deploy](RB-g-seed-diagnostico-estado-deploy.md)                          | Feito  |
  | RB-h  | [Logging do worker e benchmark do argon2](RB-h-logging-worker-benchmark-argon2.md)                        | Feito  |
  | RB-i  | [Etapa 5 fechada: Render, benchmark e branch da Neon](RB-i-etapa5-render.md)                              | Feito  |
  | RB-j  | [Etapa 6: IP real atrás do Render](RB-j-etapa6-ip-real.md)                                                | Feito  |
  | RB-k  | [Etapa 7: _script_ de smoke repetível](RB-k-smoke-script.md)                                              | Feito  |
  | RB-n  | [Etapa 7 fechada: smoke e primeiro admin](RB-n-etapa7-fechada.md)                                         | Feito  |
  | RB-o  | [Etapa 8: desenho do backup e da monitorização](RB-o-etapa8-backup.md)                                    | Feito  |
  | RB-p  | [Etapa 8: backup e cron validados](RB-p-etapa8-backup-cron.md)                                            | Feito  |
  | RB-q  | [Etapa 9: go/no-go e pontos de revisão](RB-q-etapa9-preparacao.md)                                        | Feito  |

> > > > > > > 4d2a994 (review etapa 9)
