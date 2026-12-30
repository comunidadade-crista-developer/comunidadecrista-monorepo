# Identidade linguística e comunicação

## Objectivo

Manter uma voz clara, acolhedora e coerente em toda a Comunidade Cristã. A aplicação dirige-se a cristãos de língua portuguesa e deve comunicar com respeito, simplicidade e sobriedade, sem presumir que todos os utilizadores dominam termos técnicos ou têm a mesma experiência digital.

## Variante e grafia

- Usar português de Moçambique, mantendo a grafia tradicional já adoptada na interface: `projecto`, `acção`, `actual`, `correctamente`, `utilizador`, `ligação` e `palavra-passe`.
- Não misturar, na mesma interface, formas como `projecto/projeto`, `acção/ação` ou `actual/atual`.
- Preferir construções directas e naturais. Evitar traduções literais, jargão desnecessário e frases excessivamente formais.
- Manter os acentos, a pontuação e a concordância. Rever com atenção perguntas iniciadas por «Por que motivo…?» e instruções no imperativo.
- Usar `email` de forma consistente; quando se referir ao dado de contacto, preferir `endereço de email`.

## Vocabulário do produto

| Conceito                                                | Forma preferida            | Orientação                                                                                |
| ------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------- |
| Conteúdo criado por um membro                           | **partilha**               | Termo habitual na experiência da comunidade e no Perfil.                                  |
| Registo de conteúdo no sistema ou contexto de moderação | **publicação**             | Usar em filas, estados e decisões administrativas quando a precisão operacional o exigir. |
| Acção de comunicar uma violação                         | **denúncia**               | Não confundir com uma reclamação dirigida ao suporte.                                     |
| Revisão de conteúdo                                     | **moderação**              | Usar para o processo e para a equipa responsável.                                         |
| Credencial secreta                                      | **palavra-passe**          | Nunca substituir por «password».                                                          |
| Credencial de recuperação                               | **código de recuperação**  | Não chamar apenas «código» quando isso puder gerar ambiguidade.                           |
| Estado sem rede                                         | **sem ligação à Internet** | Reservar `offline` para nomes técnicos internos.                                          |
| Trabalho ainda não enviado                              | **operação por enviar**    | Explicar o que falta acontecer, sem expor estados internos ou códigos.                    |
| Entrada na conta                                        | **iniciar sessão**         | Usar «página de início de sessão», não «página de entrada».                               |
| Conta                                                   | **conta**                  | Distinguir recuperação da conta, alteração de nome e apagamento da conta.                 |

Os termos internos de código, API, eventos e estados não precisam de ser traduzidos. Não devem, porém, aparecer directamente em mensagens destinadas ao utilizador.

## Voz e microtexto

- **Acolhedora:** falar directamente com a pessoa, usando «tu», sem infantilizar nem presumir intimidade.
- **Clara:** começar pela informação principal; indicar o que aconteceu e, quando útil, o próximo passo.
- **Honesta:** não afirmar que uma operação foi concluída quando apenas ficou guardada localmente ou aguarda confirmação do servidor.
- **Calma:** evitar alarmismo, culpa, exclamações repetidas e linguagem punitiva.
- **Cristã e inclusiva:** manter o contexto de fé com respeito; não acrescentar interpretações teológicas às mensagens operacionais nem alterar o sentido dos ensinamentos.
- **Concisa:** preferir uma instrução por frase e explicar termos técnicos apenas quando forem indispensáveis.

### Padrões recomendados

- Sucesso confirmado: «A partilha foi publicada.»
- Guardado localmente: «A partilha ficou guardada neste dispositivo e será enviada quando houver ligação à Internet.»
- Resultado incerto: «Não foi possível confirmar o resultado. Consulta o estado antes de repetir a acção.»
- Falha recuperável: «Não foi possível concluir a acção. Verifica a ligação e tenta novamente.»
- Confirmação destrutiva: indicar claramente o que será apagado e se a acção pode ser revertida.
- Validação: dizer qual o campo a rever e como corrigir, sem revelar detalhes internos.

## Acessibilidade da comunicação

- Cada campo deve ter um nome acessível persistente; não depender apenas do placeholder.
- Associar mensagens de erro ao campo correspondente e identificar o campo inválido com `aria-invalid`.
- Usar `role="alert"` para erros que exigem atenção imediata e `role="status"` para estados e confirmações não intrusivos.
- Os estados anunciados a leitores de ecrã devem ser compreensíveis sem depender apenas de cor, ícone ou tooltip.
- Não expor códigos internos, stack traces, identificadores de operação ou mensagens técnicas brutas.
- Em contagens, escrever o substantivo e respeitar singular/plural: «1 operação por enviar», «2 operações por enviar».
- Os controlos e ligações devem ter nomes que expliquem a acção; evitar rótulos isolados como «Aqui» ou «OK» quando o contexto não for suficiente.

## Limites editoriais

Esta norma orienta a interface e a documentação de produto. Não autoriza alterar regras de negócio, contratos da API, requisitos de segurança, prazos, direitos, compromissos legais ou conteúdo teológico. Qualquer alteração de significado nos Termos, na Política de Privacidade ou nas regras da comunidade exige revisão específica do responsável pelo projecto antes da publicação.

## Revisão contínua

Ao introduzir ou alterar texto visível:

1. confirmar o termo no vocabulário acima;
2. verificar singular/plural, acentuação e variante linguística;
3. confirmar que a mensagem descreve o estado real da operação;
4. verificar a associação a campos e anúncios para tecnologias de apoio;
5. procurar mensagens equivalentes noutras páginas para evitar duplicação inconsistente;
6. actualizar testes que validem texto visível, sem remover a cobertura funcional.
