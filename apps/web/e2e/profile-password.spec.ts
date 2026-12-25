import { expect, test, type Page } from "@playwright/test";
import { createTestUser, type TestUser } from "./helpers";
import { openProfile, signIn } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 120_000 });
const newPassword = "Frase de horizonte verde e calmo!";
const studyTitle = "Profecias da Vinda do Messias";

function passwordDialog(page: Page) {
  return page.getByRole("dialog", {
    name: "Alterar palavra-passe",
    exact: true,
  });
}
async function openDialog(page: Page) {
  await openProfile(page);
  await page
    .getByRole("button", { name: "Alterar palavra-passe", exact: true })
    .click();
  return passwordDialog(page);
}
async function fillNewPassword(page: Page, user: TestUser) {
  const dialog = passwordDialog(page);
  await dialog
    .getByLabel("Palavra-passe actual", { exact: true })
    .fill(user.password);
  await dialog
    .getByLabel("Nova palavra-passe", { exact: true })
    .fill(newPassword);
  await dialog
    .getByLabel("Confirmar nova palavra-passe", { exact: true })
    .fill(newPassword);
  return dialog;
}
async function expectSignedOut(page: Page) {
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  expect(
    await page.evaluate(() =>
      ["cc:access", "cc:refresh", "cc:user"].map((key) =>
        localStorage.getItem(key),
      ),
    ),
  ).toEqual([null, null, null]);
}

type QueuedCreation = {
  id: string;
  ownerId: string;
  idempotencyKey: string;
  type: string;
  status: string;
  nextAttemptAt: number;
  payload: { title?: string };
};
async function creation(
  page: Page,
  title: string,
  nextAttemptAt?: number,
): Promise<QueuedCreation | null> {
  return page.evaluate(
    ({ title, nextAttemptAt }) =>
      new Promise<QueuedCreation | null>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(
            "outbox",
            nextAttemptAt === undefined ? "readonly" : "readwrite",
          );
          const store = tx.objectStore("outbox");
          const req = store.getAll();
          let result: QueuedCreation | null = null;
          req.onsuccess = () => {
            result =
              (req.result as QueuedCreation[]).find(
                (op) => op.type === "post.create" && op.payload.title === title,
              ) ?? null;
            if (result && nextAttemptAt !== undefined)
              store.put({ ...result, nextAttemptAt });
          };
          tx.oncomplete = () => {
            db.close();
            resolve(result);
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    { title, nextAttemptAt },
  );
}

test("Perfil: alterar palavra-passe termina sessão e preserva progresso e fila offline", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await page.locator('a[href="/gospel"]:visible').first().click();
  await page.getByRole("heading", { name: studyTitle, exact: true }).click();
  const read = page.getByRole("checkbox", { name: "Lido", exact: true });
  await expect(read).toBeEnabled();
  await read.click();
  await expect(read).toHaveAttribute("aria-checked", "true");
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const title = `Password-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  await context.setOffline(true);
  await page.getByRole("button", { name: /No que estás a pensar/ }).click();
  await page.getByLabel("Título").fill(title);
  await page
    .getByLabel("Conteúdo")
    .fill("Partilha pendente durante a alteração da palavra-passe.");
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  // Adiar o retry real para manter a operação pendente durante a mudança de sessão.
  const queued = await creation(page, title, Date.now() + 600_000);
  expect(queued?.status).toBe("pending");
  await openProfile(page);
  await expect(
    page.getByRole("button", { name: "Alterar palavra-passe", exact: true }),
  ).toBeDisabled();
  await expect(page.getByTestId("study-read-count")).toHaveText("1");
  await context.setOffline(false);
  let dialog = await openDialog(page);
  await fillNewPassword(page, user);
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  dialog = await openDialog(page);
  await expect(
    dialog.getByLabel("Palavra-passe actual", { exact: true }),
  ).toHaveValue("");
  await fillNewPassword(page, user);
  await dialog
    .getByLabel("Confirmar nova palavra-passe", { exact: true })
    .fill("diferente");
  await expect(
    dialog.getByRole("button", { name: "Guardar alteração" }),
  ).toBeDisabled();
  await dialog
    .getByLabel("Confirmar nova palavra-passe", { exact: true })
    .fill(newPassword);
  await dialog
    .getByLabel("Palavra-passe actual", { exact: true })
    .fill("incorrecta");
  await dialog.getByRole("button", { name: "Guardar alteração" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "A palavra-passe actual está incorrecta.",
  );
  await dialog
    .getByLabel("Palavra-passe actual", { exact: true })
    .fill(user.password);
  await dialog.getByRole("button", { name: "Guardar alteração" }).click();
  await expectSignedOut(page);
  expect(await creation(page, title)).toMatchObject({
    id: queued!.id,
    ownerId: queued!.ownerId,
    idempotencyKey: queued!.idempotencyKey,
    status: "pending",
  });
  await creation(page, title, Date.now() - 1);
  await signIn(page, { ...user, password: newPassword });
  await openProfile(page);
  await expect(page.getByTestId("study-read-count")).toHaveText("1");
  await expect
    .poll(async () => (await creation(page, title))?.status, {
      timeout: 45_000,
    })
    .toBe("synced");
  await page.locator('a[href="/explore"]:visible').first().click();
  await expect(
    page
      .getByTestId("post-card")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) }),
  ).toHaveCount(1);
});

test("outra sessão: falha transitória no refresh preserva credenciais, revogação real termina sessão", async ({
  page,
  browser,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  const other = await browser.newContext({
    baseURL: "http://localhost:4173",
    serviceWorkers: "block",
  });
  try {
    const remote = await other.newPage();
    await signIn(remote, user);
    await openProfile(remote);
    const oldRefresh = await remote.evaluate(() =>
      localStorage.getItem("cc:refresh"),
    );
    expect(oldRefresh).toBeTruthy();
    await openDialog(page);
    const dialog = await fillNewPassword(page, user);
    await dialog.getByRole("button", { name: "Guardar alteração" }).click();
    await expectSignedOut(page);

    // Simular JWT expirado sem esperar 15m: manter o subject e invalidar a assinatura.
    // A API real rejeita o access token; apenas a falha transitória do refresh é simulada.
    const refreshPattern = "**/auth/refresh";
    await other.route(refreshPattern, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: '{"error":"unavailable"}',
      });
    });
    await remote.evaluate(() => {
      const parts = localStorage.getItem("cc:access")!.split(".");
      parts[2] = `${parts[2]![0] === "A" ? "B" : "A"}${parts[2]!.slice(1)}`;
      localStorage.setItem("cc:access", parts.join("."));
    });
    await remote.locator('a[href="/explore"]:visible').first().click();
    await expect(
      remote.getByRole("button", { name: "Tentar novamente" }),
    ).toBeVisible({ timeout: 20_000 });
    expect(
      await remote.evaluate(() => localStorage.getItem("cc:refresh")),
    ).toBe(oldRefresh);
    await expect(remote).toHaveURL(/\/explore/);
    await other.unroute(refreshPattern);
    const denied = remote.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/auth/refresh" &&
        res.request().method() === "POST" &&
        res.status() === 401,
    );
    await remote.getByRole("button", { name: "Tentar novamente" }).click();
    await denied;
    await expectSignedOut(remote);
    await signIn(remote, { ...user, password: newPassword });
  } finally {
    await other.close();
  }
});
