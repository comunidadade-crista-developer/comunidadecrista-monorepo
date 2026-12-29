import { eq, sql } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createJwtService } from "../../src/auth/jwt.js";
import { recoveryLookup } from "../../src/auth/recovery.js";
import { users } from "../../src/db/schema.js";
import { loadEnv } from "../../src/env.js";
import { buildServer } from "../../src/server.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import { makeUserWithPassword } from "../helpers/factories.js";

const env = loadEnv({
  NODE_ENV: "test",
  LOG_LEVEL: "fatal",
  APP_VERSION: "test",
});

type App = Awaited<ReturnType<typeof buildServer>>;
type Answers = { q1: string; q2: string; q3: string };

async function verifyCode(
  app: App,
  username: string,
  code: string,
): Promise<string> {
  const v = await request(app.server)
    .post("/auth/recover/verify")
    .send({ mode: "code", username, code });
  expect(v.status).toBe(200);
  return v.body.recoverySession as string;
}

async function verifyQuestions(
  app: App,
  username: string,
  a: Answers,
): Promise<string> {
  const v = await request(app.server).post("/auth/recover/verify").send({
    mode: "questions",
    username,
    answer1: a.q1,
    answer2: a.q2,
    answer3: a.q3,
  });
  expect(v.status).toBe(200);
  return v.body.recoverySession as string;
}

function reset(app: App, recoverySession: string, newPassword: string) {
  return request(app.server).post("/auth/recover/reset").send({
    recoverySession,
    newPassword,
    newPasswordConfirmation: newPassword,
  });
}

function login(app: App, username: string, password: string) {
  return request(app.server).post("/auth/login").send({ username, password });
}

function me(app: App, accessToken: string) {
  return request(app.server)
    .get("/auth/me")
    .set("Authorization", `Bearer ${accessToken}`);
}

async function makePendingDue(userId: string): Promise<void> {
  const db = await getTestDb();
  await db.execute(
    sql`UPDATE pending_password_resets SET effective_at = now() - interval '1 minute' WHERE user_id = ${userId}`,
  );
}

describe("recover flow", () => {
  let app: Awaited<ReturnType<typeof buildServer>>;
  beforeAll(async () => {
    await getTestDb();
    app = await buildServer({ env });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });
  beforeEach(async () => {
    await truncateAll();
  });

  it("recover via código: verify → reset → login com nova password", async () => {
    const { user, recoveryCode } = await makeUserWithPassword({
      username: "recover1",
    });

    const v = await request(app.server).post("/auth/recover/verify").send({
      mode: "code",
      username: "recover1",
      code: recoveryCode,
    });
    expect(v.status).toBe(200);
    expect(v.body.recoverySession).toBeTruthy();

    const r = await request(app.server).post("/auth/recover/reset").send({
      recoverySession: v.body.recoverySession,
      newPassword: "novasenha99",
      newPasswordConfirmation: "novasenha99",
    });
    expect(r.status).toBe(200);
    expect(r.body.recoveryCode).toMatch(/^[A-Z2-7-]+$/);
    expect(r.body.recoveryCode).not.toBe(recoveryCode); // novo código

    // login com nova password
    const l = await request(app.server)
      .post("/auth/login")
      .send({ username: "recover1", password: "novasenha99" });
    expect(l.status).toBe(200);
    expect(l.body.user.id).toBe(user.id);
  });

  it("recover via perguntas: verify → reset", async () => {
    const { answers } = await makeUserWithPassword({ username: "recover2" });
    const v = await request(app.server).post("/auth/recover/verify").send({
      mode: "questions",
      username: "recover2",
      answer1: answers.q1,
      answer2: answers.q2,
      answer3: answers.q3,
    });
    expect(v.status).toBe(200);
    expect(v.body.recoverySession).toBeTruthy();
  });

  it("respostas normalizadas (case + espaços)", async () => {
    const { answers } = await makeUserWithPassword({ username: "recover3" });
    const v = await request(app.server)
      .post("/auth/recover/verify")
      .send({
        mode: "questions",
        username: "recover3",
        answer1: `  ${answers.q1.toUpperCase()}  `,
        answer2: answers.q2,
        answer3: `  ${answers.q3.toLowerCase()}  `,
      });
    expect(v.status).toBe(200);
  });

  it("código errado → 401", async () => {
    await makeUserWithPassword({ username: "recover4" });
    const v = await request(app.server).post("/auth/recover/verify").send({
      mode: "code",
      username: "recover4",
      code: "AAAA-BBBB-CCCC-DDDD",
    });
    expect(v.status).toBe(401);
    expect(v.body.error).toBe("invalid_recovery");
  });

  it("após reset, código antigo não funciona mais", async () => {
    const { recoveryCode } = await makeUserWithPassword({
      username: "recover5",
    });
    const v = await request(app.server).post("/auth/recover/verify").send({
      mode: "code",
      username: "recover5",
      code: recoveryCode,
    });
    await request(app.server).post("/auth/recover/reset").send({
      recoverySession: v.body.recoverySession,
      newPassword: "novasenha77",
      newPasswordConfirmation: "novasenha77",
    });
    const again = await request(app.server).post("/auth/recover/verify").send({
      mode: "code",
      username: "recover5",
      code: recoveryCode,
    });
    expect(again.status).toBe(401);
  });

  it("reset com sessão inválida → 401", async () => {
    const r = await request(app.server).post("/auth/recover/reset").send({
      recoverySession: "inventado",
      newPassword: "qualquer123",
      newPasswordConfirmation: "qualquer123",
    });
    expect(r.status).toBe(401);
  });
});

