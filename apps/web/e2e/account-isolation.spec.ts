import { expect, test, type Page } from "@playwright/test";
import { createTestUser, type TestUser } from "./helpers";
import { signOut, signIn } from "./session-helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: "http://localhost:4173" });

async function login(page: Page, user: TestUser) {
  await signIn(page, user);
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible({
    timeout: 20_000,
  });
}

async function publish(page: Page, title: string) {
  await page.getByRole("button", { name: /No que estás a pensar/ }).click();
  await page.getByLabel("Título").fill(title);
  await page
    .getByLabel("Conteúdo")
    .fill("Partilha para testar o isolamento da fila.");
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("dialog", { name: "Criar partilha" }),
  ).not.toBeVisible();
}

function publishedPost(page: Page, title: string) {
  return page.getByTestId("post-card").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
}

async function readQueuedPost(page: Page, title: string) {
  return page.evaluate(
    (title) =>
      new Promise<{
        id: string;
        ownerId: string | null;
        idempotencyKey: string;
        status: string;
      } | null>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onupgradeneeded = () => open.transaction?.abort();
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const database = open.result;
          const tx = database.transaction("outbox", "readonly");
          const req = tx.objectStore("outbox").getAll();
          tx.oncomplete = () => database.close();
          tx.onerror = () => {
            database.close();
            reject(tx.error);
          };
          req.onsuccess = () => {
            const row = req.result.find((op) => op.payload?.title === title);
            resolve(
              row
                ? {
                    id: row.id,
                    ownerId: row.ownerId,
                    idempotencyKey: row.idempotencyKey,
                    status: row.status,
                  }
                : null,
            );
          };
          req.onerror = () => reject(req.error);
        };
      }),
    title,
  );
}

// Não observar apenas o texto na UI: inspeccionar também o pedido /sync.
function syncContainsTitle(
  request: import("@playwright/test").Request,
  title: string,
) {
  if (
    request.method() !== "POST" ||
    new URL(request.url()).pathname !== "/sync"
  )
    return false;
  const body = request.postDataJSON() as {
    operations?: { payload?: { title?: string } }[];
  };
  return body.operations?.some((op) => op.payload?.title === title) ?? false;
}

