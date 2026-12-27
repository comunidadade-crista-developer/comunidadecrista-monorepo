# E12.A.1a — Experiência transversal de autenticação

## Contexto e baseline

A E11 foi validada no ambiente de testes em 26/12/2026: 180/180 API dirigidos,
34/34 E2E dirigidos, 774/774 API integrais e 75/75 E2E integrais (1063 execuções
aprovadas). Instalação frozen-lockfile, typechecks, lint, build, Prettier, Drizzle
(11 tabelas, sem drift) e auditorias de produção e integral aprovados. O alojamento
real continua sujeito aos gates operacionais da E12. A referência do frontend
antes desta intervenção é 16 entradas de precache, 812,54 KiB.

Após revisão conjunta dos screenshots de autenticação e dos vídeos, foi aceite
preservar a identidade visual, oferecer a introdução apenas por escolha explícita,
isolar a ajuda de acesso, configurar a ligação do autor e melhorar a acessibilidade.
O vídeo experimental de 28 MB não faz parte desta intervenção; o vídeo final deverá
ter menos de 1 MB.

## Alterações

- Splash: verifica por HEAD, com limite de 1,5 s e validação do MIME de vídeo;
  o fallback HTML da SPA não é interpretado como vídeo. Não procura automaticamente
  se offline, com movimento reduzido, poupança de dados (quando sinalizada) ou se
  a introdução já foi vista/saltada. Uma sessão autenticada segue para home.
- Introdução: sem autoplay nem URL de media até ao gesto de reprodução; controlos
  nativos, saída imediata, recuperação de erro/rejeição de play e limite de 10 s
  sem progresso durante a reprodução. Pausa voluntária não é uma falha. A saída
  cancela o carregamento de media e marca a introdução como vista quando possível.
- Mantém o ficheiro final opcional em `apps/web/public/intro.mp4`; não entra no
  precache nem exige nova dependência. A animação inicial deixa de recortar o
  título em ecrãs estreitos. É possível visitar `/intro` explicitamente.
- `/auth-help`: layout de autenticação sem Navbar, Sidebar ou ComposerSheet.
  Reutiliza o contacto e a FAQ de recuperação; o Suporte completo e Contribuição
  permanecem inalterados. Nunca enviar credenciais ou códigos por email.
- `VITE_GEKKO_DREAMERS_URL`: ligação opcional, HTTPS e sem credenciais na URL;
  abre nova aba com `noopener noreferrer`. Quando vazia ou inválida, conserva o
  texto. Variável pública de build, não usar para segredos.
- Campos: controlo de palavra-passe de 44 × 44 CSS px, espaço para texto, foco
  visível, anúncios de validação e foco do primeiro campo inválido no login.
  Melhora o contraste dos textos auxiliares e dos contornos só no AuthLayout
  (inclui o ecrã de introdução), e preserva a paleta e a marca.
- Login, registo e recuperação: aviso informativo offline, sem bloquear tentativas
  apenas com base em `navigator.onLine`; erro real de comunicação mantém os valores.
  Nenhuma palavra-passe ou resposta de recuperação é gravada em armazenamento novo.
- Precache: acrescenta apenas o favicon PNG já existente (891 bytes), para que a
  marca continue disponível offline sem alterar o visual. O vídeo não é incluído.

## Limites e etapas seguintes

O comportamento de login/refresh/logout, a API, o schema e as dependências não
mudam. O registo em etapas, normalização de username, termos sem perda de dados,
validação integral PT-PT e foco entre etapas ficam para E12.A.1b. A recuperação
sem username fica para E12.A.1c, com investigação de HMAC, unicidade, rotação,
compatibilidade de contas antigas, limites e testes; não é oferecida uma opção
que ainda não funciona. Não alterar os códigos existentes nem prometer recuperação
universal antes dessa investigação.

A preferência por movimento reduzido e poupança de dados evita a oferta automática;
o utilizador pode visitar a introdução explicitamente. A reprodução final depende
da codificação e dos navegadores; validar o ficheiro real em dispositivos móveis.
O vídeo final deverá ser silencioso ou acompanhado de legendas/transcrição se tiver
informação sonora relevante. O contraste é alvo de verificação, não declaração
completa de conformidade WCAG AA.

## Validação a executar

`auth-experience.spec.ts` acrescenta 8 casos: ausência de GET antes da escolha,
saída offline, reprodução real de um pequeno vídeo sintético de teste, erro de
media, ausência de progresso, limite da verificação HEAD, fallback HTML, movimento
reduzido e experiência do login móvel. A saída offline e a ausência de GET são
verificadas no mesmo caso. O fixture WebM é exclusivamente de E2E, não é o vídeo
da aplicação. `support.spec.ts` passa a verificar ajuda isolada, FAQ por teclado,
marca disponível após reload offline e acesso ao suporte geral.

Executar formatação, typecheck normal e E2E, lint, build, regressão auth (14 testes
esperados), segurança e actualização PWA (2 testes), e suite integral frontend
(83 esperados, antes 75). Baseline backend anterior: 774/774, não modificada.
Confirmar manualmente desktop/tablet/telemóvel, contraste nos temas claro e escuro,
ligação do autor configurada e vídeo final inferior a 1 MB. Resultados ainda
pendentes de execução real no ambiente local.

## Resultado comunicado em 26/12/2026

Validação estática e build aprovados, autenticação/ajuda 14/14 (2,3 min),
segurança e actualização PWA 2/2 (2,6 min), suite integral frontend 83/83
(10,0 min). Revisão visual e testes aprovados pelo mantenedor, incluindo
reprodução real da apresentação e ajuda isolada. Baseline de referência:
774 testes backend da E11 + 83 E2E = 857. Não foi comunicado o tamanho
actual do precache. A E12.A.1b prossegue no registo próprio.