describe("recover flow — sessão de uso único e transacção", () => {
  let app: App;
  beforeAll(async () => {
    await getTestDb();
    app = await buildServer({ env });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });
  beforeEach(async () => {
    await truncateAll();
  });

  it("a sessão de recuperação só pode ser usada uma vez", async () => {
    const { recoveryCode } = await makeUserWithPassword({ username: "once1" });
    const session = await verifyCode(app, "once1", recoveryCode);

    const first = await reset(app, session, "primeira123");
    expect(first.status).toBe(200);
    const replay = await reset(app, session, "segunda456");
    expect(replay.status).toBe(401);
    expect(replay.body.error).toBe("invalid_recovery_session");

    expect((await login(app, "once1", "primeira123")).status).toBe(200);
    expect((await login(app, "once1", "segunda456")).status).toBe(401);
  });

  it("reset por código revoga as sessões existentes", async () => {
    const { plainPassword, recoveryCode } = await makeUserWithPassword({
      username: "revoke1",
    });
    const l = await login(app, "revoke1", plainPassword);
    const oldRefresh = l.body.refreshToken as string;
    expect((await me(app, l.body.accessToken)).status).toBe(200);

    const session = await verifyCode(app, "revoke1", recoveryCode);
    expect((await reset(app, session, "novasenha11")).status).toBe(200);
    expect((await me(app, l.body.accessToken)).status).toBe(401);

    const r = await request(app.server)
      .post("/auth/refresh")
      .send({ refreshToken: oldRefresh });
    expect(r.status).toBe(401);
  });

  it("reset por código devolve status completed", async () => {
    const { recoveryCode } = await makeUserWithPassword({
      username: "status1",
    });
    const session = await verifyCode(app, "status1", recoveryCode);
    const r = await reset(app, session, "novasenha22");
    expect(r.body.status).toBe("completed");
    expect(r.body.recoveryCode).toBeTruthy();
  });
});

