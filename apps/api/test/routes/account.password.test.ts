import { and, eq, isNull } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  pendingPasswordResets,
  refreshTokens,
  users,
} from "../../src/db/schema.js";
import { loadEnv } from "../../src/env.js";
import { refreshTokensRepo } from "../../src/repositories/users.js";
import { buildServer } from "../../src/server.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import { makeUserWithPassword } from "../helpers/factories.js";

const env = loadEnv({
  NODE_ENV: "test",
  LOG_LEVEL: "fatal",
  APP_VERSION: "test",
  REFRESH_REUSE_GRACE_S: 10,
});
const previousPassword = "Frase de outono com montanhas!";
const nextPassword = "Horizonte tranquilo da manha!";
const anotherPassword = "Jardim de estrelas ao anoitecer!";

describe("PATCH /users/me/password", () => {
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

  const login = (username: string, password: string) =>
    request(app.server).post("/auth/login").send({ username, password });
  const refresh = (refreshToken: string) =>
    request(app.server).post("/auth/refresh").send({ refreshToken });
  const body = (
    currentPassword = previousPassword,
    newPassword = nextPassword,
  ) => ({ currentPassword, newPassword, newPasswordConfirmation: newPassword });
  const change = (accessToken: string, data = body()) =>
    request(app.server)
      .patch("/users/me/password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send(data);
  async function activeTokens(userId: string) {
    return (await getTestDb())
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(
        and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
      );
  }

  it("altera o hash, cancela recuperação pendente, revoga todas as famílias e preserva a identidade", async () => {
    const { user, answers } = await makeUserWithPassword({
      username: "mudanca-segura",
      password: previousPassword,
    });
    const a = await login(user.username, previousPassword);
    const b = await login(user.username, previousPassword);
    expect([a.status, b.status]).toEqual([200, 200]);
    const rotated = await refresh(a.body.refreshToken);
    expect(rotated.status).toBe(200);
    const verified = await request(app.server)
      .post("/auth/recover/verify")
      .send({
        mode: "questions",
        username: user.username,
        answer1: answers.q1,
        answer2: answers.q2,
        answer3: answers.q3,
      });
    expect(verified.status).toBe(200);
    const reset = await request(app.server).post("/auth/recover/reset").send({
      recoverySession: verified.body.recoverySession,
      newPassword: anotherPassword,
      newPasswordConfirmation: anotherPassword,
    });
    expect(reset.status).toBe(200);
    expect(reset.body.status).toBe("pending");

    const me = (accessToken: string) =>
      request(app.server)
        .get("/auth/me")
        .set("Authorization", `Bearer ${accessToken}`);
    expect((await me(a.body.accessToken)).status).toBe(200);

    const changed = await change(b.body.accessToken);
    expect(changed.status).toBe(200);
    expect(changed.body).toEqual({ status: "changed" });
    // Os access tokens de todas as sessões deixam de valer de imediato.
    for (const token of [
      a.body.accessToken,
      rotated.body.accessToken,
      b.body.accessToken,
    ]) {
      expect((await me(token)).status).toBe(401);
    }
    expect(changed.headers["cache-control"]).toBe("no-store");
    expect(await activeTokens(user.id)).toHaveLength(0);
    const db = await getTestDb();
    expect(
      await db
        .select()
        .from(pendingPasswordResets)
        .where(eq(pendingPasswordResets.userId, user.id)),
    ).toHaveLength(0);
    const [after] = await db.select().from(users).where(eq(users.id, user.id));
    expect(after).toMatchObject({
      id: user.id,
      username: user.username,
      recoveryCodeHash: user.recoveryCodeHash,
      securityQ1Hash: user.securityQ1Hash,
      securityQ2Hash: user.securityQ2Hash,
      securityQ3Hash: user.securityQ3Hash,
      avatarSeed: user.avatarSeed,
    });
    expect(after!.passwordHash).not.toBe(user.passwordHash);
    for (const token of [
      a.body.refreshToken,
      rotated.body.refreshToken,
      b.body.refreshToken,
    ]) {
      expect((await refresh(token)).status).toBe(401);
    }
    expect((await login(user.username, previousPassword)).status).toBe(401);
    const fresh = await login(user.username, nextPassword);
    expect(fresh.status).toBe(200);
    expect(fresh.body.user.id).toBe(user.id);
    expect((await me(fresh.body.accessToken)).status).toBe(200);
    expect((await refresh(fresh.body.refreshToken)).status).toBe(200);
  });

  it("recusa falta de sessão, confirmação errada, política inválida e conta inactiva sem alterar a password", async () => {
    const { user } = await makeUserWithPassword({
      username: "politica-conta",
      password: previousPassword,
    });
    const session = await login(user.username, previousPassword);
    expect(session.status).toBe(200);
    const token = session.body.accessToken as string;
    expect(
      (await request(app.server).patch("/users/me/password").send(body()))
        .status,
    ).toBe(401);
    const wrong = await change(token, body("incorrecta"));
    expect(wrong.status).toBe(403);
    expect(wrong.body.error).toBe("invalid_credentials");
    for (const data of [
      body(previousPassword, "12345678"),
      body(previousPassword, "curta"),
      body(previousPassword, previousPassword),
      body(previousPassword, `Frase ${user.username} longa!`),
      { ...body(), newPasswordConfirmation: anotherPassword },
    ]) {
      expect((await change(token, data)).status).toBe(400);
    }
    expect(await activeTokens(user.id)).toHaveLength(1);
    const db = await getTestDb();
    await db
      .update(users)
      .set({ deletionRequestedAt: new Date() })
      .where(eq(users.id, user.id));
    const inactive = await change(token);
    expect(inactive.status).toBe(403);
    expect(inactive.body.error).toBe("account_inactive");
    const [after] = await db.select().from(users).where(eq(users.id, user.id));
    expect(after!.passwordHash).toBe(user.passwordHash);
  });

  it("refresh concorrente não deixa um token renovável; login com hash antigo não pode emitir sessão", async () => {
    const { user } = await makeUserWithPassword({
      username: "corrida-refresh",
      password: previousPassword,
    });
    const session = await login(user.username, previousPassword);
    expect(session.status).toBe(200);
    const [changed, rotated] = await Promise.all([
      change(session.body.accessToken),
      refresh(session.body.refreshToken),
    ]);
    expect(changed.status).toBe(200);
    expect([200, 401]).toContain(rotated.status);
    expect(await activeTokens(user.id)).toHaveLength(0);
    expect((await refresh(session.body.refreshToken)).status).toBe(401);
    if (rotated.status === 200)
      expect((await refresh(rotated.body.refreshToken)).status).toBe(401);
    // Simular deterministicamente um login que verificou a password ANTES da mudança.
    const issued = await refreshTokensRepo(await getTestDb()).createForLogin(
      {
        userId: user.id,
        tokenHash: "hash-de-login-atrasado",
        familyId: "11111111-1111-4111-8111-111111111111",
        expiresAt: new Date(Date.now() + 60_000),
      },
      user.passwordHash,
      true,
    );
    expect(issued).toBeNull();
    expect(await activeTokens(user.id)).toHaveLength(0);
  });

  it("duas alterações concorrentes com a mesma password actual só permitem um vencedor", async () => {
    const { user } = await makeUserWithPassword({
      username: "corrida-password",
      password: previousPassword,
    });
    const session = await login(user.username, previousPassword);
    expect(session.status).toBe(200);
    const responses = await Promise.all([
      change(session.body.accessToken, body(previousPassword, nextPassword)),
      change(session.body.accessToken, body(previousPassword, anotherPassword)),
    ]);
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    // 401 quando o segundo pedido só é autenticado depois de a época ter mudado.
    expect([401, 403, 409]).toContain(
      responses.find((r) => r.status !== 200)!.status,
    );
    expect(await activeTokens(user.id)).toHaveLength(0);
    const winningPassword =
      responses[0]!.status === 200 ? nextPassword : anotherPassword;
    const losingPassword =
      responses[0]!.status === 200 ? anotherPassword : nextPassword;
    expect((await login(user.username, losingPassword)).status).toBe(401);
    expect((await login(user.username, winningPassword)).status).toBe(200);
  });
});
