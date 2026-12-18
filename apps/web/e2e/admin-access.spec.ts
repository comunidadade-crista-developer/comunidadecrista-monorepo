import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { createTestUser } from './helpers';
import { openProfile, signIn, signOut } from './session-helpers';
import { E2E_API_URL, E2E_REDIS_URL } from './environment';

// A CLI real, exclusivamente sobre a base E2E. Não depende do .env de desenvolvimento.
function changeRole(action: 'promote' | 'demote', username: string) {
  const cwd = fileURLToPath(new URL('../../api/', import.meta.url));
  const env = { ...process.env };
  delete env.DOTENV_CONFIG_OVERRIDE;
  execFileSync(process.execPath, ['--import', 'tsx', `scripts/admin-${action}.ts`, username], {
    cwd, timeout: 30_000, encoding: 'utf8',
    env: { ...env, DOTENV_CONFIG_PATH: fileURLToPath(new URL('../../api/test/test.env', import.meta.url)),
      NODE_ENV: 'test', DATABASE_URL: 'postgres://comunidade_e2e:comunidade_e2e@127.0.0.1:5433/comunidade_e2e',
      REDIS_URL: E2E_REDIS_URL, EDGE_MODE: 'none', TRUST_PROXY: 'false' },
  });
}

test.use({ baseURL: 'http://localhost:4173' });
test.describe.configure({ timeout: 120_000 });

test('admin: acesso directo protegido e entrada ausente para irmãos', async ({ page }) => {
  for (const path of ['/admin', '/admin/review', '/admin/reports', '/admin/audit', '/admin/posts/0190a0a0-0000-7000-8000-000000000001']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\/?$/);
  }
  const brother = await createTestUser();
  await signIn(page, brother);
  await openProfile(page);
  await expect(page.getByRole('link', { name: /Administração/ })).toHaveCount(0);
  for (const path of ['/admin', '/admin/review', '/admin/reports', '/admin/audit', '/admin/posts/0190a0a0-0000-7000-8000-000000000001']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/home\/?$/);
    await expect(page.getByRole('navigation', { name: 'Navegação administrativa' })).toHaveCount(0);
  }
});

test('admin: sessão real, navegação, offline, erro de rede e despromoção', async ({ page, context, request }) => {
  const reserve = await createTestUser();
  const moderator = await createTestUser();
  changeRole('promote', reserve.username); // preservar a regra do último admin
  changeRole('promote', moderator.username);
  await signIn(page, moderator);
  await openProfile(page);
  await page.getByRole('link', { name: /Administração/ }).click();
  await expect(page).toHaveURL(/\/admin\/review\/?$/);
  const nav = page.getByRole('navigation', { name: 'Navegação administrativa' });
  await expect(nav).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fila de revisão' })).toBeVisible();
  await expect(page.locator('nav a[href="/profile"]')).toHaveCount(0);
  await nav.getByRole('link', { name: 'Denúncias' }).click();
  await expect(page.getByRole('heading', { name: 'Denúncias' })).toBeVisible();
  await nav.getByRole('link', { name: 'Auditoria' }).click();
  await expect(page.getByRole('heading', { name: 'Auditoria' })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar à comunidade' }).click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await page.getByRole('link', { name: /Administração/ }).click();
  await expect(nav).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await expect(page.getByText(/Administração indisponível offline/)).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Administração indisponível offline/)).toBeVisible();
  await expect(nav).toHaveCount(0);
  await context.setOffline(false);
  await expect(nav).toBeVisible();
  const cachedAdmin = await page.evaluate(async () => {
    const cachesByName = await Promise.all((await caches.keys()).map(name => caches.open(name)));
    const entries = (await Promise.all(cachesByName.map(cache => cache.keys()))).flat();
    return entries.some(entry => new URL(entry.url).origin === 'http://127.0.0.1:3001' && new URL(entry.url).pathname.startsWith('/admin/'));
  });
  expect(cachedAdmin).toBe(false);
  // Falha real de autorização/rede não deve abrir o painel pela role em cache.
  await page.getByRole('link', { name: 'Voltar à comunidade' }).click();
  await page.route('**/admin/session', async route => {
    if (route.request().method() === 'GET') await route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'unavailable' } });
    else await route.continue();
  });
  await page.getByRole('link', { name: /Administração/ }).click();
  await expect(page.getByText('Não foi possível confirmar o acesso administrativo.')).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.unroute('**/admin/session');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(nav).toBeVisible();
  const access = await page.evaluate(() => localStorage.getItem('cc:access'));
  expect(access).toBeTruthy();
  changeRole('demote', moderator.username);
  // JWT ainda válido: a recusa tem de vir da role actual na base de dados.
  expect((await request.get(`${E2E_API_URL}/admin/session`, { headers: { Authorization: `Bearer ${access}` } })).status()).toBe(403);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page).toHaveURL(/\/home\/?$/, { timeout: 40_000 });
  await expect(nav).toHaveCount(0);
  await openProfile(page);
  await expect(page.getByRole('link', { name: /Administração/ })).toHaveCount(0);
  await signOut(page);
  await signIn(page, moderator);
  await openProfile(page);
  await expect(page.getByRole('link', { name: /Administração/ })).toHaveCount(0);
});

