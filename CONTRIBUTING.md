# Contribuir

Obrigado pelo interesse. Este é um projeto de código aberto sob AGPL-3.0.

## Fluxo

1. Fork e branch a partir de `master`.
2. Uma feature por PR.
3. Todos os testes verdes (`pnpm test:ci`).
4. Lint e typecheck limpos (`pnpm lint`, `pnpm typecheck`).
5. PR com descrição clara; referir issue se aplicável.

## Preparação local

Segue os passos de [desenvolvimento local](README.md#desenvolvimento-local)
para instalar dependências, configurar chaves e segredos, aplicar migrations
e carregar o catálogo. Consulta o [guia de ambientes](docs/runbooks/ambientes-locais.md)
antes de executar testes. Nunca uses dados ou credenciais de produção.

Antes de abrir um PR, executa as verificações de qualidade do README e os
cenários E2E relevantes. Explica as alterações, os testes executados e as
limitações conhecidas. Revê o código produzido com assistência de IA como
qualquer outra contribuição.

## Estilo de código

- Prettier + ESLint; `pnpm format` antes de commit.

- TypeScript estrito; evitar `any`.

- Linguagem da UI: PT-PT, sem emojis, ícones Lucide.

## DCO

Ao submeter PR aceitas o Developer Certificate of Origin
