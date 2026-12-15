import { expect, test, type Page } from '@playwright/test';
import { createTestUser, type TestUser } from './helpers';

test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: 'http://localhost:4173' });

async function signIn(page: Page, user: TestUser) {
  await page.goto('/login');
  await page.getByLabel('Nome de utilizador').fill(user.username);
  await page.getByLabel('Palavra-passe', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });
}

async function login(page: Page, user: TestUser) {
  await signIn(page, user);
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: 'Comunhão' })).toBeVisible({ timeout: 20_000 });
}

async function publish(page: Page, title: string) {
  await page.getByRole('button', { name: /No que estás a pensar/ }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Conteúdo').fill('Partilha para testar o isolamento da fila.');
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByRole('dialog', { name: 'Criar partilha' })).not.toBeVisible();
}

function publishedPost(page: Page, title: string) {
  return page.getByTestId('post-card').filter({
    has: page.getByRole('heading', { name: title, exact: true }),
  });
}

// A UI de logout pertence a E11. Simular apenas a perda da sessão local,
// mantendo o mesmo contexto e o mesmo IndexedDB (não usar clear()).
async function clearLocalSession(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem('cc:access');
    localStorage.removeItem('cc:refresh');
    localStorage.removeItem('cc:user');
  });
  await page.reload();
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
}

async function readQueuedPost(page: Page, title: string) {
  return page.evaluate((title) => new Promise<{
    id: string;
    ownerId: string | null;
    idempotencyKey: string;
    status: string;
  } | null>((resolve, reject) => {
    const open = indexedDB.open('comunidade-crista');
    open.onupgradeneeded = () => open.transaction?.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const tx = database.transaction('outbox', 'readonly');
      const req = tx.objectStore('outbox').getAll();
      tx.oncomplete = () => database.close();
      tx.onerror = () => { database.close(); reject(tx.error); };
      req.onsuccess = () => {
        const row = req.result.find((op) => op.payload?.title === title);
        resolve(row ? {
          id: row.id,
          ownerId: row.ownerId,
          idempotencyKey: row.idempotencyKey,
          status: row.status,
        } : null);
      };
      req.onerror = () => reject(req.error);
    };
  }), title);
}

// Não observar apenas o texto na UI: inspeccionar também o pedido /sync.
function syncContainsTitle(request: import('@playwright/test').Request, title: string) {
  if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/sync') return false;
  const body = request.postDataJSON() as { operations?: { payload?: { title?: string } }[] };
  return body.operations?.some((op) => op.payload?.title === title) ?? false;
}

