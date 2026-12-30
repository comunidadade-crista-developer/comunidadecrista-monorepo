# Gate E11.E.3 — actualização real da PWA com outbox pendente

**Estado:** implementação E2E preparada; validação real pendente. Baseline local da E11.E.2: 757 API + 74 E2E = 831; auditorias completa e de produção sem avisos conhecidos detectados. Ver [segurança transversal](E11-gate-e-seguranca.md) para as evidências e decisões de dependências. Esta intervenção não altera o lockfile, dependências ou código de produção.

## Cenário e isolamento

`pwa-update-server.ts` compila A e B com Vite, a configuração real da aplicação e o plugin Workbox. Um plugin exclusivamente E2E acrescenta ao entrypoint JavaScript a marca A/B durante o build (não modifica o source, não reescreve o SW após o build). Os scripts SW resultantes devem ser diferentes; cada build tem directório temporário próprio. O servidor HTTP de teste alterna o directório servido na mesma origem `http://127.0.0.1:4175`, só escuta em loopback e serve sem cache HTTP. Não partilha `dist`, `dist-e2e` nem as origens DEV/Preview existentes. A configuração CORS do script da API E2E inclui exclusivamente esta nova origem adicional; nenhuma configuração de produção muda. API/DB/Redis E2E continuam nas portas 3001/5433/6382. O script recusa compilar se `VITE_API_URL` não for a API E2E.

O lock real `comunidade-crista:outbox:<ownerId>` é adquirido por uma página auxiliar inerte na mesma origem (`/api/e11e-update-lock`, excluída do fallback de navegação SW). A página não carrega React nem SyncManager; fica viva durante a actualização. Isso permite restabelecer a rede sem que a aplicação envie a operação antes de completar a transição. Não se intercepta a API, não se injecta resposta falsa, não se altera o IndexedDB nem se força `skipWaiting`.

## Asserções do teste

1. Autenticar em A, confirmar marca executada no JavaScript, SW controlador activo e script A servido pelo servidor de teste. Capturar proprietário autenticado, sem imprimir credenciais.
2. Adquirir o lock de escrita numa página auxiliar. Criar partilha pela UI com o contexto offline. Ler outbox por transacção readonly e exigir um único registo, `pending`, `attempts: 0`, proprietário correcto, ID, chave de idempotência e conteúdo. Confirmar zero linhas correspondentes no PostgreSQL E2E.
3. Servir B, confirmar o script B distinto, restabelecer a rede e chamar `registration.update()` na página auxiliar. Observar `controllerchange` para um controlador diferente de A e esperar estado `activated`. O lock mantém-se detido. Confirmar o registo original completo inalterado e zero linhas no servidor.
4. Fechar o documento A (que pode ter iniciado reload automático) sem fechar contexto, guard ou armazenamento. Voltar a offline e abrir `/explore` noutra página do mesmo contexto. Exigir marca B executada, SW activo, UI da Comunhão e a mesma partilha pendente. Comparar novamente o registo completo e confirmar ausência no PostgreSQL.
5. Restabelecer rede e libertar o lock. Exigir a operação original `synced`, uma tentativa, mesma identidade e payload; uma única publicação confirmada na UI e no PostgreSQL, sem marcador de pendente. O bootstrap autenticado confirma também o ID remoto e a `creationKey` igual à chave original. Recarregar B e confirmar a mesma linha única.
6. Fechar as páginas da aplicação antes de libertar o lock por encerramento da guard em caso de falha. O hook de teardown encerra o servidor e remove os dois builds temporários.

Não existe `sleep` arbitrário. O controlo da sincronização usa o mesmo Web Lock do produto; a observação do controlador e as asserções são independentes do eventual reload automático. O teste força a verificação de actualização com a API standard `registration.update()`, não mede quando o navegador faria a verificação por si só. Prova pretendida: instalação/activação efectiva de B e reabertura offline no mesmo contexto com outbox pendente, não a UX de uma aba continuamente aberta nem uma migração Dexie entre schemas diferentes. Não cobre múltiplas versões históricas, todos os browsers, interrupção durante o download do SW ou políticas do alojamento remoto. As duas versões variam a marca de compilação, não os contratos de dados; futuras alterações de schema exigem testes específicos de compatibilidade. O lock artificialmente detido pelo teste não é uma nova funcionalidade de produção.

## Validação local

Usar Node/pnpm exigidos no manifesto, sem sudo; confirmar que o lockfile validado na E11.E.2 permanece inalterado e que a porta 4175 está livre. Arrancar a infraestrutura E2E existente (`pnpm docker:test:up` quando necessário; não usar DEV). Executar:

```sh
pnpm --filter @comunidade/shared build
pnpm --filter @comunidade/web typecheck:e2e
pnpm --filter @comunidade/api typecheck
pnpm format:check
pnpm --filter @comunidade/web test:e2e pwa-update.spec.ts
pnpm --filter @comunidade/web test:e2e pwa-update.spec.ts --repeat-each=3 --workers=1
pnpm --filter @comunidade/web test:e2e security-boundaries.spec.ts sync-recovery.spec.ts sync.spec.ts
pnpm --filter @comunidade/web test:e2e
```

Objectivos: 1/1 novo teste, 3/3 repetições, 7/7 regressões específicas e 75/75 E2E integrais (832 testes da suite combinada, preservando os 757 API). O hook de compilação tem timeout próprio de 300 s, o teste de browser 120 s. Os dois builds acrescentam custo à execução; não se compilam para os outros ficheiros de testes. Não declarar resultados enquanto não forem executados. Se a ferramenta de formatação detectar os novos ficheiros, formatar apenas os afectados, sem reformatação global. O ambiente de preparação não dispõe de pnpm, dependências do monorepo, Node 24 ou Docker; não executou a compilação real nem o cenário Playwright.

E11.E.4 (autorização/configuração de produção), Preview remoto e fecho integral continuam abertos.

## Validação local — 26/12/2026

Formatação, tipos normal/E2E e lint comunicados limpos. Novo cenário 1/1 (2,5 min), repetição 3/3 (4,3 min), regressões específicas 7/7 (2,9 min, terceira tentativa), repetidas 21/21 (7,9 min). Primeira suite integral: 74 aprovados e 1 falha em `pwa-update.spec.ts:139`, `readE2ePosts` em `postgres-e2e.ts:16`, `spawnSync docker ETIMEDOUT` (9,4 min). Segunda suite: 75/75 (10,0 min). Total de aprovações comunicadas: 181, sem contar as duas tentativas de regressão cujo detalhe não foi fornecido. São execuções acumuladas, não testes distintos.

E11.E.3 funcionalmente validada em Chromium. Baseline: 757 API (última validação E11.E.2) + 75 E2E = 832. Não foi demonstrada falha funcional de actualização; o timeout conhecido ocorreu na consulta auxiliar Docker. Pressão de memória é uma hipótese do operador, não diagnóstico confirmado; manter timeouts e asserções, registar recorrências e considerar acesso directo assíncrono ao PostgreSQL E2E se se justificar. Os limites de cobertura acima permanecem. Preview remoto e E11.E.4/E11.E.5 continuam abertos.
