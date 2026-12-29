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
