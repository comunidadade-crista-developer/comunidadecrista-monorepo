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
    const username = `e2e-${unique}`;
    const password = `Cavalo-azul-${unique}-Pass!`;

    await page.goto("/register");

    await page.getByLabel("Nome de utilizador").fill(` E2E ${unique} `);
    await expect(page.getByTestId("registration-username-preview")).toHaveText(
      `@${username}`,
    );
    await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
    await page.getByLabel("Confirmar palavra-passe").fill(password);
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(
      page.getByRole("heading", { name: "Protege o teu acesso" }),
    ).toBeFocused();
    await page.getByLabel("Qual a tua cor favorita?").fill("Azul");
    await page.getByLabel(/número favorito/).fill("7");
    await page.getByLabel("Qual o nome da tua igreja?").fill("Igreja Central");

    await page.locator("#accept-terms").check();
    const request = page.waitForRequest(
      (req) => req.method() === "POST" && req.url().endsWith("/auth/register"),
    );
    await page.getByRole("button", { name: "Criar conta" }).click();
    expect((await request).postDataJSON().username).toBe(username);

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

test.describe("E12.A.1c — recuperação sem nome", () => {
  test("recupera nome sem alterar palavra-passe nem criar sessão", async ({
    page,
  }) => {
    const user = await createTestUser();
    await page.goto("/login");
    await page.getByText("Precisas de ajuda?").click();
    await page.getByRole("link", { name: "Recuperar a conta" }).click();
    await page
      .getByRole("button", { name: "Esqueceste-te do nome de utilizador?" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Recuperar nome de utilizador" }),
    ).toBeFocused();
    const enteredCode = user.recoveryCode.toLowerCase().replaceAll("-", " ");
    await page.getByLabel("Código de recuperação").fill(enteredCode);
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith("/auth/recover/verify") &&
        r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Recuperar nome de utilizador" })
      .click();
    const verified = await response;
    expect(verified.status()).toBe(200);
    const recoverySession = (await verified.json()).recoverySession as string;
    expect(recoverySession).toBeTruthy();
    await expect(
      page.getByRole("heading", { name: "Encontrámos a tua conta" }),
    ).toBeVisible();
    await expect(page.getByText(user.username, { exact: true })).toBeVisible();
    const secrets = [
      enteredCode,
      user.recoveryCode,
      user.recoveryCode.replaceAll("-", ""),
      recoverySession,
    ];
    const persisted = await page.evaluate(async (secrets) => {
      const values: unknown[] = [
        Object.entries(localStorage),
        Object.entries(sessionStorage),
        location.href,
      ];
      for (const info of await indexedDB.databases()) {
        if (!info.name) continue;
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const req = indexedDB.open(info.name!);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        try {
          for (const name of Array.from(db.objectStoreNames)) {
            values.push(
              await new Promise<unknown[]>((resolve, reject) => {
                const req = db.transaction(name).objectStore(name).getAll();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
              }),
            );
          }
        } finally {
          db.close();
        }
      }
      const data = JSON.stringify(values);
      return (
        secrets.some((secret) => data.includes(secret)) ||
        !!localStorage.getItem("cc:access") ||
        !!localStorage.getItem("cc:refresh")
      );
    }, secrets);
    expect(persisted).toBe(false);
    await page.getByRole("link", { name: "Iniciar sessão" }).click();
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  });

  test("código incorrecto não revela nome; código válido permite redefinir palavra-passe", async ({
    page,
  }) => {
    const user = await createTestUser();
    await page.goto("/recover");
    await page
      .getByRole("button", { name: "Esqueceste-te do nome de utilizador?" })
      .click();
    await page.getByLabel("Código de recuperação").fill("AAAA-BBBB-CCCC-DDDD");
    await page
      .getByRole("button", { name: "Recuperar nome de utilizador" })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "Não foi possível recuperar",
    );
    await expect(page.getByText(user.username, { exact: true })).toHaveCount(0);
    await page.getByLabel("Código de recuperação").fill(user.recoveryCode);
    await page
      .getByRole("button", { name: "Recuperar nome de utilizador" })
      .click();
    await expect(page.getByText(user.username, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Redefinir palavra-passe" }).click();
    const newPassword = "Horizonte de estrelas 38";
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
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  });
});
