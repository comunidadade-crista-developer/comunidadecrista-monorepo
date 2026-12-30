# E12.A.1b — Registo em etapas

## Baseline e decisão

E12.A.1a validada pelo mantenedor em 26/12/2026: formatação antes/depois do
build, typecheck normal e E2E, lint e build; autenticação/ajuda 14/14 (2,3 min),
segurança/actualização PWA 2/2 (2,6 min), suite integral frontend 83/83 (10,0 min).
Revisão visual aprovada: apresentação facultativa, reprodução real e ajuda
isolada da navegação principal. Backend E11: 774/774, sem alteração na A.1a;
baseline de referência 857 testes. Dimensão actual do precache não comunicada.

## Implementação

- Etapa 1: nome de utilizador, palavra-passe e confirmação. Pré-visualizar o
  nome em minúsculas, remover espaços exteriores e substituir cada sequência
  de espaços interiores por um hífen. Consolidar ao avançar; não alterar o
  cursor enquanto se escreve. Não remover outros caracteres inválidos.
- `normalizeRegistrationUsername` é partilhado, mas usado apenas no formulário
  de registo. O servidor continua a validar `NewUsername` (3–30 caracteres
  ASCII permitidos, nomes reservados) e a assegurar unicidade case-insensitive
  através de `citext`. O contrato da API não passa a aceitar espaços em nomes
  brutos; envia-se o nome canónico. Não renomear contas existentes nem alterar
  o login, a recuperação ou a alteração do nome de utilizador.
- `RegisterCredentials` reutiliza as regras cruzadas da palavra-passe na
  primeira etapa; `RegisterRequest.safeExtend` mantém as mesmas regras no
  pedido final, que continua a possuir os seis campos anteriores. A validação
  final não depende de ter passado pela etapa 1.
- Etapa 2: perguntas de recuperação, aceitação explícita dos termos e idade
  mínima existente. Mensagens de validação PT-PT, incluindo comprimento,
  campos vazios e número. Para novas contas, rejeitar respostas textuais só
  com espaços (seriam normalizadas a vazio pelo serviço de hashing). A
  recuperação de contas existentes mantém a aceitação anterior das respostas.
  Não exigir pertença a uma igreja; sugerir uma resposta privada memorizável.
  O código aleatório continua a ser o método recomendado.
- Valores e consentimento conservados no estado React enquanto a rota está
  montada; voltar/avançar, abrir os termos e privacidade em separador distinto
  (`noopener noreferrer`), corrigir nome ocupado e tentar novamente depois de
  falha de rede não limpam o formulário. Nenhuma persistência de credenciais
  ou respostas em localStorage, sessionStorage, IndexedDB, URL ou nova store.
  Recarregar, fechar ou abandonar a página pode perder o rascunho: decisão
  deliberada para não persistir segredos. O gestor de palavras-passe do
  navegador continua independente da aplicação.
- Primeiro erro recebe foco após o render, incluindo erro de nome ocupado
  vindo do servidor. Mudar de etapa foca o título. Checkbox e ligações legais
  são alvos separados, com label clicável e erro associado. Durante a criação
  efectiva, bloquear submissões concorrentes e a navegação entre etapas.
- Um único POST de registo por submissão final válida. Sem pedidos de
  disponibilidade antes dessa submissão. Se o servidor aceitar o registo mas
  a resposta se perder, não há garantia nova de idempotência do cadastro;
  a conta pode existir e o fluxo actual de login/recuperação aplica-se.
  A apresentação e confirmação obrigatória do código permanecem inalteradas.

## Validação

Quatro novos testes no ficheiro `test/password-policy.test.ts`: normalização
sem alteração da política de usernames, equivalência das regras da primeira
etapa e do pedido completo, mensagens PT-PT e rejeição das novas respostas
vazias/longas. Actualizar o teste de registo existente para verificar a passagem
entre etapas, o username transmitido e o percurso real até Home.

Quatro novos testes E2E em `register-steps.spec.ts`: erros e ausência de POST
prematuro; navegação e documentos legais sem perda de dados (incluindo
inspecção de armazenamento); conflito real de nome ocupado e nova tentativa;
falha de rede antes da aceitação e nova tentativa. Nenhuma fixture de
credenciais reais. Executar as regressões específicas, suites integrais e
Drizzle/auditoria. Expectativa: backend 778, frontend 87 (865 testes).

A compatibilidade e resultados reais ainda dependem do ambiente do mantenedor.
Sem alterações de dependências, migrations, recuperação por código ou protocolo
JWT. Revisar visualmente em telemóvel e desktop, com teclado e leitor de ecrã.
E12.A.1c (recuperação sem username) continua separada, com o seu próprio gate
segurança, migração e compatibilidade de contas antigas.
