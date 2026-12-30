import { expect, test, type Page } from "@playwright/test";
import { createTestUser } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: "http://localhost:4173" });

const title = "Profecias da Vinda do Messias";
async function openStudy(page: Page) {
  await page.locator('a[href="/gospel"]:visible').first().click();
  await page.getByRole("heading", { name: title, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Lido", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("checkbox", { name: "Deixou entendimento", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByTestId("understanding-status")).toBeVisible();
}

async function expectSummary(page: Page, read: number, understood: number) {
  await openProfile(page);
  await expect(page.getByTestId("study-read-count")).toHaveText(String(read));
  await expect(page.getByTestId("study-understood-count")).toHaveText(
    String(understood),
  );
}

test("Perfil: cancelar e confirmar logout online, rota protegida", async ({
  page,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await openProfile(page);
  await expect(
    page.getByRole("heading", { name: user.username, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Terminar sessão", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Terminar sessão?" })
    .getByRole("button", { name: "Cancelar" })
    .click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname.endsWith("/auth/logout") &&
        r.request().method() === "POST",
    ),
    signOut(page),
  ]);
  expect(response.ok()).toBeTruthy();
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login/);
});

test("Perfil: progresso individual persiste após logout offline e troca de conta", async ({
  page,
  context,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  await signIn(page, a);
  await openStudy(page);
  // Marca antiga sem prova de publicação: conservar, mas não contar como participação.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const ownerId = JSON.parse(localStorage.getItem("cc:user")!).id;
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const database = open.result;
          const tx = database.transaction("studyProgress", "readwrite");
          tx.objectStore("studyProgress").put({
            ownerId,
            slug: "profecias-da-vinda-do-messias",
            read: false,
            understood: true,
            updatedAt: Date.now(),
          });
          tx.oncomplete = () => {
            database.close();
            resolve();
          };
          tx.onabort = () => {
            database.close();
            reject(tx.error);
          };
        };
      }),
  );
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Lido", exact: true }),
  ).toBeEnabled();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  const read = page.getByRole("checkbox", { name: "Lido", exact: true });
  const understood = page.getByTestId("understanding-status");
  await read.click();
  await expect(read).toHaveAttribute("aria-checked", "true");
  await expect(understood).toHaveText("Ainda não deixou entendimento");
  await page
    .getByRole("button", { name: "Deixar o teu entendimento", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Criar partilha" });
  await expect(dialog.getByLabel("Título")).toHaveValue(title);
  await expect(dialog.getByLabel("Título")).not.toBeEditable();
  const content = `Entendimento de estudo ${crypto.randomUUID().replace(/[0-9]/g, (digit) => String.fromCharCode(103 + Number(digit)))}`;
  await dialog.getByLabel("Conteúdo").fill(content);
  await dialog.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(content, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ensinamento", exact: true }).click();
  await expect(understood).toHaveText("Entendimento a sincronizar");
  await expectSummary(page, 1, 0);
  await context.setOffline(false);
  await expect(page.getByTestId("study-understood-count")).toHaveText("1", {
    timeout: 45_000,
  });
  await context.setOffline(true);
  await signOut(page);
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await context.setOffline(false);
  await signIn(page, b);
  await expectSummary(page, 0, 0);
  await openStudy(page);
  await expect(read).toHaveAttribute("aria-checked", "false");
  await expect(understood).toHaveText("Ainda não deixou entendimento");
  await read.click();
  await expect(read).toHaveAttribute("aria-checked", "true");
  await expectSummary(page, 1, 0);
  await signOut(page);
  await signIn(page, a);
  await context.setOffline(true);
  await expectSummary(page, 1, 1);
  await openStudy(page);
  await expect(read).toHaveAttribute("aria-checked", "true");
  await expect(understood).toHaveText("Deixou entendimento");
  await context.setOffline(false);
});
