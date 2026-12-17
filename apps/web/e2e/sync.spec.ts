
import { expect, test } from '@playwright/test';
import { createTestUser } from './helpers';
import { readE2ePosts } from './postgres-e2e';

test.describe.configure({ timeout: 90_000 });

// Usar o build de produção para testar a PWA.
test.use({ baseURL: 'http://localhost:4173' });

test.describe('Sincronização offline-first', () => {
  test('fila persiste após reabertura offline → sincroniza sem duplicados', async ({
    page,
    context,
  }) => {
    const user = await createTestUser();
    const title = `Sync-persistence-${crypto.randomUUID()}`;

    await test.step('Autenticar utilizador', async () => {
      await page.goto('/login');

      await page
        .getByLabel('Nome de utilizador')
        .fill(user.username);

      await page
        .getByLabel('Palavra-passe', { exact: true })
        .fill(user.password);

      await page
        .getByRole('button', { name: 'Entrar' })
        .click();

      await expect(page).toHaveURL(/\/home/, {
        timeout: 20_000,
      });

      await page.goto('/explore');

      await expect(
        page.getByRole('heading', { name: 'Comunhão' }),
      ).toBeVisible({ timeout: 20_000 });

      // Garantir que a PWA controla a página.
      await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
    });

    await test.step('Criar partilha offline', async () => {
      await context.setOffline(true);

      await page
        .getByRole('button', {
          name: /No que estás a pensar/,
        })
        .click();

      await page.getByLabel('Título').fill(title);

      await page
        .getByLabel('Conteúdo')
        .fill('Teste de persistência da fila offline.');

      await page
        .getByRole('button', { name: 'Publicar' })
        .click();

      await expect(
        page.getByText(title, { exact: true }),
      ).toBeVisible({ timeout: 10_000 });

      await expect(
        page.getByText('Aguardando envio'),
      ).toBeVisible();
      expect(readE2ePosts(title)).toEqual([]);
    });

    await test.step('Reabrir aplicação ainda offline', async () => {
      await page.reload();

      await expect(
        page.getByRole('heading', { name: 'Comunhão' }),
      ).toBeVisible({ timeout: 20_000 });

      await expect(
        page.getByText(title, { exact: true }),
      ).toBeVisible({ timeout: 20_000 });

      await expect(
        page.getByText('Aguardando envio'),
      ).toBeVisible();
      expect(readE2ePosts(title)).toEqual([]);
    });

    await test.step('Restabelecer ligação e sincronizar', async () => {
      await context.setOffline(false);

      const post = page.getByTestId('post-card').filter({
        has: page.getByRole('heading', {
          name: title,
          exact: true,
        }),
      });

      await expect(post).toHaveCount(1, {
        timeout: 20_000,
      });

      await expect(post).toBeVisible();

      await expect(
        page.getByText('Aguardando envio'),
      ).toHaveCount(0);
    });

    await test.step('Recarregar e confirmar publicação única', async () => {
      await page.reload();

      const post = page.getByTestId('post-card').filter({
        has: page.getByRole('heading', {
          name: title,
          exact: true,
        }),
      });

      await expect(post).toHaveCount(1, {
        timeout: 20_000,
      });

      await expect(post).toBeVisible();

      await expect(
        page.getByText(title, { exact: true }),
      ).toHaveCount(1);
      expect(readE2ePosts(title)).toEqual([
        expect.objectContaining({ status: 'published', deleted: false, username: user.username }),
      ]);
    });
  });
});
