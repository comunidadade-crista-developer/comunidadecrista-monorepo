# Plano do frontend — arquitetura, telas, estados, sistema visual

## 1. Princípios não-negociáveis

1. **Mobile-first** — desenhar para 360px, escalar para tablet ≥768px e desktop ≥1024px. Nunca o inverso.
2. **Offline-first** — o estado por omissão é "há rede". Cada ecrã tem de ter um estado "sem rede" legível e um estado "a sincronizar".
3. **PT-PT, sem emojis, Lucide icons** — sem excepções.
4. **CSS por componente** — zero ficheiros CSS globais com mais de 600 linhas. Cada componente tem o seu `.module.css` (ou `.css` scoped via Tailwind utilities, ver §2).
5. **Estado explícito** — cada ecrã tem, no mínimo: `loading`, `ready`, `empty`, `error`, `offline`. A UI nunca mostra "nada" sem explicar porquê.
6. **Acessibilidade AA** — contraste ≥ 4.5:1 em texto, foco visível em todos os interactivos, tamanho de toque ≥ 44px, ARIA roles em regiões dinâmicas.
7. **Sem dark patterns** — o utilizador nunca é levado a fazer o que não quer. Avisos de "aguardando envio" são informativos, não manipuladores.

---

## 2. Arquitetura técnica — decisões a fechar

| #   | Decisão                   | Opções                                                          | Recomendação                                                                          |
| --- | ------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A1  | **Estilo**                | Tailwind utilities + CSS vars vs CSS Modules vs vanilla-extract | **Tailwind v4** com CSS vars para tokens. CSS Modules só onde há animações complexas. |
| A2  | **Router**                | TanStack Router vs React Router 7 vs Wouter                     | **TanStack Router** (type-safe, file-based, funciona bem com Zod)                     |
| A3  | **Estado servidor**       | TanStack Query vs SWR                                           | **TanStack Query** (já assumido no E10)                                               |
| A4  | **Estado local**          | Zustand vs Redux vs Jotai                                       | **Zustand** (leve, sem boilerplate)                                                   |
| A5  | **Formulários**           | React Hook Form + Zod vs Formik                                 | **RHF + Zod** (o Zod já vem do `packages/shared`)                                     |
| A6  | **PWA**                   | vite-plugin-pwa (Workbox) vs custom                             | **vite-plugin-pwa** com estratégias por rota                                          |
| A7  | **Ícones**                | Lucide vs Tabler                                                | **Lucide** (já decidido)                                                              |
| A8  | **Primitives acessíveis** | Radix UI vs Headless UI vs Ark                                  | **Radix** (Dialog, DropdownMenu, Toast, Tooltip — usamos só o necessário)             |
| A9  | **Tema**                  | CSS vars + `data-theme` no `<html>`                             | **CSS vars + `data-theme="light\|dark"`**                                             |
| A10 | **Estrutura CSS**         | Ver §2.1                                                        | **Tokens → Tailwind config → CSS Modules para casos especiais**                       |

### 2.1 Estrutura CSS — três camadas

```
apps/web/src/
├── styles/
│   ├── tokens.css           # variáveis CSS (cores, espaços, tipografia, radii, sombras)
│   ├── globals.css          # reset + base (html, body, focus, scrollbar)
│   └── animations.css       # keyframes partilhados (typewriter, fade, slide)
├── features/
│   └── <feature>/
│       ├── <Component>.tsx
│       └── <Component>.module.css   # só se precisar de algo que Tailwind não cobre
```

**Regra**: nenhum ficheiro CSS fora de `styles/` pode ter > 150 linhas. Se um componente precisa de mais, é sinal de que devia ser dividido. Tailwind utilities evitam 90% dos `.module.css`.

### 2.2 Estrutura de features

