import { expect, test, type Page } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser } from "./helpers";
import { readE2ePosts } from "./postgres-e2e";
import { signIn } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173", serviceWorkers: "block" });
test.describe.configure({ timeout: 150_000 });

type Operation = {
  op_id: string;
  idempotency_key: string;
  type: string;
  payload: { title?: string };
};
type LocalOp = {
  id: string;
  idempotencyKey: string;
  status: string;
  attempts: number;
  nextAttemptAt: number;
};

async function localOperation(
  page: Page,
  title: string,
): Promise<LocalOp | undefined> {
  return page.evaluate(
    (title) =>
      new Promise<LocalOp | undefined>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onupgradeneeded = () => open.transaction?.abort();
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readonly");
          const req = tx.objectStore("outbox").getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(req.result.find((op) => op.payload?.title === title));
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    title,
  );
}

test("E10 gate: rede lenta e intermitente, resposta perdida e retry sem duplicados na UI e PostgreSQL", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  // Evitar sequências longas de dígitos que possam parecer um telefone.
  const title = `Gate-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  const card = page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await signIn(page, user);
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible();
  expect(readE2ePosts(title)).toEqual([]);

  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  const slow = {
    latency: 400,
    downloadThroughput: 50_000,
    uploadThroughput: 20_000,
  };
  const attempts: Operation[] = [];
  let firstId: string | undefined;
  let firstStatus: string | undefined;
  page.on("request", (request) => {
    if (request.url() !== `${E2E_API_URL}/sync` || request.method() !== "POST")
      return;
    const body = request.postDataJSON() as { operations: Operation[] };
    const op = body.operations.find((item) => item.payload.title === title);
    if (op) attempts.push(op);
  });
  await page.route(`${E2E_API_URL}/sync`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON() as { operations: Operation[] };
    const op = body.operations.find((item) => item.payload.title === title);
    if (!op) return route.continue();
    if (firstStatus !== undefined) return route.continue();
    // O backend real aceita o primeiro pedido, mas a resposta perde-se.
    // route.fetch usa o transporte do Playwright; o retry usa a rede Chromium lenta.
    const response = await route.fetch();
    const result = (await response.json()).results.find(
      (r: { op_id: string }) => r.op_id === op.op_id,
    );
    firstStatus = result?.status;
    firstId = result?.result?.post?.id;
    await route.abort("connectionreset");
  });

  try {
    await test.step("Guardar offline, sem qualquer linha na BD", async () => {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: true,
        ...slow,
      });
      await expect
        .poll(() => page.evaluate(() => navigator.onLine))
        .toBe(false);
      await page.getByRole("button", { name: /No que estás a pensar/ }).click();
      await page.getByLabel("Título").fill(title);
      await page
        .getByLabel("Conteúdo")
        .fill(
          "Partilha para verificar a recuperação de uma ligação intermitente.",
        );
      await page.getByRole("button", { name: "Publicar" }).click();
      await expect(page.getByText(title, { exact: true })).toHaveCount(1);
      await expect(page.getByText("Aguardando envio")).toBeVisible();
      await expect
        .poll(async () => (await localOperation(page, title))?.status)
        .toBe("pending");
      expect(attempts).toHaveLength(0);
      expect(readE2ePosts(title)).toEqual([]);
    });

    const original = await localOperation(page, title);
    if (!original) throw new Error("Operação não guardada.");
    await test.step("Reconectar lentamente e perder a primeira resposta", async () => {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        ...slow,
      });
      await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
      // Falhas transitórias voltam a pending; failed é reservado ao limite de tentativas.
      await expect
        .poll(() => localOperation(page, title), { timeout: 20_000 })
        .toMatchObject({
          status: "pending",
          attempts: 1,
          lastError: expect.objectContaining({ code: "network_error" }),
        });
      // Voltar offline antes de consultar a BD e antes de o backoff expirar.
      await cdp.send("Network.emulateNetworkConditions", {
        offline: true,
        ...slow,
      });
      await expect
        .poll(() => page.evaluate(() => navigator.onLine))
        .toBe(false);
      // O retry passa directamente pela rede Chromium, sem route.fetch/fulfill.
      await page.unroute(`${E2E_API_URL}/sync`);
      expect(firstStatus).toBe("applied");
      expect(firstId).toBeTruthy();
      expect(readE2ePosts(title)).toEqual([
        {
          id: firstId,
          status: "published",
          deleted: false,
          username: user.username,
        },
      ]);
    });

    await test.step("Interromper novamente e recuperar com a mesma chave", async () => {
      const failed = await localOperation(page, title);
      expect(failed).toMatchObject({
        id: original.id,
        idempotencyKey: original.idempotencyKey,
        attempts: 1,
      });
      // Aguardar o backoff real (não alterar IndexedDB nem relógio da aplicação).
      await expect
        .poll(() => Date.now() >= (failed?.nextAttemptAt ?? Infinity), {
          timeout: 30_000,
        })
        .toBe(true);
      expect(attempts).toHaveLength(1);
      const retry = page.waitForResponse(
        (res) => {
          if (
            res.url() !== `${E2E_API_URL}/sync` ||
            res.request().method() !== "POST"
          )
            return false;
          return (
            res.request().postDataJSON() as { operations: Operation[] }
          ).operations.some((op) => op.op_id === original.id);
        },
        { timeout: 60_000 },
      );
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        ...slow,
      });
      const response = await retry;
      expect(response.ok()).toBeTruthy();
      const result = (await response.json()).results.find(
        (r: { op_id: string }) => r.op_id === original.id,
      );
      expect(result).toMatchObject({
        status: "duplicate",
        result: { post: { id: firstId } },
      });
      expect(attempts).toHaveLength(2);
      for (const op of attempts)
        expect(op).toMatchObject({
          op_id: original.id,
          idempotency_key: original.idempotencyKey,
        });
      await expect
        .poll(async () => (await localOperation(page, title))?.status, {
          timeout: 30_000,
        })
        .toBe("synced");
      await expect(card).toHaveCount(1, { timeout: 20_000 });
      await expect(card.getByText("Publicado", { exact: true })).toBeVisible();
      await expect(page.getByText(title, { exact: true })).toHaveCount(1);
      expect(readE2ePosts(title)).toEqual([
        {
          id: firstId,
          status: "published",
          deleted: false,
          username: user.username,
        },
      ]);
    });
  } finally {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await cdp.detach();
  }

  await page.reload();
  await expect(card).toHaveCount(1, { timeout: 20_000 });
  await expect(card).toBeVisible();
  expect(attempts).toHaveLength(2);
  expect(readE2ePosts(title)).toEqual([
    {
      id: firstId,
      status: "published",
      deleted: false,
      username: user.username,
    },
  ]);
});
