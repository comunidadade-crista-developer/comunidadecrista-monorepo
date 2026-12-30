import { eq } from "drizzle-orm";
import { Redis } from "ioredis";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { users } from "../../src/db/schema.js";
import { loadEnv } from "../../src/env.js";
import { cardsRepo } from "../../src/repositories/cards.js";
import { postsRepo } from "../../src/repositories/posts.js";
import {
  moderationLogRepo,
  reportsRepo,
} from "../../src/repositories/reports.js";
import { buildServer } from "../../src/server.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import {
  makeLike,
  makePost,
  makeUserWithPassword,
} from "../helpers/factories.js";

const env = loadEnv({
  NODE_ENV: "test",
  LOG_LEVEL: "fatal",
  APP_VERSION: "test",
});

type App = Awaited<ReturnType<typeof buildServer>>;

let app: App;
let redis: Redis | null = null;
let keyCounter = 0;

const idem = () =>
  `chave-teste-${String(++keyCounter).padStart(8, "0")}-abcdef`;

async function account(role: "user" | "admin" = "user") {
  const { user, plainPassword } = await makeUserWithPassword({ role });
  const res = await request(app.server)
    .post("/auth/login")
    .send({ username: user.username, password: plainPassword });
  expect(res.status).toBe(200);
  return { user, token: res.body.accessToken as string };
}

const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

function create(token: string, body: Record<string, unknown>, key = idem()) {
  return request(app.server)
    .post("/posts")
    .set(bearer(token))
    .set("Idempotency-Key", key)
    .send({
      category: "entendimento",
      title: "Uma partilha",
      content: "O que entendi da leitura de hoje.",
      ...body,
    });
}

beforeAll(async () => {
  await getTestDb();
  if (process.env.REDIS_URL) redis = new Redis(process.env.REDIS_URL);
  app = await buildServer({ env });
  await app.ready();
});
afterAll(async () => {
  await app.close();
  await redis?.quit();
  await closeTestDb();
});
beforeEach(async () => {
  await truncateAll();
  if (redis) {
    const keys = await redis.keys("cc:v1:feed:*");
    if (keys.length > 0) await redis.del(...keys);
  }
});

async function studyCard(slug: string, orderIndex: number) {
  return cardsRepo(await getTestDb()).create({
    slug,
    orderIndex,
    title: slug,
    gospelReference: "Mateus 5",
    summary: "Resumo.",
    otReferences: [],
    ntReferences: [],
  });
}

describe("PATCH /users/me/username", () => {
  it("actualiza o perfil, o feed em cache e o login sem mudar o ID", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "nome-antigo",
    });
    const login = await request(app.server)
      .post("/auth/login")
      .send({ username: user.username, password: plainPassword });
    expect(login.status).toBe(200);
    const token = login.body.accessToken as string;
    const post = await makePost(user.id);
    const before = await request(app.server).get("/posts");
    expect(
      before.body.posts.find((p: { id: string }) => p.id === post.id)?.author
        .username,
    ).toBe(user.username);
    const updated = await request(app.server)
      .patch("/users/me/username")
      .set(bearer(token))
      .send({ username: "nome-renovado", password: plainPassword });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({
      user: { id: user.id, username: "nome-renovado", role: user.role },
    });
    expect(updated.headers["cache-control"]).toBe("no-store");
    const me = await request(app.server).get("/auth/me").set(bearer(token));
    expect(me.body.user.username).toBe("nome-renovado");
    const after = await request(app.server).get("/posts");
    expect(
      after.body.posts.find((p: { id: string }) => p.id === post.id)?.author
        .username,
    ).toBe("nome-renovado");
    const oldLogin = await request(app.server)
      .post("/auth/login")
      .send({ username: user.username, password: plainPassword });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app.server)
      .post("/auth/login")
      .send({ username: "nome-renovado", password: plainPassword });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.id).toBe(user.id);
  });

  it("recusa sem sessão, com palavra-passe errada, nome inválido ou ocupado", async () => {
    const { user, plainPassword } = await makeUserWithPassword({
      username: "nome-original",
    });
    await makeUserWithPassword({ username: "nome-ocupado" });
    const login = await request(app.server)
      .post("/auth/login")
      .send({ username: user.username, password: plainPassword });
    expect(login.status).toBe(200);
    const token = login.body.accessToken as string;
    const change = (username: string, password = plainPassword) =>
      request(app.server)
        .patch("/users/me/username")
        .set(bearer(token))
        .send({ username, password });
    expect(
      (
        await request(app.server)
          .patch("/users/me/username")
          .send({ username: "novo-nome", password: plainPassword })
      ).status,
    ).toBe(401);
    const wrong = await change("novo-nome", "incorrecta");
    expect(wrong.status).toBe(403);
    expect(wrong.body.error).toBe("invalid_credentials");
    expect((await change("a b")).status).toBe(400);
    const taken = await change("NOME-OCUPADO");
    expect(taken.status).toBe(409);
    expect(taken.body.error).toBe("username_taken");
    const me = await request(app.server).get("/auth/me").set(bearer(token));
    expect(me.body.user.username).toBe(user.username);
  });
});