```
apps/web/src/
├── app/                      # router, providers, root
├── features/
│   ├── auth/                 # Login, Register, Recovery, Splash, Intro video
│   ├── home/                 # Hero + cards
│   ├── gospel/               # Lista de ensinamentos, estudo
│   ├── explore/              # Feed Explorar + composer
│   ├── composer/             # Entendimento + Partilha (partilhado)
│   ├── profile/              # Perfil, gestão de posts, alterar password
│   ├── support/              # Suporte, FAQ
│   ├── contribute/           # Contribuir
│   └── admin/                # Painel admin (lazy)
├── components/               # UI partilhada (Button, Input, Card, PostCard, Avatar…)
├── lib/
│   ├── api/                  # cliente fetch, refresh interceptor, sync client
│   ├── db/                   # Dexie schemas + outbox
│   ├── hooks/                # useOnline, useTheme, useAuth, useSync
│   └── utils/                # datas, formatação, avatar gerado
├── styles/                   # tokens, globals, animations
└── main.tsx
```

---

## 3. Sistema visual — tokens e componentes

### 3.1 Paleta de cores

**Semáforo de "estado"** (o mais importante) mapeado a variáveis semânticas:

| Token          | Light     | Dark      | Uso                                       |
| -------------- | --------- | --------- | ----------------------------------------- |
| `--bg`         | `#fafaf9` | `#0c0a09` | Fundo principal                           |
| `--surface`    | `#ffffff` | `#1c1917` | Cards, painéis                            |
| `--surface-2`  | `#f5f5f4` | `#292524` | Hover, secundário                         |
| `--border`     | `#e7e5e4` | `#3f3f46` | Separadores                               |
| `--text`       | `#1c1917` | `#fafaf9` | Texto principal                           |
| `--text-muted` | `#78716c` | `#a8a29e` | Secundário, hints                         |
| `--primary`    | `#8b5a2b` | `#c89b6b` | CTA (dourado/âmbar — tom sóbrio, cristão) |
| `--primary-fg` | `#ffffff` | `#1c1917` | Texto sobre primary                       |
| `--success`    | `#15803d` | `#4ade80` | Publicado, sincronizado                   |
| `--warning`    | `#b45309` | `#fbbf24` | Aguardando, pendente                      |
| `--danger`     | `#b91c1c` | `#f87171` | Erro, rejeitado                           |
| `--info`       | `#1d4ed8` | `#60a5fa` | Informativo                               |

**Sobre a cor primária**: dourado/âmbar (`#8b5a2b` em light) é sóbrio, remete para "graça", "luz", "pergaminho" — sem ser agressivo. Nunca usamos vermelho como CTA principal. A paleta não é "cristã kitsch" — é séria.

**Defesa contra daltónicos**: nunca codificar só por cor. Estados têm **ícone + texto**:

- ✅ _Publicado_
- 🔁 _Aguardando envio_ → ícone `RefreshCw` (Lucide) + texto
- ⚠️ _Em revisão_ → ícone `ShieldAlert` + texto
- ❌ _Rejeitado_ → ícone `XCircle` + texto

(Eu sei que o briefing diz "sem emojis" — os emojis acima são só para eu explicar; na UI serão **ícones SVG Lucide + label**.)

### 3.2 Tipografia

Duas famílias:

- **UI**: `Inter` (system fallback) — legível, neutro
- **Citações / Escrituras**: `Lora` (serifada) — para versículos e resumos de cards

| Token       | Tamanho | Uso                        |
| ----------- | ------- | -------------------------- |
| `--fs-xs`   | 12px    | Metadados                  |
| `--fs-sm`   | 14px    | Labels, hints              |
| `--fs-base` | 16px    | Corpo                      |
| `--fs-lg`   | 18px    | Corpo em ecrãs grandes     |
| `--fs-xl`   | 20px    | Subtítulos                 |
| `--fs-2xl`  | 24px    | Títulos de secção          |
| `--fs-3xl`  | 30px    | Títulos de página          |
| `--fs-4xl`  | 36px    | Splash "COMUNIDADE CRISTÃ" |

Peso: 400 regular, 500 médio, 600 semibold. Nunca 700+ em corpo.

### 3.3 Espaçamento e raios

Escala 4px: `--space-1` a `--space-16` (4, 8, 12, 16, 20, 24, 32, 40, 48, 64).

Raios: `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 16px`, `--radius-full: 9999px`.

### 3.4 Componentes base (a desenhar uma vez)

