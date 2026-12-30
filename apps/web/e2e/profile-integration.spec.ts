import { expect, test, type Page } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, textToken } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";

const baseURL = "http://localhost:4173";
test.use({ baseURL });
test.describe.configure({ timeout: 120_000 });

async function support(page: Page) {
  await page.locator('header a[href="/support"]').click();
  await expect(
    page.getByRole("heading", { name: "Suporte", exact: true }),
  ).toBeVisible();
}

async function reportsFromSupport(page: Page) {
  const faq = page
    .locator("details")
    .filter({ hasText: "Como funcionam as denúncias?" });
  await faq.locator("summary").click();
  await faq.getByRole("link", { name: "As minhas denúncias" }).click();
}

async function contactLinks(page: Page) {
  const links = await page
    .locator('main a[href^="mailto:"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("href") ?? "").sort(),
    );
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    const url = new URL(link);
    expect(url.pathname).toBe("contacto.comunidadecrista@protonmail.com");
    expect([...url.searchParams.keys()]).toEqual(["subject"]);
    expect(url.searchParams.get("subject")).toBeTruthy();
  }
  return links;
}

test("Gate E11.D: suporte e contribuição públicos não transportam dados privados entre sessões", async ({
  page,
  context,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const other = await createTestUser();
  const created = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${author.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      title: "Partilha para integração do suporte",
      category: "entendimento",
      content: "Uma reflexão para verificar o percurso entre suporte e perfil.",
    },
  });
  expect(created.status()).toBe(201);
  const { post } = await created.json();
  expect(post.status).toBe("published");
  const reason = `Motivo privado ${textToken()}`;
  const report = await request.post(`${E2E_API_URL}/posts/${post.id}/report`, {
    headers: { Authorization: `Bearer ${reader.accessToken}` },
    data: { category: "other", reason },
  });
  expect(report.ok()).toBeTruthy();

  await page.goto("/support");
  await expect(
    page.getByRole("heading", { name: "Suporte", exact: true }),
  ).toBeVisible();
  const publicSupport = await contactLinks(page);
  await page.getByRole("link", { name: /Ajuda a contribuir/ }).click();
  await expect(
    page.getByRole("heading", { name: "Contribuir", exact: true }),
  ).toBeVisible();
  const publicContribution = await contactLinks(page);
  await support(page);
  await reportsFromSupport(page);
  await expect(page).toHaveURL(/\/login\/?$/);
  await signIn(page, reader);
  await support(page);
  expect(await contactLinks(page)).toEqual(publicSupport);
  await reportsFromSupport(page);
  await expect(page.getByTestId("own-report")).toHaveCount(1);
  await expect(
    page.getByText(`O teu motivo: ${reason}`, { exact: true }),
  ).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByText(`O teu motivo: ${reason}`, { exact: true }),
    ).toBeVisible();
    await support(page);
    expect(await contactLinks(page)).toEqual(publicSupport);
    await page.getByRole("link", { name: /Ajuda a contribuir/ }).click();
    await expect(
      page.getByRole("heading", { name: "Contribuir", exact: true }),
    ).toBeVisible();
    expect(await contactLinks(page)).toEqual(publicContribution);
    const financial = page.locator("details").filter({
      has: page.locator("summary", { hasText: "Contribuição financeira" }),
    });
    await financial.locator("summary").click();
    await expect(
      financial.getByText("não aceita donativos directos", { exact: true }),
    ).toBeVisible();
    await expect(financial.locator("form, input, button")).toHaveCount(0);
    await expect(page.getByText(reason, { exact: false })).toHaveCount(0);
    await support(page);
    await reportsFromSupport(page);
    await expect(
      page.getByText(`O teu motivo: ${reason}`, { exact: true }),
    ).toBeVisible();
    await openProfile(page);
    await expect(
      page.getByRole("button", { name: "Alterar nome de utilizador" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Alterar palavra-passe", exact: true }),
    ).toBeDisabled();
    await signOut(page);
  } finally {
    await context.setOffline(false);
  }
  await signIn(page, other);
  await support(page);
  expect(await contactLinks(page)).toEqual(publicSupport);
  await reportsFromSupport(page);
  await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
  await expect(page.getByTestId("reports-open")).toHaveText("0");
  await expect(page.getByText(reason, { exact: false })).toHaveCount(0);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
    await expect(page.getByText(reason, { exact: false })).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test.describe("Paginação do histórico privado", () => {
  test.use({ serviceWorkers: "block" });
  test("Gate E11.D: denúncias paginadas conservam a página anterior após erro e retomam o cursor", async ({
    page,
    request,
  }) => {
    const author = await createTestUser();
    const reader = await createTestUser();
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const created = await request.post(`${E2E_API_URL}/posts`, {
        headers: {
          Authorization: `Bearer ${author.accessToken}`,
          "Idempotency-Key": crypto.randomUUID(),
        },
        data: {
          title: `Reflexão do histórico ${i}`,
          category: "entendimento",
          content:
            "Partilha para verificar paginação do histórico de denúncias.",
        },
      });
      expect(created.status()).toBe(201);
      const { post } = await created.json();
      expect(post.status).toBe("published");
      ids.push(post.id);
      const report = await request.post(
        `${E2E_API_URL}/posts/${post.id}/report`,
        {
          headers: { Authorization: `Bearer ${reader.accessToken}` },
          data: { category: "other", reason: `Motivo do histórico ${i}` },
        },
      );
      expect(report.ok()).toBeTruthy();
    }
    let rejectNext = true;
    let failedCursor: string | null = null;
    let resumedCursor: string | null = null;
    await page.route(
      (url) => url.pathname === "/reports/mine",
      async (route) => {
        const url = new URL(route.request().url());
        url.searchParams.set("limit", "1");
        const cursor = url.searchParams.get("cursor");
        if (cursor && rejectNext) {
          failedCursor = cursor;
          await route.fulfill({
            status: 503,
            json: { error: "service_unavailable" },
          });
          return;
        }
        if (cursor) resumedCursor = cursor;
        await route.continue({ url: url.toString() });
      },
    );
    await signIn(page, reader);
    await openProfile(page);
    await page.getByRole("link", { name: /As minhas denúncias/ }).click();
    const cards = page.getByTestId("own-report");
    await expect(cards).toHaveCount(1);
    await expect(page.getByTestId("reports-open")).toHaveText("2");
    const initial = await cards.first().innerText();
    await page.getByRole("button", { name: "Ver mais" }).click();
    await expect(
      page.getByText("Não foi possível actualizar as denúncias."),
    ).toBeVisible();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveText(initial, { useInnerText: true });
    expect(failedCursor).toBeTruthy();
    rejectNext = false;
    await page.getByRole("button", { name: "Ver mais" }).click();
    await expect(cards).toHaveCount(2);
    expect(resumedCursor).toBe(failedCursor);
    for (const id of ids)
      await expect(cards.filter({ hasText: id })).toHaveCount(1);
    await expect(page.getByTestId("reports-open")).toHaveText("2");
    await expect(page.getByRole("button", { name: "Ver mais" })).toHaveCount(0);
    await page.getByLabel("Estado da denúncia").selectOption("closed");
    await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
    await expect(page.getByTestId("reports-open")).toHaveText("2");
  });
});
