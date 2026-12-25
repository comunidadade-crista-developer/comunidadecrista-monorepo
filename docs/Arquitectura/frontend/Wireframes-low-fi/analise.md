# Análise dos wireframes e fecho de decisões

## 1. O que os wireframes confirmam (bom)

1. **Header fixo com logo + "Comunidade Cristã" + ícone suporte (?) + toggle tema (lua)** — funcional, cabe em 360px.
2. **Estado no topo** (o "Loading…" no canto superior direito) — decisão excelente. Um único `StatusIndicator` no header, à direita, que substitui o ícone quando há estado activo. Menos ruído que banners por toda a parte.
3. **Home**: só 3 cards (Ensinamentos / Explorar / Apoio), sem feed. Confirma Q1.
4. **Estudo**: bloco de estado explícito no fundo do card. Bom — resolve o "Lido / Deixou entendimento".
5. **Perfil**: avatar grande, username, botão editar, dois cards (Total de partilhas / As tuas denúncias), botão alterar password, footer. Funcional.
6. **Contribuir**: hierarquia clara (intro → técnicas → não-técnicas → sugestões → financeira). Bem estruturado.
7. **Ícones nos cards da Home** — pequenos enfeites nos cantos (presente, coração, caneta, escudo, estrela). Discutível — ver §3.
8. **Footer "Por Gekko Dreamers"** consistente em todas as telas.

---

## 2. O que precisa de ajuste

### 2.1 Estado no topo — concordo, mas definir contrato

O "Loading…" no header está bem pensado. Mas há três estados que competem pelo mesmo espaço:

| Estado             | Ícone / texto                                  | Cor                         |
| ------------------ | ---------------------------------------------- | --------------------------- |
| `online` (default) | nada (só espaço)                               | —                           |
| `loading`          | spinner pequeno + "Loading…"                   | muted                       |
| `syncing`          | ícone `RefreshCw` animado + "A sincronizar…"   | info                        |
| `offline`          | ícone `WifiOff` + "Offline"                    | warning                     |
| `sync_error`       | ícone `AlertTriangle` + "Falha ao sincronizar" | danger (clicável → detalhe) |

**Regra**: só um estado visível de cada vez. Prioridade: `offline` > `sync_error` > `syncing` > `loading` > `online`.

**Problema no wireframe**: o texto "Loading…" está **por baixo** do spinner, fora do header, à direita. Em 360px, o header já tem logo + título + `?` + `🌙` — não cabe mais um bloco. Solução: substituir o `🌙` (tema) por um bloco compacto (ícone + texto 11px) enquanto há estado activo, e voltar ao `🌙` quando `online`. Ou usar **tooltip ao toque** no ícone.

**Recomendação**: manter o bloco de estado **dentro do header**, substituindo temporariamente o toggle de tema. Nunca ocupa espaço extra.

### 2.2 Home — os ícones decorativos

Os ícones nos cantos dos cards (presente, coração, caneta, escudo, estrela, música, foguetão) são **ruído visual**. O card já tem título + subtítulo + CTA. Os ícones:

- Não informam
- Competem com o CTA
- Quebram o tom sóbrio dos outros ecrãs

**Recomendação**: **remover** os ícones dos cards da Home. Deixar apenas:

- Card Ensinamentos: sem ícone
- Card Explorar: sem ícone
- Card Apoio: sem ícone

Se quiseres um toque visual, usa **um** ícone grande à esquerda do título (como o Facebook faz com o feed icon), tamanho 40px, opacidade 60%. Mas só um por card.

**Alternativa**: manter apenas no card "Apoio" o ícone `Heart` (subtle), porque o apoio é a única secção "emocional". Os outros dois ficam limpos.

### 2.3 Estudo — botão "Estados"

O botão "Estados" no fundo do card está ambíguo. "Estados" de quê?

**Recomendação**: substituir por **dois toggles/chips lado a lado**:

- `Lido` (checkbox com ícone `Check`)
- `Deixou entendimento` (checkbox com ícone `PenLine`)

Clicáveis pelo utilizador. Estado guardado em `IndexedDB`. Sem "botão" — são indicadores interactivos. Mais intuitivo e alinhado com o briefing ("status: lido / deixou entendimento — vazio/preenchido").

Isto é parte de E9 (leitura), mas a decisão de UI fecha agora.

### 2.4 Perfil — "GD" no avatar