describe("recover flow — perguntas de segurança com atraso", () => {
  let app: App;
  beforeAll(async () => {
    await getTestDb();
    app = await buildServer({ env });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });
  beforeEach(async () => {
    await truncateAll();
  });

  it("reset por perguntas fica pendente: sem código novo e sem mudar já a palavra-passe", async () => {
    const { answers } = await makeUserWithPassword({ username: "delay1" });
    const session = await verifyQuestions(app, "delay1", answers);

    const r = await reset(app, session, "novasenha33");
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("pending");
    expect(r.body.recoveryCode).toBeUndefined();
    const hours =
      (new Date(r.body.effectiveAt).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23);
    expect(hours).toBeLessThanOrEqual(24);
  });

  it("a sessão de perguntas também é de uso único", async () => {
    const { answers } = await makeUserWithPassword({ username: "delay2" });
    const session = await verifyQuestions(app, "delay2", answers);
    expect((await reset(app, session, "novasenha44")).status).toBe(200);
    expect((await reset(app, session, "outrasenha55")).status).toBe(401);
  });

  it("antes do prazo a nova palavra-passe não entra (recovery_pending)", async () => {
    const { answers } = await makeUserWithPassword({ username: "delay3" });
    const session = await verifyQuestions(app, "delay3", answers);
    await reset(app, session, "novasenha66");

    const l = await login(app, "delay3", "novasenha66");
    expect(l.status).toBe(401);
    expect(l.body.error).toBe("recovery_pending");
    expect(l.body.effectiveAt).toBeTruthy();
  });

  it("login com a palavra-passe actual cancela o pedido e avisa o dono", async () => {
    const { answers, plainPassword } = await makeUserWithPassword({
      username: "delay4",
    });
    const session = await verifyQuestions(app, "delay4", answers);
    await reset(app, session, "novasenha77");

    const owner = await login(app, "delay4", plainPassword);
    expect(owner.status).toBe(200);
    expect(owner.body.pendingRecoveryCancelled).toBe(true);

    // o pedido já não existe: a palavra-passe do pedido deixa de servir
    const attacker = await login(app, "delay4", "novasenha77");
    expect(attacker.status).toBe(401);
    expect(attacker.body.error).toBe("invalid_credentials");

    // e um login normal seguinte já não traz o aviso
    const again = await login(app, "delay4", plainPassword);
    expect(again.body.pendingRecoveryCancelled).toBeUndefined();
  });

  it("depois do prazo a nova palavra-passe é aplicada, com código novo e sessões revogadas", async () => {
    const { user, answers, plainPassword } = await makeUserWithPassword({
      username: "delay5",
    });
    const old = await login(app, "delay5", plainPassword);
    const oldRefresh = old.body.refreshToken as string;

    const session = await verifyQuestions(app, "delay5", answers);
    await reset(app, session, "novasenha88");
    await makePendingDue(user.id);

    const l = await login(app, "delay5", "novasenha88");
    expect(l.status).toBe(200);
    expect(l.body.recoveryCode).toMatch(/^[A-Z2-7-]+$/);
    expect(l.body.recoveryCodeWarning).toBeTruthy();
    // o access token anterior deixa de valer; o da sessão nova funciona
    expect((await me(app, old.body.accessToken)).status).toBe(401);
    expect((await me(app, l.body.accessToken)).status).toBe(200);

    // palavra-passe antiga deixou de funcionar; o refresh antigo foi revogado
    expect((await login(app, "delay5", plainPassword)).status).toBe(401);
    const r = await request(app.server)
      .post("/auth/refresh")
      .send({ refreshToken: oldRefresh });
    expect(r.status).toBe(401);

    // o código novo só é mostrado uma vez
    const next = await login(app, "delay5", "novasenha88");
    expect(next.status).toBe(200);
    expect(next.body.recoveryCode).toBeUndefined();
  });

  it("recuperação por código cancela um pedido pendente por perguntas", async () => {
    const { answers, recoveryCode } = await makeUserWithPassword({
      username: "delay6",
    });
    const qSession = await verifyQuestions(app, "delay6", answers);
    await reset(app, qSession, "daspergun99");

    const cSession = await verifyCode(app, "delay6", recoveryCode);
    expect((await reset(app, cSession, "docodigo123")).status).toBe(200);

    expect((await login(app, "delay6", "docodigo123")).status).toBe(200);
    const stale = await login(app, "delay6", "daspergun99");
    expect(stale.status).toBe(401);
    expect(stale.body.error).toBe("invalid_credentials");
  });
});

