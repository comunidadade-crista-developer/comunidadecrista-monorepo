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
