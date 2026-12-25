# Gate E11.E — segurança transversal (primeira intervenção)

**Estado:** em validação; não encerra o Gate E11. Baseline local comunicada: 757/757 API, 73/73 E2E. E11.D fechada documentalmente.

## Achados e decisões

- `tokenStorage.ts` e `authCache.ts`: tokens, geração e dados básicos de utilizador em localStorage; `dexie.ts`: outbox, progresso, feeds e páginas privadas. `localSession.ts` e logout preservam a persistência offline. A política anterior atribuía tokens ao IndexedDB e não explicava a retenção local. Corrigir o texto, incluindo os limites de isolamento lógico e a perda de operações não enviadas ao limpar o site. Não alterar retenção ou apagar dados automaticamente sem decisão explícita. A data legal de publicação e o aviso de alterações materiais devem ser definidos antes do deploy; não se altera a data comum dos termos nesta intervenção.
- `account-deletion.ts`: prazo de recuperação de 30 dias, seguido de purga pela manutenção, com opção de apagar ou conservar posts sem associação. Não prometer purga exacta ao segundo nem remoção remota das cópias locais. Não constitui auditoria jurídica ou de infraestrutura.
- `rate-limit.ts`: insuranceLimiter em memória quando Redis falha; teste existente de porta recusada. Falha inesperada do limitador recusa pedidos. O aviso de arranque em `server.ts` dizia que podia falhar em aberto, não descrevendo o mecanismo actual. Corrigir apenas a mensagem. O limite global Fastify usa memória por processo; os contadores de fallback não são distribuídos nem reconciliados com Redis. Não alterar parâmetros sem evidência de necessidade; avaliar arquitectura antes de escalar horizontalmente.
- `vite.config.ts`: precache de recursos estáticos, autoUpdate, cleanupOutdatedCaches e denylist de navegação /api. Não há runtimeCaching de respostas API configurado. Isto não prova actualização segura entre dois builds, nem ausência de retenção fora do Cache Storage. Novo teste verifica uma resposta privada real online, ausência de entradas API no Cache Storage, falha offline de fetch privado e navegação /api sem fallback HTML, e disponibilidade da política offline. Não simula actualização entre builds.
- `server.ts`: no-store por omissão excepto respostas públicas explicitamente declaradas, Helmet com CSP desactivada na API, CORS configurável e serialização de logs sem query. A CSP efectiva do frontend, edge, TLS, cabeçalhos e configuração real do Preview ainda exigem validação. Não extrapolar os cabeçalhos da API para o alojamento frontend.
- CI verifica tipos E2E mas o script web test:ci não executa Playwright. Manter execução local explícita; integração CI de E2E e avaliação de dois builds PWA ficam em aberto.

## Validação local desta intervenção

Executar shared build, typecheck/lint/build do monorepo, typecheck E2E, Drizzle check e generate sem drift, auditoria pnpm --audit-level=high (registar resultados, não actualizar dependências automaticamente). Executar `pnpm --filter @comunidade/web test:e2e security-boundaries.spec.ts` e repetir com `--repeat-each=3 --workers=1`. Suites integrais esperadas: 757 API e 74 E2E. Não usar DEV/produção. O teste não imprime credenciais.

## Pendências de fecho

Auditoria real de dependências, resultados de verificações estáticas e suites integrais; investigação de actualização real da PWA com dois builds e operações pendentes; revisão das fronteiras de autorização ainda não cobertas; aceitação da retenção local e fallback por processo; Preview remoto com CSP/edge/TLS e política efectiva; comunicação de alterações materiais de privacidade antes de publicação. Não declarar E11 fechada. Ambiente de preparação sem pnpm, Docker e dependências instaladas.

## Validação comunicada em 25/12/2026 e correcção de dependências (fase 1)

- Formatação global (270 avisos inicialmente; 5 na segunda passagem; zero no final), typecheck normal/E2E, lint, build, Drizzle check e generate sem drift: aprovados segundo o responsável local. Não foi recuperada a lista original de ficheiros; o ZIP actualizado é a nova referência textual.
- API 757/757 (62 ficheiros, 157,85 s), rate limits 21/21, PWA 1/1 e 3/3 repetidos, E2E integral 74/74 (7,7 min). Baseline funcional: 831 testes.
- Auditoria inicial: 8 avisos (1 crítico, 2 altos, 4 moderados, 1 baixo); produção: 1 moderado, semver 7.8.5 via Fastify. As versões corrigidas cross-spawn 7.1.1 e semver 7.8.6 foram confirmadas pelo utilizador no registry.
- Overrides limitados aos intervalos vulneráveis de cross-spawn 7, semver 7 e minimatch 11 (7.1.1, 7.8.6 e 11.0.10 respectivamente). Preservar semver 6, minimatch 5 e 10, e a política minimumReleaseAge. Não actualizar glob 11 para 14 nesta fase: Workbox 7.4.1 ainda declara ^11.0.1. Minimatch 10 e glob 11 representam três avisos moderados remanescentes esperados se não houver novos avisos.
- O patch altera a configuração, não o lockfile: regenerar com pnpm 12.23.0 e Node compatível com o manifesto (`>=24.22.3`), usando `pnpm install --lockfile-only`, rever o diff, depois `pnpm install --frozen-lockfile`. Não editar hashes manualmente. Se a política de idade impedir a resolução, investigar a data de publicação antes de decidir qualquer excepção.
- Validar `pnpm audit --prod`, `pnpm audit --audit-level=high` e auditoria completa, format/typecheck/lint/build, suites 757/74 e teste PWA repetido. O resultado esperado para produção é zero avisos conhecidos no relatório anterior; a nova auditoria é a evidência efectiva. Não declarar resolvidos os avisos até à instalação e validação.
- Fase 2: avaliar compatibilidade de minimatch 11 com TypeScript ESLint e de glob 14 com Workbox; não forçar versões principais nesta fase. Preview, actualização real PWA e revisão de autorização continuam pendentes.