describe("E12.A.1c — recuperação sem nome de utilizador", () => {
  let app: App;
  beforeAll(async () => {
    await getTestDb();
    app = await buildServer({ env });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });
  beforeEach(async () => {
    await truncateAll();
  });

  const lookup = (server: App, code: string) =>
    request(server.server)
      .post("/auth/recover/verify")
      .send({ mode: "code", code });

  it("conta nova: recupera apenas com código, sem sessão normal nem segredo exposto", async () => {
    const r = await request(app.server).post("/auth/register").send({
      username: "identidade-nova",
      password: "Frase-de-teste-42",
      passwordConfirmation: "Frase-de-teste-42",
      securityQ1: "Azul",
      securityQ2: "7",
      securityQ3: "Igreja Central",
    });
    expect(r.status).toBe(201);
    const code = r.body.recoveryCode as string;
    const found = await lookup(app, code.toLowerCase().replaceAll("-", " "));
    expect(found.status).toBe(200);
    expect(found.body).toEqual({
      username: "identidade-nova",
      recoverySession: expect.any(String),
      expiresIn: 300,
    });
    expect(found.headers["cache-control"]).toBe("no-store");
    const [stored] = await (
      await getTestDb()
    )
      .select()
      .from(users)
      .where(eq(users.id, r.body.user.id));
    expect(stored!.recoveryLookup).toBe(
      recoveryLookup(code, env.RECOVERY_LOOKUP_SECRET),
    );
    expect(stored!.recoveryCodeHash).not.toBe(code);
    expect(stored!.recoveryLookup).not.toBe(code);
    const me = await request(app.server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${found.body.recoverySession}`);
    expect(me.status).toBe(401);
    expect(
      (await login(app, "identidade-nova", "Frase-de-teste-42")).status,
    ).toBe(200);
  });

  it("conta antiga: código não pesquisável até validação legítima com nome", async () => {
    const { user, recoveryCode } = await makeUserWithPassword({
      username: "legado",
    });
    expect(user.recoveryLookup).toBeNull();
    const questionsWithoutName = await request(app.server)
      .post("/auth/recover/verify")
      .send({
        mode: "questions",
        answer1: "Azul",
        answer2: "7",
        answer3: "Igreja Central",
      });
    expect(questionsWithoutName.status).toBe(400);
    const missing = await lookup(app, recoveryCode);
    expect(missing.status).toBe(401);
    expect(missing.body).toEqual({ error: "invalid_recovery" });
    const named = await request(app.server)
      .post("/auth/recover/verify")
      .send({ mode: "code", username: user.username, code: recoveryCode });
    expect(named.status).toBe(200);
    expect(named.body.username).toBeUndefined();
    expect((await lookup(app, recoveryCode)).body.username).toBe(user.username);
  });

  it("o índice não substitui a verificação Argon2 e contas apagadas não são reveladas", async () => {
    const { user, recoveryCode } = await makeUserWithPassword({
      username: "indice-privado",
    });
    await verifyCode(app, user.username, recoveryCode);
    const db = await getTestDb();
    const bad = "AAAA-BBBB-CCCC-DDDD";
    await db
      .update(users)
      .set({ recoveryLookup: recoveryLookup(bad, env.RECOVERY_LOOKUP_SECRET) })
      .where(eq(users.id, user.id));
    const mismatch = await lookup(app, bad);
    expect(mismatch.status).toBe(401);
    expect(mismatch.body).toEqual({ error: "invalid_recovery" });
    await db
      .update(users)
      .set({
        deletedAt: new Date(),
        recoveryLookup: recoveryLookup(
          recoveryCode,
          env.RECOVERY_LOOKUP_SECRET,
        ),
      })
      .where(eq(users.id, user.id));
    const deleted = await lookup(app, recoveryCode);
    expect(deleted.status).toBe(401);
    expect(deleted.body).toEqual(mismatch.body);
  });

  it("colisão conhecida de códigos legados bloqueia a pesquisa de ambas as contas até rotação", async () => {
    const a = await makeUserWithPassword({ username: "colisao-a" });
    const b = await makeUserWithPassword({ username: "colisao-b" });
    const db = await getTestDb();
    // Simular a situação excepcional de dois códigos legados iguais.
    await db
      .update(users)
      .set({ recoveryCodeHash: a.user.recoveryCodeHash })
      .where(eq(users.id, b.user.id));
    await verifyCode(app, a.user.username, a.recoveryCode);
    const beforeCollision = (await lookup(app, a.recoveryCode)).body
      .recoverySession as string;
    expect(beforeCollision).toBeTruthy();
    const session = await verifyCode(app, b.user.username, a.recoveryCode);
    expect((await lookup(app, a.recoveryCode)).status).toBe(401);
    const [blockedA] = await db
      .select()
      .from(users)
      .where(eq(users.id, a.user.id));
    const [blockedB] = await db
      .select()
      .from(users)
      .where(eq(users.id, b.user.id));
    expect(blockedA!.recoveryLookupBlocked).toBe(true);
    expect(blockedB!.recoveryLookupBlocked).toBe(true);
    expect(
      (await reset(app, beforeCollision, "Frase diferente de verao 46")).status,
    ).toBe(401);
    const rotated = await reset(app, session, "Frase diferente de inverno 46");
    expect(rotated.status).toBe(200);
    expect((await lookup(app, rotated.body.recoveryCode)).body.username).toBe(
      b.user.username,
    );
    expect((await lookup(app, a.recoveryCode)).status).toBe(401);
  });

  it("duas sessões distintas concorrentes: um único reset, código anterior inválido", async () => {
    const { user, recoveryCode, answers } = await makeUserWithPassword({
      username: "corrida-codigo",
    });
    const first = await verifyCode(app, user.username, recoveryCode);
    const second = (await lookup(app, recoveryCode)).body
      .recoverySession as string;
    expect(second).toBeTruthy();
    expect(first).not.toBe(second);
    const questions = await verifyQuestions(app, user.username, answers);
    const passwords = [
      "Horizonte de montanhas 88",
      "Jardim de estrelas 77",
    ] as const;
    const responses = await Promise.all([
      reset(app, first, passwords[0]),
      reset(app, second, passwords[1]),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
    const winning = responses.findIndex((r) => r.status === 200);
    expect((await lookup(app, recoveryCode)).status).toBe(401);
    expect(
      (await lookup(app, responses[winning]!.body.recoveryCode)).body.username,
    ).toBe(user.username);
    expect((await reset(app, questions, "Outra frase longa 42")).status).toBe(
      401,
    );
    expect((await login(app, user.username, passwords[winning]!)).status).toBe(
      200,
    );
    expect(
      (await login(app, user.username, passwords[1 - winning]!)).status,
    ).toBe(401);
  });

  it("aplicação de recuperação por perguntas roda o índice e invalida sessões anteriores", async () => {
    const { user, recoveryCode, answers } = await makeUserWithPassword({
      username: "perguntas-novo",
    });
    const stale = await verifyCode(app, user.username, recoveryCode);
    const delayed = await verifyQuestions(app, user.username, answers);
    expect((await reset(app, delayed, "Frase de primavera 87")).status).toBe(
      200,
    );
    await makePendingDue(user.id);
    const logged = await login(app, user.username, "Frase de primavera 87");
    expect(logged.status).toBe(200);
    expect((await lookup(app, recoveryCode)).status).toBe(401);
    expect((await lookup(app, logged.body.recoveryCode)).body.username).toBe(
      user.username,
    );
    expect((await reset(app, stale, "Frase de inverno 76")).status).toBe(401);
  });

  it("alteração autenticada da palavra-passe invalida sessões antigas sem invalidar o código", async () => {
    const { user, recoveryCode, plainPassword } = await makeUserWithPassword({
      username: "mudanca-geracao",
    });
    const stale = await verifyCode(app, user.username, recoveryCode);
    const logged = await login(app, user.username, plainPassword);
    expect(logged.status).toBe(200);
    const changed = await request(app.server)
      .patch("/users/me/password")
      .set("Authorization", `Bearer ${logged.body.accessToken}`)
      .send({
        currentPassword: plainPassword,
        newPassword: "Frase nova do horizonte 55",
        newPasswordConfirmation: "Frase nova do horizonte 55",
      });
    expect(changed.status).toBe(200);
    expect((await reset(app, stale, "Outra frase 44")).status).toBe(401);
    expect((await lookup(app, recoveryCode)).body.username).toBe(user.username);
  });

  it("JWT legado sem geração não pode redefinir a palavra-passe", async () => {
    const { user } = await makeUserWithPassword({ username: "sessao-legada" });
    const jwt = await createJwtService(env);
    const legacy = await jwt.signRecoverySession(user.id, "code");
    expect(
      (await reset(app, legacy, "Frase nova do horizonte 55")).status,
    ).toBe(401);
  });

  it("limite IP partilhado recusa códigos distintos e modo com nome, sem Redis", async () => {
    const limited = await buildServer({
      env: { ...env, REDIS_URL: undefined, RATE_LIMIT_RECOVER_IP_MAX: 2 },
    });
    try {
      await limited.ready();
      expect((await lookup(limited, "AAAA-BBBB-CCCC-DDDD")).status).toBe(401);
      expect((await lookup(limited, "BBBB-CCCC-DDDD-EEEE")).status).toBe(401);
      const third = await request(limited.server)
        .post("/auth/recover/verify")
        .send({
          mode: "code",
          username: "alguem",
          code: "CCCC-DDDD-EEEE-FFFF",
        });
      expect(third.status).toBe(429);
      expect(Number(third.headers["retry-after"])).toBeGreaterThan(0);
    } finally {
      await limited.close();
    }
  });

  it("troca de segredo exige nova indexação legítima, sem invalidar o código antigo", async () => {
    const { user, recoveryCode } = await makeUserWithPassword({
      username: "rotacao-indice",
    });
    await verifyCode(app, user.username, recoveryCode);
    expect((await lookup(app, recoveryCode)).status).toBe(200);
    const changedKey = await buildServer({
      env: { ...env, RECOVERY_LOOKUP_SECRET: "cd".repeat(32) },
    });
    try {
      await changedKey.ready();
      expect((await lookup(changedKey, recoveryCode)).status).toBe(401);
      expect(
        await verifyCode(changedKey, user.username, recoveryCode),
      ).toBeTruthy();
      expect((await lookup(changedKey, recoveryCode)).body.username).toBe(
        user.username,
      );
      expect((await lookup(app, recoveryCode)).status).toBe(401);
    } finally {
      await changedKey.close();
    }
  });

  it("sem segredo em desenvolvimento mantém recuperação com nome", async () => {
    const { user, recoveryCode } = await makeUserWithPassword({
      username: "sem-indice",
    });
    const disabled = await buildServer({
      env: { ...env, RECOVERY_LOOKUP_SECRET: undefined },
    });
    try {
      await disabled.ready();
      expect((await lookup(disabled, recoveryCode)).status).toBe(401);
      expect(
        await verifyCode(disabled, user.username, recoveryCode),
      ).toBeTruthy();
      expect((await lookup(disabled, recoveryCode)).status).toBe(401);
    } finally {
      await disabled.close();
    }
  });
});
