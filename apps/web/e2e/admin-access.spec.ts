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
  for (const path of ['/admin', '/admin/review', '/admin/reports', '/admin/audit']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\/?$/);
  }
  const brother = await createTestUser();
  await signIn(page, brother);
  await openProfile(page);
  await expect(page.getByRole('link', { name: /Administração/ })).toHaveCount(0);
  for (const path of ['/admin', '/admin/review', '/admin/reports', '/admin/audit']) {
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
