import { expect, test } from "@playwright/test";
import { createTestUser } from "./helpers";

test.describe.configure({ timeout: 60_000 });

test.use({ baseURL: "http://localhost:4173" });

test.describe("Offline", () => {
  test("cards e detalhe acessíveis offline após cache", async ({
    page,
    context,
  }) => {
    const user = await createTestUser();

    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    await page.goto("/gospel");
    const firstCardTitle = page
      .getByText("Profecias da Vinda do Messias")
      .first();
    await expect(firstCardTitle).toBeVisible({ timeout: 20_000 });

    await context.setOffline(true);
    await page.reload();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
    await expect(firstCardTitle).toBeVisible({ timeout: 20_000 });

    await firstCardTitle.click();
    await expect(
      page.getByRole("heading", { name: "Profecias da Vinda do Messias" }),
    ).toBeVisible({ timeout: 20_000 });

    const readCheckbox = page.getByRole("checkbox", { name: "Lido" });
    await readCheckbox.click();
    await expect(readCheckbox).toHaveAttribute("aria-checked", "true");

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Profecias da Vinda do Messias" }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("checkbox", { name: "Lido" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await context.setOffline(false);
  });

  test("feed /explore em modo offline não bloqueia o utilizador", async ({
    page,
    context,
  }) => {
    const user = await createTestUser();

    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    // Visita online — popula cache (se houver posts) ou estabelece estado vazio
    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible({
      timeout: 20_000,
    });

    await context.setOffline(true);
    await page.reload();

    // Critério essencial: o utilizador não é expulso para /login
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });

    // A página de Comunhão renderiza (heading independente de haver posts)
    await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible({
      timeout: 20_000,
    });

    // O feed pode mostrar qualquer um destes estados em offline:
    // - posts cacheados
    // - empty state ("sem partilhas")
    // - error state ("algo falhou") — aceitável quando fetch falha e não há cache
    // O que NÃO é aceitável: crash ou redirect para login (já verificado acima).
    // Não fazemos assert ao estado interno porque depende do conteúdo real da DB.

    await context.setOffline(false);
  });
});
