import { expect, type Page } from "@playwright/test";
import type { TestUser } from "./helpers";

export async function signIn(page: Page, user: TestUser) {
  if (new URL(page.url()).pathname !== "/login") await page.goto("/login");
  await page.getByLabel("Nome de utilizador").fill(user.username);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });
}

export async function openProfile(page: Page) {
  if (new URL(page.url()).pathname !== "/profile") {
    // Navegação SPA, preservando o QueryClient e o IndexedDB.
    await page.locator('a[href="/profile"]:visible').first().click();
  }
  await expect(
    page.getByRole("heading", { name: "Perfil", exact: true }),
  ).toBeVisible();
}

export async function signOut(page: Page, { expectPending = false } = {}) {
  await openProfile(page);
  await page
    .getByRole("button", { name: "Terminar sessão", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Terminar sessão?" });
  await expect(dialog).toBeVisible();
  if (expectPending)
    await expect(
      dialog.getByText("Tens operações por sincronizar."),
    ).toBeVisible();
  await dialog
    .getByRole("button", { name: "Terminar sessão", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  expect(
    await page.evaluate(() =>
      ["cc:access", "cc:refresh", "cc:user"].map((key) =>
        localStorage.getItem(key),
      ),
    ),
  ).toEqual([null, null, null]);
}
