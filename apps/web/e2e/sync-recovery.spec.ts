import {
  expect,
  test,
  type Page,
  type Request,
  type Route,
} from "@playwright/test";
import { createTestUser } from "./helpers";
import { readE2ePosts } from "./postgres-e2e";
import { openProfile, signIn } from "./session-helpers";

test.describe.configure({ timeout: 120_000 });
// Interceptar a resposta real sem interferência do service worker.
// A persistência da PWA offline continua coberta por sync.spec.ts.
test.use({ baseURL: "http://localhost:4173", serviceWorkers: "block" });

function operation(request: Request, title: string) {
  if (
    request.method() !== "POST" ||
    new URL(request.url()).pathname !== "/sync"
  )
    return undefined;
  const body = request.postDataJSON() as {
    operations: {
      op_id: string;
      idempotency_key: string;
      payload: { title?: string };
    }[];
  };
  return body.operations.find((op) => op.payload.title === title);
}

type LocalOp = {
  id: string;
  ownerId: string;
  idempotencyKey: string;
  status: string;
  attempts: number;
  lastError?: { code: string };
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

async function readOp(page: Page, title: string) {
  return (await readOps(page, title))[0];
}

async function openOwnPosts(page: Page) {
  await openProfile(page);
  await page.getByRole("link", { name: /As minhas partilhas/ }).click();
  await expect(page).toHaveURL(/\/profile\/posts$/);
}

async function publish(page: Page, title: string) {
  await page.getByRole("button", { name: /No que estás a pensar/ }).click();
  await page.getByLabel("Título").fill(title);
  await page
    .getByLabel("Conteúdo")
    .fill("Teste de recuperação de envio interrompido.");
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(
    page.getByRole("dialog", { name: "Criar partilha" }),
  ).not.toBeVisible();
}

function post(page: Page, title: string) {
  return page.getByTestId("post-card").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
}

for (const accepted of [false, true]) {
  test(`envio interrompido ${accepted ? "após" : "antes de"} aceitação → recupera a mesma operação`, async ({
    page,
    context,
  }) => {
    const user = await createTestUser();
    const title = `Interrupted-${crypto.randomUUID()}`;
    await signIn(page, user);
    await page.goto("/explore");

    let firstStatus: string | undefined;
    let firstPostId: string | undefined;
    let interceptedRoute: Route | undefined;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/sync", async (route) => {
      const op = operation(route.request(), title);
      if (!op) return route.continue();
      if (accepted) {
        const response = await route.fetch();
        const body = await response.json();
        const result = body.results.find(
          (r: { op_id: string }) => r.op_id === op.op_id,
        );
        firstStatus = result?.status;
        firstPostId = result?.result?.post?.id;
      }
      interceptedRoute = route;
      // Manter a intercepção até o teste terminar o documento. Na variante
      // sem aceitação, abortar só depois de confirmar a pausa do JavaScript.
      await gate;
    });

    try {
      await publish(page, title);
      await expect
        .poll(() => !!interceptedRoute, { timeout: 20_000 })
        .toBe(true);
      const original = await readOp(page, title);
      expect(original).toMatchObject({ status: "syncing", attempts: 1 });
      if (!original) throw new Error("Operação não encontrada");
      if (accepted) {
        expect(firstStatus).toBe("applied");
        expect(firstPostId).toBeTruthy();
      }

      // Guardar o token antes de suspender o documento original.
      const accessBefore = await page.evaluate(() =>
        localStorage.getItem("cc:access"),
      );
      expect(accessBefore).toBeTruthy();
      if (!interceptedRoute) throw new Error("Pedido não interceptado");

      const cdp = await context.newCDPSession(page);
      if (!accepted) {
        // Page.setWebLifecycleState(frozen) não é uma barreira de execução JS:
        // o catch do fetch pode correr após abort() e gravar pending/backoff.
        // Confirmar a pausa do debugger antes de abortar, e terminar o renderer
        // sem o retomar. Não desligar o debugger nem fazer resume antes do crash.
        await cdp.send("Debugger.enable");
        let paused = false;
        let resumed = false;
        cdp.once("Debugger.paused", () => {
          paused = true;
        });
        cdp.on("Debugger.resumed", () => {
          resumed = true;
        });
        // Runtime.evaluate fica pendente enquanto o renderer está pausado e
        // pode rejeitar quando este termina. Instalar o handler imediatamente.
        const evaluation = cdp
          .send("Runtime.evaluate", {
            expression: "debugger; void 0",
          })
          .catch(() => undefined);
        await expect
          .poll(() => paused, {
            timeout: 10_000,
            message: "O debugger deve confirmar a pausa do JavaScript",
          })
          .toBe(true);
        expect(
          readE2ePosts(title),
          "Antes do aborto, a API não deve ter criado o post",
        ).toEqual([]);
        await interceptedRoute.abort("aborted");
        expect(resumed, "O JavaScript não deve retomar após o aborto").toBe(
          false,
        );
        // O comando CDP pode rejeitar por terminar o próprio target. O evento
        // crash, e não a resolução do comando, é a confirmação da interrupção.
        const crashed = page.waitForEvent("crash", { timeout: 10_000 });
        const crashCommand = cdp.send("Page.crash").catch(() => undefined);
        await crashed;
        await page.close();
        await Promise.all([evaluation, crashCommand]);
      } else {
        // Preservar a sequência após aceitação já validada: resposta real
        // retida, congelamento e fecho sem resolver a intercepção.
        await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
        await page.close();
      }
      release();
      if (!accepted) {
        expect(
          readE2ePosts(title),
          "O fecho não deve encaminhar a criação abortada",
        ).toEqual([]);
      }

      // Confirmar no servidor, antes de qualquer reenvio pela nova página.
      const apiUrl = process.env.VITE_API_URL ?? "http://localhost:3000";
      const before = await context.request.get(`${apiUrl}/sync/bootstrap`, {
        headers: { Authorization: `Bearer ${accessBefore}` },
      });
      expect(before.ok()).toBeTruthy();
      const beforeData = await before.json();
      expect(beforeData.myPostsTruncated).toBe(false);
      const matchingBefore = beforeData.myPosts.filter(
        (p: { title: string }) => p.title === title,
      );
      expect(matchingBefore).toEqual(
        accepted ? [expect.objectContaining({ id: firstPostId, title })] : [],
      );
      expect(readE2ePosts(title)).toEqual(
        accepted
          ? [
              {
                id: firstPostId,
                status: "published",
                deleted: false,
                username: user.username,
              },
            ]
          : [],
      );
      const reopened = await context.newPage();
      // Uma página inerte da mesma origem permite observar IndexedDB e os locks
      // antes de arrancar React/SyncManager. Não altera a operação nem os tokens.
      const probePath = "**/__e2e-recovery-probe";
      await reopened.route(probePath, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><title>Recovery probe</title>",
        }),
      );
      await reopened.goto("/__e2e-recovery-probe");
      await reopened.unroute(probePath);
      const lockName = `comunidade-crista:outbox:${original.ownerId}`;
      await expect
        .poll(
          () =>
            reopened.evaluate(async (name) => {
              const locks = await navigator.locks.query();
              return [...(locks.held ?? []), ...(locks.pending ?? [])].filter(
                (lock) => lock.name === name,
              ).length;
            }, lockName),
          {
            timeout: 20_000,
            message: "O documento fechado deve libertar o lock da outbox",
          },
        )
        .toBe(0);
      expect(
        await readOp(reopened, title),
        "A interrupção deve conservar a operação em syncing",
      ).toMatchObject({
        id: original.id,
        ownerId: original.ownerId,
        idempotencyKey: original.idempotencyKey,
        status: "syncing",
        attempts: 1,
      });

      // Interceptar antes de arrancar a aplicação. Observar separadamente o
      // pedido, a resposta real da API e a entrega dessa resposta ao browser.
      let retry:
        | {
            opId: string;
            key: string;
            httpStatus: number;
            result?: {
              status?: string;
              result?: { post?: { id?: string } };
            };
          }
        | undefined;
      let retryRequested = false;
      let retryError: string | undefined;
      let releaseRetry!: () => void;
      const retryGate = new Promise<void>((resolve) => {
        releaseRetry = resolve;
      });
      await reopened.route("**/sync", async (route) => {
        const op = operation(route.request(), title);
        if (!op) return route.continue();
        retryRequested = true;
        try {
          const actual = await route.fetch();
          const body = await actual.json();
          retry = {
            opId: op.op_id,
            key: op.idempotency_key,
            httpStatus: actual.status(),
            result: body.results?.find(
              (r: { op_id: string }) => r.op_id === op.op_id,
            ),
          };
          if (accepted) await retryGate;
          await route.fulfill({ response: actual });
        } catch (err) {
          // Não deixar uma excepção no handler converter-se num timeout opaco.
          retryError = err instanceof Error ? err.name : "unknown";
          await route.abort().catch(() => {});
        }
      });
      try {
        await reopened.goto("/explore");
        await expect(reopened).toHaveURL(/\/explore$/, { timeout: 20_000 });
        await expect(
          reopened.getByRole("heading", { name: "Comunhão" }),
        ).toBeVisible({ timeout: 20_000 });
        await expect
          .poll(() => retryRequested, {
            timeout: 20_000,
            message: "A reabertura autenticada deve iniciar o reenvio",
          })
          .toBe(true);
        await expect
          .poll(() => Boolean(retry || retryError), {
            timeout: 30_000,
            message: "O reenvio deve receber uma resposta real da API",
          })
          .toBe(true);
        expect(
          retryError,
          "Falha no handler de intercepção do retry",
        ).toBeUndefined();
        expect(retry).toMatchObject({
          opId: original.id,
          key: original.idempotencyKey,
          httpStatus: 200,
        });
        expect(retry?.result?.status).toBe(accepted ? "duplicate" : "applied");
        if (accepted) {
          expect(retry?.result?.result?.post?.id).toBe(firstPostId);
          await expect(post(reopened, title)).toBeVisible({ timeout: 20_000 });
          await expect(
            reopened.getByRole("heading", { name: title, exact: true }),
          ).toHaveCount(1);
          expect(await readOp(reopened, title)).toMatchObject({
            id: original.id,
            idempotencyKey: original.idempotencyKey,
            status: "syncing",
            attempts: 2,
          });
          await openOwnPosts(reopened);
          await expect(reopened.getByText(/1 na fila local\./)).toBeVisible();
          await expect(post(reopened, title)).toBeVisible();
          await expect(
            reopened.getByRole("heading", { name: title, exact: true }),
          ).toHaveCount(1);
          await reopened.locator('a[href="/explore"]:visible').first().click();
          await expect(post(reopened, title)).toBeVisible();
        }
      } finally {
        releaseRetry();
      }
      const result = retry?.result;
      const serverId = result?.result?.post?.id;
      expect(serverId).toBeTruthy();
      if (accepted) expect(serverId).toBe(firstPostId);
      await expect
        .poll(async () => (await readOp(reopened, title))?.status, {
          timeout: 20_000,
        })
        .toBe("synced");
      expect(await readOp(reopened, title)).toMatchObject({
        id: original.id,
        ownerId: original.ownerId,
        idempotencyKey: original.idempotencyKey,
        attempts: 2,
      });
      await expect(post(reopened, title)).toHaveCount(1, { timeout: 20_000 });
      await reopened.reload();
      await expect(post(reopened, title)).toHaveCount(1, { timeout: 20_000 });

      // Consultar directamente a API, sem depender do cache da interface.
      const access = await reopened.evaluate(() =>
        localStorage.getItem("cc:access"),
      );
      const feed = await context.request.get(`${apiUrl}/posts?filter=recent`, {
        headers: { Authorization: `Bearer ${access}` },
      });
      expect(feed.ok()).toBeTruthy();
      const data = await feed.json();
      expect(
        data.posts.filter((p: { title: string }) => p.title === title),
      ).toEqual([
        expect.objectContaining({
          id: serverId,
          title,
          author: { username: user.username },
        }),
      ]);
      expect(readE2ePosts(title)).toEqual([
        {
          id: serverId,
          status: "published",
          deleted: false,
          username: user.username,
        },
      ]);
    } finally {
      // Se uma asserção falhar enquanto o debugger está pausado, não deixar
      // a página original nem o handler de rota pendentes no teardown.
      if (!page.isClosed()) await page.close().catch(() => {});
      release();
    }
  });
}