| Componente      | Variantes                                                                      |
| --------------- | ------------------------------------------------------------------------------ |
| `Button`        | `primary`, `secondary`, `ghost`, `danger`; tamanho `sm/md/lg`; `loading` state |
| `Input`         | texto, password, textarea; `error`, `hint`, `disabled`                         |
| `Card`          | default, `interactive` (hover/focus)                                           |
| `Avatar`        | gerado (iniciais + cor determinística do username)                             |
| `Badge`         | `status` (published/pending/review/rejected), `severity` (basic/medium/high)   |
| `Toast`         | success, error, info                                                           |
| `Dialog`        | Radix, com foco auto, ESC, back-drop                                           |
| `Skeleton`      | para loading de listas                                                         |
| `EmptyState`    | icon + título + descrição + acção opcional                                     |
| `ErrorState`    | idem, com botão "Tentar novamente"                                             |
| `OfflineBanner` | faixa topo, persistente quando offline                                         |
| `SyncIndicator` | ícone pequeno no header com estado (idle/syncing/error)                        |

---

## 4. Inventário de telas + estados

Para cada ecrã: objectivo, elementos, estados obrigatórios, comportamentos especiais.

### 4.1 Splash + Vídeo introdutório

**Splash**

- Estado único: typewriter "COMUNIDADE CRISTÃ" ao centro, footer "Por Gekko Dreamers".
- Duração: 1.2s ou até `me`/`/auth/me` resolver, o que for mais longo.
- Depois: se tem refresh válido → Home; senão → Login.

**Vídeo introdutório** (primeira abertura)

- Ecrã inteiro, `<video>` controlos básicos.
- Botão "Saltar" (canto superior direito) **após 3s**.
- Ficheiro bundled (E8).
- Marcador em `localStorage`: `introSeenAt`. Não volta a aparecer.
- Estados: `loading` (a carregar o ficheiro do SW cache), `playing`, `paused`, `ended`.

### 4.2 Autenticação

**Login**

- Logo + "Comunidade Cristã"
- Input username, input password (com toggle olho)
- Link "Esqueceu a palavra-passe?"
- Botão "Entrar"
- Link "Ainda não tem conta? Criar conta"
- Footer: "Por Gekko Dreamers"
- **Estados**:
  - `idle`
  - `submitting` → botão disabled + spinner; textos progressivos: _"A contactar o servidor…"_ → _"A tentar acordar o servidor…"_ (se > 3s) → _"A sincronizar…"_
  - `error`: `invalid_credentials`, `rate_limited` (com contador `retry-after`), `network_error`, `server_waking`
  - `success` → redirect Home

**Registo**

- Username, password (min 6, max 20), confirmação
- 3 perguntas de segurança: cor favorita (texto, lowercase visual hint), número favorito (≤ 999), nome da igreja (texto, lowercase hint)
- Nota: _"Estes dados serão usados para recuperar a sua conta se esquecer a palavra-passe."_
- Botão "Criar conta" **disabled** até todos os campos válidos
- Anti-duplo-clique: no submit, disabled + loading
- **Estados**: como login + `username_taken` inline no campo
- **Sucesso** → ecrã de **Recovery code** (ver abaixo)

**Recovery code (após registo)**

- Título: _"Guarda este código de recuperação"_
- Bloco monoespaçado: `XXXX-XXXX-XXXX-XXXX`
- Botão "Copiar" → toast _"Copiado"_
- Aviso: _"Não voltará a ser mostrado. Usa-o para recuperar a conta se esqueceres a palavra-passe."_
- Checkbox: _"Guardei o código"_ → botão "Continuar" habilita
- Sem botão "Voltar" (é irreversível)

**Recuperação de palavra-passe**

- Ecrã 1: username + escolha "Código de recuperação" / "Perguntas de segurança"
- Ecrã 2a (código): input `XXXX-XXXX-XXXX-XXXX` + submit
- Ecrã 2b (perguntas): 3 inputs + submit
- Ecrã 3: nova password + confirmação + submit
- Ecrã 4 (sucesso): **novo código de recuperação** (mesma UX de "após registo")
- **Estados**: erros específicos (`invalid_recovery`, `invalid_recovery_session`, `rate_limited`)

### 4.3 Home

- **Header fixo**: logo + "Comunidade Cristã" / ícone tema / ícone suporte
- **Hero**: thumbnail do vídeo (sem autoplay), clique abre em modal fullscreen
- **Card: Ensinamentos de Cristo**
  - Subtítulo: _"Novo Testamento — Mateus, Marcos, Lucas e João"_
  - Texto: _"Partilha o teu entendimento. Edifica-te com o entendimento dos irmãos."_
  - CTA: **"Deixar o teu entendimento"**
