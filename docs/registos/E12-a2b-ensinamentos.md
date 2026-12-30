# E12.A.2b — Biblioteca de ensinamentos e polimento transversal

Estado: implementada, a validar localmente. Baseline: 798 API + 93 E2E = 891.

## Decisões

- Reutilizar Tooltip (Radix) no menu lateral recolhido; hover, foco, Escape,
  nomes acessíveis e estado activo preservados. Navbar inferior inalterada.
- Tipografia localizada em Contribuir a partir de 1024 CSS px: 17 px de
  base, 16 px de texto secundário, 14 px auxiliar, 22 px subtítulos,
  32 px título, entrelinha 1,6. «Conteúdo seleccionado» em vez de «curado».
- Biblioteca: todos os 71 ensinamentos do seed real, sem virtualização ou
  paginação nova. Grelha de uma a três colunas segundo largura interna
  (38rem e 68rem), não apenas largura da janela. Referências longas quebram
  linha; Estudar com altura mínima de 44 px; contraste do selo Lido revisto.
- Uma região de rolagem própria, identificável e focável, quando a altura
  do viewport é pelo menos 740 CSS px; considerar header e navbar/safe area.
  Em alturas inferiores, rolagem natural, inclusive orientação horizontal
  e muitos cenários de zoom. Não ocultar controlos em alturas pequenas.
  Testar teclado virtual e zoom real: não se reivindica conformidade WCAG.
- Pesquisa local por título, resumo e referências (AT e NT); filtro por
  Evangelho considera a referência principal e as referências NT, incluindo
  ensinamentos com vários Evangelhos. Ordem original do seed preservada.
- Progresso local: por ler, lidos, entendimento confirmado (não pendente
  nem simples marca antiga). Esperar a leitura Dexie antes de aplicar filtros
  de progresso; não prometer informação remota mais recente em offline.
- Pesquisa, filtros e posições de scroll em memória, associados à geração
  de sessão já existente; limpar ao terminar/mudar de sessão. Regresso SPA
  preserva a vista; reload completo reinicia. Restauro por posição numérica,
  sujeito a mudanças de geometria, dados e tamanho do viewport.
- Partilha: adicionar Facebook ao ShareButton comum, sem SDK; Web Share API
  facultativa com detecção de disponibilidade, cancelamento sem erro, e
  alternativas existentes preservadas. Apenas URL pública produzida por
  shareUrl; nenhum novo dado pessoal, token ou permissão. Não alterar a
  autorização de partilha existente, nem visitar plataformas nos testes.
- Leitura individual, compositor, Comunhão, API, schema, dependências e
  lockfile mantidos. Comunhão e posição do Ámen reservadas para A.2c.

## Validação prevista

Quatro novos testes em teaching-library.spec.ts: 71 cartões reais e grelha
1440/768/393/320, altura curta, filtros e regresso com posição, progresso
confirmado e local offline, isolamento após logout, tooltips e tipografia,
Web Share simulada apenas na fronteira do navegador. Os testes de share.spec.ts
existentes verificam também o novo href Facebook e rel seguro para publicações
públicas e ensinamentos. Não visitar destinos externos.

Executar typecheck normal e E2E, lint, build, Prettier, git diff --check;
novos cenários isolados e repetidos, regressões offline, progresso contextual,
partilha, navegação e PWA; suite integral 97 E2E prevista (895 testes com
última baseline API). Não foi executada a suite real neste ambiente.

Revisão visual: lista com os 71 cartões, ambos os temas, menu recolhido e
expandido, scroll por rato/teclado/toque, filtros em offline, zoom a 200%,
orientação horizontal, teclado móvel, referências longas e regresso da leitura.
Medições em dispositivos modestos decidirão se virtualização é necessária.