O avatar gerado (iniciais + cor determinística) funciona. "GD" no wireframe corresponde a "Gekko Dreamers". Mas no perfil real, o username é o que define — ex.: "João Silva" → "JS". Confirmado.

**Nota**: o avatar tem cor? No wireframe está cinza. A cor determinística a partir do username torna o avatar reconhecível entre ecrãs (perfil, posts, admin). **Recomendação**: fundo com cor `hsl(hash(username) % 360, 45%, 65%)` e iniciais brancas. Já decidido em ADR-009.

### 2.5 Contribuir — estrutura

Boa hierarquia. Um ajuste:

- "Contribuição Técnica" e "Contribuição Não-Técnica" têm **setas de acordeão para baixo** (⌄)
- "Contribuição Financeira" tem seta para cima (⌃)

A consistência pede que **todos** comecem fechados e abram ao toque. Ou todos começam abertos (o que não cabe). **Recomendação**: acordeões, todos fechados por defeito, abrem individualmente. O financeiro é o último e o mais sensível — faz sentido estar fechado.

### 2.6 Navbar — Q2 respondida

Dizes "dinâmico: mobile/tablet em baixo, desktop lateral ou header". Concordo. Duas variantes:

- **Mobile/tablet (< 1024px)**: barra fixa em baixo, 5 ícones + labels 11px, alinhados.
- **Desktop (≥ 1024px)**: **sidebar lateral esquerda** colapsável. Mais espaço para conteúdo, padrão Facebook/Instagram.

Header muda: em desktop, o header fica no topo do **conteúdo** (não do viewport todo), ao lado da sidebar. É um layout clássico de admin/app.

**Alternativa mais simples**: header fixo no topo, navbar fixa em baixo em mobile e em **header horizontal** em desktop. Menos disruptivo. Recomendo esta — o projecto é mobile-first, e a sidebar lateral adiciona complexidade de layout em E7 sem ganho claro para 5 itens.

**Decisão para E7**: começar com **header topo + navbar baixo** em todos os breakpoints. A variante desktop (sidebar) fica como **melhoria E12** se houver tempo.

### 2.7 Vídeo — mudança de plano

Boa notícia encontrar um vídeo melhor. Duas notas:

1. **Antes de escrever o email**, confirma que o vídeo é de uso livre. "Gerado por IA" não significa "domínio público" — o dono do canal tem direitos sobre a compilação/edição. O email deve:
   - Identificar o projecto (open source, sem fins lucrativos)
   - Pedir autorização explícita para uso **bundled** no app (offline) e mencionar a licença AGPL do código
   - Oferecer crédito visível na app
   - Perguntar se prefere licença CC-BY ou CC-BY-SA

2. **Plano de vídeos**:
   - **Vídeo 1 (intro, primeira abertura)**: o teu, refocado para "apresentar a app e o projecto" — 30–60s. Bundled.
   - **Vídeo 2 (home, hero)**: o do YouTube (13:58), **se autorizado**. Bundled apenas se o dono autorizar; caso contrário, link externo.
   - Fallback: se o dono não responder, mantém o teu como único vídeo.

**Impacto técnico**: `apps/web` precisa de suportar **dois vídeos** com propósitos diferentes. O `IntroVideo` (só primeira abertura) e o `HomeHeroVideo` (thumbnail + player na Home). Componente `<VideoPlayer>` reutilizável.

**Impacto bundle**: 13:58 a 720p é ~100–200 MB. **Demasiado grande para bundled**. Se autorizado:

- **Streaming** na Home (link para CDN ou para o YouTube)
- **Bundled** só o teu (30–60s, ~5 MB)

Isto muda a decisão de E0 (vídeo bundled). Confirmar quando tiveres resposta do dono.

### 2.8 Limite de CSS

Aceito 500–600 linhas como guia (não bloqueante). A regra real fica:

- **< 300 linhas**: normal
- **300–600**: aceitável, mas revê se faz sentido dividir
- **> 600**: sinal claro de que devia ser dividido

Isto vai para `CONTRIBUTING.md` como guideline, não como hard limit no CI.

### 2.9 Emojis

Confirmado: emojis só como último recurso. Regra concreta:

- Nunca em botões, títulos, navegação, toasts
- Aceitável em texto gerado pelo utilizador (posts)
- Aceitável em copy institucional se for culturalmente natural (ex.: "Aleluia 🙌" numa mensagem de sucesso) — **mas só se não houver ícone equivalente**.

Vou usar Lucide em todos os componentes visuais. Se aparecer um caso onde o emoji comunica melhor (ex.: bandeira PT), usa-se.