- **Card: Explorar**
  - Texto: _"A comunhão dos irmãos para além dos Evangelhos."_
  - CTA: **"Ver a comunhão"**
- **Card: Apoio**
  - Texto: _"Apoia-nos a manter esta obra acessível a todos."_
  - CTA: **"Como contribuir"**
- **Barra de navegação fixa**: Início / Ensinamentos / Explorar / Perfil / Contribuir
- **Estados**:
  - `ready` (default, dados estáticos)
  - `offline` (banner topo persistente)
  - Sem `loading` (é estático)

### 4.4 Ensinamentos (lista)

- Área de apoio (banner compacto com CTA)
- Título "Os Ensinamentos de Cristo"
- Search input (client-side, sobre cache local)
- Lista de `GospelCard`:
  - Título, referência (`Mateus 2`), resumo (2-3 linhas)
  - Indicadores de estado: **Lido** (check icon), **Deixou entendimento** (pen icon), ambos pequenos e discretos
  - Botão **"Estudar"** → ecrã de estudo
- **Estados**: `loading` (skeleton 6 cards), `ready`, `empty` (não há cards), `error` (retry), `offline` (serve de cache, badge _"Modo offline"_)

### 4.5 Estudo (detalhe de card)

- Header + área de apoio
- Botão "Voltar"
- Título do card
- Secção **"Leia os versículos"**
  - Antigo Testamento: lista de referências
  - Novo Testamento: lista de referências
- Alternância **Ensinamento / Comunhão** no detalhe, sem perder o contexto do card.
- **Lido** é a única marcação manual. **Deixou entendimento** é um indicador automático,
  actualizado quando um entendimento contextual é efectivamente publicado. Um envio pendente
  ou em revisão não conta até à confirmação; publicações gerais ou de outras categorias não contam.
- O progresso de leitura continua local por conta. A participação confirmada é registada localmente
  uma vez por slug e recuperada de `GET /posts/study-participation` na autenticação, retorno à rede,
  foco e a cada minuto enquanto a aplicação está visível. Marcas manuais antigas ficam preservadas
  em `understood`, mas não servem de prova de publicação (`confirmedUnderstanding`).
- Botão 1: **"Deixar o teu entendimento"** → abre a comunhão e o composer pré-preenchido com título do card
- Botão 2: **"Ler os entendimentos dos irmãos"** → abre a comunhão no mesmo detalhe,
  filtrada por `gospelCardSlug` e `category=entendimento`.
- Acção **Partilhar**: ligação pública por slug (`/share?teaching=<slug>`), copiável ou enviada pelo utilizador via WhatsApp/Telegram.
- **Estados**: `loading`, `ready`, `error`

### 4.6 Composer de entendimento / partilha

- Modal ou página inteira (mobile → página, desktop → dialog)
- Nome do utilizador (readonly)
- Título (readonly quando vem do card; editável quando partilha livre)
- Categoria (só no composer de Explorar): Ensinamentos / Letras de canções / Entendimentos. No contexto de um card, fixa-se `entendimento` e o slug correspondente.
- Textarea com placeholder
- Contador de caracteres (0/5000)
- Botão **"Publicar"** disabled até ≥ 1 caractere
- Aviso sobre links: _"Não aceitamos ligações externas nesta fase, por segurança."_ (visível antes de submeter)
- **Ao submeter**:
  - Se online: spinner "A publicar…" → 201 → redirect para comunhão / toast
  - Se offline: adiciona à outbox → redirect com toast _"Guardado. Será publicado quando houver rede."_
  - Se 400 `contains_link` ou `contains_contact` → mensagem inline no campo com hint específico
  - Se 201 `status: pending_review` → toast _"A tua partilha está em revisão pela equipa."_ e aparece com badge **Em revisão**

### 4.7 Comunhão (feed filtrado por card ou Explorar)

