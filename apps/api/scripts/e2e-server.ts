import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { exportJWK, generateKeyPair } from "jose";

// O Playwright arranca uma API própria. Nunca reutilizar a API nem o .env de dev.
const databaseUrl =
  "postgres://comunidade_e2e:comunidade_e2e@127.0.0.1:5433/comunidade_e2e";
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: fileURLToPath(
    new URL("../test/test.env", import.meta.url),
  ),
  // Manter os workers activos como na API de desenvolvimento.
  NODE_ENV: "development",
  DATABASE_URL: databaseUrl,
  REDIS_URL: "redis://127.0.0.1:6382",
  HOST: "127.0.0.1",
  PORT: "3001",
  APP_VERSION: "e2e-local",
  RECOVERY_LOOKUP_SECRET: "e2".repeat(32), // apenas no ambiente E2E isolado
  CORS_ORIGIN:
    "http://localhost:5174,http://localhost:4173,http://127.0.0.1:4175",
  EDGE_MODE: "none",
  TRUST_PROXY: "false",
});
delete process.env.DOTENV_CONFIG_OVERRIDE;
delete process.env.JWT_PUBLIC_JWK_PREVIOUS;

const { privateKey, publicKey } = await generateKeyPair("EdDSA", {
  crv: "Ed25519",
  extractable: true,
});
process.env.JWT_PRIVATE_JWK = JSON.stringify({
  ...(await exportJWK(privateKey)),
  alg: "EdDSA",
});
process.env.JWT_PUBLIC_JWK = JSON.stringify({
  ...(await exportJWK(publicKey)),
  alg: "EdDSA",
});

// Importações dinâmicas depois de fixar o ambiente: dotenv não lê o .env de dev.
const { runMigrations } = await import("../src/db/migrate.js");
await runMigrations(databaseUrl);

// O seed existente valida o JSON e invalida a cache dos ensinamentos.
const seed = spawnSync(
  process.execPath,
  ["--import", "tsx", "src/db/seed.ts"],
  {
    stdio: "inherit",
    env: process.env,
  },
);
if (seed.error || seed.status !== 0) {
  throw new Error("Seed E2E falhou. Verifica pnpm docker:test:up.");
}

await import("../src/index.js");
