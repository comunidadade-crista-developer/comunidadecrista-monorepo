import { Redis } from "ioredis";
import { describe, expect, it } from "vitest";
import { createRateLimiters } from "../../src/auth/rate-limit.js";
import { loadEnv, type Env } from "../../src/env.js";

// Sem Redis → limitadores em memória (isolados por instância), sem depender de infraestrutura.
const make = (overrides: Partial<Env> = {}) =>
  createRateLimiters(
    null,
    loadEnv({ NODE_ENV: "test", LOG_LEVEL: "fatal", ...overrides }),
  );

describe("rate limit — login", () => {
  it("IP+utilizador: bloqueia ao exceder, com retryAfter; outro utilizador não é afectado", async () => {
    const rl = make({ RATE_LIMIT_LOGIN_MAX: 2 });
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
    const blocked = await rl.checkLogin("1.1.1.1", "ana");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect((await rl.checkLogin("1.1.1.1", "rui")).allowed).toBe(true);
  });

  it("conta: o limite aplica-se mesmo mudando de IP", async () => {
    const rl = make({ RATE_LIMIT_LOGIN_ACCOUNT_MAX: 3 });
    for (const ip of ["1.1.1.1", "2.2.2.2", "3.3.3.3"]) {
      expect((await rl.checkLogin(ip, "alvo")).allowed).toBe(true);
    }
    expect((await rl.checkLogin("4.4.4.4", "alvo")).allowed).toBe(false);
  });

  it("conta: maiúsculas/minúsculas contam como o mesmo utilizador", async () => {
    const rl = make({ RATE_LIMIT_LOGIN_ACCOUNT_MAX: 2 });
    expect((await rl.checkLogin("1.1.1.1", "Alvo")).allowed).toBe(true);
    expect((await rl.checkLogin("2.2.2.2", "ALVO")).allowed).toBe(true);
    expect((await rl.checkLogin("3.3.3.3", "alvo")).allowed).toBe(false);
  });

  it("IP: o limite aplica-se mesmo mudando de utilizador (password spraying)", async () => {
    const rl = make({ RATE_LIMIT_LOGIN_IP_MAX: 3 });
    for (const u of ["u1", "u2", "u3"]) {
      expect((await rl.checkLogin("9.9.9.9", u)).allowed).toBe(true);
    }
    expect((await rl.checkLogin("9.9.9.9", "u4")).allowed).toBe(false);
    expect((await rl.checkLogin("8.8.8.8", "u4")).allowed).toBe(true);
  });

  it("loginSucceeded repõe IP+utilizador e devolve o ponto da conta", async () => {
    const rl = make({
      RATE_LIMIT_LOGIN_MAX: 2,
      RATE_LIMIT_LOGIN_ACCOUNT_MAX: 2,
    });
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
    await rl.loginSucceeded("1.1.1.1", "ana");
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
    expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(false);
  });
});

describe("rate limit — recuperação", () => {
  it("perguntas: limite por conta mesmo mudando de IP; o balde do código é separado", async () => {
    const rl = make({ RATE_LIMIT_RECOVER_ACCOUNT_QUESTIONS_MAX: 2 });
    expect(
      (await rl.checkRecover("1.1.1.1", "alvo", "questions")).allowed,
    ).toBe(true);
    expect(
      (await rl.checkRecover("2.2.2.2", "alvo", "questions")).allowed,
    ).toBe(true);
    expect(
      (await rl.checkRecover("3.3.3.3", "alvo", "questions")).allowed,
    ).toBe(false);
    expect((await rl.checkRecover("3.3.3.3", "alvo", "code")).allowed).toBe(
      true,
    );
  });

  it("recoverSucceeded devolve o ponto da conta", async () => {
    const rl = make({ RATE_LIMIT_RECOVER_ACCOUNT_QUESTIONS_MAX: 1 });
    expect((await rl.checkRecover("1.1.1.1", "ana", "questions")).allowed).toBe(
      true,
    );
    await rl.recoverSucceeded("1.1.1.1", "ana", "questions");
    expect((await rl.checkRecover("1.1.1.1", "ana", "questions")).allowed).toBe(
      true,
    );
  });

  it("IP: limite global de tentativas de recuperação", async () => {
    const rl = make({ RATE_LIMIT_RECOVER_IP_MAX: 2 });
    expect((await rl.checkRecover("1.1.1.1", "a", "code")).allowed).toBe(true);
    expect((await rl.checkRecover("1.1.1.1", "b", "code")).allowed).toBe(true);
    expect((await rl.checkRecover("1.1.1.1", "c", "code")).allowed).toBe(false);
  });
});

describe("rate limit — registo", () => {
  it("bloqueia ao exceder", async () => {
    const rl = make({ RATE_LIMIT_REGISTER_MAX: 1 });
    expect((await rl.checkRegister("1.1.1.1")).allowed).toBe(true);
    expect((await rl.checkRegister("1.1.1.1")).allowed).toBe(false);
  });
});