- Header + área de apoio
- Título: _"Comunhão dos irmãos sobre [card]"_ ou _"Comunhão"_
- Composer de Explorar ou contextual ("Partilha o teu entendimento...")
- Filtros: _Mais recente / Mais amados / Que eu amei_
- Filtro de área (só em Explorar): _Todas as categorias / Ensinamentos / Letras de canções / Entendimentos_.
- A categoria combina-se com a ordenação; cada combinação tem uma chave de consulta e de cache por conta.
- As partilhas locais pendentes aparecem apenas em Mais recente, na categoria e no contexto correspondentes. O componente `CommunionFeed` é comum a Explorar e ao detalhe.
- As chaves das páginas contextuais incluem `slug:<slug>` no campo de contexto (distinto dos UUID legados). A confirmação de publicação actualiza as primeiras páginas recentes compatíveis que já estavam guardadas; não inventa páginas sem cache.
- A paginação conserva os filtros e elimina IDs repetidos na apresentação; uma página sem itens visíveis não impede carregar a próxima.
- Uma combinação ainda não guardada offline apresenta um erro de disponibilidade, distinto de um feed vazio.
- Lista de `PostCard`:
  - Badge de estado (só visível para o próprio autor)
  - Título, autor, data (relativa: "há 3 min"), conteúdo
  - Ações: **Amém** (toggle), **Partilhar** (menu: copiar link, WhatsApp, Telegram), **Denunciar**
  - Se o próprio autor: opção "Apagar"
  - Partilhar apenas posts publicados com ID do servidor (`/share?post=<id>`); não disponível para pendentes, revisão ou rejeitados.
  - O diálogo inclui cópia e alternativa de selecção manual, e links externos sem texto da publicação ou credenciais.
  - `/share` é um destino público de leitura, separado das rotas autenticadas. Para posts, consulta `GET /posts/:id` sem token, sem fallback IndexedDB, sem cache HTTP e revalida na reabertura/foco/reconexão. Indisponível offline. A participação continua a exigir sessão.
- **Primeiro item fixo** em Mais recente (se autenticado): a própria partilha elegível mais recente, dentro da categoria e do ensinamento seleccionados. O servidor considera publicados criados nas últimas 24 h e posts em revisão sem limite de idade. As operações locais continuam antes das publicações confirmadas, com os estados da outbox; falhas, rejeições e pendências continuam privadas. Mais amados e Que eu amei conservam a sua ordenação.
- A fixação não muda o cursor cronológico; quando a partilha vem de fora da página, o cursor personalizado evita repeti-la nas páginas seguintes. `PostList` mantém a deduplicação defensiva e o botão Ver mais mesmo se a página não tiver itens novos. Offline é apresentada a última ordem confirmada no cache da conta; a janela de 24 h é reavaliada ao consultar o servidor, não por um temporizador local.
- **Estados**:
  - `loading` (skeleton de 5 posts)
  - `ready`
  - `empty` (_"Ainda não há partilhas. Sê o primeiro."_)
  - `offline` (serve de cache, banner)
  - `error` (retry)
- **Ações em offline**: Amém, Denunciar, Apagar, Publicar entram na outbox

### 4.8 Denúncia (dialog)

- Título: _"Porque denuncias esta partilha?"_
- Radio list:
  - Spam ou publicidade
  - Fora do tema
  - Ofensa ou desrespeito
  - Ensino contrário à Palavra
  - Outro motivo (revela textarea obrigatório)
- Botão "Denunciar" / "Cancelar"
- **Estados**: `idle`, `submitting`, `success` (toast _"Denúncia registada. Obrigado."_), `error` (`duplicate`, `own_post`, `rate_limited`)

### 4.9 Perfil