test("segunda aba espera pelo envio activo sem recuperar nem reenviar a operação", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  const title = `Concurrent-${crypto.randomUUID()}`;
  await signIn(page, user);
  await page.goto("/explore");
  let intercepted = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/sync", async (route) => {
    if (!operation(route.request(), title)) return route.continue();
    intercepted = true;
    await gate;
    await route.continue();
  });
  try {
    await publish(page, title);
    await expect.poll(() => intercepted, { timeout: 20_000 }).toBe(true);
    const original = await readOp(page, title);
    expect(original).toMatchObject({ status: "syncing", attempts: 1 });
    if (!original) throw new Error("Operação não encontrada");
    const second = await context.newPage();
    const repeated: string[] = [];
    second.on("request", (req) => {
      const op = operation(req, title);
      if (op) repeated.push(op.op_id);
    });
    await second.goto("/explore");
    await expect(
      second.getByRole("heading", { name: "Comunhão" }),
    ).toBeVisible();
    const lockName = `comunidade-crista:outbox:${original.ownerId}`;
    await expect
      .poll(
        async () =>
          second.evaluate(async (name) => {
            const snapshot = await navigator.locks.query();
            return {
              held: snapshot.held?.filter((lock) => lock.name === name).length,
              pending: snapshot.pending?.filter((lock) => lock.name === name)
                .length,
            };
          }, lockName),
        { timeout: 20_000 },
      )
      .toEqual({ held: 1, pending: 1 });
    expect(await readOp(second, title)).toEqual(original);
    expect(repeated).toHaveLength(0);
    release();
    await expect
      .poll(async () => (await readOp(second, title))?.status, {
        timeout: 20_000,
      })
      .toBe("synced");
    await expect
      .poll(
        async () =>
          second.evaluate(async (name) => {
            const snapshot = await navigator.locks.query();
            return [
              ...(snapshot.held ?? []),
              ...(snapshot.pending ?? []),
            ].filter((lock) => lock.name === name).length;
          }, lockName),
        { timeout: 20_000 },
      )
      .toBe(0);
    expect(repeated).toHaveLength(0);
    expect(await readOp(second, title)).toMatchObject({
      attempts: 1,
      idempotencyKey: original.idempotencyKey,
    });
  } finally {
    release();
  }
});

