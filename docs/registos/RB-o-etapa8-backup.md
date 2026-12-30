# RB-o — Etapa 8: desenho do backup e da monitorização

- **Decisões (2026-11-29).** Backup diário num **repositório GitHub privado separado**, cifrado com `age`, e
  monitorização só pelos alertas do cron-job.org (sem monitor 24/7, por R6; o UptimeRobot gratuito parece
  restringir-se a uso não comercial). Janela do cron mantida em 06:00–23:00 Europe/Lisbon até haver dados reais.
- **Porquê privado.** O repositório principal é público: logs, segredos e artefactos do _workflow_ não devem estar nele.
- **Role `backup_ro`** (só leitura, inclui o esquema `drizzle`): `servico-neon.md` §3.1.
- **Validação local.** Num Postgres 16 com as 8 migrações: `pg_dump` com `backup_ro`, validação do TOC, cifra e
  decifra com `age`, `pg_restore` para uma base limpa, contagens iguais. **Não** testado na Neon nem no GitHub.
- **Em aberto.** Fixar `actions/upload-artifact` por SHA (comando no `backup.yml`); criar o repositório e os
  segredos; primeira execução; restauro testado na Neon; alertas do cron-job.org e do Render; ensaio de _rollback_.