test.describe("Isolamento da outbox por conta", () => {
  test("fila de A permanece privada enquanto B publica; A recupera a sua fila", async ({
    page,
    context,
  }) => {
    const a = await createTestUser();
    const b = await createTestUser();
    const titleA = `Owner-A-${crypto.randomUUID()}`;
    const titleB = `Owner-B-${crypto.randomUUID()}`;
    await login(page, a);
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    const ownerA = await page.evaluate(
      () => JSON.parse(localStorage.getItem("cc:user")!).id as string,
    );

    await context.setOffline(true);
    await publish(page, titleA);
    await expect(page.getByText(titleA, { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Aguardando envio")).toBeVisible();
    const original = await readQueuedPost(page, titleA);
    expect(original).toMatchObject({ ownerId: ownerA, status: "pending" });
    expect(original?.idempotencyKey).toBeTruthy();

    await signOut(page, { expectPending: true });
    await context.setOffline(false);

    const wrongAccountRequests: string[] = [];
    const observe = (request: import("@playwright/test").Request) => {
      if (syncContainsTitle(request, titleA))
        wrongAccountRequests.push(request.url());
    };
    page.on("request", observe);
    await login(page, b);
    const ownerB = await page.evaluate(
      () => JSON.parse(localStorage.getItem("cc:user")!).id as string,
    );
    expect(ownerB).not.toBe(ownerA);
    await publish(page, titleB);
    const postB = publishedPost(page, titleB);
    await expect(postB).toHaveCount(1, { timeout: 20_000 });
    await expect(postB.getByText(b.username, { exact: true })).toBeVisible();
    await expect(page.getByText(titleA, { exact: true })).toHaveCount(0);
    expect(await readQueuedPost(page, titleA)).toEqual(original);
    expect(await readQueuedPost(page, titleB)).toMatchObject({
      ownerId: ownerB,
      status: "synced",
    });
    expect(wrongAccountRequests).toHaveLength(0);
    page.off("request", observe);

    await signOut(page);
    // Registar a resposta antes do login: o sync começa imediatamente.
    const [response] = await Promise.all([
      page.waitForResponse((res) => syncContainsTitle(res.request(), titleA), {
        timeout: 30_000,
      }),
      signIn(page, a),
    ]);
    expect(response.ok()).toBeTruthy();
    const result = await response.json();
    expect(result.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          op_id: original!.id,
          status: "applied",
          result: expect.objectContaining({
            post: expect.objectContaining({
              title: titleA,
              author: { username: a.username },
            }),
          }),
        }),
      ]),
    );
    // Esperar pela gravação local antes de destruir o documento.
    await expect
      .poll(async () => (await readQueuedPost(page, titleA))?.status, {
        timeout: 20_000,
      })
      .toBe("synced");
    await page.goto("/explore");
    const postA = publishedPost(page, titleA);
    await expect(postA).toHaveCount(1, { timeout: 20_000 });
    await expect(postA.getByText(a.username, { exact: true })).toBeVisible();
    expect(await readQueuedPost(page, titleA)).toMatchObject({
      id: original!.id,
      ownerId: ownerA,
      idempotencyKey: original!.idempotencyKey,
      status: "synced",
    });
  });
  test("migração v3 → v7 preserva outbox e progresso mas elimina feeds sem proprietário", async ({
    page,
  }) => {
    const user = await createTestUser();
    const legacyTitle = `Legacy-${crypto.randomUUID()}`;
    const newTitle = `Current-${crypto.randomUUID()}`;
    const legacyId = crypto.randomUUID();

    // Preparar a versão anterior numa página da mesma origem sem executar a app.
    await page.route("**/e2e-legacy-seed", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Legacy seed</title>",
      }),
    );
    await page.goto("/e2e-legacy-seed");
    await page.evaluate(
      ({ legacyId, legacyTitle, username }) =>
        new Promise<void>((resolve, reject) => {
          // Dexie usa versões inteiras multiplicadas por 10 no IndexedDB nativo.
          const open = indexedDB.open("comunidade-crista", 30);
          open.onerror = () => reject(open.error);
          open.onupgradeneeded = () => {
            const database = open.result;
            const cards = database.createObjectStore("cards", {
              keyPath: "slug",
            });
            cards.createIndex("orderIndex", "orderIndex");
            cards.createIndex("cachedAt", "cachedAt");
            const feeds = database.createObjectStore("feeds", {
              keyPath: "key",
            });
            feeds.createIndex("cachedAt", "cachedAt");
            feeds.put({
              key: "recent|all|all|start",
              posts: [],
              nextCursor: null,
              cachedAt: Date.now(),
            });
            const readState = database.createObjectStore("readState", {
              keyPath: "slug",
            });
            readState.createIndex("updatedAt", "updatedAt");
            readState.put({
              slug: "legacy-study",
              read: true,
              understood: false,
              updatedAt: Date.now(),
            });
            const outbox = database.createObjectStore("outbox", {
              keyPath: "id",
            });
            for (const index of [
              "status",
              "type",
              "nextAttemptAt",
              "createdAt",
            ]) {
              outbox.createIndex(index, index);
            }
            const now = Date.now();
            const content = "Partilha local anterior à migração.";
            const payload = {
              category: "entendimento",
              title: legacyTitle,
              content,
            };
            outbox.put({
              id: legacyId,
              idempotencyKey: legacyId,
              type: "post.create",
              payload,
              localPost: {
                ...payload,
                id: legacyId,
                status: "published",
                likesCount: 0,
                isLiked: false,
                isMine: true,
                author: { username },
                gospelCardSlug: null,
                createdAt: new Date(now).toISOString(),
                publishedAt: new Date(now).toISOString(),
              },
              status: "pending",
              attempts: 0,
              nextAttemptAt: now,
              createdAt: now,
              updatedAt: now,
            });
          };
          open.onsuccess = () => {
            open.result.close();
            resolve();
          };
        }),
      { legacyId, legacyTitle, username: user.username },
    );
    await page.unroute("**/e2e-legacy-seed");

    const legacyRequests: string[] = [];
    page.on("request", (request) => {
      if (syncContainsTitle(request, legacyTitle))
        legacyRequests.push(request.url());
    });
    await login(page, user);
    await publish(page, newTitle);
    await expect(publishedPost(page, newTitle)).toHaveCount(1, {
      timeout: 20_000,
    });
    await expect(page.getByText(legacyTitle, { exact: true })).toHaveCount(0);
    expect(legacyRequests).toHaveLength(0);
    const migrated = await page.evaluate(
      () =>
        new Promise<{
          version: number;
          legacyFeed: unknown;
          readState: unknown;
          ownedStudyCount: number;
          reportPagesCount: number;
        }>((resolve, reject) => {
          const open = indexedDB.open("comunidade-crista");
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const database = open.result;
            const tx = database.transaction(
              ["feeds", "readState", "studyProgress", "reportPages"],
              "readonly",
            );
            const feed = tx.objectStore("feeds").get("recent|all|all|start");
            const study = tx.objectStore("readState").get("legacy-study");
            const ownedStudy = tx.objectStore("studyProgress").count();
            const reportPages = tx.objectStore("reportPages").count();
            tx.oncomplete = () => {
              const version = database.version;
              database.close();
              resolve({
                version,
                legacyFeed: feed.result ?? null,
                readState: study.result,
                ownedStudyCount: ownedStudy.result,
                reportPagesCount: reportPages.result,
              });
            };
            tx.onerror = () => {
              database.close();
              reject(tx.error);
            };
          };
        }),
    );
    expect(migrated.version).toBe(70);
    expect(migrated.reportPagesCount).toBe(0);
    expect(migrated.ownedStudyCount).toBe(0);
    expect(migrated.legacyFeed).toBeNull();
    expect(migrated.readState).toMatchObject({
      slug: "legacy-study",
      read: true,
    });
    expect(await readQueuedPost(page, legacyTitle)).toEqual({
      id: legacyId,
      ownerId: null,
      idempotencyKey: legacyId,
      status: "pending",
    });
  });
});