test("Gate E11.C: commit sem resposta, duas abas, fila local e duas criações idênticas", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  const title = `Identidade-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  await signIn(page, user);
  await page.goto("/explore");
  let acceptedId: string | undefined;
  let intercepted: Route | undefined;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/sync", async (route) => {
    const op = operation(route.request(), title);
    if (!op || intercepted) return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const result = body.results.find(
      (r: { op_id: string }) => r.op_id === op.op_id,
    );
    if (result?.status !== "applied")
      throw new Error("Primeira criação não foi aplicada");
    acceptedId = result.result.post.id;
    intercepted = route;
    await gate;
  });
  try {
    await publish(page, title);
    await expect.poll(() => !!intercepted, { timeout: 20_000 }).toBe(true);
    const original = await readOp(page, title);
    if (!original) throw new Error("Operação não encontrada");
    expect(original.status).toBe("syncing");
    const second = await context.newPage();
    await second.goto("/explore");
    const headings = second.getByRole("heading", { name: title, exact: true });
    await expect(post(second, title)).toBeVisible({ timeout: 20_000 });
    await expect(headings).toHaveCount(1);
    expect(await readOp(second, title)).toEqual(original);

    // A gestão privada deve reconciliar também; a vista de fila local conserva
    // a operação enquanto o envio não tiver confirmação efectiva.
    await openOwnPosts(second);
    await expect(second.getByText(/1 na fila local\./)).toBeVisible();
    await expect(post(second, title)).toBeVisible();
    await expect(headings).toHaveCount(1);
    await second.getByLabel("Estado da partilha").selectOption("local");
    await expect(headings).toHaveCount(1);
    await expect(second.getByText("Aguardando envio")).toBeVisible();
    await second.getByLabel("Estado da partilha").selectOption("all");
    await expect(post(second, title)).toBeVisible();
    await expect(headings).toHaveCount(1);

    // Uma segunda criação deliberada com o mesmo conteúdo não é um duplicado.
    // Ainda sob o lock da primeira aba, só existe a primeira na base de dados.
    await second.locator('a[href="/explore"]:visible').first().click();
    await publish(second, title);
    await expect
      .poll(async () => (await readOps(second, title)).length)
      .toBe(2);
    const local = await readOps(second, title);
    const independent = local.find((entry) => entry.id !== original.id);
    if (!independent) throw new Error("Segunda criação não encontrada");
    expect(independent.idempotencyKey).not.toBe(original.idempotencyKey);
    expect(independent.status).toBe("pending");
    await expect(post(second, title)).toHaveCount(1);
    await expect(headings).toHaveCount(2);
    await openOwnPosts(second);
    await expect(second.getByText(/2 na fila local\./)).toBeVisible();
    await expect(post(second, title)).toHaveCount(1);
    await expect(headings).toHaveCount(2);
    expect(readE2ePosts(title)).toEqual([
      {
        id: acceptedId,
        status: "published",
        deleted: false,
        username: user.username,
      },
    ]);

    if (!intercepted) throw new Error("Pedido não interceptado");
    await intercepted.abort("connectionreset");
    release();
    await expect
      .poll(
        async () => (await readOps(page, title)).map((entry) => entry.status),
        { timeout: 60_000 },
      )
      .toEqual(["synced", "synced"]);
    const final = await readOps(page, title);
    for (const entry of [original, independent]) {
      expect(final).toContainEqual(
        expect.objectContaining({
          id: entry.id,
          idempotencyKey: entry.idempotencyKey,
          status: "synced",
        }),
      );
    }
    await second.goto("/explore");
    await expect(post(second, title)).toHaveCount(2, { timeout: 20_000 });
    await expect(headings).toHaveCount(2);
    const persisted = readE2ePosts(title);
    expect(persisted).toHaveLength(2);
    expect(new Set(persisted.map((row) => row.id)).size).toBe(2);
    expect(persisted).toContainEqual({
      id: acceptedId,
      status: "published",
      deleted: false,
      username: user.username,
    });
    expect(
      persisted.every(
        (row) =>
          row.status === "published" &&
          !row.deleted &&
          row.username === user.username,
      ),
    ).toBe(true);
  } finally {
    release();
  }
});

test("Gate E11.C: confirmação com identidade incoerente não conclui a operação", async ({
  page,
}) => {
  const user = await createTestUser();
  const title = `Confirmacao-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  await signIn(page, user);
  await page.goto("/explore");
  let firstId: string | undefined;
  await page.route("**/sync", async (route) => {
    const op = operation(route.request(), title);
    if (!op || firstId !== undefined) return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const result = body.results.find(
      (r: { op_id: string }) => r.op_id === op.op_id,
    );
    if (result?.status !== "applied") throw new Error("Criação não aplicada");
    firstId = result.result.post.id;
    result.result.post.creationKey = crypto.randomUUID();
    await route.fulfill({ response, json: body });
  });
  await publish(page, title);
  await expect
    .poll(() => readOp(page, title), { timeout: 20_000 })
    .toMatchObject({
      status: "pending",
      attempts: 1,
      lastError: { code: "invalid_context" },
    });
  const original = await readOp(page, title);
  if (!original) throw new Error("Operação não preservada");
  expect(readE2ePosts(title)).toEqual([
    {
      id: firstId,
      status: "published",
      deleted: false,
      username: user.username,
    },
  ]);
  await expect
    .poll(() => readOp(page, title), { timeout: 60_000 })
    .toMatchObject({
      id: original.id,
      idempotencyKey: original.idempotencyKey,
      status: "synced",
      attempts: 2,
    });
  await expect(post(page, title)).toHaveCount(1, { timeout: 20_000 });
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toHaveCount(1);
  expect(readE2ePosts(title)).toEqual([
    {
      id: firstId,
      status: "published",
      deleted: false,
      username: user.username,
    },
  ]);
});