- Avatar gerado (iniciais + cor determinística)
- Username + botão "Alterar nome de utilizador": formulário online, confirmação da palavra-passe actual, resposta do servidor antes de actualizar a sessão local. O ID da conta e a outbox não mudam. Os cards próprios usam o nome da sessão; os restantes caches convergem na próxima leitura online.
- Secção Gestão da minha actividade: ligações **As minhas partilhas** (`/profile/posts`) e **As minhas denúncias** (`/profile/reports`), sem carregar as listas na página principal.
- `profile.tsx` é a rota-pai com RequireAuth, AppLayout e Outlet; `profile.index.tsx` apresenta o Perfil, `profile.posts.tsx` e `profile.reports.tsx` apresentam as gestões. Subpáginas incluem ligação explícita Voltar ao Perfil, navegação principal comum e acesso directo protegido. Perfil permanece activo por correspondência de prefixo.
- Card **Segurança da conta** com "Alterar palavra-passe": diálogo online, palavra-passe actual, nova e confirmação; política comum ao registo/recuperação, sem outbox nem persistência das credenciais. Sucesso termina a sessão local e requer novo login. Progresso, cache e fila da conta permanecem no IndexedDB.
- O interceptor do refresh termina a sessão local quando a API recusa explicitamente a renovação (401), verificando o refresh token actual antes de limpar. Falhas transitórias de rede/5xx/429 durante a renovação não apagam a sessão activa. No arranque, com identidade local em cache, estas falhas também permitem recuperação offline. As outras sessões não recebem push; JWTs de acesso permanecem válidos até expirar e dados offline não podem ser apagados remotamente.
- Footer "Por Gekko Dreamers"
- **Estados**: `loading`, `ready`, `error`

### 4.10 Gestão de partilhas

- Em `/profile/posts`, total de registos não apagados da última consulta e fila local separados. Pesquisa submetida explicitamente por título/conteúdo, no servidor, literal e sem distinção de maiúsculas; filtro por estado (publicado, revisão, rejeitado, oculto, fila local ou todos).
- `GET /posts/mine` autenticado, paginado por cursor cronológico próprio. Inclui estados privados do autor e exclui apagados. Total global da conta, não limitado ao resultado da pesquisa ou página.
- Lista reutiliza PostList/PostCard/PendingPostCard: publicado, aguardando envio, falhou (retry/descarte), em revisão, oculto e rejeitado. Motivo da moderação apenas na representação privada da gestão, lido do último registo de rejeição; se não existir, indica indisponibilidade. Nunca no schema público. Amém indisponível em posts não publicados; partilha externa apenas de publicados.
- Eliminação com confirmação e outbox existente. Não permite editar publicações; mantém as regras de descarte/retry de operações locais (apenas falhadas/rejeitadas, sem cancelar operações em trânsito).
- Cache `feed-v5` por UUID da conta, filtro `own`, estado, pesquisa e cursor. Mesma versão IndexedDB; `total` opcional. Offline: somente combinações guardadas, fila local pesquisável mesmo sem cache, total da última consulta (pode estar desactualizado). Não recorrer ao feed público para reconstruir estados privados. Criações confirmadas são reconciliadas nas primeiras páginas sem pesquisa compatíveis; consultas pesquisadas convergem na próxima leitura. Intenções de eliminação e restantes efeitos reutilizam a reconciliação da E10.
- Estados: loading, ready, empty, error, página seguinte; preservar resultados disponíveis e distinguir cache inexistente de lista vazia.

### 4.10a Gestão de denúncias

- `/profile/reports`: histórico privado e contadores globais de denúncias abertas/fechadas, filtros Todas/Abertas/Fechadas e paginação cronológica. `GET /reports/mine` autentica o proprietário e não usa Redis público. Nunca devolver título, texto, identidade do autor/moderador ou dados de outros denunciantes. Apresenta referência, categoria, motivo próprio, data e estado.
- Estados: em análise, publicação mantida, publicação removida, retirada. Confirmação de retirada reutiliza ReportPostDialog e `post.unreport`; não se volta a denunciar a mesma partilha. A decisão final vem do servidor, inclusive se a moderação resolver a denúncia entretanto.
- Fila local de denúncias e retiradas separada dos totais confirmados; retry/descarte apenas para operações elegíveis. Cache IndexedDB v7 `reportPages` por conta/filtro/cursor, sem apagar as tabelas anteriores. Consultas desconhecidas offline indicam indisponibilidade. Reconciliação das denúncias conhecidas com o resultado do sync na mesma transacção, invalidação da query e refetch online; páginas e totais podem estar desactualizados. Não inventar um ID de denúncia após uma criação, nem inserir em páginas filtradas sem nova consulta. Limpeza das queries privadas em memória na troca de conta.

### 4.11 Suporte