test.describe("Isolamento dos feeds por conta", () => {
  test("cache offline mantém Amém e propriedade da conta correcta", async ({
    page,
    context,
    request,
  }) => {
    const a = await createTestUser();
    const b = await createTestUser();
    const apiUrl = process.env.VITE_API_URL ?? "http://localhost:3000";
    const title = `Feed-owner-${crypto.randomUUID()}`;

    // Um único post público, criado e amado por A. B não lhe deu Amém.
    const created = await request.post(`${apiUrl}/posts`, {
      headers: {
        Authorization: `Bearer ${a.accessToken}`,
        "Idempotency-Key": crypto.randomUUID(),
      },
      data: {
        category: "entendimento",
        title,
        content: "Partilha para testar o cache por conta.",
      },
    });
    expect(created.ok()).toBeTruthy();
    const { post: seeded } = await created.json();
    expect(seeded.status).toBe("published");
    const liked = await request.post(`${apiUrl}/posts/${seeded.id}/like`, {
      headers: { Authorization: `Bearer ${a.accessToken}` },
    });
    expect(liked.ok()).toBeTruthy();
    expect(await liked.json()).toMatchObject({ isLiked: true });

    const post = publishedPost(page, title);
    const likedTab = page.getByRole("tab", { name: "Que eu amei" });
    const recentTab = page.getByRole("tab", { name: "Mais recente" });
    const assertA = async () => {
      await expect(
        post.getByRole("button", { name: "Remover Amém" }),
      ).toBeVisible({ timeout: 20_000 });
      const menu = post.getByRole("button", { name: "Menu da partilha" });
      await expect(menu).toBeVisible();
      await menu.click();
      await expect(
        page.getByRole("menuitem", { name: "Apagar", exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole("menuitem", { name: "Denunciar", exact: true }),
      ).toHaveCount(0);
      await page.keyboard.press("Escape");
    };
    const assertB = async () => {
      await expect(post.getByRole("button", { name: "Dar Amém" })).toBeVisible({
        timeout: 20_000,
      });
      const menu = post.getByRole("button", { name: "Menu da partilha" });
      await expect(menu).toBeVisible();
      await menu.click();
      await expect(
        page.getByRole("menuitem", { name: "Apagar", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("menuitem", { name: "Denunciar", exact: true }),
      ).toBeEnabled();
      await page.keyboard.press("Escape");
    };

    await test.step("A popula os caches recente e amado e reabre offline", async () => {
      await login(page, a);
      await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
      await assertA();
      await likedTab.click();
      await assertA();
      await context.setOffline(true);
      await page.reload();
      await assertA();
      await likedTab.click();
      await assertA();
      await context.setOffline(false);
    });

    await test.step("B sem cache não herda nenhum feed de A", async () => {
      await signOut(page);
      await signIn(page, b);
      await context.setOffline(true);
      await page.goto("/explore");
      await expect(
        page.getByRole("heading", { name: "Algo falhou" }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(post).toHaveCount(0);
      await likedTab.click();
      await expect(
        page.getByRole("heading", { name: "Algo falhou" }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(post).toHaveCount(0);
      await context.setOffline(false);
    });

    await test.step("B popula o seu cache e vê os seus próprios estados offline", async () => {
      await page.reload();
      await assertB();
      await likedTab.click();
      await expect(
        page.getByRole("heading", {
          name: "Ainda não gostaste de nenhuma partilha",
        }),
      ).toBeVisible({ timeout: 20_000 });
      await context.setOffline(true);
      await page.reload();
      await assertB();
      await likedTab.click();
      await expect(
        page.getByRole("heading", {
          name: "Ainda não gostaste de nenhuma partilha",
        }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(post).toHaveCount(0);
      await context.setOffline(false);
    });

    await test.step("A recupera o seu cache original sem a rede", async () => {
      await signOut(page);
      await signIn(page, a);
      await context.setOffline(true);
      await page.goto("/explore");
      await assertA();
      await likedTab.click();
      await assertA();
      await recentTab.click();
      await assertA();
      await context.setOffline(false);
    });
  });

  test("publicar enquanto o filtro Que eu amei está activo não altera esse filtro", async ({
    page,
  }) => {
    const user = await createTestUser();
    const title = `Filter-${crypto.randomUUID()}`;
    await login(page, user);
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Ainda não gostaste de nenhuma partilha",
      }),
    ).toBeVisible({ timeout: 20_000 });

    // O feed amado já está em cache. A publicação não pertence a esse filtro.
    const [syncResponse, feedResponse] = await Promise.all([
      page.waitForResponse((res) => syncContainsTitle(res.request(), title), {
        timeout: 30_000,
      }),
      page.waitForResponse(
        (res) => {
          const url = new URL(res.url());
          return (
            res.request().method() === "GET" &&
            url.pathname.endsWith("/posts") &&
            url.searchParams.get("filter") === "liked" &&
            res.ok()
          );
        },
        { timeout: 30_000 },
      ),
      publish(page, title),
    ]);
    expect(syncResponse.ok()).toBeTruthy();
    const result = await syncResponse.json();
    expect(result.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "applied",
          result: expect.objectContaining({
            post: expect.objectContaining({
              title,
              isLiked: false,
              status: "published",
            }),
          }),
        }),
      ]),
    );
    expect(await feedResponse.json()).toMatchObject({ posts: [] });
    await expect(
      page.getByRole("heading", {
        name: "Ainda não gostaste de nenhuma partilha",
      }),
    ).toBeVisible();
    await expect(publishedPost(page, title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Mais recente" }).click();
    await expect(publishedPost(page, title)).toHaveCount(1, {
      timeout: 20_000,
    });
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Ainda não gostaste de nenhuma partilha",
      }),
    ).toBeVisible();
    await expect(publishedPost(page, title)).toHaveCount(0);
  });
});
