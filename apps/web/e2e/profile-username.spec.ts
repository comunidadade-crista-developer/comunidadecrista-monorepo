import { expect, test } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 120_000 });

test("Perfil: nome novo propaga nas partilhas, sobrevive offline e permite novo login", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const username = `novo-${crypto.randomUUID().slice(0, 12)}`;
  const title = `Nome-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  const published = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title,
      content: "Partilha para confirmar a alteração do nome de utilizador.",
    },
  });
  expect(published.ok()).toBeTruthy();
  expect((await published.json()).post.status).toBe("published");
  await signIn(page, user);
  await page.goto("/explore");
  const card = page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card.getByText(user.username, { exact: true })).toBeVisible();
  await openProfile(page);
  await page
    .getByRole("button", { name: "Alterar nome de utilizador" })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Alterar nome de utilizador",
  });
  await dialog.getByLabel("Novo nome de utilizador").fill(username);
  await dialog.getByLabel("Palavra-passe actual").fill("incorrecta");
  await dialog.getByRole("button", { name: "Guardar alteração" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "A palavra-passe está incorrecta.",
  );
  await dialog.getByLabel("Palavra-passe actual").fill(user.password);
  await dialog.getByRole("button", { name: "Guardar alteração" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: username, exact: true }),
  ).toBeVisible();
  await page.locator('a[href="/explore"]:visible').first().click();
  await expect(card.getByText(username, { exact: true })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(card.getByText(username, { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await openProfile(page);
  await expect(
    page.getByRole("button", { name: "Alterar nome de utilizador" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: username, exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
  await signOut(page);
  await signIn(page, { ...user, username });
  await openProfile(page);
  await expect(
    page.getByRole("heading", { name: username, exact: true }),
  ).toBeVisible();
});
