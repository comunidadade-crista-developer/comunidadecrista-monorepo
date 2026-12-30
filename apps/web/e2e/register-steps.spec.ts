import { expect, test, type Page } from "@playwright/test";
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

function trackRegistrations(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/auth/register")
    ) {
      requests.push(request.postDataJSON().username);
    }
  });
  return requests;
}

async function fillCredentials(page: Page, username: string, password: string) {
  await page.getByLabel("Nome de utilizador").fill(username);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
  await page.getByLabel("Confirmar palavra-passe").fill(password);
}

async function fillRecovery(
  page: Page,
  color = "Azul",
  church = "Resposta privada",
) {
  await page.getByLabel("Qual a tua cor favorita?").fill(color);
  await page.getByLabel(/número favorito/).fill("713");
  await page.getByLabel("Qual o nome da tua igreja?").fill(church);
}

test("E12.A.1b: valida cada etapa, em português, sem enviar dados incompletos", async ({
  page,
}) => {
  const requests = trackRegistrations(page);
  await page.goto("/register");
  await expect(page.getByLabel("Qual a tua cor favorita?")).toHaveCount(0);
  const next = page.getByRole("button", { name: "Continuar" });
  await next.click();
  await expect(page.getByLabel("Nome de utilizador")).toBeFocused();
  await fillCredentials(page, "Utilizador de teste!", "Cavalo-azul-bateria-77");
  await next.click();
  await expect(
    page.getByText("Utiliza letras, números, ponto, sublinhado (_) ou hífen."),
  ).toBeVisible();
  await page.getByLabel("Nome de utilizador").fill(" Utilizador  de teste ");
  await expect(page.getByTestId("registration-username-preview")).toHaveText(
    "@utilizador-de-teste",
  );
  await page.getByLabel("Confirmar palavra-passe").fill("Outra palavra-passe");
  await next.click();
  await expect(page.getByLabel("Confirmar palavra-passe")).toBeFocused();
  await expect(page.getByText("as palavras-passe não coincidem")).toBeVisible();
  await page
    .getByLabel("Confirmar palavra-passe")
    .fill("Cavalo-azul-bateria-77");
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Protege o teu acesso" }),
  ).toBeFocused();
  await expect(page.getByLabel("Palavra-passe", { exact: true })).toHaveCount(
    0,
  );
  const create = page.getByRole("button", { name: "Criar conta" });
  await create.click();
  await expect(page.getByLabel("Qual a tua cor favorita?")).toBeFocused();
  await expect(page.getByText("Indica a tua cor favorita.")).toBeVisible();
  await expect(
    page.getByText("Introduz um número entre 0 e 999."),
  ).toBeVisible();
  await expect(
    page.getByText("Indica o nome da tua igreja ou uma resposta que recordes."),
  ).toBeVisible();
  await fillRecovery(page, "  ");
  await create.click();
  await expect(page.getByText("Indica a tua cor favorita.")).toBeVisible();
  await page.getByLabel("Qual a tua cor favorita?").fill("Azul");
  await create.click();
  await expect(page.locator("#accept-terms")).toBeFocused();
  await expect(
    page.getByText("Tens de aceitar os Termos e a Política de Privacidade."),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("E12.A.1b: voltar, consultar termos e privacidade conserva os dados em memória", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const requests = trackRegistrations(page);
  const password = "Cavalo-azul-bateria-87";
  const color = "Resposta-cor-privada-123";
  const church = "Resposta-igreja-privada-456";
  await page.goto("/register");
  await fillCredentials(page, " Irmao  de teste ", password);
  await page.getByRole("button", { name: "Continuar" }).click();
  await fillRecovery(page, color, church);
  await page.locator("#accept-terms").check();
  for (const [label, path] of [
    ["Termos", "/terms"],
    ["Política de Privacidade", "/privacy"],
  ] as const) {
    const popupPromise = context.waitForEvent("page");
    await page.getByRole("link", { name: label, exact: true }).click();
    const popup = await popupPromise;
    await expect(popup).toHaveURL(new RegExp(`${path}$`));
    await popup.close();
  }
  await expect(page).toHaveURL(/\/register$/);
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(
    page.getByRole("heading", { name: "Cria a tua conta" }),
  ).toBeFocused();
  await expect(page.getByLabel("Nome de utilizador")).toHaveValue(
    "irmao-de-teste",
  );
  await expect(page.getByLabel("Palavra-passe", { exact: true })).toHaveValue(
    password,
  );
  await expect(page.getByLabel("Confirmar palavra-passe")).toHaveValue(
    password,
  );
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByLabel("Qual a tua cor favorita?")).toHaveValue(color);
  await expect(page.getByLabel(/número favorito/)).toHaveValue("713");
  await expect(page.getByLabel("Qual o nome da tua igreja?")).toHaveValue(
    church,
  );
  await expect(page.locator("#accept-terms")).toBeChecked();
  const storage = await page.evaluate(async () => {
    const values: unknown[] = [
      Object.entries(localStorage),
      Object.entries(sessionStorage),
    ];
    for (const info of await indexedDB.databases()) {
      if (!info.name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(info.name!);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        for (const name of Array.from(db.objectStoreNames)) {
          values.push(
            await new Promise<unknown[]>((resolve, reject) => {
              const request = db.transaction(name).objectStore(name).getAll();
              request.onsuccess = () => resolve(request.result);
              request.onerror = () => reject(request.error);
            }),
          );
        }
      } finally {
        db.close();
      }
    }
    return JSON.stringify(values);
  });
  for (const secret of [password, color, church])
    expect(storage).not.toContain(secret);
  expect(requests).toEqual([]);
});