describe("GET /reports/mine", () => {
  it("lista apenas denúncias próprias sem conteúdo privado e mantém os estados após resolução ou retirada", async () => {
    const author = await account();
    const a = await account();
    const b = await account();
    const moderator = await account("admin");
    const first = await makePost(author.user.id, {
      title: "Título reservado para teste",
    });
    const second = await makePost(author.user.id);
    const third = await makePost(author.user.id);
    const fourth = await makePost(author.user.id);
    const file = (token: string, postId: string, reason: string) =>
      request(app.server)
        .post(`/posts/${postId}/report`)
        .set(bearer(token))
        .send({ category: "other", reason });
    expect((await file(a.token, first.id, "Motivo privado A")).status).toBe(
      200,
    );
    expect((await file(b.token, first.id, "Motivo privado B")).status).toBe(
      200,
    );
    expect((await file(a.token, second.id, "Motivo retirado")).status).toBe(
      200,
    );
    expect((await file(a.token, third.id, "Motivo mantido")).status).toBe(200);
    expect((await file(a.token, fourth.id, "Motivo removido")).status).toBe(
      200,
    );
    expect(
      (
        await request(app.server)
          .delete(`/posts/${second.id}/report`)
          .set(bearer(a.token))
      ).status,
    ).toBe(200);
    await reportsRepo(await getTestDb()).resolveAllForPost(
      third.id,
      "resolved_kept",
      moderator.user.id,
    );
    await reportsRepo(await getTestDb()).resolveAllForPost(
      fourth.id,
      "resolved_removed",
      moderator.user.id,
    );
    await postsRepo(await getTestDb()).softDelete(first.id, author.user.id);
    expect((await request(app.server).get("/reports/mine")).status).toBe(401);
    const own = await request(app.server)
      .get("/reports/mine")
      .set(bearer(a.token));
    expect(own.status).toBe(200);
    expect(own.headers["cache-control"]).toBe("no-store");
    expect(own.body).toMatchObject({ open: 1, closed: 3 });
    expect(own.body.reports).toHaveLength(4);
    expect(own.body.reports).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          postId: first.id,
          status: "open",
          reason: "Motivo privado A",
        }),
        expect.objectContaining({ postId: second.id, status: "withdrawn" }),
        expect.objectContaining({ postId: third.id, status: "resolved_kept" }),
        expect.objectContaining({
          postId: fourth.id,
          status: "resolved_removed",
        }),
      ]),
    );
    for (const report of own.body.reports) {
      expect(Object.keys(report).sort()).toEqual([
        "category",
        "createdAt",
        "id",
        "postId",
        "reason",
        "status",
      ]);
    }
    expect(JSON.stringify(own.body)).not.toContain("Motivo privado B");
    expect(JSON.stringify(own.body)).not.toContain(
      "Título reservado para teste",
    );
    const other = await request(app.server)
      .get("/reports/mine")
      .set(bearer(b.token));
    expect(other.body.reports).toEqual([
      expect.objectContaining({ reason: "Motivo privado B" }),
    ]);
    expect(
      (await request(app.server).get("/reports/mine").set(bearer(author.token)))
        .body.reports,
    ).toEqual([]);
    const closed = await request(app.server)
      .get("/reports/mine?filter=closed")
      .set(bearer(a.token));
    expect(closed.body.reports).toHaveLength(3);
    expect(
      closed.body.reports.every((r: { status: string }) => r.status !== "open"),
    ).toBe(true);
    const open = await request(app.server)
      .get("/reports/mine?filter=open")
      .set(bearer(a.token));
    expect(open.body.reports).toEqual([
      expect.objectContaining({ postId: first.id }),
    ]);
    const ids: string[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 4; i++) {
      const page: request.Response = await request(app.server)
        .get("/reports/mine")
        .query({ limit: 1, ...(cursor ? { cursor } : {}) })
        .set(bearer(a.token));
      expect(page.status).toBe(200);
      expect(page.body.reports).toHaveLength(1);
      ids.push(page.body.reports[0].id);
      cursor = page.body.nextCursor;
    }
    expect(cursor).toBeNull();
    expect(new Set(ids).size).toBe(4);
    expect(
      (
        await request(app.server)
          .get("/reports/mine?cursor=bad")
          .set(bearer(a.token))
      ).status,
    ).toBe(400);
  });
});

