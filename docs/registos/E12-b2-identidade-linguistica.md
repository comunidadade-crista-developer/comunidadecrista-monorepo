# E12.B.2 — Identidade linguística e comunicação

## Contexto

Revisão editorial da interface actual do monorepo, após a documentação inicial da E12.B. O foco é a consistência da voz, do vocabulário e das mensagens de estado, sem alterar contratos, regras de negócio ou significado teológico.

## Verificações e achados

- A interface já utiliza predominantemente português directo e tratamento por «tu», mas havia mistura entre `projecto` e `projeto` e entre termos técnicos e expressões dirigidas ao utilizador.
- «Partilha» e «publicação» apareciam alternadamente. A distinção editorial passa a ser: «partilha» na experiência comunitária; «publicação» quando o contexto administrativo ou operacional o exigir.
- O indicador de sincronização usava expressões vagas ou técnicas, como «offline», «2 offline» e «2 falharam», e podia apresentar no atributo `title` uma mensagem técnica recebida do estado de sincronização.
- Uma notificação de sincronização podia apresentar o código interno do erro ao utilizador.
- A FAQ referia a «página de entrada», embora o fluxo esteja identificado na interface como início de sessão.
- O diálogo de denúncia tinha uma pergunta pouco natural: «Porque denuncias…?».

## Decisões editoriais

- Documentar a variante de português e a grafia tradicional já predominante na interface, sem afirmar que todas as escolhas são universais para todos os países lusófonos.
- Manter «partilha» e «publicação» com âmbitos distintos, em vez de substituir mecanicamente uma palavra pela outra.
- Descrever estados pelo que a pessoa precisa de saber: ligação à Internet, operações por enviar, sincronização e confirmação.
- Não mostrar códigos internos nem mensagens técnicas brutas em notificações destinadas ao utilizador.
- Preservar o tratamento por «tu», o tom acolhedor e a linguagem cristã sóbria.
- Não alterar o conteúdo jurídico ou teológico para além de ajustes ortográficos e terminológicos evidentes. Alterações substantivas continuam a exigir revisão própria.

## Alterações

- Criado `docs/identidade-linguistica.md` com variante, vocabulário, voz, padrões de microtexto, acessibilidade e limites editoriais.
- Uniformizados termos e grafia na página Sobre, nos Termos e na Política de Privacidade, incluindo a explicação de conceitos técnicos de armazenamento e segurança.
- Clarificada a descrição de funcionamento sem ligação à Internet e a ausência de endereço de email no registo.
- Harmonizado o texto do Perfil com «partilhas».
- Melhorada a pergunta do diálogo de denúncia.
- Clarificada a referência à página de início de sessão na FAQ.
- Reescritos os estados do indicador de sincronização com contagens explícitas e singular/plural; removida a exposição de mensagens técnicas no `title`.
- Substituída a exposição do código interno de erro na notificação de sincronização por uma mensagem accionável.

## Segurança, privacidade e acessibilidade

Não foram alterados mecanismos de autenticação, armazenamento, sincronização, autorização ou moderação. A redacção pública das descrições de armazenamento e segurança foi simplificada sem intenção de alterar os factos técnicos declarados; a sua exactidão material continua pendente de confirmação. As mensagens de estado continuam anunciadas através de `role="status"`; as falhas de sincronização não expõem o código interno na notificação. A revisão editorial não substitui uma auditoria completa com leitores de ecrã.

## Validação

Revisão estática dos ficheiros alterados e comparação do diff. Ainda por executar no ambiente do responsável: Prettier, typecheck, lint, build e testes E2E relevantes, em particular sincronização offline, denúncias, Perfil, Termos, Privacidade e suporte. Não se afirma nesta etapa que os testes locais foram executados.

## Pendente

- Rever integralmente todas as mensagens de validação e estados de erro da aplicação, incluindo componentes menos frequentes e administração.
- Confirmar a exactidão material dos Termos e da Política de Privacidade face à implementação e à jurisdição aplicável; esta etapa não constitui revisão jurídica.
- Fazer revisão linguística humana final com a variante pretendida para a comunidade.
- Validar anúncios e foco com tecnologias de apoio, para além dos testes automatizados.

E12.B.2 preparada para validação local; não equivale ao fecho da E12.B.
