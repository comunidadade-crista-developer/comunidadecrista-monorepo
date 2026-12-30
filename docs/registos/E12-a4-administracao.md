# E12.A.4 — Experiência administrativa

## Contexto e decisões

Baseline 811 API + 105 E2E, validada localmente. Revisão de sete capturas
DEV: fila vazia, denúncias, detalhe, auditoria, acesso offline e Perfil.
Manter a administração exclusivamente online e os módulos lazy. Não mudar
regras de escalonamento, autorização, cursores, decisões ou auditoria.

## Alterações

- Menu lateral desktop recolhível a partir de 1024 CSS px, navegação
  horizontal com quebra em mobile, tooltips e selector de tema existente.
- CSS local à administração, tipografia desktop, região focável para listas
  com altura máxima de 54dvh a partir de 1280 x 900 CSS px. Em ecrãs menores
  permanece a rolagem natural. O documento não fica bloqueado.
- Detalhe em duas colunas a partir de 1280 px, contexto primeiro na ordem DOM,
  decisão lateral sticky em desktop alto. Confirmação inclui título do post,
  cores opacas com texto branco. Fluxo de submissão e reconciliação intacto.
- Gravidade com valores e texto, singular/plural, filtros com etiquetas
  explícitas, auditoria em linha temporal, estado vazio da fila e mensagem
  de acesso centrada. Perfil identifica papel administrativo quando online,
  segundo o estado de autenticação existente; não é prova de autorização.
- Sem novos endpoints, dependências, migrations ou persistência privada.
  A preferência de tema reutiliza cc:theme. AdminAccess continua a exigir
  nova confirmação do servidor após a perda de ligação.

## Plano de validação original

Novo E2E em admin-access.spec.ts cobre menu, teclado, tema, dimensões,
privacidade offline e regresso online. Cenário existente de detalhe ampliado
para duas dimensões. Objectivo 106 E2E e 917 testes na baseline conjunta.
Executar formatação, typecheck, lint, build, suite administrativa completa,
repetições, regressões de sessão/PWA e suite E2E integral. Rever contraste
renderizado, zoom, foco, históricos extensos e diálogos em DEV. Não se
acrescentou fixture de volume: os testes existentes paginam respostas reais
com limite reduzido; ainda falta medir volumes representativos.

## Validação local — 27 de Dezembro de 2026

Resultados comunicados pelo responsável humano: novo cenário 1/1 (2,0 min),
repetições 3/3 (2,4 min), suite administrativa 12/12 (2,9 min), regressões
transversais 18/18 (4,0 min), suite integral frontend 106/106 (13,6 min).
Total: 140 execuções aprovadas. Backend inalterado; última suite integral
811/811. Baseline conjunta: 917 testes distintos.

Revisão visual e funcional aprovada pelo responsável. As capturas mostram
menu responsivo, temas, fila vazia, denúncias, detalhe e identificação privada
no Perfil. Não demonstram todos os diálogos de decisão nem constituem uma
auditoria de acessibilidade completa. Permanecem as medições de volume e
contraste renderizado, bem como os riscos operacionais anteriores.

E12.A encerrada funcionalmente em ambiente local; E12.B iniciada. Não equivale
à aprovação de produção.
