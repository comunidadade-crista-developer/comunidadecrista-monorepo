# E12.C — Revisão do frontend

Revisão por etapas do `apps/web` contra os contratos reais da API.

## Autenticação

- Redefinição de palavra-passe validada com o esquema partilhado, com mensagens próprias para 400, 409 e 429.
- Código de recuperação: aviso antes de recarregar ou fechar, descarga em ficheiro e falha de cópia visível.
- Nome de utilizador e código colado normalizados antes do envio.

## Conta e perfil

- Aviso de `/recovery-code` corrigido: **alterar a palavra-passe não emite um código novo.**
- Apagamento de conta: código colado com espaços e frase de confirmação aparados.
- Mudança de nome com a mesma normalização do registo (hífen e minúsculas).

## Sessões (API)

- Mudar a palavra-passe e concluir uma recuperação rodam a época de acesso (`access_epoch`): os
  _access tokens_ já emitidos deixam de valer de imediato, além da revogação dos _refresh tokens_.

## Partilhas e sincronização offline (robustez)

- Toques próximos são agrupados no mesmo pedido `/sync` (1,5 s; o repetir manual é imediato).
- O `Retry-After` é respeitado (429 do `/sync` e operações `rate_limited`); adiamentos não gastam
  tentativas. A API passa a expor o cabeçalho por CORS.
- Cada operação é validada em separado: uma inválida fica rejeitada sem arrastar o lote.
- Operações já enviadas são apagadas do dispositivo ao fim de 24 h.
- `RATE_LIMIT_SYNC_MAX` passa de 60 para 240 pedidos por hora. Os limites por acção não mudam.
  Se a variável estiver definida no Render, actualizar lá.

## Partilhas (experiência de quem publica)

- O editor aplica o mesmo filtro da API (`checkContent`) antes de guardar.
- Uma partilha recusada pode ser reaberta com «Editar»; a antiga só é apagada depois de a nova ficar
  guardada.
- Há um aviso quando uma partilha é recusada no envio.

## Ensinamentos e Comunhão

- Os ensinamentos lêem a cópia guardada mesmo quando a ligação cai com a app aberta.
- A pesquisa não distingue acentos.
- A cópia local dos cartões é substituída pela lista do servidor; um endereço inexistente mostra
  «Ensinamento não encontrado».
- A Comunhão recorda filtro, categoria e posição durante a sessão.

- Um Amém confirmado actualiza o ecrã com o resultado do servidor, sem repedir todas as páginas; as
  outras listas actualizam quando voltarem a ser abertas.

## Índice para «Mais amados»

Índice parcial `posts_top_idx` em `posts`. A migração é gerada com
`pnpm --filter @comunidade/api db:generate --name=posts_top_idx` e, em produção, aplicada com
`db:migrate` pela ligação directa, depois de um backup.

## Correcções antes do PR

- O seed retira os cinco endereços `apariicao-` das bases já semeadas (ficavam 76 cartões).
- CodeQL: `findLatestByAuthorInFilter` passa a `findLatestOwnInFilter` (o nome era lido como uma
  chamada de autorização) e o servidor de testes da PWA lê o ficheiro pelo mesmo descritor.
- E2E: texto aleatório sem dígitos, texto actual da privacidade e medição do perfil num só instante.

## Como um código novo é emitido hoje

1. Recuperação com o código actual (exige ter o código).
2. Recuperação por perguntas de segurança: o código novo aparece no primeiro início de sessão com a
   palavra-passe nova, depois do prazo de espera. Entrar entretanto com a palavra-passe antiga cancela o pedido.

## Adiado para uma próxima versão

- **Gerar um código de recuperação novo a partir do perfil** (rota autenticada, confirmada com a
  palavra-passe, com limite de tentativas, que invalida o código e o índice de pesquisa anteriores).
  Decisão de 2026-12-29. Até lá, informar os testadores de que o código deve ser guardado.
- Mostrar um excerto da partilha em «As minhas denúncias» (requer alteração na API).
- Não renovar a sessão na abertura da app quando o _access token_ ainda é válido (requer ajustar os testes
  E2E de sessões concorrentes).
