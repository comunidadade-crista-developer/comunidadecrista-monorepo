/**
 * Normalização de texto introduzido pelo utilizador antes de o validar/enviar.
 * Não altera maiúsculas/minúsculas: a API compara nomes sem distinguir
 * maiúsculas e o nome é mostrado tal como foi guardado.
 */

/** Aparar e transformar espaços em hífen, como no registo («Maria Silva» → «Maria-Silva»). */
export function normalizeUsernameInput(value: string): string {
  return value.trim().replace(/\s+/g, "-");
}

/**
 * Remover espaços (inclui quebras de linha coladas). A API aceita o código com ou sem
 * hífenes e em qualquer caixa, mas o esquema limita a 30 caracteres.
 */
export function cleanRecoveryCodeInput(value: string): string {
  return value.replace(/\s+/g, "");
}
