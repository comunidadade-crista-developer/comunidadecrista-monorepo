import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { createTestUser, type TestUser, textToken } from "./helpers";
import { signIn, signOut } from "./session-helpers";

const apiUrl = process.env.VITE_API_URL ?? "http://localhost:3000";
test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: "http://localhost:4173" });

async function seed(request: APIRequestContext, user: TestUser) {
  const title = `Report-${textToken()}`;
  const response = await request.post(`${apiUrl}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title,
      content: "Partilha para testar denúncias.",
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

async function menu(page: Page, title: string) {
  await card(page, title)
    .getByRole("button", { name: "Menu da partilha" })
    .click();
}

test("denúncia offline persiste e retirada definitiva também sincroniza offline", async ({
  page,
  context,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const post = await seed(request, author);
  await openFeed(page, reader, post.title);
  await context.setOffline(true);
  await menu(page, post.title);
  await page.getByRole("menuitem", { name: "Denunciar", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Por que motivo denuncias esta partilha?",
  });
  await dialog.getByRole("radio", { name: "Outro motivo" }).check();
  await expect(
    dialog.getByRole("button", { name: "Denunciar" }),
  ).toBeDisabled();
  await dialog
    .getByRole("textbox", { name: /Motivo/ })
    .fill("Motivo para teste de denúncia.");
  await dialog.getByRole("button", { name: "Denunciar" }).click();
  await expect(dialog).not.toBeVisible();
  await expect.poll(() => state(page, post.id, "post.report")).toBe("pending");
  await page.reload();
  await expect(card(page, post.title)).toBeVisible();
  await menu(page, post.title);
  await expect(
    page.getByRole("menuitem", { name: "Denúncia a sincronizar" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  const report = nextResult(page, post.id, "post.report");
  await context.setOffline(false);
  expect(await report).toMatchObject({
    status: "applied",
    result: { outcome: "created", viewerReportStatus: "open" },
  });
  await expect.poll(() => state(page, post.id, "post.report")).toBe("synced");
  await context.setOffline(true);
  await page.reload();
  await expect(card(page, post.title)).toBeVisible();
  await menu(page, post.title);
  await page.getByRole("menuitem", { name: "Cancelar denúncia" }).click();
  await page
    .getByRole("dialog", { name: "Cancelar denúncia?" })
    .getByRole("button", { name: "Retirar denúncia" })
    .click();
  await expect
    .poll(() => state(page, post.id, "post.unreport"))
    .toBe("pending");
  const withdrawal = nextResult(page, post.id, "post.unreport");
  await context.setOffline(false);
  expect(await withdrawal).toMatchObject({
    status: "applied",
    result: { withdrawn: true, viewerReportStatus: "withdrawn" },
  });
  await expect.poll(() => state(page, post.id, "post.unreport")).toBe("synced");
  await context.setOffline(true);
  await page.reload();
  await expect(card(page, post.title)).toBeVisible();
  await menu(page, post.title);
  await expect(
    page.getByRole("menuitem", { name: "Denúncia retirada" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("menuitem", { name: "Denunciar", exact: true }),
  ).toHaveCount(0);
});

test("cancelar formulário não cria denúncia e autor não pode denunciar", async ({
  page,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const post = await seed(request, author);
  await openFeed(page, reader, post.title);
  await menu(page, post.title);
  await page.getByRole("menuitem", { name: "Denunciar", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Por que motivo denuncias esta partilha?",
  });
  await dialog.getByRole("radio", { name: "Spam ou publicidade" }).check();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  expect(await state(page, post.id, "post.report")).toBeUndefined();
  await signOut(page);
  await openFeed(page, author, post.title);
  await menu(page, post.title);
  await expect(
    page.getByRole("menuitem", { name: "Denunciar", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Apagar" })).toBeVisible();
});
