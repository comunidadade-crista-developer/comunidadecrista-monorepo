import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { createTestUser, type TestUser, textToken } from "./helpers";
import { signIn } from "./session-helpers";

const apiUrl = process.env.VITE_API_URL ?? "http://localhost:3000";
test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: "http://localhost:4173" });

async function seed(request: APIRequestContext, user: TestUser) {
  const title = `Reconcile-${textToken()}`;
  const response = await request.post(`${apiUrl}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title,
      content: "Partilha para testar reconciliação.",
    },
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body.post.id).toBeTruthy();
  expect(body.post.status).toBe("published");
  return { title, id: body.post.id as string };
}

function card(page: Page, title: string) {
  return page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}

async function openFeed(page: Page, user: TestUser, title: string) {
  await signIn(page, user);
  await page.goto("/explore");
  await expect(card(page, title)).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

type LocalOp = {
  id: string;
  idempotencyKey: string;
  type: string;
  status: string;
  createdAt: number;
  payload: { postId?: string };
};

async function operations(page: Page, postId: string): Promise<LocalOp[]> {
  return page.evaluate(
    (id) =>
      new Promise<LocalOp[]>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readonly");
          const req = tx.objectStore("outbox").getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(
              req.result
                .filter((op) => op.payload?.postId === id)
                .sort((a, b) => a.createdAt - b.createdAt),
            );
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    postId,
  );
}

async function setRetry(page: Page, id: string, nextAttemptAt: number) {
  await page.evaluate(
    ({ id, nextAttemptAt }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readwrite");
          const store = tx.objectStore("outbox");
          const req = store.get(id);
          req.onsuccess = () => {
            if (!req.result) {
              tx.abort();
              return;
            }
            store.put({ ...req.result, nextAttemptAt, attempts: 1 });
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    { id, nextAttemptAt },
  );
}

async function toggle(page: Page, title: string, liked: boolean) {
  const item = card(page, title);
  await item
    .getByRole("button", { name: liked ? "Dar Amém" : "Remover Amém" })
    .click();
  await expect(
    item
      .getByRole("button", { name: liked ? "Remover Amém" : "Dar Amém" })
      .getByTestId("like-count"),
  ).toHaveText(liked ? "1" : "0");
}

test("intenções offline consecutivas mantêm ordem e estado final após reload", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  await openFeed(page, user, post.title);
  await context.setOffline(true);
  for (const liked of [true, false, true, false])
    await toggle(page, post.title, liked);
  const before = await operations(page, post.id);
  expect(before.map((op) => op.type)).toEqual([
    "post.like",
    "post.unlike",
    "post.like",
    "post.unlike",
  ]);
  expect(new Set(before.map((op) => op.idempotencyKey)).size).toBe(4);
  await page.reload();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Dar Amém" })
      .getByTestId("like-count"),
  ).toHaveText("0");
  await context.setOffline(false);
  await expect
    .poll(
      async () => (await operations(page, post.id)).map((op) => op.status),
      { timeout: 60_000 },
    )
    .toEqual(["synced", "synced", "synced", "synced"]);
  await context.setOffline(true);
  await page.reload();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Dar Amém" })
      .getByTestId("like-count"),
  ).toHaveText("0");
});

test("backoff bloqueia apenas intenções posteriores da mesma publicação", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const first = await seed(request, user);
  const other = await seed(request, user);
  await openFeed(page, user, first.title);
  await expect(card(page, other.title)).toBeVisible();
  await context.setOffline(true);
  await toggle(page, first.title, true);
  await toggle(page, first.title, false);
  await toggle(page, other.title, true);
  const queued = await operations(page, first.id);
  expect(queued.map((op) => op.type)).toEqual(["post.like", "post.unlike"]);
  // Simular o estado persistido por uma tentativa anterior, sem depender de sleep.
  await setRetry(page, queued[0]!.id, Date.now() + 600_000);
  await context.setOffline(false);
  await expect
    .poll(
      async () => (await operations(page, other.id)).map((op) => op.status),
      { timeout: 45_000 },
    )
    .toEqual(["synced"]);
  expect((await operations(page, first.id)).map((op) => op.status)).toEqual([
    "pending",
    "pending",
  ]);
  await setRetry(page, queued[0]!.id, Date.now() - 1);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect
    .poll(
      async () => (await operations(page, first.id)).map((op) => op.status),
      { timeout: 60_000 },
    )
    .toEqual(["synced", "synced"]);
  await expect(
    card(page, first.title)
      .getByRole("button", { name: "Dar Amém" })
      .getByTestId("like-count"),
  ).toHaveText("0");
});

test("falha local ao gravar Amém não altera contador nem cria operação", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  await openFeed(page, user, post.title);
  await context.setOffline(true);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      value: unknown,
      key?: IDBValidKey,
    ) {
      if (this.name === "outbox")
        throw new DOMException(
          "Falha de armazenamento simulada",
          "QuotaExceededError",
        );
      return put.call(this, value, key);
    };
  });
  const button = card(page, post.title).getByRole("button", {
    name: "Dar Amém",
  });
  await button.click();
  await expect(
    page.getByText("Não foi possível guardar o Amém.", { exact: true }),
  ).toBeVisible();
  await expect(button.getByTestId("like-count")).toHaveText("0");
  expect(await operations(page, post.id)).toEqual([]);
  // O reload restaura a implementação nativa do IndexedDB.
  await page.reload();
  await toggle(page, post.title, true);
  expect(await operations(page, post.id)).toHaveLength(1);
});

test("repetir Amém e remover Amém consecutivamente é idempotente na API", async ({
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  for (const liked of [true, false]) {
    const operation = {
      op_id: crypto.randomUUID(),
      idempotency_key: crypto.randomUUID(),
      type: liked ? "post.like" : "post.unlike",
      payload: { postId: post.id },
    };
    for (const status of ["applied", "duplicate"]) {
      const res = await request.post(`${apiUrl}/sync`, {
        headers: { Authorization: `Bearer ${user.accessToken}` },
        data: { operations: [operation] },
      });
      expect(res.ok()).toBeTruthy();
      expect((await res.json()).results).toEqual([
        expect.objectContaining({
          op_id: operation.op_id,
          status,
          result: expect.objectContaining({
            isLiked: liked,
            likesCount: liked ? 1 : 0,
          }),
        }),
      ]);
    }
  }
});
