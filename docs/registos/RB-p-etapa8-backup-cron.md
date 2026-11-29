# RB-p — Etapa 8: backup e cron validados

- **Backup**: _workflow_ manual verde no repositório privado; `sha256sum -c` OK; restauro numa _branch_
  `restore-test` da Neon com contagens iguais às de produção nas 11 tabelas (ex.: `users` 5, `posts` 6,
  `outbox` 28); API local ligada a essa _branch_ com `/health/deep` = `db: ok`, `redis: ok`. _Branch_ de teste apagada.
- **Aviso do GitHub**: `upload-artifact` fixado (v4.6.2) usa Node 20 e é forçado a Node 24; funciona. O Dependabot do
  repositório privado propõe a actualização.
- **Cron** (cron-job.org): _test run_ de `/health` 200 OK em 109 ms; notificações por falha ligadas.
- **Render**: notificações de deploy/serviço ligadas.
- **Em aberto na Etapa 8**: alertas de quotas (Neon, Upstash a 70 %, Render) e de 5xx; _rollback_ ensaiado; primeiro
  backup agendado (03:17 UTC) a confirmar; histórico do cron ao fim de um dia.
