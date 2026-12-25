# E10 — Gate final de escrita e sincronização

## Baseline confirmada (17/12/2026)

725/725 testes API em 57 ficheiros, 36/36 em posts; 40/40 Playwright,
incluindo 2/2 de fixação. Resultados comunicados pelo responsável do projecto.
A fixação da publicação própria nas últimas 24 h foi aprovada. Esta entrega
não altera código da aplicação, schema, dependências nem infraestrutura.

## Rastreabilidade do plano de construção

| Tarefa                          | Evidência existente (E2E)                                        |
| ------------------------------- | ---------------------------------------------------------------- |
| T10.1 Composer contextual       | contextual-communion.spec.ts                                     |
| T10.2 Composer geral            | compose.spec.ts                                                  |
| T10.3 Outbox persistente        | sync.spec.ts, account-isolation.spec.ts                          |
| T10.4 Sincronização e retry     | sync-recovery.spec.ts, sync-final.spec.ts; gate adicional abaixo |
| T10.5 Estados                   | compose.spec.ts, sync.spec.ts, share.spec.ts                     |
| T10.6 Amém optimista e rollback | post-reconciliation.spec.ts, sync-final.spec.ts                  |
| T10.7 Denúncias e cancelamento  | report.spec.ts                                                   |
| T10.8 Filtros e fixação         | feed-filters.spec.ts, own-recent-post.spec.ts                    |

A E10 também inclui separação DEV/TEST/E2E, isolamento por conta, progresso
individual e participação automática no estudo, partilha externa, contadores
compactos, protecção contra concorrência entre abas e recuperação de envios.
Consultar os registos anteriores e o runbook de ambientes locais.

## Validação adicional desta entrega

- `e10-gate.spec.ts`: publicação guardada offline, reconexão lenta (400 ms,
  50 000 B/s download, 20 000 B/s upload via CDP), perda de resposta após
  aceitação real, nova desconexão, backoff persistido real, reconexão lenta
  e retry. A falha transitória deve regressar a `pending` com `network_error`,
  sem mudar ID ou chave de idempotência. O primeiro pedido usa `route.fetch`
  para obter uma resposta real do backend e abortá-la antes de a entregar ao
  cliente; esse transporte não é sujeito ao throttling do Chromium. O retry
  não é interceptado e usa a rede lenta do Chromium. Espera-se `applied` na
  primeira aceitação e `duplicate` no retry, com o mesmo ID de publicação.
- `postgres-e2e.ts`: consulta directa SELECT por título único, parametrizado
  pelo psql, sem excluir apagados ou outros autores (assim detecta também
  linhas duplicadas nesses estados). Usa exclusivamente o serviço Docker
  `postgres-e2e` do projecto `comunidade-test`, com sessão read-only.
  Verifica nome da base, identidade, estado e número de linhas. Não usa URL
  de ambiente nem cria endpoints de diagnóstico em produção.
- `sync.spec.ts`: acrescenta a consulta SQL ao cenário PWA real offline/reload.
- `sync-recovery.spec.ts`: consulta SQL antes do reenvio e depois da conclusão
  para as duas interrupções (antes e depois da aceitação).

## Critérios e execução

| Critério                                                                    | Evidência                       | Estado   |
| --------------------------------------------------------------------------- | ------------------------------- | -------- |
| Publicação offline, Aguardando envio, depois Publicado, uma linha e um card | sync.spec.ts + e10-gate.spec.ts | Validado |
| Encerrar/reabrir durante envio                                              | sync-recovery.spec.ts           | Validado |
| Amém offline com contador optimista                                         | post-reconciliation.spec.ts     | Validado |
| Conflito post apagado e motivo na UI                                        | post-reconciliation.spec.ts     | Validado |
| Rede lenta/intermitente e retry sem duplicação persistente                  | e10-gate.spec.ts                | Validado |

Com a infraestrutura Docker de testes iniciada:

```bash
pnpm --filter @comunidade/web test:e2e e10-gate.spec.ts --repeat-each=3
pnpm --filter @comunidade/web test:e2e sync.spec.ts sync-recovery.spec.ts
pnpm --filter @comunidade/web test:e2e
```

Objectivos: 3/3 repetições do gate, 4/4 testes de persistência/recuperação,
41/41 na suite completa. A baseline de 725 testes API não necessita de nova
execução por esta alteração exclusivamente de testes/documentação.
Registar resultados efectivos antes de marcar a E10 como concluída.

## Limites

O gate verifica unicidade na BD e convergência da UI após sincronização e
reload. Não prova ausência de duplicação visual transitória em todos os
instantes: se o feed receber um post já aceite enquanto a operação local ainda
não tem resposta, PostList pode apresentar simultaneamente a representação
pendente e a confirmada (IDs diferentes). Não deduplicar por título/conteúdo,
pois duas publicações legítimas podem ser iguais. A eventual correcção deve
usar uma identidade de criação confirmada e privada por conta; validar este
intervalo antes de afirmar ausência de duplicados visuais em qualquer instante.

A simulação é específica de Chromium e não substitui testes em Safari/iOS,
redes móveis reais, nem uma auditoria de desempenho. Service worker bloqueado
apenas no novo cenário para controlar a resposta; os testes PWA existentes
continuam activos. A sessão SQL read-only é local e requer Docker CLI. Não
introduzir credenciais de testes na aplicação de produção.

## Próxima etapa

Após validação e resolução de eventuais regressões: E11, começando por
T11.1 (avatar, nome de utilizador e palavra-passe), seguida de gestão de posts,
denúncias, suporte, contribuição e administração. E12 mantém polimento e
entrega. Não marcar o gate como verde antecipadamente.

## Fecho — 2026-12-17

Resultados comunicados pelo responsável: gate de rede 3/3, recuperação e
persistência 4/4, suite E2E completa 41/41; última suite API 725/725.
E10 concluída nos cenários obrigatórios locais. O risco de duplicação visual
transitória acima permanece aberto. Deploy de preview e ensaios em dispositivos
reais não foram verificados nesta entrega.
