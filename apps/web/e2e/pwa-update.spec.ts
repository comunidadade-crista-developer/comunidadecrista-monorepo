import { expect, test, type Page } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, textToken } from "./helpers";
import { readE2ePosts } from "./postgres-e2e";
import {
  LOCK_PAGE,
  startUpdateServer,
  UPDATE_ORIGIN,
} from "./pwa-update-server";
import { signIn } from "./session-helpers";

test.use({ baseURL: UPDATE_ORIGIN, serviceWorkers: "allow" });
test.describe.configure({ timeout: 120_000 });

let deployment: Awaited<ReturnType<typeof startUpdateServer>>;
test.beforeAll(async () => {
  test.setTimeout(300_000);
  deployment = await startUpdateServer();
});
test.afterAll(async () => {
  await deployment?.close();
});

type LocalOp = {
  id: string;
  ownerId: string;
  idempotencyKey: string;
  type: string;
  payload: { title: string; content: string };
  status: string;
  attempts: number;
};

async function readOps(page: Page, title: string) {
  return page.evaluate(
    (title) =>
      new Promise<LocalOp[]>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onupgradeneeded = () => open.transaction?.abort();
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readonly");
          const req = tx.objectStore("outbox").getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(req.result.filter((op) => op.payload?.title === title));
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    title,
  );
}

