# Comunidade Cristã

<p align="center">
  <img src="apps/web/public/favicon.svg" alt="Símbolo da Comunidade Cristã" width="80" />
</p>

**Estudar os ensinamentos de Cristo, partilhar entendimentos e crescer em comunhão.**

Um projecto de código aberto, sem fins lucrativos, desenvolvido por Gekko Dreamers para a comunidade cristã evangélica de língua portuguesa. Nasce da vontade de tornar o estudo dos Evangelhos e a comunhão entre irmãos mais acessíveis. 

## O que encontrarás

- **Ensinamentos de Cristo:** biblioteca de 71 ensinamentos com referências bíblicas, resumos, pesquisa, filtros e progresso de estudo. As referências convidam à leitura da Bíblia; os resumos não a substituem.
- **Comunhão:** partilhas, entendimentos, Améns e denúncias, com filtros e paginação.
- **Perfil:** gestão das próprias partilhas, denúncias, progresso, credenciais e apagamento da conta.
- **Suporte e contribuição:** ajuda no acesso, perguntas frequentes, contacto e formas de participar.
- **Administração:** revisão de publicações, denúncias e auditoria, com acesso restrito e exclusivamente online.

## Os nossos princípios

- Acessibilidade e simplicidade: interface responsiva, em português, com temas claro e escuro.
- Offline-first: a ligação não deve ser uma barreira desnecessária ao estudo ou à partilha.
- Privacidade: não exigimos endereço de email nem nome real para criar conta.
- Responsabilidade: moderação com regras claras, decisões registadas e respeito pela comunidade.
- Código aberto: aprender, colaborar e melhorar em conjunto.

### Como funciona offline

Depois de uma primeira utilização online bem-sucedida, os conteúdos já disponíveis localmente podem ser consultados sem Internet. Publicações, Améns e denúncias suportados pela fila local são sincronizados quando a ligação regressa. Uma intenção pendente não equivale a uma confirmação pelo servidor.

O registo, início de sessão, recuperação de credenciais, apagamento da conta, administração e acesso a plataformas externas necessitam de ligação. Nem todos os conteúdos são descarregados antecipadamente. Limpar os dados do navegador pode eliminar o progresso local e operações ainda não sincronizadas.

Guarda o código de recuperação num local seguro. O isolamento dos dados por conta no dispositivo não equivale a encriptação local; evita utilizar dispositivos partilhados sem os devidos cuidados.

## Estado do projecto

MVP em preparação para entrega. Em 27 de Dezembro de 2026, a revisão funcional e visual E12.A foi encerrada no ambiente local, com 811 testes backend e 106 testes E2E aprovados nas respectivas suites integrais (917 no total). A preparação operacional e o gate de entrega ainda estão pendentes. Estes resultados não constituem uma certificação de segurança ou acessibilidade.

## Arquitectura

| Área         | Tecnologia                                                     |
| ------------ | -------------------------------------------------------------- |
| Web / PWA    | React, TypeScript, Vite, Tailwind CSS, TanStack Router e Query |
| Dados locais | IndexedDB com Dexie, service worker e fila de sincronização    |
| API          | Fastify, TypeScript, Zod                                       |
| Persistência | PostgreSQL 17, Drizzle ORM, Redis                              |
| Autenticação | Argon2, JWT Ed25519, rotação de refresh tokens                 |
| Qualidade    | Vitest, Playwright, ESLint, Prettier, GitHub Actions e CodeQL  |

```text
apps/api/        API, migrations, seed e testes backend
apps/web/        Interface PWA e testes E2E
packages/shared/ Contratos e validações partilhados
packages/config/ Configuração partilhada
docs/           Arquitectura, decisões, runbooks e registos
```

## Desenvolvimento local

### Requisitos

Node.js 24.22.3 ou superior compatível, pnpm 12.23.0, Docker com Compose v2, Git e OpenSSL. Utiliza um ambiente local, nunca credenciais de produção.

Na raiz do repositório:

```bash
pnpm install --frozen-lockfile
pnpm docker:up
cp -n apps/api/.env.example apps/api/.env
cp -n apps/web/.env.example apps/web/.env
pnpm --filter @comunidade/api generate-jwt-keys
```

Copia as duas chaves JWK geradas para os campos correspondentes de `apps/api/.env`. Gera também um segredo próprio para `RECOVERY_LOOKUP_SECRET` com `openssl rand -hex 32`. Se configurares `IP_HASH_SECRET`, utiliza outro segredo independente. Nunca publiques estes valores nem os coloques em variáveis `VITE_`, que são públicas no cliente.

Confirma que `DATABASE_URL` aponta para `comunidade_dev` na porta 5430, `REDIS_URL` para a porta 6379 e que ambos os serviços estão saudáveis. Verifica também eventuais variáveis exportadas no terminal.

```bash
pnpm db:setup
pnpm dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:3000>
- Health: <http://localhost:3000/health>

O seed cria ou actualiza os ensinamentos; não elimina conteúdos experimentais anteriores. Para criar um administrador local, regista primeiro uma conta dedicada e usa `pnpm --filter @comunidade/api admin:promote NOME`. Volta a iniciar sessão. Não alteres papéis directamente por SQL.

### Testes e qualidade

```bash
pnpm format:check
pnpm typecheck
pnpm --filter @comunidade/web typecheck:e2e
pnpm lint
pnpm build
pnpm docker:test:up
pnpm --filter @comunidade/web exec playwright install chromium
pnpm --filter @comunidade/api test
pnpm --filter @comunidade/web test:e2e
pnpm audit --prod
pnpm audit
```

Os testes utilizam bases próprias, separadas de DEV. Não executes suites destrutivas sobre dados reais nem duas instâncias da mesma suite em paralelo. Consulta o [guia de ambientes locais](docs/runbooks/ambientes-locais.md).

## Documentação

- [Arquitectura](docs/Arquitectura/arquitectura.md) e [decisões técnicas (ADRs)](docs/Arquitectura/adr/).
- [Contrato da API](docs/api/api.md).
- [Plano de construção](docs/plano-de-construcao.md) e [registos de desenvolvimento](docs/registos/README.md).
- [Runbook operacional](docs/runbooks/runbook.md) e [resumo de segurança](docs/resumo-seguranca.md).
- [Equipa e colaboração assistida por IA](docs/equipa-sintetica/README.md).

## Participar

Não precisas de ser programador para contribuir. Podes sugerir melhorias, ajudar a identificar problemas, propor conteúdos com fontes adequadas ou divulgar o projecto com responsabilidade. Nesta fase não aceitamos donativos financeiros directos.

Consulta o [guia de contribuição](CONTRIBUTING.md) e o [Código de Conduta](CODE_OF_CONDUCT.md). Para vulnerabilidades, segue a [Política de Segurança](SECURITY.md), sem divulgar dados sensíveis em issues públicas.

Contacto geral: [contacto.comunidadecrista@protonmail.com](mailto:contacto.comunidadecrista@protonmail.com).

## Licença e reconhecimento

Código-fonte sob a [GNU Affero General Public License v3.0](LICENSE). Conteúdos externos conservam os direitos dos respectivos titulares.

Projecto de **Gekko Dreamers**, com colaboração técnica e criativa assistida por inteligência artificial, A responsabilidade pelas decisões, validação e publicação pertence à equipa humana. Consulta o [registo de contribuição](docs/equipa-sintetica/chatgpt.md).
