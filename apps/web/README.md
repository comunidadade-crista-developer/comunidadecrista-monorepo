# @comunidade/web

Frontend PWA da Comunidade Cristã.

## Desenvolvimento

```bash
cp .env.example .env
pnpm --filter @comunidade/web dev
```

- App: http://localhost:5173
- Componentes: http://localhost:5173/dev
- API: http://localhost:3000 (proxy automático em `/api`)

## Estrutura

```
src/
├── app/              # router + providers
├── components/       # UI
│   ├── layout/       # Header, Navbar, Sidebar, AppLayout, AuthLayout
│   ├── sections/     # SectionCard, GospelCard, PostCard, ExternalVideoCard
│   └── *.tsx         # primitivos (Button, Input, ...)
├── lib/
│   ├── api/          # cliente fetch
│   ├── hooks/        # useTheme, useOnline, useSyncStatus, useSidebar
│   └── utils/        # cn, formatadores
├── routes/           # páginas (file-based TanStack Router)
└── styles/           # tokens, globals, animations
```

## Regras

- **CSS por componente**, < 300 linhas (600 máximo). Tailwind utilities + CSS vars.
- **Sem emojis na UI**. Usar Lucide. Emojis apenas como último recurso.
- **PT-PT**. Sem excepções.
- **Mobile-first**. Testar sempre em 360px primeiro.
- **Tokens em `styles/tokens.css`**. Nunca cores hardcoded.
- **`/dev`** é a página de componentes — mantém actualizada.

## Breakpoints

- `< 1024px`: header topo + navbar baixo
- `≥ 1024px`: sidebar lateral (colapsável) + header do conteúdo

## Verificação

```bash
pnpm typecheck
pnpm lint
pnpm build
```