describe("GET /posts/mine", () => {
  it("lista apenas posts próprios incluindo estados privados, exclui apagados e revela o motivo só ao autor", async () => {
    const a = await account();
    const b = await account();
    const moderator = await account("admin");
    const published = await makePost(a.user.id, { title: "Publicado" });
    const review = await makePost(a.user.id, { status: "pending_review" });
    const rejected = await makePost(a.user.id, { status: "pending_review" });
    const hidden = await makePost(a.user.id, { status: "hidden" });
    const deleted = await makePost(a.user.id);
    await postsRepo(await getTestDb()).softDelete(deleted.id, a.user.id);
    const other = await makePost(b.user.id, { status: "pending_review" });
    const reason = "Motivo de moderação reservado ao autor.";
    const otherReason = "Outro motivo, reservado à segunda conta.";
    expect(
      (
        await request(app.server)
          .post(`/admin/posts/${rejected.id}/reject`)
          .set(bearer(moderator.token))
          .send({ reason })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app.server)
          .post(`/admin/posts/${other.id}/reject`)
          .set(bearer(moderator.token))
          .send({ reason: otherReason })
      ).status,
    ).toBe(200);
    const log = moderationLogRepo(await getTestDb());
    expect(await log.listByPost(rejected.id)).toEqual([
      expect.objectContaining({
        postId: rejected.id,
        action: "rejected",
        reason,
      }),
    ]);
    expect(await log.listByPost(other.id)).toEqual([
      expect.objectContaining({
        postId: other.id,
        action: "rejected",
        reason: otherReason,
      }),
    ]);
    expect((await request(app.server).get("/posts/mine")).status).toBe(401);
    const own = await request(app.server)
      .get("/posts/mine")
      .set(bearer(a.token));
    expect(own.status).toBe(200);
    expect(
      own.headers["cache-control"]
        ?.split(",")
        .map((directive: string) => directive.trim().toLowerCase()),
    ).toContain("no-store");
    expect(own.body.total).toBe(4);
    expect(own.body.posts.map((p: { id: string }) => p.id).sort()).toEqual(
      [published.id, review.id, rejected.id, hidden.id].sort(),
    );
    expect(
      own.body.posts.find((p: { id: string }) => p.id === rejected.id),
    ).toMatchObject({
      isMine: true,
      status: "rejected",
      moderationReason: reason,
    });
    expect(
      own.body.posts.find((p: { id: string }) => p.id === published.id)
        .moderationReason,
    ).toBeNull();
    const otherPage = await request(app.server)
      .get("/posts/mine")
      .set(bearer(b.token));
    expect(otherPage.body.total).toBe(1);
    expect(otherPage.body.posts[0]).toMatchObject({
      id: other.id,
      status: "rejected",
      moderationReason: otherReason,
    });
    expect(JSON.stringify(otherPage.body)).not.toContain(reason);
    const publicFeed = await request(app.server).get("/posts");
    expect(
      publicFeed.body.posts.every((p: object) => !("moderationReason" in p)),
    ).toBe(true);
    const privateDetail = await request(app.server)
      .get(`/posts/${rejected.id}`)
      .set(bearer(a.token));
    expect(privateDetail.body.post).not.toHaveProperty("moderationReason");
    expect(
      (
        await request(app.server)
          .get(`/posts/${rejected.id}`)
          .set(bearer(b.token))
      ).status,
    ).toBe(404);
  });

  it("pesquisa literal por título ou conteúdo, filtra estado e pagina sem duplicados", async () => {
    const a = await account();
    const b = await account();
    const first = await makePost(a.user.id, {
      title: "Graça 100%",
      content: "Outro texto",
    });
    const second = await makePost(a.user.id, {
      title: "Partilha",
      content: "graça 100%",
    });
    await makePost(a.user.id, { title: "Graça 100x" });
    await makePost(a.user.id, {
      title: "Graça 100%",
      status: "pending_review",
    });
    await makePost(b.user.id, { title: "Graça 100%" });
    const get = (cursor?: string) =>
      request(app.server)
        .get("/posts/mine")
        .set(bearer(a.token))
        .query({
          search: "GRAÇA 100%",
          status: "published",
          limit: 1,
          ...(cursor ? { cursor } : {}),
        });
    const page1 = await get();
    expect(page1.status).toBe(200);
    expect(page1.body.total).toBe(4);
    expect(page1.body.posts).toHaveLength(1);
    expect(page1.body.nextCursor).toBeTruthy();
    const page2 = await get(page1.body.nextCursor);
    expect(page2.status).toBe(200);
    expect(page2.body.nextCursor).toBeNull();
    expect([page1.body.posts[0].id, page2.body.posts[0].id].sort()).toEqual(
      [first.id, second.id].sort(),
    );
    expect((await get("inválido")).status).toBe(400);
    expect(
      (
        await request(app.server)
          .get("/posts/mine")
          .set(bearer(a.token))
          .query({ status: "bad" })
      ).status,
    ).toBe(400);
  });
});

describe("GET /posts/study-participation", () => {
  it("é privado, agrega por card, distingue revisão e exclui partilhas gerais e outras categorias", async () => {
    const a = await account();
    const b = await account();
    const first = await studyCard("primeiro", 1);
    const second = await studyCard("segundo", 2);
    const third = await studyCard("terceiro", 3);
    await makePost(a.user.id, { gospelCardId: first.id });
    await makePost(a.user.id, { gospelCardId: first.id });
    const pending = await makePost(a.user.id, {
      gospelCardId: second.id,
      status: "pending_review",
    });
    await makePost(a.user.id, { gospelCardId: third.id, status: "rejected" });
    await makePost(a.user.id, {
      gospelCardId: third.id,
      category: "ensinamento",
    });
    await makePost(a.user.id);
    await makePost(b.user.id, { gospelCardId: third.id });
    expect(
      (await request(app.server).get("/posts/study-participation")).status,
    ).toBe(401);
    const read = (token: string) =>
      request(app.server).get("/posts/study-participation").set(bearer(token));
    const asA = await read(a.token);
    expect(asA.status).toBe(200);
    expect(asA.headers["cache-control"]).toBe("no-store");
    expect(asA.body.cards).toHaveLength(2);
    expect(asA.body.cards).toEqual(
      expect.arrayContaining([
        { slug: first.slug, published: true, review: false },
        { slug: second.slug, published: false, review: true },
      ]),
    );
    expect((await read(b.token)).body.cards).toEqual([
      { slug: third.slug, published: true, review: false },
    ]);
    const repo = postsRepo(await getTestDb());
    await repo.setStatus(pending.id, "published");
    expect((await read(a.token)).body.cards).toContainEqual({
      slug: second.slug,
      published: true,
      review: false,
    });
    await repo.softDelete(pending.id, a.user.id);
    expect((await read(a.token)).body.cards).toContainEqual({
      slug: second.slug,
      published: true,
      review: false,
    });
  });
});

