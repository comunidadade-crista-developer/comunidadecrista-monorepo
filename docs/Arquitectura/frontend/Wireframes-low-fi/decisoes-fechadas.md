# Decisões fechadas

1. **Paleta**: dourado/âmbar (`#8b5a2b` light / `#c89b6b` dark). Confirmado.
2. **Ícones Home**: removidos.
3. **Navbar desktop**: sidebar lateral (≥ 1024px) + navbar baixo (< 1024px). Header adapta.
4. **Estudo**: 2 checkboxes substituem "Estados".
5. **Vídeo externo**: thumbnail + descrição curta + link YouTube. Sem `<video>` bundled para este. O `VideoPlayer` fica como componente genérico reutilizável (usado depois em intro se necessário), mas o **hero da Home** é um `ExternalVideoCard` que abre o YouTube numa nova aba.

**Nota sobre vídeo**: o vídeo intro (teu, 30–60s) continua bundled. O da Home é externo. Componentes diferentes, propósitos diferentes.

---

# E7 — Scaffold + base

Antes de eu entregar código, preciso de fechar três detalhes que mudam a estrutura:

## 7.1 Sidebar desktop — layout exacto

Confirmaste sidebar lateral em ≥ 1024px. Três variantes:

**A) Sidebar fixa, sempre visível**

```
┌──────────┬─────────────────────┐
│          │  Header (sticky)    │
│ Sidebar  ├─────────────────────┤
│ (240px)  │                     │
│          │  Conteúdo           │
│          │                     │
└──────────┴─────────────────────┘
```

**B) Sidebar colapsável (icon-only ↔ expandida)**

- Default: colapsada (60px) com ícones
- Toggle: expande para 240px
- Estado persistido em `localStorage`

**C) Sidebar em drawer (escondida por defeito)**

- Botão hamburger no header abre sidebar over content
- Menos comum em desktop, mais próximo do "mobile first"

**Recomendação**: **B**. É o padrão moderno (Notion, Linear, Vercel). Dá flexibilidade: utilizador que quer focar no conteúdo colapsa; utilizador que navega muito expande.

## 7.2 Componentes a entregar no E7

Confirmo a lista do plano anterior, com uma alteração:

- `Header` — em mobile/tablet fica sticky no topo; em desktop fica no topo **do conteúdo** (ao lado da sidebar, não por cima)
- `Navbar` — apenas em < 1024px (barra inferior)
- `Sidebar` — apenas em ≥ 1024px (colapsável)
- `StatusIndicator` — dentro do `Header`
- `ExternalVideoCard` — usado na Home
- **`LidoCheckbox`** e **`EntendimentoCheckbox`** — componentes específicos do Estudo (E9 consome, E7 expõe no `/dev`)

O resto mantém-se: Button, Input, Textarea, Card, Avatar, Badge, Skeleton, Spinner, EmptyState, ErrorState, Dialog, Toast, Tooltip, PostCard, GospelCard, SectionCard.
