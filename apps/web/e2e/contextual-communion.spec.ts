import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { openProfile, signIn } from "./session-helpers";

const first = "profecias-da-vinda-do-messias";
const second = "anuncio-do-nascimento-de-jesus";
test.describe.configure({ timeout: 120_000 });
test.use({ baseURL: "http://localhost:4173" });

async function publish(
  request: APIRequestContext,
  user: TestUser,
  slug?: string,
  category = "entendimento",
) {
  const title = `Contexto-${crypto.randomUUID().replace(/[0-9]/g, (digit) => String.fromCharCode(103 + Number(digit)))}`;
  const res = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category,
      title,
      content: "Partilha para validar comunhão contextual.",
      ...(slug ? { gospelCardSlug: slug } : {}),
    },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.post.status).toBe("published");
  return title;
}

async function openCard(page: Page, slug: string) {
  await page.locator('a[href="/gospel"]:visible').first().click();
  await page.locator(`a[href="/gospel/${slug}"]:visible`).first().click();
  await expect(
    page.getByRole("button", { name: "Comunhão", exact: true }),
  ).toBeVisible({ timeout: 20_000 });
}

const card = (page: Page, title: string) =>
  page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

async function openCommunion(page: Page) {
  await page.getByRole("button", { name: "Comunhão", exact: true }).click();
}

test("comunhão contextual separa ensinamentos e categorias e conserva cache offline", async ({
  page,
  context,
  request,
}) => {
  const user = await createTestUser();
  const a = await publish(request, user, first);
  const b = await publish(request, user, second);
  const general = await publish(request, user);
  const otherCategory = await publish(request, user, first, "ensinamento");
  await signIn(page, user);
  await openCard(page, first);
  await openCommunion(page);
  await expect(card(page, a)).toBeVisible({ timeout: 20_000 });
  for (const title of [b, general, otherCategory])
    await expect(card(page, title)).toHaveCount(0);
  await expect(page.getByLabel("Categoria", { exact: true })).toHaveCount(0);
  await openCard(page, second);
  await openCommunion(page);
  await expect(card(page, b)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, a)).toHaveCount(0);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await openCommunion(page);
  await expect(card(page, b)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, a)).toHaveCount(0);
  await openCard(page, first);
  await openCommunion(page);
  await expect(card(page, a)).toBeVisible({ timeout: 20_000 });
  for (const title of [b, general, otherCategory])
    await expect(card(page, title)).toHaveCount(0);
});

test("novo dispositivo recupera participação confirmada sem marcar leitura nem duplicar progresso", async ({
  page,
  browser,
  request,
}) => {
  const user = await createTestUser();
  await publish(request, user, first);
  await publish(request, user, first);
  await publish(request, user);
  await publish(request, user, second, "ensinamento");
  await signIn(page, user);
  await openProfile(page);
  await expect(page.getByTestId("study-understood-count")).toHaveText("1", {
    timeout: 20_000,
  });
  await expect(page.getByTestId("study-read-count")).toHaveText("0");
  await openCard(page, first);
  await expect(page.getByTestId("understanding-status")).toHaveText(
    "Deixou entendimento",
  );
  await page.getByRole("checkbox", { name: "Lido", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Lido", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  const device = await browser.newContext({ baseURL: "http://localhost:4173" });
  try {
    const other = await device.newPage();
    await signIn(other, user);
    await openProfile(other);
    await expect(other.getByTestId("study-understood-count")).toHaveText("1", {
      timeout: 20_000,
    });
    await expect(other.getByTestId("study-read-count")).toHaveText("0");
    await openCard(other, first);
    await expect(other.getByTestId("understanding-status")).toHaveText(
      "Deixou entendimento",
    );
    await openCard(other, second);
    await expect(other.getByTestId("understanding-status")).toHaveText(
      "Ainda não deixou entendimento",
    );
  } finally {
    await device.close();
  }
});