describe("rate limit — gospel cards (leitura pública)", () => {
  it("bloqueia por IP ao exceder, com retryAfter; outro IP não é afectado", async () => {
    const rl = make({ RATE_LIMIT_CARDS_MAX: 2 });
    expect((await rl.checkCardsPublic("1.1.1.1")).allowed).toBe(true);
    expect((await rl.checkCardsPublic("1.1.1.1")).allowed).toBe(true);
    const blocked = await rl.checkCardsPublic("1.1.1.1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect((await rl.checkCardsPublic("2.2.2.2")).allowed).toBe(true);
  });
});

describe("rate limit — feed de partilhas", () => {
  it("autenticado: balde por utilizador (IP partilhado não se afecta)", async () => {
    const rl = make({ RATE_LIMIT_FEED_MAX: 1 });
    expect((await rl.checkReadFeed("1.1.1.1", "user-a")).allowed).toBe(true);
    expect((await rl.checkReadFeed("1.1.1.1", "user-a")).allowed).toBe(false);
    // Outro utilizador no mesmo IP (CGNAT) tem o seu próprio balde.
    expect((await rl.checkReadFeed("1.1.1.1", "user-b")).allowed).toBe(true);
  });

  it("anónimo: balde por IP, separado do dos utilizadores", async () => {
    const rl = make({ RATE_LIMIT_FEED_MAX: 1 });
    expect((await rl.checkReadFeed("1.1.1.1")).allowed).toBe(true);
    const blocked = await rl.checkReadFeed("1.1.1.1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect((await rl.checkReadFeed("1.1.1.1", "user-a")).allowed).toBe(true);
    expect((await rl.checkReadFeed("2.2.2.2")).allowed).toBe(true);
  });
});

describe("rate limit — escritas por utilizador", () => {
  const cases = [
    ["checkPostsCreate", "RATE_LIMIT_POSTS_CREATE_MAX"],
    ["checkPostsDelete", "RATE_LIMIT_POSTS_DELETE_MAX"],
    ["checkLikes", "RATE_LIMIT_LIKES_MAX"],
    ["checkReports", "RATE_LIMIT_REPORTS_MAX"],
    ["checkSyncBatch", "RATE_LIMIT_SYNC_MAX"],
    ["checkAdminRead", "RATE_LIMIT_ADMIN_READ_MAX"],
    ["checkAdminWrite", "RATE_LIMIT_ADMIN_WRITE_MAX"],
  ] as const;

  it.each(cases)(
    "%s bloqueia ao exceder e isola utilizadores",
    async (method, envKey) => {
      const rl = make({ [envKey]: 2 } as Partial<Env>);
      expect((await rl[method]("user-a")).allowed).toBe(true);
      expect((await rl[method]("user-a")).allowed).toBe(true);
      const blocked = await rl[method]("user-a");
      expect(blocked.allowed).toBe(false);
      expect(blocked.retryAfter).toBeGreaterThan(0);
      expect((await rl[method]("user-b")).allowed).toBe(true);
    },
  );

  it("os tipos de operação têm baldes independentes", async () => {
    const rl = make({ RATE_LIMIT_REPORTS_MAX: 1 });
    expect((await rl.checkReports("user-a")).allowed).toBe(true);
    expect((await rl.checkReports("user-a")).allowed).toBe(false);
    expect((await rl.checkLikes("user-a")).allowed).toBe(true);
    expect((await rl.checkPostsCreate("user-a")).allowed).toBe(true);
  });
});

describe("rate limit — Redis indisponível", () => {
  it("continua a limitar em memória (não falha em aberto)", async () => {
    // Porta 1: ligação recusada. Sem fila offline, cada comando falha de imediato.
    const redis = new Redis({
      host: "127.0.0.1",
      port: 1,
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    redis.on("error", () => {});
    try {
      const rl = createRateLimiters(
        redis,
        loadEnv({
          NODE_ENV: "test",
          LOG_LEVEL: "fatal",
          RATE_LIMIT_LOGIN_MAX: 2,
        }),
      );
      expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
      expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(true);
      expect((await rl.checkLogin("1.1.1.1", "ana")).allowed).toBe(false);
    } finally {
      redis.disconnect();
    }
  });
});

it("E12.A.1c: Redis indisponível mantém o limite IP partilhado da pesquisa por código", async () => {
  const redis = new Redis({
    host: "127.0.0.1",
    port: 1,
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });
  redis.on("error", () => {});
  try {
    const rl = createRateLimiters(
      redis,
      loadEnv({ NODE_ENV: "test", RATE_LIMIT_RECOVER_IP_MAX: 2 }),
    );
    expect(
      (await rl.checkRecover("1.1.1.1", ":lookup:primeiro", "code")).allowed,
    ).toBe(true);
    expect(
      (await rl.checkRecover("1.1.1.1", ":lookup:segundo", "code")).allowed,
    ).toBe(true);
    expect((await rl.checkRecover("1.1.1.1", "nome", "code")).allowed).toBe(
      false,
    );
    expect(
      (await rl.checkRecover("2.2.2.2", ":lookup:terceiro", "code")).allowed,
    ).toBe(true);
  } finally {
    redis.disconnect();
  }
});

it("E12.A.1c: o mesmo índice tem limite por código mesmo mudando de IP", async () => {
  const rl = make({ RATE_LIMIT_RECOVER_ACCOUNT_CODE_MAX: 2 });
  expect(
    (await rl.checkRecover("1.1.1.1", ":lookup:indice", "code")).allowed,
  ).toBe(true);
  expect(
    (await rl.checkRecover("2.2.2.2", ":lookup:indice", "code")).allowed,
  ).toBe(true);
  expect(
    (await rl.checkRecover("3.3.3.3", ":lookup:indice", "code")).allowed,
  ).toBe(false);
  expect(
    (await rl.checkRecover("3.3.3.3", ":lookup:outro", "code")).allowed,
  ).toBe(true);
});