- Rota pública `/support`, acessível pelo cabeçalho e pela página de login (Precisas de ajuda?). Mantém AppLayout.
- Fala connosco: `CONTACT_EMAIL` existente, ligação mailto com assunto genérico e endereço visível; não envia automaticamente dados, não cria tickets nem armazena credenciais. Envio depende do cliente de email e de rede.
- Ajuda a contribuir com o projecto: ligação para a rota existente `/contribute`.
- FAQ com `details/summary` nativos e conteúdo local em `lib/content/support.ts`: denúncias, ligações externas, recuperação de conta e privacidade. Ligações internas para gestão de denúncias, termos, recuperação e privacidade. A FAQ permanece disponível offline após instalação/cache da PWA; as operações remotas continuam sujeitas à ligação e autenticação.
- Footer: Termos, Privacidade, Sobre e Por Gekko Dreamers.

### 4.12 Contribuir

- Rota pública `/contribute`, com AppLayout e acesso a partir de Suporte e navegação principal.
- Intro: utilização responsável e participação sem obrigação financeira.
- Código aberto: ligação ao repositório e à lista `/issues` já definida a partir de `GITHUB_URL`.
- Acordeões nativos, inicialmente fechados: contribuição técnica, não técnica, sugestões e bugs, contribuição financeira.
- Contactos por mailto com assunto genérico e sem dados de conta.
- Financeira: prevalece [ADR-016](../adr/ADR-016.md) e Termos §10. Sem IBAN por env, pagamentos ou transferências pessoais. Apenas proposta de apoio em espécie e manifestação de interesse por email. Canal futuro sujeito à decisão e condições da ADR-016.
- Footer com Termos, Privacidade, Sobre, Suporte e autoria. Conteúdo local acessível offline após cache PWA; envio de email e GitHub dependem de rede.

### 4.13 Admin (dashboard, apenas role=admin)

- Rota-pai `/admin`, layout lazy-loaded após confirmação online em `GET /admin/session`; index encaminha para `/admin/review`. Subrotas `/admin/reports` e `/admin/audit`, detalhe `/admin/posts/$id` implementado em E11.6b. Entrada pelo Perfil e retorno explícito à comunidade.
- Header admin mínimo (sem nav pública). Role local só orienta navegação; a API revalida o papel actual. Bloqueio offline, falhas da confirmação e 403; revalidação a cada 30 s em foreground e no foco. Sem dados administrativos persistidos nem outbox administrativa.
- E11.6a entrega a infraestrutura; E11.6b acrescenta fila e detalhe de leitura, com QueryClient próprio em memória, cancelado e limpo ao desmontar. 401/403 nas consultas bloqueiam imediatamente a guarda; sem retries automáticos.
- **Tabs**: _Fila de revisão_ / _Denúncias_ / _Auditoria_
- **Fila de revisão**: lista de posts `pending_review` com `reportsByCategory`, paginação de 20 por pedido, contador de itens carregados (não total global), clique abre detalhe
- **Detalhe de post**: conteúdo, autor, denúncias (com reporter username), histórico de decisões; botões **Aprovar** / **Rejeitar** em E11.6c, apenas para `pending_review`; diálogo de confirmação, nota opcional ou motivo obrigatório (10–500 caracteres), schemas partilhados. Sem retry do POST (inclusive 401) ou outbox. Confirmar resultado com nova leitura de detalhe e auditoria; 409 ou resposta perdida não repetem a decisão. 401/403 nas escritas também bloqueiam a guarda; após falha de leitura, só repetir GET. Invalidar a fila e chaves da comunidade da conta activa sem copiar dados administrativos
- **Denúncias**: duas perspectivas em `/admin/reports`, agrupada por ID da publicação (agregação e paginação no servidor) e individual (paginada, opcionalmente limitada a um post). Filtro por todos os estados, abertas, mantidas, removidas ou retiradas. Totais históricos, correspondências ao filtro e abertas por categoria independentes da página; contagens não equivalem a denunciantes elegíveis. Ligação ao detalhe, sem decisões fora de `pending_review`. Cache exclusivamente em memória administrativa.
- **Auditoria**: `/admin/audit` lazy-loaded, exclusivamente leitura por `GET /admin/moderation-log`, 20 registos por pedido, mais recentes primeiro, filtros de acção e UUID de publicação (validado pelo schema partilhado, aplicado explicitamente). Contador de registos carregados, detalhes expansíveis, ligação a publicação quando a referência existe (404 possível após apagamento lógico), filtro directo pelo histórico do post. Acções CLI sem identificação do operador; referências nulas apresentadas sem inventar identidades. Cache administrativa isolada e invalidada após reconciliação da decisão. Sem exportação, edição ou eliminação.
- **Estados**: `loading`, `ready`, `empty`, `error`, `forbidden` (403 → redirect)