---

## 3. Q4 — Confirmação do tom visual

Confirmo a paleta dourada/âmbar sóbria:

- **Primary**: `#8b5a2b` (light) / `#c89b6b` (dark) — dourado/âmbar terroso
- **Background light**: `#fafaf9` (off-white quente)
- **Background dark**: `#0c0a09` (quase preto)
- **Accent sutil**: verde-oliva para estados positivos (`#4d7c0f`)

**Alternativa** que considero séria: **verde-oliva** como primary (`#4d7c0f` light / `#a3e635` dark). Remete para "vida", "crescimento", "oliveira". Menos "ouro", mais "natureza".

**Alternativa** neutra: **azul-sereno** (`#1e40af` light / `#93c5fd` dark). Remete para "céu", "paz". Mais corporativo, menos distintivo.

**Recomendação forte**: **dourado/âmbar**. É o único que não parece "mais uma app". E o wireframe (que já está em preto/branco) combina bem com dourado.

---

## 4. Contrato do `StatusIndicator` (para E7)

Componente único, no header, canto superior direito:

```
┌─────────────────────────────────┐
│ [logo] Comunidade Cristã [?] [•] │   ← [•] = StatusIndicator
└─────────────────────────────────┘
```

Estados (o `•` muda):

| Estado       | Render                                                             |
| ------------ | ------------------------------------------------------------------ |
| `online`     | ícone `Sun`/`Moon` (toggle tema)                                   |
| `loading`    | spinner + "A carregar" (substitui toggle)                          |
| `syncing`    | ícone `RefreshCw` animado + "A sincronizar"                        |
| `offline`    | ícone `WifiOff` + "Offline"                                        |
| `sync_error` | ícone `AlertTriangle` + "Falha" (clicável → abre modal com outbox) |

Implementação: `useSyncStatus()` em `lib/hooks/`, retorna `{ status, outboxCount, retry() }`. O componente lê esse hook.

---

## 5. Plano de E7 (fechado)

**Entregáveis**:

1. **Scaffold Vite + React + TS + Tailwind v4 + TanStack Router + TanStack Query + Zustand + RHF + Zod + Radix (Dialog, Toast, Tooltip) + Lucide**
2. **`styles/tokens.css`** com todas as variáveis (cores, tipografia, espaços, raios, sombras)
3. **`styles/globals.css`** — reset + base + focus + reduced motion
4. **`styles/animations.css`** — keyframes partilhados
5. **Componentes base** em `components/`:
   - `Button`, `Input`, `Textarea`, `Card`, `Avatar`, `Badge`, `Skeleton`, `Spinner`
   - `EmptyState`, `ErrorState`, `Dialog`, `Toast`, `Tooltip`
   - `Header`, `Navbar`, `StatusIndicator`, `OfflineBanner`
   - `PostCard`, `GospelCard`, `SectionCard` (home)
6. **`lib/hooks/`**: `useOnline`, `useSyncStatus`, `useTheme`, `useAuth` (stub E7, preenchido E8)
7. **`lib/api/`**: `client.ts` (fetch com refresh interceptor), `auth.ts`, `cards.ts`, `posts.ts`, `sync.ts`, `admin.ts` (stubs tipados com Zod)
8. **Router** com rotas vazias:
   - `/` → splash
   - `/intro` → vídeo
   - `/login`, `/register`, `/recover`, `/recovery-code`
   - `/home`, `/gospel`, `/gospel/:slug`, `/gospel/:slug/study`, `/explore`, `/compose`, `/profile`, `/profile/posts`, `/profile/reports`, `/support`, `/contribute`
   - `/admin` (lazy, protegido)
9. **Página `/dev`** (interna, `NODE_ENV !== 'production'`): todos os componentes com todas as variantes, para revisão de design sem passar por fluxos
10. **`.env.example`** com `VITE_API_URL`
11. **`README.md`** da app

**Não entra em E7**:

- Auth real (E8)
- Fetch real (E9 — stubs devolvem mock)
- Dexie (E10)
- Playwright (E8)

**Gate de E7**:

- `pnpm dev` arranca
- `/dev` mostra todos os componentes
- Home renderiza com dados mock (cards estáticos)
- Navbar funcional em 3 breakpoints
- Toggle de tema funciona e persiste
- `pnpm build` limpo (bundle < 200 KB gzipped inicial)

**Estimativa**: 1 dia de trabalho concentrado. Ficheiros: ~40.
