import { expect, test } from "@playwright/test";
import { createTestUser } from "./helpers";

test.use({ baseURL: "http://localhost:4173" });

test("suporte público: contacto, FAQ acessível e navegação para recuperação", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Precisas de ajuda?" }).click();
  await expect(page).toHaveURL(/\/auth-help$/);
  await expect(
    page.getByRole("heading", { name: "Ajuda no acesso", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Enviar email" }),
  ).toHaveAttribute(
    "href",
    /^mailto:contacto\.comunidadecrista@protonmail\.com\?subject=/,
  );
  await expect(
    page.getByRole("navigation", { name: "Navegação principal" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /Ajuda a contribuir/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Voltar ao início de sessão" }),
  ).toHaveAttribute("href", "/login");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Ajuda no acesso", exact: true }),
    ).toBeVisible();
    await expect(page.locator('img[src="/favicon.png"]')).toHaveJSProperty(
      "naturalWidth",
      64,
    );
    await expect(
      page.getByRole("navigation", { name: "Navegação principal" }),
    ).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
  const recovery = page
    .locator("details")
    .filter({ hasText: "Como recupero a minha conta?" });
  await expect(recovery).not.toHaveAttribute("open", "");
  await recovery.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(
    recovery.getByRole("link", { name: "Recuperar a minha conta" }),
  ).toBeVisible();
  await recovery.getByRole("link", { name: "Recuperar a minha conta" }).click();
  await expect(page).toHaveURL(/\/recover$/);
  await page.goto("/support");
  await expect(
    page.getByRole("link", { name: /Ajuda a contribuir/ }),
  ).toHaveAttribute("href", "/contribute");
});

test("suporte pelo cabeçalho e FAQ disponível após reload offline", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  await page.goto("/login");
  await page.getByLabel("Nome de utilizador").fill(user.username);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });
  await page.getByRole("link", { name: "Suporte", exact: true }).click();
  await expect(page).toHaveURL(/\/support$/);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Perguntas frequentes" }),
    ).toBeVisible();
    const reports = page
      .locator("details")
      .filter({ hasText: "Como funcionam as denúncias?" });
    await reports.locator("summary").click();
    await expect(
      reports.getByRole("link", { name: "As minhas denúncias" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Enviar email" }),
    ).toBeVisible();
    await reports.getByRole("link", { name: "As minhas denúncias" }).click();
    await expect(page).toHaveURL(/\/profile\/reports$/);
    await expect(
      page.getByRole("link", { name: "Voltar ao Perfil" }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