describe("GET /posts", () => {
  it("filtra pelo slug sem misturar cards, preserva UUID e recusa identificadores simultâneos", async () => {
    const a = await account();
    const first = await studyCard("primeiro", 1);
    const second = await studyCard("segundo", 2);
    const included = await makePost(a.user.id, { gospelCardId: first.id });
    const other = await makePost(a.user.id, { gospelCardId: second.id });
    await makePost(a.user.id, {
      gospelCardId: first.id,
      category: "ensinamento",
    });
    await makePost(a.user.id);
    const bySlug = await request(app.server)
      .get("/posts")
      .query({ gospelCardSlug: first.slug, category: "entendimento" });
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.posts.map((p: { id: string }) => p.id)).toEqual([
      included.id,
    ]);
    const byId = await request(app.server)
      .get("/posts")
      .query({ gospelCardId: first.id, category: "entendimento" });
    expect(byId.body.posts.map((p: { id: string }) => p.id)).toEqual([
      included.id,
    ]);
    await makeLike(included.id, a.user.id);
    await makeLike(other.id, a.user.id);
    const liked = await request(app.server)
      .get("/posts")
      .set(bearer(a.token))
      .query({ gospelCardSlug: first.slug, filter: "liked" });
    expect(liked.status).toBe(200);
    expect(liked.body.posts.map((p: { id: string }) => p.id)).toEqual([
      included.id,
    ]);
    expect(
      (
        await request(app.server)
          .get("/posts")
          .query({ gospelCardSlug: first.slug, gospelCardId: first.id })
      ).status,
    ).toBe(400);
    const unknown = await request(app.server)
      .get("/posts")
      .query({ gospelCardSlug: "nao-existe" });
    expect(unknown.body).toEqual({ posts: [], nextCursor: null });
    expect(
      (
        await request(app.server)
          .get("/posts")
          .query({ gospelCardSlug: "nao-existe", filter: "liked" })
      ).status,
    ).toBe(401);
  });
  it("anónimo: só publicados, sem authorId, isLiked/isMine a false", async () => {
    const { user } = await account();
    await makePost(user.id, { title: "visível" });
    await makePost(user.id, { title: "revisão", status: "pending_review" });

    const res = await request(app.server).get("/posts");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.posts).toHaveLength(1);
    const post = res.body.posts[0];
    expect(post.title).toBe("visível");
    expect(post.author).toEqual({ username: user.username });
    expect(post.isLiked).toBe(false);
    expect(post.isMine).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain(user.id);
    expect(post).not.toHaveProperty("authorId");
  });

  it("autenticado: isLiked e isMine por espectador (mesma página em cache)", async () => {
    const a = await account();
    const b = await account();
    const post = await makePost(a.user.id);
    await makeLike(post.id, b.user.id);

    const asA = await request(app.server).get("/posts").set(bearer(a.token));
    const asB = await request(app.server).get("/posts").set(bearer(b.token));
    const anon = await request(app.server).get("/posts");
    expect(asA.body.posts[0]).toMatchObject({ isMine: true, isLiked: false });
    expect(asB.body.posts[0]).toMatchObject({ isMine: false, isLiked: true });
    expect(anon.body.posts[0]).toMatchObject({ isMine: false, isLiked: false });
  });

  it("token inválido ou esquema errado → 401 (não degrada para anónimo)", async () => {
    const bad = await request(app.server)
      .get("/posts")
      .set("Authorization", "Bearer lixo");
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe("invalid_token");
    const scheme = await request(app.server)
      .get("/posts")
      .set("Authorization", "Basic abc");
    expect(scheme.status).toBe(401);
  });

  it("o autor vê no topo a sua partilha em revisão, só na 1.ª página", async () => {
    const a = await account();
    const other = await account();
    await makePost(other.user.id, { title: "de outro" });
    const pending = await makePost(a.user.id, {
      title: "minha em revisão",
      status: "pending_review",
    });

    const mine = await request(app.server).get("/posts").set(bearer(a.token));
    expect(mine.body.posts.map((p: { id: string }) => p.id)[0]).toBe(
      pending.id,
    );
    expect(mine.body.posts[0].isMine).toBe(true);
    expect(mine.body.posts).toHaveLength(2);

    const others = await request(app.server)
      .get("/posts")
      .set(bearer(other.token));
    expect(others.body.posts).toHaveLength(1);
  });

  it("fixa a publicação recente do autor sem repetir IDs nem saltar a página cronológica", async () => {
    const a = await account();
    const b = await account();
    const now = Date.now();
    const older = await makePost(b.user.id, {
      createdAt: new Date(now - 4000),
    });
    const own = await makePost(a.user.id, { createdAt: new Date(now - 3000) });
    const newer = await makePost(b.user.id, {
      createdAt: new Date(now - 2000),
    });
    const newest = await makePost(b.user.id, {
      createdAt: new Date(now - 1000),
    });
    const read = (token?: string, cursor?: string) => {
      const r = request(app.server)
        .get("/posts")
        .query({ limit: 1, ...(cursor ? { cursor } : {}) });
      return token ? r.set(bearer(token)) : r;
    };
    const ids = (response: request.Response) =>
      response.body.posts.map((p: { id: string }) => p.id);
    const publicPage = await read(); // Aquecer Redis com a página pública.
    expect(publicPage.status).toBe(200);
    expect(ids(publicPage)).toEqual([newest.id]);
    const first = await read(a.token);
    expect(first.status).toBe(200);
    expect(ids(first)).toEqual([own.id, newest.id]);
    expect(first.body.posts[0]).toMatchObject({
      isMine: true,
      status: "published",
    });
    expect(first.body.nextCursor).toBeTruthy();
    const second = await read(a.token, first.body.nextCursor);
    expect(second.status).toBe(200);
    expect(ids(second)).toEqual([newer.id]);
    expect(second.body.nextCursor).toBeTruthy();
    const third = await read(a.token, second.body.nextCursor);
    expect(third.status).toBe(200);
    expect(ids(third)).toEqual([]); // Item já mostrado; o cursor tem de avançar.
    expect(third.body.nextCursor).toBeTruthy();
    const fourth = await read(a.token, third.body.nextCursor);
    expect(fourth.status).toBe(200);
    expect(ids(fourth)).toEqual([older.id]);
    expect(fourth.body.nextCursor).toBeNull();
    expect(ids(await read())).toEqual([newest.id]); // Não personalizar a cache pública.
    expect(ids(await read(b.token))).toEqual([newest.id]); // Já estava na página, sem duplicar.
    // Cursor de A não pode ocultar um post alheio para B.
    expect(ids(await read(b.token, second.body.nextCursor))).toEqual([own.id]);
  });

  it("fixação respeita contexto, categoria, estado e restantes filtros", async () => {
    const a = await account();
    const b = await account();
    const first = await studyCard("primeiro", 1);
    const second = await studyCard("segundo", 2);
    const now = Date.now();
    const own = await makePost(a.user.id, {
      gospelCardId: first.id,
      createdAt: new Date(now - 5000),
    });
    const other = await makePost(b.user.id, {
      gospelCardId: first.id,
      createdAt: new Date(now - 4000),
    });
    await makePost(a.user.id, {
      gospelCardId: second.id,
      createdAt: new Date(now - 3000),
    });
    await makePost(a.user.id, {
      gospelCardId: first.id,
      category: "ensinamento",
      createdAt: new Date(now - 2000),
    });
    await makePost(a.user.id, {
      gospelCardId: first.id,
      status: "hidden",
      createdAt: new Date(now - 1000),
    });
    await makeLike(other.id, a.user.id);
    const read = (filter: string) =>
      request(app.server).get("/posts").set(bearer(a.token)).query({
        filter,
        gospelCardSlug: first.slug,
        category: "entendimento",
      });
    const recent = await read("recent");
    expect(recent.status).toBe(200);
    expect(recent.body.posts.map((p: { id: string }) => p.id)).toEqual([
      own.id,
      other.id,
    ]);
    const top = await read("top");
    expect(top.status).toBe(200);
    expect(top.body.posts.map((p: { id: string }) => p.id)).toEqual([
      other.id,
      own.id,
    ]);
    const liked = await read("liked");
    expect(liked.status).toBe(200);
    expect(liked.body.posts.map((p: { id: string }) => p.id)).toEqual([
      other.id,
    ]);
  });

  it("não fixa publicados antigos ou indisponíveis; revisão continua elegível", async () => {
    const a = await account();
    const b = await account();
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const expired = await makePost(a.user.id, { createdAt: old });
    const newest = await makePost(b.user.id);
    await makePost(a.user.id, { status: "rejected" });
    const gone = await makePost(a.user.id);
    await postsRepo(await getTestDb()).softDelete(gone.id, a.user.id);
    const read = () => request(app.server).get("/posts").set(bearer(a.token));
    const initial = await read();
    expect(initial.status).toBe(200);
    expect(initial.body.posts.map((p: { id: string }) => p.id)).toEqual([
      newest.id,
      expired.id,
    ]);
    const review = await makePost(a.user.id, {
      status: "pending_review",
      createdAt: old,
    });
    const pending = await read();
    expect(pending.status).toBe(200);
    expect(pending.body.posts.map((p: { id: string }) => p.id)).toEqual([
      review.id,
      newest.id,
      expired.id,
    ]);
    expect(pending.body.posts[0]).toMatchObject({
      isMine: true,
      status: "pending_review",
    });
  });

  it("pagina por cursor sem repetir nem saltar; limite respeitado", async () => {
    const { user } = await account();
    for (let i = 0; i < 5; i++) await makePost(user.id, { title: `P${i}` });

    const seen: string[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 5; page++) {
      const res: request.Response = await request(app.server)
        .get("/posts")
        .query({ limit: 2, ...(cursor ? { cursor } : {}) });
      expect(res.status).toBe(200);
      seen.push(...res.body.posts.map((p: { id: string }) => p.id));
      cursor = res.body.nextCursor;
      if (!cursor) break;
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });

  it("cursor adulterado ou de outro filtro → 400 validation_error", async () => {
    const bad = await request(app.server)
      .get("/posts")
      .query({ cursor: "abc" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe("validation_error");
    expect(bad.body.fields).toHaveProperty("cursor");

    const { user } = await account();
    for (let i = 0; i < 3; i++) await makePost(user.id);
    const p1 = await request(app.server).get("/posts").query({ limit: 2 });
    const wrong = await request(app.server)
      .get("/posts")
      .query({ limit: 2, filter: "top", cursor: p1.body.nextCursor });
    expect(wrong.status).toBe(400);
  });

  it("filter=liked: exige sessão e devolve só os curtidos", async () => {
    const a = await account();
    const author = await account();
    const liked = await makePost(author.user.id, { title: "curtido" });
    await makePost(author.user.id, { title: "outro" });
    await makeLike(liked.id, a.user.id);

    const anon = await request(app.server)
      .get("/posts")
      .query({ filter: "liked" });
    expect(anon.status).toBe(401);

    const res = await request(app.server)
      .get("/posts")
      .query({ filter: "liked" })
      .set(bearer(a.token));
    expect(res.status).toBe(200);
    expect(res.body.posts.map((p: { title: string }) => p.title)).toEqual([
      "curtido",
    ]);
    expect(res.body.posts[0].isLiked).toBe(true);
  });

  it.each(["pending", "deleted"] as const)(
    "JWT ainda válido de conta %s não devolve leituras personalizadas",
    async (state) => {
      const a = await account();
      const b = await account();
      const pending = await makePost(a.user.id, { status: "pending_review" });
      const published = await makePost(b.user.id);
      await makeLike(published.id, a.user.id);
      const paths = [
        "/posts",
        "/posts?filter=liked",
        `/posts/${pending.id}`,
        `/posts/${published.id}`,
      ];
      for (const path of paths) {
        const res = await request(app.server).get(path).set(bearer(a.token));
        expect(res.status).toBe(200);
      }
      const db = await getTestDb();
      await db
        .update(users)
        .set(
          state === "pending"
            ? { deletionRequestedAt: new Date() }
            : { deletedAt: new Date() },
        )
        .where(eq(users.id, a.user.id));
      for (const path of paths) {
        const res = await request(app.server).get(path).set(bearer(a.token));
        expect(res.status).toBe(state === "pending" ? 403 : 401);
        expect(res.body).toEqual({
          error: state === "pending" ? "account_inactive" : "invalid_token",
        });
        expect(res.headers["cache-control"]).toBe("no-store");
      }
      const anonymous = await request(app.server).get(`/posts/${published.id}`);
      expect(anonymous.status).toBe(200);
      expect(anonymous.body.post.isMine).toBe(false);
      expect(
        (await request(app.server).get(`/posts/${pending.id}`)).status,
      ).toBe(404);
    },
  );

  it("autor com conta em apagamento aparece como [removido] (author null)", async () => {
    const a = await account();
    await makePost(a.user.id);
    const db = await getTestDb();
    await db
      .update(users)
      .set({ deletionRequestedAt: new Date() })
      .where(eq(users.id, a.user.id));
    const res = await request(app.server).get("/posts");
    expect(res.body.posts[0].author).toBeNull();
  });
});

describe("POST /posts", () => {
  it("sem sessão → 401 antes de validar o corpo", async () => {
    const res = await request(app.server).post("/posts").send({ lixo: true });
    expect(res.status).toBe(401);
  });

  it("cria (201), e a mesma chave repete a resposta (200) sem criar outro", async () => {
    const { token, user } = await account();
    const key = idem();
    const first = await create(token, {}, key);
    expect(first.status).toBe(201);
    expect(first.body.status).toBe("published");
    expect(first.body.post.isMine).toBe(true);
    expect(first.body).not.toHaveProperty("replayed");

    const again = await create(token, {}, key);
    expect(again.status).toBe(200);
    expect(again.body.post.id).toBe(first.body.post.id);

    const db = await getTestDb();
    expect(await postsRepo(db).countByAuthor(user.id)).toBe(1);
  });

  it("mesma chave com outro corpo → 409 idempotency_key_conflict", async () => {
    const { token } = await account();
    const key = idem();
    await create(token, {}, key);
    const res = await create(token, { title: "Outro título" }, key);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("idempotency_key_conflict");
  });

  it("Gate E11.C: identidade apenas para o autor, incluindo após leitura da cache pública", async () => {
    const author = await account();
    const other = await account();
    const key = idem();
    const created = await create(author.token, {}, key);
    expect(created.status).toBe(201);
    const id = created.body.post.id as string;
    expect(created.body.post).toMatchObject({
      id,
      creationKey: key,
      isMine: true,
    });
    expect(created.body.post).not.toHaveProperty("creationRequestHash");
    const anon = await request(app.server).get("/posts");
    expect(anon.status).toBe(200);
    expect(anon.body.posts[0]).toMatchObject({ id, isMine: false });
    expect(anon.body.posts[0]).not.toHaveProperty("creationKey");
    const own = await request(app.server)
      .get("/posts")
      .set(bearer(author.token));
    expect(own.status).toBe(200);
    expect(own.headers["cache-control"]).toBe("no-store");
    expect(own.body.posts[0]).toMatchObject({
      id,
      isMine: true,
      creationKey: key,
    });
    const mine = await request(app.server)
      .get("/posts/mine")
      .set(bearer(author.token));
    expect(mine.status).toBe(200);
    expect(mine.body.posts[0]).toMatchObject({ id, creationKey: key });
    const outsider = await request(app.server)
      .get("/posts")
      .set(bearer(other.token));
    expect(outsider.status).toBe(200);
    expect(outsider.body.posts[0]).toMatchObject({ id, isMine: false });
    expect(outsider.body.posts[0]).not.toHaveProperty("creationKey");
    for (const token of [author.token, other.token]) {
      const detail = await request(app.server)
        .get(`/posts/${id}`)
        .set(bearer(token));
      expect(detail.status).toBe(200);
      if (token === author.token)
        expect(detail.body.post.creationKey).toBe(key);
      else expect(detail.body.post).not.toHaveProperty("creationKey");
      expect(detail.body.post).not.toHaveProperty("creationRequestHash");
      const bootstrap = await request(app.server)
        .get("/sync/bootstrap")
        .set(bearer(token));
      expect(bootstrap.status).toBe(200);
      expect(JSON.stringify(bootstrap.body)).not.toContain(
        "creationRequestHash",
      );
      if (token === author.token)
        expect(bootstrap.body.myPosts).toContainEqual(
          expect.objectContaining({ id, creationKey: key }),
        );
      else expect(JSON.stringify(bootstrap.body)).not.toContain(key);
    }
    if (redis) {
      const keys = await redis.keys("cc:v1:feed:*");
      const values = await Promise.all(
        keys.map((cacheKey) => redis!.get(cacheKey)),
      );
      expect(values.some((value) => value?.includes(id))).toBe(true);
      expect(JSON.stringify(values)).not.toContain(key);
      expect(JSON.stringify(values)).not.toContain("creationRequestHash");
    }
  });

  it("sem Idempotency-Key → 400 validation_error", async () => {
    const { token } = await account();
    const res = await request(app.server)
      .post("/posts")
      .set(bearer(token))
      .send({ category: "entendimento", title: "T", content: "C" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("validation_error");
  });

  it("link e contacto → 400 com o código", async () => {
    const { token } = await account();
    const link = await create(token, {
      content: "vê https://exemplo.com agora",
    });
    expect(link.status).toBe(400);
    expect(link.body.error).toBe("contains_link");
    const phone = await create(token, { content: "liga +258 84 123 4567" });
    expect(phone.status).toBe(400);
    expect(phone.body.error).toBe("contains_contact");
  });

  it("post novo aparece logo no feed (a criação invalida a cache)", async () => {
    const { token } = await account();
    const before = await request(app.server).get("/posts");
    expect(before.body.posts).toHaveLength(0);
    await create(token, {});
    const after = await request(app.server).get("/posts");
    expect(after.body.posts).toHaveLength(1);
  });

  it("sinal de spam → pending_review: fora do feed público, visível ao autor", async () => {
    const { token } = await account();
    const key = idem();
    const res = await create(
      token,
      {
        title: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        content: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
      },
      key,
    );
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("pending_review");
    const pub = await request(app.server).get("/posts");
    expect(pub.body.posts).toHaveLength(0);
    const mine = await request(app.server).get("/posts").set(bearer(token));
    expect(mine.body.posts).toHaveLength(1);
    expect(mine.body.posts[0]).toMatchObject({
      id: res.body.post.id,
      status: "pending_review",
      creationKey: key,
    });
    const admin = await account("admin");
    const detail = await request(app.server)
      .get(`/posts/${res.body.post.id}`)
      .set(bearer(admin.token));
    expect(detail.status).toBe(200);
    expect(detail.body.post).not.toHaveProperty("creationKey");
  });

  it("conta em apagamento não escreve → 403 account_inactive", async () => {
    const { token, user } = await account();
    const db = await getTestDb();
    await db
      .update(users)
      .set({ deletionRequestedAt: new Date() })
      .where(eq(users.id, user.id));
    const res = await create(token, {});
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("account_inactive");
  });
});

describe("GET /posts/:id (visibilidade)", () => {
  it("publicado: qualquer pessoa; inexistente e id inválido", async () => {
    const { user } = await account();
    const post = await makePost(user.id);
    const res = await request(app.server).get(`/posts/${post.id}`);
    expect(res.status).toBe(200);
    expect(res.body.post.id).toBe(post.id);

    const missing = await request(app.server).get(
      "/posts/0190a0a0-0000-7000-8000-000000000099",
    );
    expect(missing.status).toBe(404);
    const invalid = await request(app.server).get("/posts/nao-e-uuid");
    expect(invalid.status).toBe(400);
  });

  it("em revisão/oculto/rejeitado: 404 para anónimos e outros; 200 para autor e admin", async () => {
    const author = await account();
    const other = await account();
    const admin = await account("admin");

    for (const status of ["pending_review", "hidden", "rejected"] as const) {
      const post = await makePost(author.user.id, { status });
      const path = `/posts/${post.id}`;
      expect((await request(app.server).get(path)).status).toBe(404);
      expect(
        (await request(app.server).get(path).set(bearer(other.token))).status,
      ).toBe(404);
      const own = await request(app.server).get(path).set(bearer(author.token));
      expect(own.status).toBe(200);
      expect(own.body.post.status).toBe(status);
      expect(
        (await request(app.server).get(path).set(bearer(admin.token))).status,
      ).toBe(200);
    }
  });

  it("admin despromovido (JWT antigo) deixa de ver", async () => {
    const author = await account();
    const admin = await account("admin");
    const post = await makePost(author.user.id, { status: "hidden" });
    const db = await getTestDb();
    await db
      .update(users)
      .set({ role: "user" })
      .where(eq(users.id, admin.user.id));
    const res = await request(app.server)
      .get(`/posts/${post.id}`)
      .set(bearer(admin.token));
    expect(res.status).toBe(404);
  });

  it("apagado pelo autor: 404 para todos, incluindo o autor", async () => {
    const author = await account();
    const post = await makePost(author.user.id);
    const del = await request(app.server)
      .delete(`/posts/${post.id}`)
      .set(bearer(author.token));
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ deleted: true });
    expect(
      (
        await request(app.server)
          .get(`/posts/${post.id}`)
          .set(bearer(author.token))
      ).status,
    ).toBe(404);
  });
});

describe("DELETE /posts/:id", () => {
  it("só o autor; os outros recebem 404; repetir é idempotente; sai do feed", async () => {
    const author = await account();
    const other = await account();
    const post = await makePost(author.user.id);
    await request(app.server).get("/posts"); // aquece a cache

    const foreign = await request(app.server)
      .delete(`/posts/${post.id}`)
      .set(bearer(other.token));
    expect(foreign.status).toBe(404);

    const ok = await request(app.server)
      .delete(`/posts/${post.id}`)
      .set(bearer(author.token));
    expect(ok.status).toBe(200);
    const again = await request(app.server)
      .delete(`/posts/${post.id}`)
      .set(bearer(author.token));
    expect(again.status).toBe(200);

    const feed = await request(app.server).get("/posts");
    expect(feed.body.posts).toHaveLength(0);
  });

  it("sem sessão → 401", async () => {
    const res = await request(app.server).delete(
      "/posts/0190a0a0-0000-7000-8000-000000000099",
    );
    expect(res.status).toBe(401);
  });
});

describe("likes", () => {
  it("curtir/descurtir é idempotente e actualiza o contador", async () => {
    const author = await account();
    const fan = await account();
    const post = await makePost(author.user.id);
    const url = `/posts/${post.id}/like`;

    const a = await request(app.server).post(url).set(bearer(fan.token));
    expect(a.status).toBe(200);
    expect(a.body).toEqual({ likesCount: 1, isLiked: true });
    const b = await request(app.server).post(url).set(bearer(fan.token));
    expect(b.body).toEqual({ likesCount: 1, isLiked: true });

    const c = await request(app.server).delete(url).set(bearer(fan.token));
    expect(c.body).toEqual({ likesCount: 0, isLiked: false });
    const d = await request(app.server).delete(url).set(bearer(fan.token));
    expect(d.body).toEqual({ likesCount: 0, isLiked: false });
  });

  it("post inexistente ou em revisão → 404; sem sessão → 401", async () => {
    const author = await account();
    const fan = await account();
    const pending = await makePost(author.user.id, {
      status: "pending_review",
    });
    expect(
      (
        await request(app.server)
          .post(`/posts/${pending.id}/like`)
          .set(bearer(fan.token))
      ).status,
    ).toBe(404);
    expect(
      (await request(app.server).post(`/posts/${pending.id}/like`)).status,
    ).toBe(401);
  });

  it("curtir não invalida a cache pública (D7), mas o feed autenticado vê o estado e contador actuais", async () => {
    const author = await account();
    const fan = await account();
    const post = await makePost(author.user.id);
    await request(app.server).get("/posts"); // aquece
    await request(app.server)
      .post(`/posts/${post.id}/like`)
      .set(bearer(fan.token));

    const anon = await request(app.server).get("/posts");
    expect(anon.body.posts[0].likesCount).toBe(redis ? 0 : 1);
    const mine = await request(app.server).get("/posts").set(bearer(fan.token));
    expect(mine.body.posts[0]).toMatchObject({ isLiked: true, likesCount: 1 });
    const authorFeed = await request(app.server)
      .get("/posts")
      .set(bearer(author.token));
    expect(authorFeed.body.posts[0]).toMatchObject({
      isLiked: false,
      likesCount: 1,
    });

    const removed = await request(app.server)
      .delete(`/posts/${post.id}/like`)
      .set(bearer(fan.token));
    expect(removed.status).toBe(200);
    const after = await request(app.server)
      .get("/posts")
      .set(bearer(fan.token));
    expect(after.body.posts[0]).toMatchObject({
      isLiked: false,
      likesCount: 0,
    });
  });
});

describe("denúncias", () => {
  it("categoria obrigatória; «other» exige motivo; erros no formato único", async () => {
    const author = await account();
    const reporter = await account();
    const post = await makePost(author.user.id);
    const url = `/posts/${post.id}/report`;

    const noCategory = await request(app.server)
      .post(url)
      .set(bearer(reporter.token))
      .send({});
    expect(noCategory.status).toBe(400);
    expect(noCategory.body.error).toBe("validation_error");

    const noReason = await request(app.server)
      .post(url)
      .set(bearer(reporter.token))
      .send({ category: "other" });
    expect(noReason.status).toBe(400);
    expect(noReason.body.fields).toHaveProperty("reason");
  });

  it("não se denuncia o próprio post (400 own_post) nem um inexistente (404)", async () => {
    const author = await account();
    const post = await makePost(author.user.id);
    const own = await request(app.server)
      .post(`/posts/${post.id}/report`)
      .set(bearer(author.token))
      .send({ category: "spam" });
    expect(own.status).toBe(400);
    expect(own.body).toEqual({ error: "own_post" });

    const missing = await request(app.server)
      .post("/posts/0190a0a0-0000-7000-8000-000000000099/report")
      .set(bearer(author.token))
      .send({ category: "spam" });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: "not_found" });
  });

  it("criar (200 created), repetir (200 duplicate), retirar (200) e repetir retirar", async () => {
    const author = await account();
    const reporter = await account();
    const post = await makePost(author.user.id);
    const url = `/posts/${post.id}/report`;
    const send = () =>
      request(app.server)
        .post(url)
        .set(bearer(reporter.token))
        .send({ category: "offensive" });

    expect((await send()).body).toEqual({ outcome: "created" });
    expect((await send()).body).toEqual({ outcome: "duplicate" });

    const del = () =>
      request(app.server).delete(url).set(bearer(reporter.token));
    expect((await del()).body).toEqual({ withdrawn: true });
    expect((await del()).body).toEqual({ withdrawn: true });
    // Retirada continua a contar como «já denunciou» (D2).
    expect((await send()).body).toEqual({ outcome: "duplicate" });
  });

  it("estado da denúncia no feed é privado e actualizado sem esperar pela cache", async () => {
    const author = await account();
    const reporter = await account();
    const post = await makePost(author.user.id);
    const read = async (token?: string) => {
      const req = request(app.server).get("/posts");
      const res = await (token ? req.set(bearer(token)) : req);
      expect(res.status).toBe(200);
      return res.body.posts.find((p: { id: string }) => p.id === post.id);
    };
    expect(await read(reporter.token)).toMatchObject({
      viewerReportStatus: null,
    });
    expect(
      (
        await request(app.server)
          .post(`/posts/${post.id}/report`)
          .set(bearer(reporter.token))
          .send({ category: "spam" })
      ).status,
    ).toBe(200);
    expect(await read(reporter.token)).toMatchObject({
      viewerReportStatus: "open",
    });
    expect(await read(author.token)).toMatchObject({
      viewerReportStatus: null,
    });
    expect(await read()).not.toHaveProperty("viewerReportStatus");
    expect(
      (
        await request(app.server)
          .delete(`/posts/${post.id}/report`)
          .set(bearer(reporter.token))
      ).status,
    ).toBe(200);
    expect(await read(reporter.token)).toMatchObject({
      viewerReportStatus: "withdrawn",
    });
  });

  it("retirar sem nunca ter denunciado → 404", async () => {
    const author = await account();
    const reporter = await account();
    const post = await makePost(author.user.id);
    const res = await request(app.server)
      .delete(`/posts/${post.id}/report`)
      .set(bearer(reporter.token));
    expect(res.status).toBe(404);
  });

  it("a denúncia que escala o post tira-o do feed logo (invalida a cache)", async () => {
    const author = await account();
    const post = await makePost(author.user.id);
    expect((await request(app.server).get("/posts")).body.posts).toHaveLength(
      1,
    );

    const db = await getTestDb();
    for (let i = 0; i < 3; i++) {
      const reporter = await makeUserWithPassword();
      await db
        .update(users)
        .set({ createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000) })
        .where(eq(users.id, reporter.user.id));
      await makePost(reporter.user.id);
      const login = await request(app.server).post("/auth/login").send({
        username: reporter.user.username,
        password: reporter.plainPassword,
      });
      const res = await request(app.server)
        .post(`/posts/${post.id}/report`)
        .set(bearer(login.body.accessToken))
        .send({ category: "doctrine" });
      expect(res.body).toEqual({ outcome: "created" });
    }
    const feed = await request(app.server).get("/posts");
    expect(feed.body.posts.map((p: { id: string }) => p.id)).not.toContain(
      post.id,
    );
  });
});
