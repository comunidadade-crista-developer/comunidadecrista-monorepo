# Revisão pós-lançamento (Etapa 9)

Como rever a primeira semana em produção e que pontos da lógica merecem decisão com dados. Complementa a
Etapa 9 de [deploy-backend](deploy-backend.md). Datas de revisão: **48 h**, **7 dias** e **30 dias**.

## 1. O que medir e onde ler

| Sinal                                        | Onde                                                    | Atenção quando                                                           |
| -------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------ |
| `token_reuse` (401)                          | Logs do Render (pesquisar `token_reuse`)                | Mais que casos isolados; excluir as horas do _smoke_ (2 por execução)    |
| 5xx                                          | Logs do Render (confirmar o formato do campo de estado) | Qualquer sequência; ver `errorCode` (`safeErrorFields`), nunca mensagens |
| `rate_limited` (429)                         | Logs do Render                                          | Utilizadores legítimos afectados (ver ponto 2.1)                         |
| _Cold starts_ (primeiro pedido lento)        | Histórico do cron-job.org (duração) e o primeiro pedido | Fora da janela, ou mais de ~1 min                                        |
| Comandos Redis                               | Consola da Upstash (anotar o valor diário)              | > 70 % de 500 mil no mês (extrapolar a partir dos dias medidos)          |
| CU-horas e horas de _compute_                | Consola da Neon                                         | Perto de 100 CU-h, ou _compute_ sempre activo (ponto 2.2)                |
| Horas do Render                              | Consola do Render                                       | Perto de 750 h                                                           |
| Rejeições `contains_link`/`contains_contact` | Logs (400 com esse `error`)                             | Muitas por utilizador/dia (ponto 3)                                      |
| Fila `pending_review` e tempo de resposta    | `/admin/posts` e registo de moderação                   | Fila a crescer; tempo de decisão acima do combinado                      |
| Backups                                      | Actions do repositório privado                          | Falta do artefacto do dia ou email de falha                              |

Registar cada revisão em `docs/registos/` com os números, sem identificadores de pessoas.

## 2. Pontos de revisão da lógica

1. **Limites por IP e redes móveis partilhadas.** Muitas operadoras móveis (em Moçambique inclusive) põem muitos
   clientes atrás do mesmo IP público. Limites por IP — registo 5/hora, _login_ 30 por 15 min — podem bloquear
   pessoas legítimas num evento ou numa igreja com a mesma rede. Medir os 429 por rota; se afectarem utilizadores
   reais, subir o limite por IP e manter os limites por conta (que são os que travam o ataque dirigido).
2. **_Worker_ do _outbox_ e a Neon.** O _polling_ de 5 s mantém o _compute_ da Neon acordado (R2) e gasta
   CU-horas mesmo sem tráfego. Ler as CU-horas às 48 h; se o _compute_ nunca adormece, implementar _backoff_
   quando a fila está vazia (por exemplo 5 s → 60 s e voltar a 5 s quando há eventos).
3. **Reutilização do refresh e redes instáveis.** A tolerância é de 10 s (`REFRESH_REUSE_GRACE_S`). Num PWA com rede
   móvel a falhar, um _refresh_ que a resposta não chegou a entregar e é repetido depois de 10 s revoga a família e
   desliga a pessoa. Ver `token_reuse` reais (sem o _smoke_): se houver, considerar aumentar a tolerância (máximo 60 s).
4. **`/sync` offline e o limite de 60 por hora.** Quem volta de um período offline pode enviar muitas operações
   (lotes de até 20). Verificar se há 429 em `/sync` e se as operações rejeitadas por limite ficam na fila do cliente
   para nova tentativa em vez de se perderem.
5. **Falsos positivos do filtro de conteúdo.** Há duas fontes: (a) `caps`/`mixed_script`/`repetition` mandam a
   partilha para `pending_review`; (b) o detector de domínios vê «palavra.sigla» como ligação quando falta o espaço
   depois do ponto e a sigla coincide com uma terminação da lista (por exemplo `de`, `it`, `me`, `to`, `in`, `co`).
   A mensagem já avisa disso. Ao fim de 7 dias, contar rejeições e _flags_ por tipo; se houver muitas rejeições por
   falta de espaço, ajustar a deteção (exigir que o que vem depois seja a terminação do domínio e não continue em
   palavra) com testes.