test("Gate E11.E.3: actualização PWA conserva a mesma operação offline", async ({
  page,
  context,
  request,
}) => {
  deployment.reset();
  const user = await createTestUser();
  const title = `PWA-update-${textToken()}`;
  const content = "Partilha pendente durante a actualização da PWA.";
  const marker = page.locator("html");
  await signIn(page, user);
  await page.goto("/explore");
  await expect(marker).toHaveAttribute("data-e11e-build", "A");
  await page.waitForFunction(
    () => navigator.serviceWorker.controller?.state === "activated",
  );
  const responseA = await request.get(`${UPDATE_ORIGIN}/sw.js`);
  expect(responseA.ok()).toBe(true);
  expect(await responseA.text()).toBe(deployment.swA);
  const owner = await page.evaluate(() => {
    const cached = localStorage.getItem("cc:user");
    if (!cached) throw new Error("Conta não guardada");
    return (JSON.parse(cached) as { id: string }).id;
  });
  expect(owner).toBeTruthy();

  // O lock pertence à página inerte, não ao documento que pode recarregar
  // automaticamente durante a activação do SW. Nenhum pedido é interceptado.
  const guard = await context.newPage();
  let updatedPage: Page | undefined;
  try {
    await guard.goto(`${UPDATE_ORIGIN}${LOCK_PAGE}`);
    await expect(guard).toHaveTitle("Outbox lock E2E");
    await guard.waitForFunction(
      () => navigator.serviceWorker.controller?.state === "activated",
    );
    const lockName = `comunidade-crista:outbox:${owner}`;
    await guard.evaluate((name) => {
      const old = navigator.serviceWorker.controller;
      document.documentElement.dataset.worker = "A";
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (
          navigator.serviceWorker.controller &&
          navigator.serviceWorker.controller !== old
        ) {
          document.documentElement.dataset.worker = "B";
        }
      });
      // O evento de libertação resolve a promessa dentro do callback do lock.
      const release = new Promise<void>((done) => {
        document.addEventListener("e11e-release", () => done(), { once: true });
      });
      void navigator.locks.request(name, async () => {
        document.documentElement.dataset.lock = "held";
        await release;
        document.documentElement.dataset.lock = "released";
      });
    }, lockName);
    await expect(guard.locator("html")).toHaveAttribute("data-lock", "held");
    await page.bringToFront();
    await context.setOffline(true);
    await page.getByRole("button", { name: /No que estás a pensar/ }).click();
    await page.getByLabel("Título").fill(title);
    await page.getByLabel("Conteúdo").fill(content);
    await page.getByRole("button", { name: "Publicar" }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText("Aguardando envio")).toBeVisible();
    await expect.poll(() => readOps(guard, title)).toHaveLength(1);
    const original = (await readOps(guard, title))[0];
    if (!original) throw new Error("Operação original ausente");
    expect(original).toMatchObject({
      ownerId: owner,
      type: "post.create",
      status: "pending",
      attempts: 0,
      payload: { title, content },
    });
    expect(original.id).toBeTruthy();
    expect(original.idempotencyKey).toBeTruthy();
    expect(readE2ePosts(title)).toEqual([]);

    deployment.activateB();
    const responseB = await request.get(`${UPDATE_ORIGIN}/sw.js`);
    expect(responseB.ok()).toBe(true);
    expect(await responseB.text()).toBe(deployment.swB);
    await context.setOffline(false);
    // update() verifica o script real no servidor; não forçar skipWaiting.
    await guard.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error("SW não registado");
      await registration.update();
    });
    await expect(guard.locator("html")).toHaveAttribute("data-worker", "B", {
      timeout: 30_000,
    });
    await guard.waitForFunction(
      () => navigator.serviceWorker.controller?.state === "activated",
    );
    await expect(guard.locator("html")).toHaveAttribute("data-lock", "held");
    const held = await guard.evaluate(async (name) => {
      const locks = await navigator.locks.query();
      return (locks.held ?? []).filter((lock) => lock.name === name).length;
    }, lockName);
    expect(held).toBe(1);
    expect(await readOps(guard, title)).toEqual([original]);
    expect(readE2ePosts(title)).toEqual([]);

    // Executar o novo bundle offline prova que foi precached pelo novo SW.
    // Fechar A evita uma corrida com o reload automático de registerSW.
    // O contexto, a página guard, o SW e o IndexedDB continuam intactos.
    await page.close();
    await context.setOffline(true);
    const updated = await context.newPage();
    updatedPage = updated;
    await updated.goto(`${UPDATE_ORIGIN}/explore`);
    expect(await updated.evaluate(() => navigator.onLine)).toBe(false);
    await expect(updated.locator("html")).toHaveAttribute(
      "data-e11e-build",
      "B",
      { timeout: 20_000 },
    );
    await updated.waitForFunction(
      () => navigator.serviceWorker.controller?.state === "activated",
    );
    await expect(
      updated.getByRole("heading", { name: "Comunhão" }),
    ).toBeVisible();
    await expect(updated.getByText(title, { exact: true })).toBeVisible();
    await expect(updated.getByText("Aguardando envio")).toBeVisible();
    expect(await readOps(guard, title)).toEqual([original]);
    expect(readE2ePosts(title)).toEqual([]);

    await context.setOffline(false);
    await guard.evaluate(() =>
      document.dispatchEvent(new Event("e11e-release")),
    );
    await expect(guard.locator("html")).toHaveAttribute(
      "data-lock",
      "released",
    );
    await expect
      .poll(() => readOps(guard, title), { timeout: 40_000 })
      .toEqual([
        expect.objectContaining({
          id: original.id,
          ownerId: owner,
          idempotencyKey: original.idempotencyKey,
          status: "synced",
          attempts: 1,
          payload: original.payload,
        }),
      ]);
    const post = updated.getByTestId("post-card").filter({
      has: updated.getByRole("heading", { name: title, exact: true }),
    });
    await expect(post).toHaveCount(1);
    await expect(post).toBeVisible();
    await expect(updated.getByText("Aguardando envio")).toHaveCount(0);
    await expect(updated.getByText(title, { exact: true })).toHaveCount(1);
    const rows = readE2ePosts(title);
    expect(rows).toEqual([
      expect.objectContaining({
        status: "published",
        deleted: false,
        username: user.username,
      }),
    ]);
    const confirmed = await updated.evaluate(
      async ({ url, title }) => {
        const access = localStorage.getItem("cc:access");
        if (!access) throw new Error("Sessão ausente após sincronização");
        const response = await fetch(`${url}/sync/bootstrap`, {
          headers: { Authorization: `Bearer ${access}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`Bootstrap HTTP ${response.status}`);
        const body = (await response.json()) as {
          myPostsTruncated: boolean;
          myPosts: { id: string; title: string; creationKey?: string }[];
        };
        return {
          truncated: body.myPostsTruncated,
          posts: body.myPosts
            .filter((post) => post.title === title)
            .map(({ id, creationKey }) => ({ id, creationKey })),
        };
      },
      { url: E2E_API_URL, title },
    );
    expect(confirmed).toEqual({
      truncated: false,
      posts: [{ id: rows[0]!.id, creationKey: original.idempotencyKey }],
    });
    await updated.reload();
    await expect(updated.locator("html")).toHaveAttribute(
      "data-e11e-build",
      "B",
    );
    await expect(post).toHaveCount(1);
    await expect(post).toBeVisible();
    await expect(updated.getByText(title, { exact: true })).toHaveCount(1);
    expect(readE2ePosts(title)).toEqual(rows);
  } finally {
    // Fechar a aplicação primeiro, evitando um envio tardio após uma falha.
    if (!page.isClosed()) await page.close();
    await updatedPage?.close();
    await guard.close();
    await context.setOffline(false);
  }
});
