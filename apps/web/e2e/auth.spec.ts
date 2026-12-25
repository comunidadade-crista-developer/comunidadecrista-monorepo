import { expect, test } from "@playwright/test";
import {
  closeRedis,
  createTestUser,
  flushRateLimits,
  resetBrowserState,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page);
  await flushRateLimits();
});

test.afterAll(async () => {
  await closeRedis();
});

test.describe("Registo", () => {
  test("form completo → recovery code → home", async ({ page }) => {
    const unique = `${Date.now()}`;
    const username = `e2e${unique}`;
    const password = `E2e-${unique}-Pass!`;

    await page.goto("/register");

    await page.getByLabel("Nome de utilizador").fill(username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
    await page.getByLabel("Confirmar palavra-passe").fill(password);
    await page.getByLabel("Qual a tua cor favorita?").fill("Azul");
    await page.getByLabel(/número favorito/).fill("7");
    await page.getByLabel("Qual o nome da tua igreja?").fill("Igreja Central");

    await page.locator("#accept-terms").check();
    await page.getByRole("button", { name: "Criar conta" }).click();

    await expect(page).toHaveURL(/\/recovery-code/, { timeout: 15_000 });

    const codeDisplay = page.getByLabel("Código de recuperação");
    await expect(codeDisplay).toBeVisible();
    const code = (await codeDisplay.textContent())?.trim() ?? "";
    expect(code).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);

    const continueBtn = page.getByRole("button", { name: "Continuar" });
    await expect(continueBtn).toBeDisabled();
    await page.getByLabel(/Guardei o código/).check();
    await expect(continueBtn).toBeEnabled();
    await continueBtn.click();

    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  });
});

test.describe("Login", () => {
  test("credenciais válidas → home", async ({ page }) => {
    const user = await createTestUser();

    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  });

  test("credenciais erradas → erro claro", async ({ page }) => {
    const user = await createTestUser();

    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page
      .getByLabel("Palavra-passe", { exact: true })
      .fill("WrongPassword-999!");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByRole("alert")).toContainText(/incorrectos/i);
  });
});

test.describe("Recuperação por código", () => {
  test("novo password → login com password nova", async ({ page }) => {
    const user = await createTestUser();
    const newPassword = "NewPass-2026!xyz";

    await page.goto("/recover");

    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByRole("button", { name: "Continuar" }).click();

    await page
      .locator('input[placeholder="XXXX-XXXX-XXXX-XXXX"]')
      .fill(user.recoveryCode);
    await page.getByRole("button", { name: "Continuar" }).click();

    await page
      .getByLabel("Nova palavra-passe", { exact: true })
      .fill(newPassword);
    await page.getByLabel("Confirmar nova palavra-passe").fill(newPassword);
    await page.getByRole("button", { name: "Aplicar" }).click();

    await expect(page.getByText("Palavra-passe alterada")).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel(/Guardei o código/).check();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  });
});
