# E12.A.2a — Home, Suporte e Contribuir

**Estado:** implementação proposta; validação local e visual pendentes.

## Baseline e fecho da recuperação

A E12.A.1c foi funcionalmente validada em 27/12/2026 no ambiente local:
798 testes API (63 ficheiros, 171,77 s), 89 E2E (9,0 min), 126/126
regressões API, 20/20 regressões de autenticação, 3/3 repetições do
lock PostgreSQL e 6/6 repetições E2E da recuperação. São 1042 execuções
aprovadas comunicadas (887 testes distintos na baseline integral).
O build passou; Drizzle check/generate confirmaram 11 tabelas, users com
17 colunas e 4 índices, sem drift; migration 0009 aplicada em DEV.
Auditorias de produção, high e completas sem vulnerabilidades conhecidas.
A revisão manual aprovou 11/12 critérios; falta confirmar a recuperação
nos vários tamanhos. A confirmação explícita das restantes verificações
estáticas não consta dos logs apresentados. A rotação futura do segredo
HMAC continua uma limitação operacional. Mantêm-se os restantes limites
registados em [E12.A.1c](E12-a1c-recuperacao-sem-nome.md).

## Evidências e decisões visuais

Foram analisadas as 22 capturas do arquivo screenshots-E12.A.2a.zip,
com Home, Suporte e Contribuir em claro/escuro, mobile, tablet e desktop,
além de uma captura adicional offline. A interface mobile-first funciona
bem; em desktop a largura máxima de 672 px limitava o aproveitamento do
espaço. A consola mostra a mensagem informativa React DevTools em DEV;
algunas mensagens estão ocultas. A captura de Network offline tem o
filtro `gospel-`, pelo que não prova ausência de todos os pedidos.

- Preservar Header, indicador de conectividade e Navbar inferior. O Header
  passa a ocupar toda a largura, com um único logótipo; a Sidebar começa
  abaixo dele. Estado de expansão único no AppLayout, preservando a
  preferência guardada; novas preferências começam expandidas. Nomes
  acessíveis dos links recolhidos, aria-expanded e salto para o conteúdo.
- A partir de 1280 CSS px, Home com duas colunas (vídeo e cartões);
  Suporte com contacto e FAQ; Contribuir com código aberto e formas de
  contribuição. Largura máxima de 1152 px. Abaixo desse breakpoint,
  conservar a composição vertical e a largura de leitura existente.
- Play invisível no escuro: o branco do círculo recebia a cor quase branca
  do texto do tema. Fixar círculo branco e símbolo #1c1917 (17,49:1).
  Nome acessível do link, indicação de destino externo e de Internet.
  Não tentar fallback remoto de thumbnail quando navigator.onLine é falso;
  fallback visual caso não exista imagem. Não acrescentar a thumbnail de
  145170 bytes ao precache nem prometer a sua disponibilidade offline.
- FAQ em português claro, com explicação da recuperação por código sem
  nome, limitações legadas, confirmação remota das denúncias e distinção
  entre isolamento lógico e encriptação. Reforçar o contorno dos acordeões
  com #817970 nos dois temas. Não alterar as regras de moderação.
- GitHub, Facebook e YouTube no rodapé Contribuir e Facebook na contribuição
  não técnica. Links nativos, sem SDK, iframe ou analytics, com noopener
  noreferrer. Não alterar a política de contribuição financeira.
- Reutilizar AuthorCredit na autenticação, suporte, contribuir, páginas
  legais e perfil. Sem redesign do perfil nem alteração de autorização.
- Diferenciar as acções da recuperação: Iniciar sessão primária e Redefinir
  palavra-passe secundária. Não alterar o fluxo nem as credenciais.

## Configuração pública

Em apps/web/.env.local (DEV) ou ambiente de build (Preview/produção):

```dotenv
VITE_GEKKO_DREAMERS_URL=
VITE_FACEBOOK_URL=
VITE_YOUTUBE_URL=
```

Preencher com os endereços HTTPS oficiais. Facebook e YouTube apenas nos
respectivos hosts permitidos; valores ausentes/inválidos ocultam o link.
A assinatura mantém texto simples sem URL válida. GitHub conserva a URL
existente. São valores públicos de build, não segredos. O Playwright usa
URLs de exemplo isoladas para verificar atributos sem visitar os serviços.
O fallback remoto existente das imagens em ligação online pode contactar
um terceiro; os links sociais não fazem pedidos por si próprios.

## Validação proposta

Quatro novos E2E em public-experience.spec.ts: alinhamento do menu e
persistência da preferência, Home desktop/768/393/320 px, contraste Play
nos dois temas e reload offline, FAQ e links configuráveis sem pedidos
externos, e hierarquia das acções de recuperação. Repetir igualmente os
cenários de autenticação, suporte, contribuir, segurança e update PWA.
Baseline prevista: 798 API + 93 E2E = 891 testes. Confirmar o resultado
antes de marcar como concluído; backend, dependências, API e migrations
não são alterados nesta intervenção. Não se reivindica conformidade WCAG
integral nem execução real dos testes neste ambiente.

Na revisão visual, verificar a 1920/1440/1280/1024/768/393/320 px, os temas
claro e escuro, as variantes de Sidebar, foco por teclado, zoom, scroll,
rodapé e imagens offline. A revisão de Perfil, Explorar e Administração
continua reservada para as fases seguintes.

## Encerramento funcional — 27/12/2026

Resultados locais comunicados: 4/4 novos E2E (1,5 min), 26/26 regressões
(3,5 min), 2/2 fronteiras PWA (2,9 min) e 93/93 suite integral (11,1 min).
Total: 125 execuções aprovadas; baseline 798 API (última validação A.1c)

- 93 E2E = 891. A revisão visual confirmou as três páginas desktop.
  A repetição de 12 execuções não foi comunicada. A correcção TS2769 no teste
  public-experience.spec.ts valida explicitamente href antes da asserção;
  a confirmação separada do typecheck e Prettier após essa correcção fica
  para a próxima validação. Tooltips e tipografia de Contribuir seguem A.2b.