// Usar a API real para a fila e o detalhe; só reduzir a página no transporte
// para não depender do número de publicações acumuladas na DB E2E.
test('admin: fila paginada, detalhe integral e histórico real de leitura', async ({ page, context, request }) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  const reporter = await createTestUser();
  changeRole('promote', moderator.username);
  const content = 'B'.repeat(250) + ' Fim do conteúdo integral para revisão.';
  const create = async () => {
    const res = await request.post(`${E2E_API_URL}/posts`, {
      headers: { Authorization: `Bearer ${author.accessToken}`, 'Idempotency-Key': crypto.randomUUID() },
      data: { title: 'A'.repeat(60), content, category: 'entendimento', gospelCardSlug: 'profecias-da-vinda-do-messias' },
    });
    expect(res.status()).toBe(201);
    const { post } = await res.json();
    expect(post.status).toBe('pending_review');
    return post.id as string;
  };
  const pending = await create();
  const decided = await create();
  await create();
  await signIn(page, moderator);
  const access = await page.evaluate(() => localStorage.getItem('cc:access'));
  const headers = { Authorization: `Bearer ${access}` };
  const approved = await request.post(`${E2E_API_URL}/admin/posts/${decided}/approve`, { headers, data: { note: 'Nota de auditoria para teste de leitura.' } });
  expect(approved.status()).toBe(200);
  const report = await request.post(`${E2E_API_URL}/posts/${decided}/report`, { headers: { Authorization: `Bearer ${reporter.accessToken}` }, data: { category: 'other', reason: 'Motivo de denúncia para leitura administrativa.' } });
  expect(report.ok()).toBeTruthy();
  const first = await request.get(`${E2E_API_URL}/admin/posts?limit=1`, { headers });
  expect(first.ok()).toBeTruthy();
  const firstPage = await first.json();
  expect(firstPage.nextCursor).toBeTruthy();
  const second = await request.get(`${E2E_API_URL}/admin/posts?limit=1&cursor=${encodeURIComponent(firstPage.nextCursor)}`, { headers });
  expect(second.ok()).toBeTruthy();
  const secondPage = await second.json();
  await page.route(url => url.origin === E2E_API_URL && url.pathname === '/admin/posts', async route => {
    const url = new URL(route.request().url());
    url.searchParams.set('limit', '1');
    await route.continue({ url: url.toString() });
  });
  await page.goto('/admin/review');
  const cards = page.getByTestId('admin-review-post');
  await expect(cards).toHaveCount(1);
  await expect(cards.first().locator(`a[href="/admin/posts/${firstPage.posts[0].id}"]`).first()).toBeVisible();
  await page.getByRole('button', { name: 'Carregar mais' }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(1).locator(`a[href="/admin/posts/${secondPage.posts[0].id}"]`).first()).toBeVisible();
  await cards.first().getByRole('link', { name: /Analisar publicação/ }).click();
  await expect(page.getByRole('heading', { name: 'Detalhe da publicação' })).toBeVisible();
  await expect(page.getByTestId('admin-post-detail')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar à fila de revisão' }).click();
  await expect(page).toHaveURL(/\/admin\/review\/?$/);
  await page.goto(`/admin/posts/${pending}`);
  await expect(page.getByTestId('admin-post-content')).toHaveText(content);
  await expect(page.getByText('Em revisão', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'profecias-da-vinda-do-messias' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Aprovar|Rejeitar/ })).toHaveCount(0);
  await page.goto(`/admin/posts/${decided}`);
  await expect(page.getByTestId('admin-report-detail')).toContainText(reporter.username);
  await expect(page.getByText('Motivo de denúncia para leitura administrativa.')).toBeVisible();
  await expect(page.getByText('Nota de auditoria para teste de leitura.')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/Administração indisponível offline/)).toBeVisible();
  await expect(page.getByTestId('admin-post-detail')).toHaveCount(0);
  await expect(page.getByTestId('admin-report-detail')).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByTestId('admin-post-detail')).toBeVisible();
  await page.goto('/admin/posts/0190a0a0-0000-7000-8000-000000000001');
  await expect(page.getByRole('heading', { name: 'Publicação indisponível' })).toBeVisible();
});

test('admin: erro de consulta, repetição e 403 no detalhe bloqueiam imediatamente o painel', async ({ page, request }) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  changeRole('promote', moderator.username);
  const created = await request.post(`${E2E_API_URL}/posts`, {
    headers: { Authorization: `Bearer ${author.accessToken}`, 'Idempotency-Key': crypto.randomUUID() },
    data: { title: 'A'.repeat(60), content: 'B'.repeat(60), category: 'entendimento' },
  });
  expect(created.status()).toBe(201);
  const { post } = await created.json();
  await signIn(page, moderator);
  const detail = (url: URL) => url.origin === E2E_API_URL && url.pathname === `/admin/posts/${post.id}`;
  await page.route(detail, async route => {
    if (route.request().method() === 'GET') await route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'unavailable' } });
    else await route.continue();
  });
  await page.goto(`/admin/posts/${post.id}`);
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar a publicação' })).toBeVisible();
  await page.unroute(detail);
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByTestId('admin-post-detail')).toBeVisible();
  await page.route(detail, async route => {
    if (route.request().method() === 'GET') await route.fulfill({ status: 403, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'forbidden' } });
    else await route.continue();
  });
  // Nova consulta sem recarregar a guarda; o endpoint de sessão continua autorizado.
  await page.getByRole('link', { name: 'Voltar à fila de revisão' }).click();
  await page.getByRole('heading', { name: 'Fila de revisão' }).waitFor();
  // A fila pode ter muitas publicações anteriores. Navegação SPA pelo link do router
  // não depende de localizar a fixture; voltar no histórico remonta o detalhe.
  await page.goBack();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByTestId('admin-post-detail')).toHaveCount(0);
  await openProfile(page);
  await expect(page.getByRole('link', { name: /Administração/ })).toHaveCount(0);
  await signOut(page);
  await signIn(page, author);
  await page.goto(`/admin/posts/${post.id}`);
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByTestId('admin-post-detail')).toHaveCount(0);
});
