# RB-n — Etapa 7 fechada

- **Smoke funcional** (`smoke`): 51 passos OK em produção (2026-11-28), incluindo `429` aos 120 pedidos em
  `/gospel-cards`. A primeira corrida falhou só no passo do `429` por o limite real ser 120/60 s (o script
  assumia 30): corrigido no RB-l.
- **Primeiro admin** (`smoke:admin`): `register` → `admin:promote Gekko` → `moderate`, 13 passos OK (2026-11-29).
  O primeiro `admin:promote` deu «não existe» por correr contra a base local de desenvolvimento; resolvido
  passando o `DATABASE_URL` de produção apenas nessa execução.
- **Redis (R3)**: 1,2 mil comandos de 500 mil no mês; medição agregada, por fluxo fica para a Etapa 9.
- **Contas descartáveis**: 4 contas `smoke-*` em `pending_deletion`, purga prevista em 2026-12-28.
- **Próximo**: Etapa 8 (monitorização, _cron_, alertas, `pg_dump` com restauro testado).
