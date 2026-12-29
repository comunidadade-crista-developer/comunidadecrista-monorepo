import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { signIn } from "./session-helpers";

async function seed(
  request: APIRequestContext,
  user: TestUser,
  category: "entendimento" | "ensinamento",
) {
  const title = `Filtro-${crypto.randomUUID()}`;
  const response = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category,
      title,
      content: "Partilha para validar os filtros da comunhão.",
    },
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body.post.status).toBe("published");
  return { id: body.post.id as string, title };
}

function card(page: Page, title: string) {
  return page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}

test.describe("Filtros da comunhão", () => {
  test.use({ baseURL: "http://localhost:4173" });
  test("combina categoria e Améns, preserva caches e filtra a outbox offline", async ({
    page,
    context,
    request,
  }) => {
    const user = await createTestUser();
    const understanding = await seed(request, user, "entendimento");
    const teaching = await seed(request, user, "ensinamento");
    const liked = await request.post(
      `${E2E_API_URL}/posts/${understanding.id}/like`,
      {
        headers: { Authorization: `Bearer ${user.accessToken}` },
      },
    );
    expect(liked.ok()).toBeTruthy();

    await signIn(page, user);
    await page.goto("/explore");
    await expect(card(page, understanding.title)).toBeVisible({
      timeout: 20_000,
    });
    await expect(card(page, teaching.title)).toBeVisible();
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    const category = page.getByLabel("Categoria", { exact: true });
    await category.selectOption("entendimento");
    await expect(card(page, understanding.title)).toBeVisible();
    await expect(card(page, teaching.title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expect(card(page, understanding.title)).toBeVisible();
    await expect(card(page, teaching.title)).toHaveCount(0);
    await category.selectOption("ensinamento");
    await expect(
      page.getByRole("heading", {
        name: "Ainda não gostaste de nenhuma partilha",
      }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Mais recente" }).click();
    await expect(card(page, teaching.title)).toBeVisible();
    await expect(card(page, understanding.title)).toHaveCount(0);

    const popularResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/posts" &&
        url.searchParams.get("filter") === "top" &&
        url.searchParams.get("category") === "ensinamento" &&
        response.ok()
      );
    });
    await page.getByRole("tab", { name: "Mais amados" }).click();
    const popular = await (await popularResponse).json();
    expect(popular.posts.length).toBeGreaterThan(0);
    expect(
      popular.posts.every(
        (post: { category: string }) => post.category === "ensinamento",
      ),
    ).toBe(true);
    await page.getByRole("tab", { name: "Mais recente" }).click();
    await expect(card(page, teaching.title)).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await category.selectOption("entendimento");
    await expect(card(page, understanding.title)).toBeVisible({
      timeout: 20_000,
    });
    await expect(card(page, teaching.title)).toHaveCount(0);
    await page.getByRole("tab", { name: "Que eu amei" }).click();
    await expect(card(page, understanding.title)).toBeVisible();
    await category.selectOption("letra_cancao");
    await expect(
      page.getByText(
        "Esta combinação de filtros ainda não está disponível sem ligação à Internet.",
      ),
    ).toBeVisible();
    await category.selectOption("ensinamento");
    await expect(
      page.getByRole("heading", {
        name: "Ainda não gostaste de nenhuma partilha",
      }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Mais recente" }).click();
    await expect(card(page, teaching.title)).toBeVisible();
    const pendingTitle = `Pendente-${crypto.randomUUID()}`;
    await page.getByRole("button", { name: /No que estás a pensar/ }).click();
    await page.getByLabel("Título").fill(pendingTitle);
    await page.getByLabel("Conteúdo").fill("Entendimento guardado offline.");
    await page.getByRole("button", { name: "Publicar" }).click();
    await expect(
      page.getByRole("dialog", { name: "Criar partilha" }),
    ).toHaveCount(0);
    await expect(page.getByText(pendingTitle, { exact: true })).toHaveCount(0);
    await category.selectOption("entendimento");
    await expect(page.getByText(pendingTitle, { exact: true })).toBeVisible();
    await expect(page.getByText("Aguardando envio")).toBeVisible();
    await category.selectOption("ensinamento");
    await expect(page.getByText(pendingTitle, { exact: true })).toHaveCount(0);
  });
});

test.describe("Paginação da comunhão", () => {
  test.use({ serviceWorkers: "block" });
  test("não repete IDs entre páginas e mantém a categoria no pedido seguinte", async ({
    page,
    request,
  }) => {
    const user = await createTestUser();
    const older = await seed(request, user, "ensinamento");
    const newer = await seed(request, user, "ensinamento");
    await signIn(page, user);
    // API real, páginas de um item; injectar apenas uma repetição na fronteira.
    let previous: unknown;
    await page.route(`${E2E_API_URL}/posts?**`, async (route) => {
      const url = new URL(route.request().url());
      if (
        url.searchParams.get("category") !== "ensinamento" ||
        url.searchParams.get("filter") !== "recent"
      ) {
        await route.continue();
        return;
      }
      url.searchParams.set("limit", "1");
      const response = await route.fetch({ url: url.toString() });
      const body = await response.json();
      if (!url.searchParams.has("cursor")) previous = body.posts[0];
      else if (previous) body.posts.unshift(previous);
      await route.fulfill({ response, json: body });
    });
    await page.goto("/explore");
    await page
      .getByLabel("Categoria", { exact: true })
      .selectOption("ensinamento");
    await expect(card(page, newer.title)).toBeVisible({ timeout: 20_000 });
    await expect(card(page, older.title)).toHaveCount(0);
    const next = page.waitForRequest((req) => {
      const url = new URL(req.url());
      return (
        url.pathname === "/posts" &&
        url.searchParams.has("cursor") &&
        url.searchParams.get("category") === "ensinamento" &&
        url.searchParams.get("filter") === "recent"
      );
    });
    await page.getByRole("button", { name: "Ver mais" }).click();
    await next;
    await expect(card(page, older.title)).toBeVisible();
    await expect(card(page, newer.title)).toHaveCount(1);
  });
});