6. **Moderação com um só admin.** Uma única pessoa decide a fila. Se estiver indisponível, as partilhas ficam em
   revisão. Definir um tempo-alvo e quem substitui; admins adicionais ficam para depois do TOTP (adiado).
7. **Recuperação por perguntas.** O efeito é adiado (`RECOVERY_QUESTIONS_DELAY_HOURS`) e é cancelado se a pessoa
   iniciar sessão com a palavra-passe actual. Confirmar com 1 ou 2 pessoas reais que percebem a mensagem e o prazo.
8. **Purga de contas.** A primeira purga real (contas `smoke-*`, a partir de 2026-12-28) valida o _job_ de
   manutenção: confirmar que as linhas e os dados dependentes desaparecem e que os logs não mostram erros.
9. **`/health/deep` não verifica o esquema.** Um `DATABASE_URL` para a _branch_ errada dá `SELECT 1` verde e
   erros `42P01` em tudo o resto (já aconteceu). Manter a verificação com o _smoke_ depois de cada mudança de
   variáveis; reconsiderar um _check_ de esquema barato se voltar a acontecer.
10. **Concentração de risco no plano gratuito.** Render a dormir, Neon e Upstash com quotas pequenas: o gatilho de
    subida (R1 a R3) e quem o decide devem estar escritos antes de a comunidade crescer.

## 3. Ligações nas partilhas

**Hoje.** O filtro **recusa** qualquer ligação (esquema, `www`, domínio com uma lista de terminações, ofuscações
com «dot»/«ponto» e variantes Unicode) e contactos (email, telefone, IP). É a decisão mais segura para um MVP: sem
ligações não há _phishing_, _spam_ nem encurtadores, e a moderação é leve.

**Custo para a experiência.** Em estudo bíblico, mencionar um vídeo, um plano de leitura ou um site de texto
bíblico é natural. A recusa total empurra as pessoas para escrever a referência ou o nome do recurso, ou para
reescrever o texto até passar. Convém não perder a ideia boa por causa do filtro.

**Opções**

| Opção                                | O que muda                                                                                                                                                                                                                                       | Risco e custo                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| A. Manter a recusa (estado actual)   | Nada; melhorar só a mensagem («escreve a referência, por exemplo João 3:16, ou o nome do recurso»)                                                                                                                                               | Zero risco novo; experiência limitada                                                           |
| B. Lista permitida de domínios       | Aceitar só ligações `https` a uma lista curta (texto bíblico, plataforma de vídeo, etc.), com _parsing_ de URL real (sem credenciais, _host_ exacto, sem IDN/_punycode_) e mostrar como **texto não clicável** com botão «copiar» ou interstício | Código e testes novos; a lista tem de ser mantida; domínios legítimos podem alojar conteúdo mau |
| C. Qualquer ligação, em revisão      | Partilhas com ligação vão para `pending_review`                                                                                                                                                                                                  | Carga de moderação com um só admin; atraso para quem partilha                                   |
| D. Referências bíblicas como ligação | O cliente transforma «João 3:16» num atalho interno ou para um texto fixo, sem URL do utilizador                                                                                                                                                 | Ajuda o caso de uso central sem abrir a porta a URLs; precisa de um _parser_ de referências     |

**Recomendação.** Arrancar com **A** (com a mensagem melhorada) e decidir com dados às 7 dias: contar rejeições
`contains_link` e quantas pessoas voltam a tentar. Se houver procura real, avançar para **D** (maior ganho por menos
risco) e só depois **B**, com lista pequena e _parsing_ estrito. Qualquer mudança passa por revisão de segurança e
testes (incluindo as ofuscações atuais, que devem continuar rejeitadas fora da lista).
