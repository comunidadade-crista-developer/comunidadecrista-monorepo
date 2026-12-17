import { expect, test, type Page, type Request, type Route } from '@playwright/test';
import { createTestUser } from './helpers';
import { readE2ePosts } from './postgres-e2e';
import { signIn } from './session-helpers';

test.describe.configure({ timeout: 120_000 });
// Interceptar a resposta real sem interferência do service worker.
// A persistência da PWA offline continua coberta por sync.spec.ts.
test.use({ baseURL: 'http://localhost:4173', serviceWorkers: 'block' });

function operation(request: Request, title: string) {
  if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/sync') return undefined;
  const body = request.postDataJSON() as {
    operations: { op_id: string; idempotency_key: string; payload: { title?: string } }[];
  };
  return body.operations.find((op) => op.payload.title === title);
}

async function readOp(page: Page, title: string) {
  return page.evaluate((title) => new Promise<{
    id: string; ownerId: string; idempotencyKey: string; status: string; attempts: number;
  } | undefined>((resolve, reject) => {
    const open = indexedDB.open('comunidade-crista');
    open.onupgradeneeded = () => open.transaction?.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('outbox', 'readonly');
      const req = tx.objectStore('outbox').getAll();
      tx.oncomplete = () => { db.close(); resolve(req.result.find((op) => op.payload?.title === title)); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.onerror = () => reject(tx.error);
    };
  }), title);
}

async function publish(page: Page, title: string) {
  await page.getByRole('button', { name: /No que estás a pensar/ }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Conteúdo').fill('Teste de recuperação de envio interrompido.');
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByRole('dialog', { name: 'Criar partilha' })).not.toBeVisible();
}

function post(page: Page, title: string) {
  return page.getByTestId('post-card').filter({
    has: page.getByRole('heading', { name: title, exact: true }),
  });
}

for (const accepted of [false, true]) {
  test(`envio interrompido ${accepted ? 'após' : 'antes de'} aceitação → recupera a mesma operação`, async ({ page, context }) => {
    const user = await createTestUser();
    const title = `Interrupted-${crypto.randomUUID()}`;
    await signIn(page, user);
    await page.goto('/explore');

    let firstStatus: string | undefined;
    let firstPostId: string | undefined;
    let interceptedRoute: Route | undefined;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/sync', async (route) => {
      const op = operation(route.request(), title);
      if (!op) return route.continue();
      if (accepted) {
        const response = await route.fetch();
        const body = await response.json();
        const result = body.results.find((r: { op_id: string }) => r.op_id === op.op_id);
        firstStatus = result?.status;
        firstPostId = result?.result?.post?.id;
      }
      interceptedRoute = route;
      // Manter o pedido interceptado até o teste o abortar explicitamente.
      await gate;
    });

    try {
      await publish(page, title);
      await expect.poll(() => !!interceptedRoute, { timeout: 20_000 }).toBe(true);
      const original = await readOp(page, title);
      expect(original).toMatchObject({ status: 'syncing', attempts: 1 });
      if (!original) throw new Error('Operação não encontrada');
      if (accepted) {
        expect(firstStatus).toBe('applied');
        expect(firstPostId).toBeTruthy();
      }

      // Guardar o token antes de suspender o documento original.
      const accessBefore = await page.evaluate(() => localStorage.getItem('cc:access'));
      expect(accessBefore).toBeTruthy();
      if (!interceptedRoute) throw new Error('Pedido não interceptado');

      // Chromium: suspender a execução da página para que a rejeição do fetch
      // não seja processada pelo SyncManager antes do encerramento.
      const cdp = await context.newCDPSession(page);
      await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
      await interceptedRoute.abort('aborted');
      release();
      await page.close();

      // Confirmar no servidor, antes de qualquer reenvio pela nova página.
      const apiUrl = process.env.VITE_API_URL ?? 'http://localhost:3000';
      const before = await context.request.get(`${apiUrl}/sync/bootstrap`, {
        headers: { Authorization: `Bearer ${accessBefore}` },
      });
      expect(before.ok()).toBeTruthy();
      const beforeData = await before.json();
      expect(beforeData.myPostsTruncated).toBe(false);
      const matchingBefore = beforeData.myPosts.filter((p: { title: string }) => p.title === title);
      expect(matchingBefore).toEqual(accepted
        ? [expect.objectContaining({ id: firstPostId, title })]
        : []);
      expect(readE2ePosts(title)).toEqual(accepted
        ? [{ id: firstPostId, status: 'published', deleted: false, username: user.username }]
        : []);
      const reopened = await context.newPage();
      const responsePromise = reopened.waitForResponse((res) => !!operation(res.request(), title), { timeout: 45_000 });
      const [response] = await Promise.all([responsePromise, reopened.goto('/explore')]);
      expect(response.ok()).toBeTruthy();
      expect(operation(response.request(), title)).toMatchObject({
        op_id: original.id, idempotency_key: original.idempotencyKey,
      });
      const body = await response.json();
      const result = body.results.find((r: { op_id: string }) => r.op_id === original.id);
      expect(result?.status).toBe(accepted ? 'duplicate' : 'applied');
      const serverId = result?.result?.post?.id;
      expect(serverId).toBeTruthy();
      if (accepted) expect(serverId).toBe(firstPostId);
      await expect.poll(async () => (await readOp(reopened, title))?.status, { timeout: 20_000 }).toBe('synced');
      expect(await readOp(reopened, title)).toMatchObject({
        id: original.id, ownerId: original.ownerId, idempotencyKey: original.idempotencyKey, attempts: 2,
      });
      await expect(post(reopened, title)).toHaveCount(1, { timeout: 20_000 });
      await reopened.reload();
      await expect(post(reopened, title)).toHaveCount(1, { timeout: 20_000 });

      // Consultar directamente a API, sem depender do cache da interface.
      const access = await reopened.evaluate(() => localStorage.getItem('cc:access'));
      const feed = await context.request.get(`${apiUrl}/posts?filter=recent`, {
        headers: { Authorization: `Bearer ${access}` },
      });
      expect(feed.ok()).toBeTruthy();
      const data = await feed.json();
      expect(data.posts.filter((p: { title: string }) => p.title === title)).toEqual([
        expect.objectContaining({ id: serverId, title, author: { username: user.username } }),
      ]);
      expect(readE2ePosts(title)).toEqual([
        { id: serverId, status: 'published', deleted: false, username: user.username },
      ]);
    } finally {
      release();
    }
  });
}

