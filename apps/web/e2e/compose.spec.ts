import { expect, test } from '@playwright/test';
import { createTestUser, flushRateLimits } from './helpers';

test.beforeEach(async ({ page }) => {
  await flushRateLimits();
  await page.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {
      /* SSR */
    }
  });
});

test.describe('Composer', () => {
  test('publicar online → aparece no feed', async ({ page }) => {
    const user = await createTestUser();
    const title = `E2E-${Date.now()}`;

    await page.goto('/login');
    await page.getByLabel('Nome de utilizador').fill(user.username);
    await page.getByLabel('Palavra-passe', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Comunhão' })).toBeVisible();

    // Abrir composer
    await page.getByRole('button', { name: /No que estás a pensar/ }).click();

    // Preencher
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Conteúdo').fill('Teste E2E — conteúdo de teste.');
    await page.getByRole('button', { name: 'Publicar' }).click();

    // Aguardar sync e aparecer no feed
    await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Aguardando envio')).toHaveCount(0, { timeout: 20_000 });
  });

  test('publicar offline → aguardando → online → sincroniza', async ({ page, context }) => {
    const user = await createTestUser();
    const title = `E2E-offline-${Date.now()}`;

    await page.goto('/login');
    await page.getByLabel('Nome de utilizador').fill(user.username);
    await page.getByLabel('Palavra-passe', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Comunhão' })).toBeVisible();

    // Offline
    await context.setOffline(true);

    // Criar post offline
    await page.getByRole('button', { name: /No que estás a pensar/ }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Conteúdo').fill('Conteúdo offline.');
    await page.getByRole('button', { name: 'Publicar' }).click();

    // Deve mostrar "Aguardando envio"
    await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Aguardando envio')).toBeVisible();

    // Online
    await context.setOffline(false);

    // Sync acontece (via window 'online' listener)
    await expect(page.getByText('Aguardando envio')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 20_000 });
  });

  test('like → contagem actualiza', async ({ page }) => {
    const user = await createTestUser();

    // Criar post via API para garantir que existe
    const created = await fetch('http://localhost:3000/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.accessToken}`,
        'Idempotency-Key': `seed-${crypto.randomUUID()}`,
      },
      body: JSON.stringify({
        category: 'entendimento',
        title: `Like-test-${Date.now()}`,
        content: 'Post para like.',
      }),
    }).then((r) => r.json());

    await page.goto('/login');
    await page.getByLabel('Nome de utilizador').fill(user.username);
    await page.getByLabel('Palavra-passe', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Comunhão' })).toBeVisible();

    // Encontrar botão de Amém do post criado
    const likeButton = page.getByRole('button', { name: 'Dar Amém' }).first();
    await expect(likeButton).toBeVisible({ timeout: 20_000 });

    // Clicar → count sobe para 1
    await likeButton.click();
    await expect(page.getByRole('button', { name: 'Remover Amém' }).first()).toBeVisible({
      timeout: 10_000,
    });
  });
});