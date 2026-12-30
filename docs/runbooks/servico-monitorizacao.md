# Serviço: monitorização, cron e backups

**Função**: manter a API acordada na janela activa, avisar quando falha e guardar cópias da base de dados.
Cobre cron-job.org, o monitor de disponibilidade, os logs do Render e os backups externos.

## 1. cron-job.org (manter acordada)

| Campo     | Valor                                                                                        |
| --------- | -------------------------------------------------------------------------------------------- |
| URL       | `https://<servico>.onrender.com/health` (nunca `/health/deep`: acordaria a Neon e a Upstash) |
| Intervalo | 14 minutos (< 15 min de adormecer)                                                           |
| Janela    | 06:00–23:00 Europe/Lisbon até haver dados reais (ver §2)                                     |
| Alertas   | Activar na consola a notificação por falha (e por recuperação) para o email de segurança     |

## 2. Janela activa — decisão provisória

O runbook original fixou **06:00–23:00 Europe/Lisbon**. Há público em vários fusos (Moçambique UTC+2, Portugal,
Brasil UTC−3): essa janela deixa o Brasil sem API acordada de madrugada, mas **cada hora acordada custa CU-horas na
Neon (risco R2)**. Escolher com dados: ver as horas de pico reais na primeira semana (Etapa 9) e ajustar. Até lá,
manter a janela do runbook.

## 3. Monitor de disponibilidade

- **Decisão (2026-11-29): só os alertas do cron-job.org** (que já bate em `/health` na janela activa). Sem segundo
  serviço: não acorda a API nem a Neon fora da janela (R6). O UptimeRobot gratuito não foi adoptado: a
  pesquisa indica que os termos restringem o plano gratuito a uso pessoal/não comercial (**confirmar nos termos**
  se for reconsiderado).
- **Conflito (R6)**: um monitor 24/7 em `/health` mantém a API acordada 24/7 (e a Neon, por causa do worker).
  Configurar o monitor **só na janela activa** (se o serviço o permitir) ou usar apenas os alertas do cron-job.org.
- Monitor a `/health`; um segundo, de baixa frequência, a `/health/deep` (limite de 30 pedidos/min por IP).

## 4. Backups externos (Etapa 8)

A Neon gratuita só dá 6 horas de histórico e 1 _snapshot_ manual: **não chega**.

1. **Diário**: `pg_dump` em formato personalizado, com a ligação directa e o role `backup_ro`
   ([servico-neon](servico-neon.md) §3.1). **Decisão (2026-11-29): _workflow_ agendado num repositório GitHub
   PRIVADO separado** (`comunidadecrista-backup`), não no repositório principal: este é público, e o segredo da base
   de dados, os logs e os artefactos não devem estar nele. Ficheiros e passos de configuração e restauro: pacote
   `backup-repo` (README do repositório privado). Corre às 03:17 UTC; valida o dump (tabelas essenciais e registo
   de migrações), cifra e guarda como artefacto (7 dias; o de domingo 28 dias).
   A falha do _workflow_ gera email para quem editou o `cron` por último.
2. **Cifrar** com `age` (chave pública no GitHub, **privada só no cofre**): os dumps contêm hashes e dados de utilizadores.
3. **Retenção**: 7 diários e 4 semanais, por `retention-days` de cada artefacto (não há nada para apagar à mão).
4. **Restauro testado** (obrigatório antes de dar o backup por válido): restaurar num _branch_ novo da Neon e correr
   `SELECT count(*)` por tabela mais um `/health/deep` apontado a esse _branch_.
5. Documentar o resultado e a data do último restauro testado em [gestao-e-controlo](gestao-e-controlo.md) §7.

## 5. Logs

- Render → Logs: o Render guarda pouco histórico no plano gratuito; para investigar um incidente, exportar logo.
- Eventos a pesquisar: `token_reuse`, `rate_limited`, `5xx`, `Redis indisponível`, `refresh token reenviado`, falhas do outbox.
- Os logs **não contêm IPs, tokens, parâmetros SQL nem mensagens do driver** (só nomes de erro e códigos).

## 6. Verificação

- [ ] O cron mantém a API acordada na janela (primeiro pedido da manhã < 1 s).
- [ ] Um falhanço simulado (pausar o serviço) gera um alerta por email.
- [x] Um backup diário foi gerado e um restauro foi testado e registado (2026-11-29; RB-p).
