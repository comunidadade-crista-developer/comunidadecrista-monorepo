import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { signIn } from "./session-helpers";

const first = "profecias-da-vinda-do-messias";
const second = "anuncio-do-nascimento-de-jesus";
const origin = "http://localhost:4173";

async function publish(
  request: APIRequestContext,
  user: TestUser,
  slug: string,
) {
  const title = `Fixacao-${crypto.randomUUID().replace(/[0-9]/g, (digit) => String.fromCharCode(103 + Number(digit)))}`;
  const res = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title,
      content: "Partilha para verificar a fixação no feed contextual.",
      gospelCardSlug: slug,
    },
  });
  expect(res.ok()).toBeTruthy();
  const { post } = await res.json();
  expect(post.status).toBe("published");
  return { id: post.id as string, title };
}

async function openCommunion(page: Page, slug: string) {
  // A lista guarda o catálogo no IndexedDB, necessário para recarregar offline.
  await page.goto("/gospel");
  await page.locator(`a[href="/gospel/${slug}"]:visible`).first().click();
  await page.getByRole("button", { name: "Comunhão", exact: true }).click();
}

const cards = (page: Page) => page.getByTestId("post-card");
const card = (page: Page, title: string) =>
  cards(page).filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });

async function expectFirst(page: Page, title: string) {
  await expect(
    cards(page).first().getByRole("heading", { name: title, exact: true }),
  ).toBeVisible({ timeout: 20_000 });
}

test.describe("Fixação e paginação", () => {
  test.use({ baseURL: origin, serviceWorkers: "block" });
  test("fixa o próprio post fora da primeira página e preserva o cursor mesmo numa página vazia", async ({
    page,
    request,
  }) => {
    const author = await createTestUser();
    const other = await createTestUser();
    const older = await publish(request, other, first);
    const own = await publish(request, author, first);
    const newer = await publish(request, other, first);
    await signIn(page, author);
    // A API real pagina a um item; não alterar o corpo de nenhuma resposta.
    await page.route(`${E2E_API_URL}/posts?**`, async (route) => {
      const url = new URL(route.request().url());
      if (
        url.searchParams.get("gospelCardSlug") === first &&
        url.searchParams.get("filter") === "recent"
      ) {
        url.searchParams.set("limit", "1");
        const response = await route.fetch({ url: url.toString() });
        await route.fulfill({ response });
      } else await route.continue();
    });
    await openCommunion(page, first);
    await expectFirst(page, own.title);
    await expect(card(page, newer.title)).toBeVisible();
    await expect(card(page, older.title)).toHaveCount(0);
    const nextPage = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/posts" &&
        url.searchParams.has("cursor") &&
        response.ok()
      );
    });
    await page.getByRole("button", { name: "Ver mais" }).click();
    const body = await (await nextPage).json();
    expect(body.posts).toEqual([]);
    expect(body.nextCursor).toBeTruthy();
    await expect(page.getByRole("button", { name: "Ver mais" })).toBeEnabled();
    await page.getByRole("button", { name: "Ver mais" }).click();
    await expect(card(page, older.title)).toBeVisible();
    await expect(card(page, own.title)).toHaveCount(1);
    await expectFirst(page, own.title);
  });
});

test.describe("Fixação e cache offline", () => {
  test.use({ baseURL: origin });
  test("preserva a fixação do contexto offline e não inclui posts próprios no filtro amado sem Amém", async ({
    page,
    context,
    request,
  }) => {
    const author = await createTestUser();
    const other = await createTestUser();
    const own = await publish(request, author, first);
    const newer = await publish(request, other, first);
    const outside = await publish(request, author, second);
    const like = await request.post(`${E2E_API_URL}/posts/${newer.id}/like`, {
      headers: { Authorization: `Bearer ${author.accessToken}` },
    });
    expect(like.ok()).toBeTruthy();
    await signIn(page, author);
    await openCommunion(page, first);
    await expectFirst(page, own.title);
    await expect(card(page, newer.title)).toBeVisible();
    await expect(card(page, outside.title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expectFirst(page, newer.title);
    await expect(card(page, own.title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Mais recente" }).click();
    await expectFirst(page, own.title);
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Comunhão", exact: true }).click();
    await expectFirst(page, own.title);
    await expect(card(page, newer.title)).toBeVisible();
    await expect(card(page, outside.title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expectFirst(page, newer.title);
    await expect(card(page, own.title)).toHaveCount(0);
  });
});
