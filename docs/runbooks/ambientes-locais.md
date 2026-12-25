# Ambientes locais: desenvolvimento, testes API e Playwright

A infraestrutura de testes é descartável e está separada da infraestrutura
normal. Nunca correr testes destrutivos contra dados reais. Os testes API
truncam tabelas; o Playwright precisa do catálogo real dos Evangelhos.

| Ambiente        | PostgreSQL             | Redis | API        | Web         |
| --------------- | ---------------------- | ----- | ---------- | ----------- |
| Desenvolvimento | 5430 / comunidade_dev  | 6379  | 3000       | 5173        |
| Testes API      | 5431 / comunidade_test | 6381  | in-process | —           |
| Playwright      | 5433 / comunidade_e2e  | 6382  | 3001       | 5174 e 4173 |

## Utilização

1. `pnpm docker:up` inicia o ambiente de desenvolvimento, sem alterações.
2. `pnpm docker:test:up` inicia os quatro serviços isolados e aguarda healthchecks.
3. `pnpm --filter @comunidade/api test` executa os testes da API. O setup
   fixa as ligações locais de teste; o helper de TRUNCATE recusa outra URL.
4. `pnpm --filter @comunidade/web test:e2e` arranca a API E2E, aplica migrações,
   carrega o seed e arranca os servidores Vite. O preview usa `dist-e2e`.
   O global setup valida a identidade da API, as dependências e a presença
   do ensinamento necessário aos testes offline.
5. `pnpm docker:test:down` pára apenas a infraestrutura de testes.

Não é necessário criar `.env.test` nem alterar os `.env` de desenvolvimento.
Os serviços de teste têm portas locais e volumes próprios. A CI utiliza as
mesmas portas dos testes API. Playwright não reutiliza servidores existentes;
se alguma porta E2E estiver ocupada, termina o processo que a ocupa antes de testar.
A API E2E mantém os workers normais activos (NODE_ENV=development), mas
utiliza exclusivamente as ligações de teste. As chaves JWT são efémeras.

Os testes de uma suite partilham a respectiva base de dados: não executar duas
instâncias da mesma suite em paralelo. A base E2E acumula utilizadores e posts
fictícios entre execuções. Para limpar **apenas** os dados de teste, depois de
parar todos os testes, pode-se usar:

```bash
docker compose -f docker-compose.test.yml down -v
pnpm docker:test:up
```

Este comando elimina os volumes do projecto `comunidade-test`, não os volumes
do ambiente dev. Não utilizar `docker compose down -v` no projecto de dev.

## Recuperação do ambiente dev anterior

Se os testes antigos tiverem truncado a base dev, restaurar primeiro um backup
se existir. Para repor apenas o catálogo dos Evangelhos, confirmar as ligações
no `.env` de `apps/api`, parar a API dev, executar `pnpm db:setup` e reiniciá-la.
O seed é idempotente, mas não recupera utilizadores ou partilhas apagados.

## Gate E10: rede intermitente e verificação SQL

Com `pnpm docker:test:up`, executar na raiz do monorepo:

```bash
pnpm --filter @comunidade/web test:e2e e10-gate.spec.ts --repeat-each=3
pnpm --filter @comunidade/web test:e2e sync.spec.ts sync-recovery.spec.ts
pnpm --filter @comunidade/web test:e2e
```

Os testes acima consultam o PostgreSQL E2E através de `docker compose exec`
no serviço `postgres-e2e`, projecto `comunidade-test`, base `comunidade_e2e`.
A consulta é parametrizada por título único e executada em sessão read-only.
Não usa `DATABASE_URL` nem credenciais DEV/TEST. O Docker CLI deve estar
disponível ao processo Playwright; não executar contra produção.
O perfil de rede do gate usa Chromium CDP (400 ms, 50 000 B/s download,
20 000 B/s upload), com desconexões e perda controlada de uma resposta real.
O teste aguarda o backoff persistido, sem modificar o relógio nem a outbox.
O service worker está bloqueado apenas no teste de transporte; `sync.spec.ts`
continua a testar a PWA real. Ver o [registo do gate](../registos/E10-gate-final.md).
