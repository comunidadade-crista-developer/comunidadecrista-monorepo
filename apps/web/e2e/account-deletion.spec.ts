import { expect, test, type Page } from "@playwright/test";
import { createTestUser } from "./helpers";
import { openProfile, signIn } from "./session-helpers";
import { E2E_API_URL } from "./environment";

const phrase = "QUERO APAGAR A MINHA CONTA";
test.use({ baseURL: "http://localhost:4173", serviceWorkers: "block" });
test.describe.configure({ timeout: 120_000 });

async function openDeletion(page: Page) {
  await openProfile(page);
  await page.getByRole("button", { name: "Apagar conta", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Apagar conta",
    exact: true,
  });
  await dialog
    .getByRole("radio", { name: /Apagar as minhas partilhas/ })
    .check();
  await dialog.getByRole("button", { name: "Continuar" }).click();
  return dialog;
}

test("E12.A.3b: confirmação por código, pedido exclusivamente online e reactivação", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await openProfile(page);
  await context.setOffline(true);
  await expect(
    page.getByRole("button", { name: "Apagar conta", exact: true }),
  ).toBeDisabled();
  await context.setOffline(false);
  const oldAccess = await page.evaluate(() =>
    localStorage.getItem("cc:access"),
  );
  expect(oldAccess).toBeTruthy();
  const dialog = await openDeletion(page);
  const submit = dialog.getByRole("button", { name: "Solicitar apagamento" });
  await dialog
    .getByLabel("Código de recuperação", { exact: true })
    .fill(user.recoveryCode);
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Frase de confirmação").fill(phrase);
  await dialog
    .getByLabel("Código de recuperação", { exact: true })
    .fill("INVALIDO");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("incorrecta");
  await dialog
    .getByLabel("Código de recuperação", { exact: true })
    .fill(user.recoveryCode);
  await submit.click();
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole("heading", { name: "Pedido de apagamento recebido" }),
  ).toBeVisible();
  await expect(page.locator("time[datetime]")).toHaveCount(1);
  expect(
    await page.evaluate(() =>
      ["cc:access", "cc:refresh", "cc:user"].map((key) =>
        localStorage.getItem(key),
      ),
    ),
  ).toEqual([null, null, null]);
  expect(
    (
      await request.get(`${E2E_API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${oldAccess}` },
      })
    ).status(),
  ).toBe(401);
  await page
    .getByRole("button", { name: "Voltar ao início de sessão" })
    .click();
  await signIn(page, user);
  await openProfile(page);
  await expect(
    page.getByRole("heading", { name: "Perfil", exact: true }),
  ).toBeVisible();
  expect(
    (
      await request.get(`${E2E_API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${oldAccess}` },
      })
    ).status(),
  ).toBe(401);
});

test("E12.A.3b: resposta perdida depois da aceitação não repete nem confirma o pedido", async ({
  page,
  request,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  const dialog = await openDeletion(page);
  await dialog.getByLabel("Frase de confirmação").fill(phrase);
  await dialog
    .getByRole("radio", { name: "Usar palavra-passe actual" })
    .check();
  await dialog
    .getByLabel("Palavra-passe actual", { exact: true })
    .fill(user.password);
  let calls = 0;
  let status = 0;
  await page.route("**/users/me/deletion", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    calls++;
    const response = await route.fetch();
    status = response.status();
    await route.abort("failed");
  });
  const submit = dialog.getByRole("button", { name: "Solicitar apagamento" });
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText(
    "O servidor pode ter recebido o pedido",
  );
  expect(status).toBe(200);
  expect(calls).toBe(1);
  await expect(submit).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Pedido de apagamento recebido" }),
  ).toHaveCount(0);
  expect(
    (
      await request.get(`${E2E_API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${user.accessToken}` },
      })
    ).status(),
  ).toBe(401);
});

async function outboxSnapshot(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ id: string; type: string; ownerId: string | null }[]>(
        (resolve, reject) => {
          const open = indexedDB.open("comunidade-crista");
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction("outbox", "readonly");
            const req = tx.objectStore("outbox").getAll();
            tx.oncomplete = () => {
              db.close();
              resolve(
                req.result.map((op) => ({
                  id: op.id,
                  type: op.type,
                  ownerId: op.ownerId,
                })),
              );
            };
            tx.onabort = () => {
              db.close();
              reject(tx.error);
            };
          };
        },
      ),
  );
}