test("E12.A.1b: nome ocupado no servidor regressa à primeira etapa sem perder respostas", async ({
  page,
}) => {
  const id = Date.now();
  const existing = await createTestUser({
    username: `e2e-${id}`,
    password: "Cavalo-azul-bateria-98",
  });
  const requests = trackRegistrations(page);
  const password = "Cavalo-azul-bateria-87";
  await page.goto("/register");
  await fillCredentials(page, ` E2E ${id} `, password);
  await page.getByRole("button", { name: "Continuar" }).click();
  await fillRecovery(page);
  await page.locator("#accept-terms").check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByText("Este nome de utilizador já está em uso."),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Nome de utilizador")).toBeFocused();
  await expect(page.getByLabel("Nome de utilizador")).toHaveValue(
    existing.username,
  );
  await expect(page.getByLabel("Palavra-passe", { exact: true })).toHaveValue(
    password,
  );
  await page.getByLabel("Nome de utilizador").fill(` E2E ${id} novo `);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByLabel("Qual a tua cor favorita?")).toHaveValue("Azul");
  await expect(page.getByLabel(/número favorito/)).toHaveValue("713");
  await expect(page.getByLabel("Qual o nome da tua igreja?")).toHaveValue(
    "Resposta privada",
  );
  await expect(page.locator("#accept-terms")).toBeChecked();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/recovery-code$/, { timeout: 15_000 });
  expect(requests).toEqual([existing.username, `e2e-${id}-novo`]);
});

test("E12.A.1b: falha de rede conserva a segunda etapa e permite nova tentativa", async ({
  page,
}) => {
  const id = Date.now();
  const requests = trackRegistrations(page);
  await page.goto("/register");
  await fillCredentials(page, `E2E rede ${id}`, "Cavalo-azul-bateria-87");
  await page.getByRole("button", { name: "Continuar" }).click();
  await fillRecovery(page);
  await page.locator("#accept-terms").check();
  // Abortar antes de chegar à API: não simular uma resposta perdida após aceitação.
  let interrupted = false;
  await page.route("**/auth/register", (route) => {
    if (route.request().method() === "POST" && !interrupted) {
      interrupted = true;
      return route.abort("failed");
    }
    return route.continue();
  });
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Não foi possível estabelecer ligação",
  );
  expect(interrupted).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Protege o teu acesso" }),
  ).toBeVisible();
  await expect(page.getByLabel("Qual a tua cor favorita?")).toHaveValue("Azul");
  await expect(page.getByLabel(/número favorito/)).toHaveValue("713");
  await expect(page.getByLabel("Qual o nome da tua igreja?")).toHaveValue(
    "Resposta privada",
  );
  await expect(page.locator("#accept-terms")).toBeChecked();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/recovery-code$/, { timeout: 15_000 });
  expect(requests).toEqual([`e2e-rede-${id}`, `e2e-rede-${id}`]);
});
