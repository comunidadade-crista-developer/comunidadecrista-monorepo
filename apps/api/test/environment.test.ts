import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertTestDatabase,
  TEST_DATABASE_URL,
  TEST_REDIS_URL,
} from "./environment.js";

// Não abrem ligações: verificam a configuração antes dos testes destrutivos.
describe("isolamento do ambiente de testes", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("o setup selecciona PostgreSQL e Redis exclusivos de teste", () => {
    expect(process.env.DATABASE_URL).toBe(TEST_DATABASE_URL);
    expect(process.env.REDIS_URL).toBe(TEST_REDIS_URL);
    expect(() => assertTestDatabase()).not.toThrow();
  });

  it("recusa a base de desenvolvimento antes de TRUNCATE", () => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgres://comunidade:comunidade_dev@127.0.0.1:5430/comunidade_dev",
    );
    expect(() => assertTestDatabase()).toThrow("operação recusada");
  });
});
