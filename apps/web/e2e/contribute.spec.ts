import { expect, test } from "@playwright/test";

const github =
  "https://github.com/comunidadade-crista-developer/comunidadecrista-monorepo";

test.use({ baseURL: "http://localhost:4173" });

test("contribuir: acesso público, código aberto, acordeões e contacto", async ({
  page,
}) => {
  await page.goto("/support");
  await page.getByRole("link", { name: /Ajuda a contribuir/ }).click();
  await expect(page).toHaveURL(/\/contribute$/);
  await expect(
    page.getByRole("heading", { name: "Contribuir", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Repositório no GitHub" }),
  ).toHaveAttribute("href", github);
  await expect(
    page.getByRole("link", { name: "Ver issues abertas no GitHub" }),
  ).toHaveAttribute("href", `${github}/issues`);
  await expect(page.locator("details[open]")).toHaveCount(0);
  const technical = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Contribuição técnica" }),
  });
  await technical.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(technical.getByText("Backend", { exact: true })).toBeVisible();
  await expect(
    technical.getByRole("link", {
      name: "Propor contribuição técnica por email",
    }),
  ).toHaveAttribute(
    "href",
    /^mailto:contacto\.comunidadecrista@protonmail\.com\?subject=/,
  );
  const suggestions = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Sugestões e bugs" }) });
  await suggestions.locator("summary").click();
  await expect(
    suggestions.getByRole("link", { name: "Enviar email" }),
  ).toBeVisible();
});

test("contribuição financeira: política sem donativos directos e consulta offline", async ({
  page,
  context,
}) => {
  await page.goto("/contribute");
  await expect(
    page.getByRole("heading", { name: "Contribuir", exact: true }),
  ).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    const financial = page.locator("details").filter({
      has: page.locator("summary", { hasText: "Contribuição financeira" }),
    });
    await financial.locator("summary").click();
    await expect(
      financial.getByText("não aceita donativos directos", { exact: true }),
    ).toBeVisible();
    for (const label of [
      "Propor apoio em espécie",
      "Manifestar interesse em apoiar",
    ]) {
      await expect(
        financial.getByRole("link", { name: label }),
      ).toHaveAttribute(
        "href",
        /^mailto:contacto\.comunidadecrista@protonmail\.com\?subject=/,
      );
    }
    await expect(
      financial.getByRole("link", { name: "Termos (§10)" }),
    ).toHaveAttribute("href", "/terms");
    await expect(
      financial.locator('a:not([href^="mailto:"]):not([href^="/"])'),
    ).toHaveCount(0);
    await expect(financial.locator("form, input, button")).toHaveCount(0);
    await financial.getByRole("link", { name: "Termos (§10)" }).click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect(
      page.getByText(/não aceita donativos financeiros directos/),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