test.describe('Isolamento da outbox por conta', () => {
  test('fila de A permanece privada enquanto B publica; A recupera a sua fila', async ({ page, context }) => {
    const a = await createTestUser();
    const b = await createTestUser();
    const titleA = `Owner-A-${crypto.randomUUID()}`;
    const titleB = `Owner-B-${crypto.randomUUID()}`;
    await login(page, a);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const ownerA = await page.evaluate(() => JSON.parse(localStorage.getItem('cc:user')!).id as string);

    await context.setOffline(true);
    await publish(page, titleA);
    await expect(page.getByText(titleA, { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Aguardando envio')).toBeVisible();
    const original = await readQueuedPost(page, titleA);
    expect(original).toMatchObject({ ownerId: ownerA, status: 'pending' });
    expect(original?.idempotencyKey).toBeTruthy();

    await clearLocalSession(page);
    await context.setOffline(false);

    const wrongAccountRequests: string[] = [];
    const observe = (request: import('@playwright/test').Request) => {
      if (syncContainsTitle(request, titleA)) wrongAccountRequests.push(request.url());
    };
    page.on('request', observe);
    await login(page, b);
    const ownerB = await page.evaluate(() => JSON.parse(localStorage.getItem('cc:user')!).id as string);
    expect(ownerB).not.toBe(ownerA);
    await publish(page, titleB);
    const postB = publishedPost(page, titleB);
    await expect(postB).toHaveCount(1, { timeout: 20_000 });
    await expect(postB.getByText(b.username, { exact: true })).toBeVisible();
    await expect(page.getByText(titleA, { exact: true })).toHaveCount(0);
    expect(await readQueuedPost(page, titleA)).toEqual(original);
    expect(await readQueuedPost(page, titleB)).toMatchObject({ ownerId: ownerB, status: 'synced' });
    expect(wrongAccountRequests).toHaveLength(0);
    page.off('request', observe);

    await clearLocalSession(page);
    // Registar a resposta antes do login: o sync começa imediatamente.
    const [response] = await Promise.all([
      page.waitForResponse((res) => syncContainsTitle(res.request(), titleA), {
        timeout: 30_000,
      }),
      signIn(page, a),
    ]);
    expect(response.ok()).toBeTruthy();
    const result = await response.json();
    expect(result.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        op_id: original!.id,
        status: 'applied',
        result: expect.objectContaining({
          post: expect.objectContaining({ title: titleA, author: { username: a.username } }),
        }),
      }),
    ]));
    // Esperar pela gravação local antes de destruir o documento.
    await expect.poll(async () => (await readQueuedPost(page, titleA))?.status, {
      timeout: 20_000,
    }).toBe('synced');
    await page.goto('/explore');
    const postA = publishedPost(page, titleA);
    await expect(postA).toHaveCount(1, { timeout: 20_000 });
    await expect(postA.getByText(a.username, { exact: true })).toBeVisible();
    expect(await readQueuedPost(page, titleA)).toMatchObject({
      id: original!.id,
      ownerId: ownerA,
      idempotencyKey: original!.idempotencyKey,
      status: 'synced',
    });
  });
  test('migração v3 → v4 preserva operações sem proprietário mas não as envia', async ({ page }) => {
    const user = await createTestUser();
    const legacyTitle = `Legacy-${crypto.randomUUID()}`;
    const newTitle = `Current-${crypto.randomUUID()}`;
    const legacyId = crypto.randomUUID();

    // Preparar a versão anterior numa página da mesma origem sem executar a app.
    await page.route('**/e2e-legacy-seed', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Legacy seed</title>',
    }));
    await page.goto('/e2e-legacy-seed');
    await page.evaluate(({ legacyId, legacyTitle, username }) => new Promise<void>((resolve, reject) => {
      // Dexie usa versões inteiras multiplicadas por 10 no IndexedDB nativo.
      const open = indexedDB.open('comunidade-crista', 30);
      open.onerror = () => reject(open.error);
      open.onupgradeneeded = () => {
        const database = open.result;
        const cards = database.createObjectStore('cards', { keyPath: 'slug' });
        cards.createIndex('orderIndex', 'orderIndex');
        cards.createIndex('cachedAt', 'cachedAt');
        const feeds = database.createObjectStore('feeds', { keyPath: 'key' });
        feeds.createIndex('cachedAt', 'cachedAt');
        const readState = database.createObjectStore('readState', { keyPath: 'slug' });
        readState.createIndex('updatedAt', 'updatedAt');
        const outbox = database.createObjectStore('outbox', { keyPath: 'id' });
        for (const index of ['status', 'type', 'nextAttemptAt', 'createdAt']) {
          outbox.createIndex(index, index);
        }
        const now = Date.now();
        const content = 'Partilha local anterior à migração.';
        const payload = { category: 'entendimento', title: legacyTitle, content };
        outbox.put({
          id: legacyId,
          idempotencyKey: legacyId,
          type: 'post.create',
          payload,
          localPost: {
            ...payload,
            id: legacyId,
            status: 'published',
            likesCount: 0,
            isLiked: false,
            isMine: true,
            author: { username },
            gospelCardSlug: null,
            createdAt: new Date(now).toISOString(),
            publishedAt: new Date(now).toISOString(),
          },
          status: 'pending',
          attempts: 0,
          nextAttemptAt: now,
          createdAt: now,
          updatedAt: now,
        });
      };
      open.onsuccess = () => { open.result.close(); resolve(); };
    }), { legacyId, legacyTitle, username: user.username });
    await page.unroute('**/e2e-legacy-seed');

    const legacyRequests: string[] = [];
    page.on('request', (request) => {
      if (syncContainsTitle(request, legacyTitle)) legacyRequests.push(request.url());
    });
    await login(page, user);
    await publish(page, newTitle);
    await expect(publishedPost(page, newTitle)).toHaveCount(1, { timeout: 20_000 });
    await expect(page.getByText(legacyTitle, { exact: true })).toHaveCount(0);
    expect(legacyRequests).toHaveLength(0);
    expect(await readQueuedPost(page, legacyTitle)).toEqual({
      id: legacyId,
      ownerId: null,
      idempotencyKey: legacyId,
      status: 'pending',
    });
  });
});
