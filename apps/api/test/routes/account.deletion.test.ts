import { eq } from "drizzle-orm";
import { Redis } from "ioredis";
import { DELETE_ACCOUNT_CONFIRMATION } from "@comunidade/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { posts, users } from "../../src/db/schema.js";
import { loadEnv } from "../../src/env.js";
import { buildServer } from "../../src/server.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import { makePost, makeUserWithPassword } from "../helpers/factories.js";

const env = loadEnv({
  NODE_ENV: "test",
  LOG_LEVEL: "fatal",
  APP_VERSION: "test",
});

type App = Awaited<ReturnType<typeof buildServer>>;

async function loginOk(app: App, username: string, password: string) {
  const res = await request(app.server)
    .post("/auth/login")
    .send({ username, password });
  expect(res.status).toBe(200);
  return res.body as {
    accessToken: string;
    refreshToken: string;
    accountRestored?: boolean;
  };
}

function requestDeletion(
  app: App,
  token: string | null,
  body: Record<string, unknown>,
) {
  const req = request(app.server).post("/users/me/deletion");
  if (token) req.set("Authorization", `Bearer ${token}`);
  return req.send(body);
}

describe("POST /users/me/deletion", () => {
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
    if (env.REDIS_URL) {
      const redis = new Redis(env.REDIS_URL);
      try {
        await redis.incr("cc:v1:feed:version");
      } finally {
        await redis.quit();
      }
    }
  });

  it("sem token → 401", async () => {
    const res = await requestDeletion(app, null, {
      password: "x",
      postsMode: "anonymize",
    });
    expect(res.status).toBe(401);
  });

  it("palavra-passe errada → 401 e a conta não muda", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "ana-x",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const res = await requestDeletion(app, accessToken, {
      password: "errada-errada",
      postsMode: "anonymize",
    });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("invalid_credentials");
    const db = await getTestDb();
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row?.deletionRequestedAt).toBeNull();
  });

  it("postsMode inválido → 400 validation_error", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "ana-y",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const res = await requestDeletion(app, accessToken, {
      password: plainPassword,
      postsMode: "apagar-tudo",
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("validation_error");
  });

  it("pedido válido → 200 pending_deletion; tokens deixam de servir; o username fica reservado", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "rui-z",
    });
    const { accessToken, refreshToken } = await loginOk(
      app,
      user.username,
      plainPassword,
    );

    const res = await requestDeletion(app, accessToken, {
      password: plainPassword,
      postsMode: "anonymize",
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("pending_deletion");
    const days = (Date.parse(res.body.purgeAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);

    // O access token ainda não expirou, mas a conta já não responde.
    const me = await request(app.server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(me.status).toBe(401);
    // A sessão (refresh) foi revogada.
    const refreshed = await request(app.server)
      .post("/auth/refresh")
      .send({ refreshToken });
    expect(refreshed.status).toBe(401);
    // Ninguém regista o mesmo nome durante o período pendente.
    const taken = await request(app.server).post("/auth/register").send({
      username: "rui-z",
      password: "Cavalo-azul-bateria-77",
      passwordConfirmation: "Cavalo-azul-bateria-77",
      securityQ1: "Azul",
      securityQ2: "7",
      securityQ3: "Igreja",
    });
    expect(taken.status).toBe(409);
  });

  it("pedido repetido com o mesmo token → 200 com o mesmo prazo", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "dup-u",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const body = { password: plainPassword, postsMode: "anonymize" };
    const a = await requestDeletion(app, accessToken, body);
    const b = await requestDeletion(app, accessToken, body);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(b.body.purgeAt).toBe(a.body.purgeAt);
  });

  it("o último admin → 409 last_admin", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "admin-unico",
      role: "admin",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const res = await requestDeletion(app, accessToken, {
      password: plainPassword,
      postsMode: "anonymize",
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("last_admin");
  });

  it("login com a palavra-passe correcta reactiva a conta e repõe as partilhas", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "volta-u",
    });
    const post = await makePost(user.id);
    const first = await loginOk(app, user.username, plainPassword);
    await requestDeletion(app, first.accessToken, {
      password: plainPassword,
      postsMode: "delete",
    });
    const db = await getTestDb();
    expect(
      (await db.select().from(posts).where(eq(posts.id, post.id)))[0]?.status,
    ).toBe("hidden");

    const back = await loginOk(app, user.username, plainPassword);
    expect(back.accountRestored).toBe(true);

    const [p] = await db.select().from(posts).where(eq(posts.id, post.id));
    expect(p?.status).toBe("published");
    const me = await request(app.server)
      .get("/auth/me")
      .set("Authorization", `Bearer ${back.accessToken}`);
    expect(me.status).toBe(200);

    // Um login seguinte já não diz que restaurou.
    const again = await loginOk(app, user.username, plainPassword);
    expect(again.accountRestored).toBeUndefined();
  });

  it("login com palavra-passe errada NÃO reactiva", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "sem-volta",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    await requestDeletion(app, accessToken, {
      password: plainPassword,
      postsMode: "anonymize",
    });
    const bad = await request(app.server)
      .post("/auth/login")
      .send({ username: user.username, password: "errada-errada" });
    expect(bad.status).toBe(401);
    const db = await getTestDb();
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row?.deletionRequestedAt).toBeInstanceOf(Date);
  });

  it("E12.A.3b: código exige confirmação escrita e rejeita credenciais ambíguas", async () => {
    const { user, plainPassword, recoveryCode } = await makeUserWithPassword();
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const body = { code: recoveryCode, postsMode: "delete" };
    for (const invalid of [
      body,
      { ...body, confirmation: "errada" },
      {
        ...body,
        confirmation: DELETE_ACCOUNT_CONFIRMATION,
        password: plainPassword,
      },
    ]) {
      expect((await requestDeletion(app, accessToken, invalid)).status).toBe(
        400,
      );
    }
    const [row] = await (
      await getTestDb()
    )
      .select()
      .from(users)
      .where(eq(users.id, user.id));
    expect(row?.deletionRequestedAt).toBeNull();
  });

  it("E12.A.3b: código de outra conta, inválido ou substituído não autoriza apagamento", async () => {
    const a = await makeUserWithPassword();
    const b = await makeUserWithPassword();
    const { accessToken } = await loginOk(
      app,
      a.user.username,
      a.plainPassword,
    );
    const body = {
      postsMode: "delete",
      confirmation: DELETE_ACCOUNT_CONFIRMATION,
    };
    const db = await getTestDb();
    const c = await makeUserWithPassword();
    expect(
      (
        await requestDeletion(app, accessToken, {
          ...body,
          code: b.recoveryCode,
        })
      ).status,
    ).toBe(403);
    // Rotação persistida para um terceiro código, sem reutilizar o código de B.
    await db
      .update(users)
      .set({ recoveryCodeHash: c.user.recoveryCodeHash })
      .where(eq(users.id, a.user.id));
    for (const code of [a.recoveryCode, b.recoveryCode, "INVALIDO"]) {
      const res = await requestDeletion(app, accessToken, { ...body, code });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("invalid_credentials");
    }
    const [row] = await db.select().from(users).where(eq(users.id, a.user.id));
    expect(row?.deletionRequestedAt).toBeNull();
  });

  for (const postsMode of ["anonymize", "delete"] as const) {
    it(`E12.A.3b: código válido (${postsMode}), invalida cache, revoga e reactiva`, async () => {
      const { user, plainPassword, recoveryCode } =
        await makeUserWithPassword();
      const post = await makePost(user.id);
      const session = await loginOk(app, user.username, plainPassword);
      const feed = () =>
        request(app.server).get("/posts?filter=recent&limit=20");
      const before = await feed();
      expect(before.status).toBe(200);
      expect(before.body.posts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: post.id,
            author: { username: user.username },
          }),
        ]),
      );
      const res = await requestDeletion(app, session.accessToken, {
        code: recoveryCode.toLowerCase().replace(/-/g, " "),
        postsMode,
        confirmation: DELETE_ACCOUNT_CONFIRMATION,
      });
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.body.status).toBe("pending_deletion");
      const after = await feed();
      expect(after.status).toBe(200);
      if (postsMode === "anonymize") {
        expect(after.body.posts).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: post.id, author: null }),
          ]),
        );
      } else {
        expect(after.body.posts).not.toEqual(
          expect.arrayContaining([expect.objectContaining({ id: post.id })]),
        );
      }
      expect(
        (
          await request(app.server)
            .post("/auth/refresh")
            .send({ refreshToken: session.refreshToken })
        ).status,
      ).toBe(401);
      expect(
        (
          await request(app.server)
            .get("/auth/me")
            .set("Authorization", `Bearer ${session.accessToken}`)
        ).status,
      ).toBe(401);
      const repeat = await requestDeletion(app, session.accessToken, {
        code: recoveryCode,
        postsMode: postsMode === "delete" ? "anonymize" : "delete",
        confirmation: DELETE_ACCOUNT_CONFIRMATION,
      });
      expect(repeat.status).toBe(200);
      expect(repeat.body.purgeAt).toBe(res.body.purgeAt);
      const [row] = await (
        await getTestDb()
      )
        .select()
        .from(users)
        .where(eq(users.id, user.id));
      expect(row?.deletionPostsMode).toBe(postsMode);
      const restored = await loginOk(app, user.username, plainPassword);
      expect(restored.accountRestored).toBe(true);
      const me = (token: string) =>
        request(app.server)
          .get("/auth/me")
          .set("Authorization", `Bearer ${token}`);
      expect((await me(session.accessToken)).status).toBe(401);
      expect((await me(restored.accessToken)).status).toBe(200);
      expect(
        (
          await request(app.server)
            .get("/posts?filter=recent")
            .set("Authorization", `Bearer ${session.accessToken}`)
        ).status,
      ).toBe(401);
      expect(
        (
          await requestDeletion(app, session.accessToken, {
            code: recoveryCode,
            postsMode,
            confirmation: DELETE_ACCOUNT_CONFIRMATION,
          })
        ).status,
      ).toBe(401);
      const refreshed = await request(app.server)
        .post("/auth/refresh")
        .send({ refreshToken: restored.refreshToken });
      expect(refreshed.status).toBe(200);
      expect((await me(refreshed.body.accessToken)).status).toBe(200);
      expect((await feed()).body.posts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: post.id,
            author: { username: user.username },
          }),
        ]),
      );
    });
  }

  it("E12.A.3b: código não permite apagar o último administrador", async () => {
    const { user, plainPassword, recoveryCode } = await makeUserWithPassword({
      role: "admin",
    });
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    const res = await requestDeletion(app, accessToken, {
      code: recoveryCode,
      confirmation: DELETE_ACCOUNT_CONFIRMATION,
      postsMode: "delete",
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("last_admin");
  });

  it("E12.A.3b: prazo expirado não reactiva antes da purga física", async () => {
    const { user, plainPassword, recoveryCode } = await makeUserWithPassword();
    const { accessToken } = await loginOk(app, user.username, plainPassword);
    expect(
      (
        await requestDeletion(app, accessToken, {
          code: recoveryCode,
          confirmation: DELETE_ACCOUNT_CONFIRMATION,
          postsMode: "delete",
        })
      ).status,
    ).toBe(200);
    const db = await getTestDb();
    await db
      .update(users)
      .set({
        deletionRequestedAt: new Date(
          Date.now() - (env.ACCOUNT_DELETION_GRACE_DAYS + 1) * 86_400_000,
        ),
      })
      .where(eq(users.id, user.id));
    const res = await request(app.server)
      .post("/auth/login")
      .send({ username: user.username, password: plainPassword });
    expect(res.status).toBe(401);
    expect(
      (
        await request(app.server)
          .post("/auth/recover/verify")
          .send({ username: user.username, mode: "code", code: recoveryCode })
      ).status,
    ).toBe(401);
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row?.deletionRequestedAt).toBeInstanceOf(Date);
  });

  it("E12.A.3b: sessão de recuperação anterior ao apagamento não sobrevive à reactivação", async () => {
    const { user, plainPassword, recoveryCode } = await makeUserWithPassword();
    const session = await loginOk(app, user.username, plainPassword);
    const verify = () =>
      request(app.server)
        .post("/auth/recover/verify")
        .send({ username: user.username, mode: "code", code: recoveryCode });
    const before = await verify();
    expect(before.status).toBe(200);
    expect(
      (
        await requestDeletion(app, session.accessToken, {
          code: recoveryCode,
          postsMode: "delete",
          confirmation: DELETE_ACCOUNT_CONFIRMATION,
        })
      ).status,
    ).toBe(200);
    const reset = (recoverySession: string) =>
      request(app.server).post("/auth/recover/reset").send({
        recoverySession,
        newPassword: "Cavalo-azul-bateria-77",
        newPasswordConfirmation: "Cavalo-azul-bateria-77",
      });
    expect((await reset(before.body.recoverySession)).status).toBe(401);
    expect(
      (await loginOk(app, user.username, plainPassword)).accountRestored,
    ).toBe(true);
    expect((await reset(before.body.recoverySession)).status).toBe(401);
    const fresh = await verify();
    expect(fresh.status).toBe(200);
    expect((await reset(fresh.body.recoverySession)).status).toBe(200);
  });

  it("E12.A.3b: alternar código e palavra-passe não contorna o limite", async () => {
    const { user, plainPassword, recoveryCode } = await makeUserWithPassword({
      username: `limite-${crypto.randomUUID().slice(0, 12)}`,
    });
    const limited = await buildServer({
      env: {
        ...env,
        RATE_LIMIT_LOGIN_MAX: 2,
        RATE_LIMIT_LOGIN_ACCOUNT_MAX: 2,
        RATE_LIMIT_LOGIN_IP_MAX: 100,
      },
    });
    try {
      await limited.ready();
      const { accessToken } = await loginOk(
        limited,
        user.username,
        plainPassword,
      );
      const body = {
        postsMode: "delete",
        confirmation: DELETE_ACCOUNT_CONFIRMATION,
      };
      expect(
        (
          await requestDeletion(limited, accessToken, {
            ...body,
            code: "INVALIDO",
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await requestDeletion(limited, accessToken, {
            ...body,
            password: "errada-errada",
          })
        ).status,
      ).toBe(403);
      const denied = await requestDeletion(limited, accessToken, {
        ...body,
        code: recoveryCode,
      });
      expect(denied.status).toBe(429);
      expect(denied.headers["retry-after"]).toBeDefined();
      const [row] = await (
        await getTestDb()
      )
        .select()
        .from(users)
        .where(eq(users.id, user.id));
      expect(row?.deletionRequestedAt).toBeNull();
    } finally {
      await limited.close();
    }
  });
});
