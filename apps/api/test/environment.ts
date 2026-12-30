import { fileURLToPath } from "node:url";

// Valores fixos para que um .env ou DATABASE_URL de dev nunca seja usado por TRUNCATE.
export const TEST_DATABASE_URL =
  "postgres://comunidade:comunidade_test@127.0.0.1:5431/comunidade_test";
export const TEST_REDIS_URL = "redis://127.0.0.1:6381";

export function configureTestEnvironment(): void {
  // Os módulos de produção importam dotenv/config. Redireccionar antes de os importar.
  process.env.DOTENV_CONFIG_PATH = fileURLToPath(
    new URL("./test.env", import.meta.url),
  );
  delete process.env.DOTENV_CONFIG_OVERRIDE;
  process.env.NODE_ENV = "test";
  process.env.RECOVERY_LOOKUP_SECRET = "ab".repeat(32); // apenas no ambiente TEST
  process.env.EDGE_MODE = "none";
  process.env.TRUST_PROXY = "false";
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.REDIS_URL = TEST_REDIS_URL;
  delete process.env.JWT_PRIVATE_JWK;
  delete process.env.JWT_PUBLIC_JWK;
  delete process.env.JWT_PUBLIC_JWK_PREVIOUS;
}

export function assertTestDatabase(): void {
  if (process.env.DATABASE_URL !== TEST_DATABASE_URL) {
    throw new Error("Base de dados de testes inválida; operação recusada.");
  }
}