test('segunda aba espera pelo envio activo sem recuperar nem reenviar a operação', async ({ page, context }) => {
  const user = await createTestUser();
  const title = `Concurrent-${crypto.randomUUID()}`;
  await signIn(page, user);
  await page.goto('/explore');
  let intercepted = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/sync', async (route) => {
    if (!operation(route.request(), title)) return route.continue();
    intercepted = true;
    await gate;
    await route.continue();
  });
  try {
    await publish(page, title);
    await expect.poll(() => intercepted, { timeout: 20_000 }).toBe(true);
    const original = await readOp(page, title);
    expect(original).toMatchObject({ status: 'syncing', attempts: 1 });
    if (!original) throw new Error('Operação não encontrada');
    const second = await context.newPage();
    const repeated: string[] = [];
    second.on('request', (req) => {
      const op = operation(req, title);
      if (op) repeated.push(op.op_id);
    });
    await second.goto('/explore');
    await expect(second.getByRole('heading', { name: 'Comunhão' })).toBeVisible();
    const lockName = `comunidade-crista:outbox:${original.ownerId}`;
    await expect.poll(async () => second.evaluate(async (name) => {
      const snapshot = await navigator.locks.query();
      return {
        held: snapshot.held?.filter((lock) => lock.name === name).length,
        pending: snapshot.pending?.filter((lock) => lock.name === name).length,
      };
    }, lockName), { timeout: 20_000 }).toEqual({ held: 1, pending: 1 });
    expect(await readOp(second, title)).toEqual(original);
    expect(repeated).toHaveLength(0);
    release();
    await expect.poll(async () => (await readOp(second, title))?.status, { timeout: 20_000 }).toBe('synced');
    await expect.poll(async () => second.evaluate(async (name) => {
      const snapshot = await navigator.locks.query();
      return [...(snapshot.held ?? []), ...(snapshot.pending ?? [])].filter((lock) => lock.name === name).length;
    }, lockName), { timeout: 20_000 }).toBe(0);
    expect(repeated).toHaveLength(0);
    expect(await readOp(second, title)).toMatchObject({ attempts: 1, idempotencyKey: original.idempotencyKey });
  } finally {
    release();
  }
});
