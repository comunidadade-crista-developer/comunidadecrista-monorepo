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

function nextResult(page: Page, id: string, type: string) {
  return page
    .waitForResponse(
      (response) => {
        const req = response.request();
        if (
          req.method() !== "POST" ||
          new URL(response.url()).pathname !== "/sync"
        )
          return false;
        return req
          .postDataJSON()
          .operations.some(
            (op: { type: string; payload: { postId?: string } }) =>
              op.type === type && op.payload.postId === id,
          );
      },
      { timeout: 45_000 },
    )
    .then(async (response) => {
      expect(response.ok()).toBeTruthy();
      const op = response
        .request()
        .postDataJSON()
        .operations.find(
          (entry: { type: string; payload: { postId?: string } }) =>
            entry.type === type && entry.payload.postId === id,
        );
      const body = await response.json();
      return body.results.find(
        (entry: { op_id: string }) => entry.op_id === op.op_id,
      );
    });
}

async function state(page: Page, id: string, type: string) {
  return page.evaluate(
    ({ id, type }) =>
      new Promise<string | undefined>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readonly");
          const req = tx.objectStore("outbox").getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(
              req.result.find(
                (op) => op.type === type && op.payload?.postId === id,
              )?.status,
            );
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    { id, type },
  );
}

test("Amém offline persiste após reload e usa resultado definitivo do servidor", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  await openFeed(page, user, post.title);
  await context.setOffline(true);
  await card(page, post.title)
    .getByRole("button", { name: "Dar Amém" })
    .click();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Remover Amém" })
      .getByTestId("like-count"),
  ).toHaveText("1");
  await page.reload();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Remover Amém" })
      .getByTestId("like-count"),
  ).toHaveText("1", { timeout: 20_000 });
  const response = nextResult(page, post.id, "post.like");
  await context.setOffline(false);
  expect(await response).toMatchObject({
    status: "applied",
    result: { isLiked: true, likesCount: 1 },
  });
  await expect.poll(() => state(page, post.id, "post.like")).toBe("synced");
  await context.setOffline(true);
  await page.reload();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Remover Amém" })
      .getByTestId("like-count"),
  ).toHaveText("1", { timeout: 20_000 });
});

test("Amém rejeitado por publicação apagada remove cache e explica motivo", async ({
  page,
  context,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const post = await seed(request, author);
  const witness = await seed(request, author);
  await openFeed(page, reader, post.title);
  await context.setOffline(true);
  await card(page, post.title)
    .getByRole("button", { name: "Dar Amém" })
    .click();
  await expect(
    card(page, post.title)
      .getByRole("button", { name: "Remover Amém" })
      .getByTestId("like-count"),
  ).toHaveText("1");
  const deleted = await request.delete(`${apiUrl}/posts/${post.id}`, {
    headers: { Authorization: `Bearer ${author.accessToken}` },
  });
  expect(deleted.ok()).toBeTruthy();
  const response = nextResult(page, post.id, "post.like");
  await context.setOffline(false);
  expect(await response).toMatchObject({
    status: "rejected",
    error: { code: "not_found" },
  });
  await expect(
    page.getByText("A partilha já não está disponível.", { exact: true }),
  ).toBeVisible();
  await expect(card(page, post.title)).toHaveCount(0);
  await expect.poll(() => state(page, post.id, "post.like")).toBe("rejected");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible();
  // Aguardar a resolução do feed local (não validar apenas a fase de loading).
  await expect(card(page, witness.title)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, post.title)).toHaveCount(0);
});

test("eliminação offline permanece oculta após reload e é confirmada pelo servidor", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  const witness = await seed(request, user);
  await openFeed(page, user, post.title);
  await expect(card(page, witness.title)).toBeVisible();
  await context.setOffline(true);
  await card(page, post.title)
    .getByRole("button", { name: "Menu da partilha" })
    .click();
  await page.getByRole("menuitem", { name: "Apagar" }).click();
  await page
    .getByRole("dialog", { name: "Apagar partilha?" })
    .getByRole("button", { name: "Apagar", exact: true })
    .click();
  await expect(card(page, post.title)).toHaveCount(0);
  await page.reload();
  await expect(card(page, witness.title)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, post.title)).toHaveCount(0);
  const response = nextResult(page, post.id, "post.delete");
  await context.setOffline(false);
  expect(await response).toMatchObject({
    status: "applied",
    result: { deleted: true },
  });
  await expect.poll(() => state(page, post.id, "post.delete")).toBe("synced");
  await context.setOffline(true);
  await page.reload();
  await expect(card(page, witness.title)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, post.title)).toHaveCount(0);
});

test("cancelar eliminação não cria operação nem remove a partilha", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const post = await seed(request, user);
  await openFeed(page, user, post.title);
  await context.setOffline(true);
  const target = card(page, post.title);
  await target.getByRole("button", { name: "Menu da partilha" }).click();
  await page.getByRole("menuitem", { name: "Apagar" }).click();
  const dialog = page.getByRole("dialog", { name: "Apagar partilha?" });
  await expect(dialog).toBeVisible();
  expect(await state(page, post.id, "post.delete")).toBeUndefined();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(target).toBeVisible();
  expect(await state(page, post.id, "post.delete")).toBeUndefined();
  await page.reload();
  await expect(target).toBeVisible({ timeout: 20_000 });
  expect(await state(page, post.id, "post.delete")).toBeUndefined();
});

test("leitor não tem acção de apagar uma partilha alheia", async ({
  page,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const post = await seed(request, author);
  await openFeed(page, reader, post.title);
  const target = card(page, post.title);
  const menu = target.getByRole("button", { name: "Menu da partilha" });
  if (await menu.count()) await menu.click();
  await expect(
    page.getByRole("menuitem", { name: "Apagar", exact: true }),
  ).toHaveCount(0);
  expect(await state(page, post.id, "post.delete")).toBeUndefined();
});