test("E12.A.3b: fila local exige confirmação e não é apagada nem herdada pela conta seguinte", async ({
  page,
  context,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  await signIn(page, a);
  await page.goto("/explore");
  await expect(
    page.getByRole("button", { name: /No que estás a pensar/ }),
  ).toBeVisible();
  // Não permitir que o regresso online esvazie a fila antes da confirmação.
  await page.route(`${E2E_API_URL}/sync`, (route) => route.abort("failed"));
  await context.setOffline(true);
  const title = "Partilha local antes do apagamento";
  await page.getByRole("button", { name: /No que estás a pensar/ }).click();
  await page.getByLabel("Título").fill(title);
  await page
    .getByLabel("Conteúdo")
    .fill("Uma reflexão preparada sem Internet.");
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  const before = await outboxSnapshot(page);
  expect(before).toHaveLength(1);
  expect(before[0]?.type).toBe("post.create");
  await openProfile(page);
  await context.setOffline(false);
  const dialog = await openDeletion(page);
  await dialog.getByLabel("Frase de confirmação").fill(phrase);
  await dialog
    .getByLabel("Código de recuperação", { exact: true })
    .fill(a.recoveryCode);
  const submit = dialog.getByRole("button", { name: "Solicitar apagamento" });
  await expect(dialog.getByText(/1 operação por sincronizar/)).toBeVisible();
  await expect(submit).toBeDisabled();
  await dialog.getByRole("checkbox", { name: /Compreendo o risco/ }).check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(
    page.getByRole("heading", { name: "Pedido de apagamento recebido" }),
  ).toBeVisible();
  expect(await outboxSnapshot(page)).toEqual(before);
  await page
    .getByRole("button", { name: "Voltar ao início de sessão" })
    .click();
  await signIn(page, b);
  await page.goto("/profile/posts");
  await expect(
    page.getByRole("heading", { name: "As minhas partilhas", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  expect(await outboxSnapshot(page)).toEqual(before);
});

test("E12.A.3b: resposta tardia de apagamento não termina a sessão de outra conta", async ({
  page,
  context,
  request,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  // Exercitar o guard da resposta mesmo sem entrega imediata dos eventos de sessão.
  await page.addInitScript(() => {
    for (const event of ["storage", "focus"])
      window.addEventListener(
        event,
        (e) => {
          if (sessionStorage.getItem("e2e:delay-deletion-events"))
            e.stopImmediatePropagation();
        },
        true,
      );
  });
  await signIn(page, a);
  const other = await context.newPage();
  await other.goto("/profile");
  await expect(
    other.getByRole("heading", { name: a.username, exact: true }),
  ).toBeVisible();
  const dialog = await openDeletion(page);
  await dialog.getByLabel("Frase de confirmação").fill(phrase);
  await dialog
    .getByLabel("Código de recuperação", { exact: true })
    .fill(a.recoveryCode);
  await page.evaluate(() =>
    sessionStorage.setItem("e2e:delay-deletion-events", "1"),
  );
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  let status = 0;
  let calls = 0;
  await page.route("**/users/me/deletion", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    calls++;
    const response = await route.fetch();
    status = response.status();
    await barrier;
    await route.fulfill({ response });
  });
  try {
    await dialog.getByRole("button", { name: "Solicitar apagamento" }).click();
    await expect.poll(() => status).toBe(200);
    // O bootstrap real constata que o refresh da conta A foi revogado.
    await other.goto("/login");
    await expect(other.getByLabel("Nome de utilizador")).toBeVisible();
    await expect
      .poll(() =>
        other.evaluate(() => localStorage.getItem("cc:access") === null),
      )
      .toBe(true);
    await signIn(other, b);
    await openProfile(other);
    const snapshot = () =>
      other.evaluate(() =>
        JSON.stringify(
          ["cc:session", "cc:access", "cc:refresh", "cc:user"].map((key) =>
            localStorage.getItem(key),
          ),
        ),
      );
    const saved = await snapshot();
    release();
    await expect(dialog.getByRole("alert")).toContainText(
      "A conta ou a sessão mudou",
    );
    expect(calls).toBe(1);
    expect((await snapshot()) === saved).toBe(true);
    await expect(
      other.getByRole("heading", { name: b.username, exact: true }),
    ).toBeVisible();
    expect(
      (
        await request.get(`${E2E_API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${b.accessToken}` },
        })
      ).status(),
    ).toBe(200);
  } finally {
    release();
    await other.close();
  }
});