---

## 5. Comportamentos transversais

### 5.1 Offline / Sync

- **`useOnline()`** — hook que escuta `online`/`offline` + healthcheck do backend a cada 30s em foreground.
- **`OfflineBanner`** — faixa fixa no topo quando offline: _"Sem ligação. As tuas acções serão enviadas quando voltares a ter rede."_
- **`SyncIndicator`** — ícone pequeno no header com estado: `idle`, `syncing`, `error`, `offline`. Clique abre painel com outbox (opcional MVP+).
- **Outbox visual** — cada item pendente mostra badge **"Aguardando envio"** com tooltip _"Será enviado quando houver rede"_.

### 5.2 Tema

- `useTheme()` — lê `localStorage.theme` ou `prefers-color-scheme`.
- Aplica `data-theme` em `<html>`.
- Toggle no header.

### 5.3 Erros globais

- **Error boundary** por feature. Um crash num card não derruba a Home.
- **`ErrorState`** com acção "Tentar novamente" em todas as listas.

### 5.4 Loading

- **Skeleton** em listas (nunca spinner central).
- **Spinner inline** em botões.
- **Nunca** loading > 30s sem mensagem — em cold start, textos progressivos.

### 5.5 Confirmações

- **Apagar post** → dialog de confirmação.
- **Cancelar denúncia** → dialog.
- **Alterar password** → sem confirmação (é acção esperada).
- **Logout** → sem confirmação (é reversível).

### 5.6 Timezones e datas

- Tudo UTC no backend. Cliente formata em `Europe/Lisbon` por omissão.
- **"há 3 min", "há 2 h", "ontem", "12 de Nov"** para < 30 dias. Acima disso: data completa.

---

## 6. Acessibilidade mínima

- Foco visível: outline 2px `--primary` + offset 2px.
- Todos os botões/links com `aria-label` quando só têm ícone.
- Regiões dinâmicas (`aria-live="polite"`) para toasts e mudanças de estado.
- `prefers-reduced-motion`: desactivar typewriter e animações.
- Contraste mínimo 4.5:1 (audit no E12).
- Formulários com `<label>` associado, `aria-invalid`, `aria-describedby`.
- Diálogos com focus trap (Radix resolve).

---

## 7. Plano de trabalho (etapas E7 → E12)

| Etapa   | Entregável                                                                                                                                                                  | Gate                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **E7**  | Scaffold Vite + TS + Tailwind + Router + providers + tokens + componentes base (Button, Input, Card, Avatar, Badge, EmptyState, ErrorState, Skeleton, OfflineBanner, Toast) | Storybook mínimo? **Não** no MVP — mas página `/dev` interna com todos os componentes (lazy, escondida em prod) |
| **E8**  | Auth: Splash, Vídeo, Login, Registo, Recovery Code, Recuperação (código + perguntas)                                                                                        | Testes Playwright: registo + login + recovery completos                                                         |
| **E9**  | Leitura: Home, Ensinamentos, Estudo, Explorar (só leitura), cache offline                                                                                                   | Playwright: abrir app offline, navegar                                                                          |
| **E10** | Escrita + Sync: Composer, Comunhão com filtros, Amém, Denúncia, Outbox visual                                                                                               | Playwright: publicar offline → online → 1 post, 0 duplicados                                                    |
| **E11** | Perfil + Suporte + Contribuir + Admin UI                                                                                                                                    | Playwright: fluxo completo perfil + admin aprovar                                                               |
| **E12** | Acessibilidade, i18n prep, Lighthouse ≥ 90, polimento, política de privacidade                                                                                              | Auditoria final                                                                                                 |

Cada etapa tem:

- Plano de ecrãs (refinamento do inventário acima)
- Testes Playwright (mínimo: 1 happy path + 2 erros por ecrã)
- Revisão de contraste e foco
- Screenshot do estado final (para registo no repo)
