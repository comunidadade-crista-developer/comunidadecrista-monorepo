import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 120_000 });
const unique = () =>
  crypto
    .randomUUID()
    .replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)));
const card = (page: Page, title: string) =>
  page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
async function publish(
  request: APIRequestContext,
  user: TestUser,
  review = false,
) {
  const title = review ? "A".repeat(60) : `Gestao-${unique()}`;
  const res = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      title,
      category: "entendimento",
      content: review
        ? "B".repeat(60)
        : "Partilha para testar a gestão do perfil.",
    },
  });
  expect(res.ok()).toBeTruthy();
  const { post } = await res.json();
  expect(post.status).toBe(review ? "pending_review" : "published");
  return { title, id: post.id as string };
}
async function openList(page: Page) {
  await openProfile(page);
  await page.getByRole("link", { name: /As minhas partilhas/ }).click();
  await expect(page).toHaveURL(/\/profile\/posts$/);
}

test("Perfil: pesquisa privada, estado, cache offline, fila local e troca de conta", async ({
  page,
  context,
  request,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  const published = await publish(request, a);
  const review = await publish(request, a, true);
  const other = await publish(request, b);
  await signIn(page, a);
  await openList(page);
  await expect(page.getByTestId("own-posts-total")).toHaveText("2");
  await expect(card(page, published.title)).toBeVisible();
  await expect(
    card(page, review.title).getByText("Em revisão", { exact: true }),
  ).toBeVisible();
  await expect(card(page, other.title)).toHaveCount(0);
  await page.getByLabel("Estado da partilha").selectOption("pending_review");
  await expect(card(page, review.title)).toBeVisible();
  await expect(card(page, published.title)).toHaveCount(0);
  await expect(
    card(page, review.title).getByRole("button", { name: "Dar Amém" }),
  ).toBeDisabled();
  await page.getByLabel("Estado da partilha").selectOption("all");
  await page.getByLabel("Pesquisar partilhas").fill(published.title);
  await page.getByRole("button", { name: "Pesquisar", exact: true }).click();
  await expect(card(page, published.title)).toBeVisible();
  await expect(card(page, review.title)).toHaveCount(0);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "As minhas partilhas" }),
  ).toBeVisible();
  await expect(card(page, published.title)).toBeVisible();
  await page.getByLabel("Pesquisar partilhas").fill(published.title);
  await page.getByRole("button", { name: "Pesquisar", exact: true }).click();
  await expect(card(page, published.title)).toBeVisible();
  await expect(card(page, review.title)).toHaveCount(0);
  await page.getByLabel("Pesquisar partilhas").fill("consulta nunca realizada");
  await page.getByRole("button", { name: "Pesquisar", exact: true }).click();
  await expect(
    page.getByText(
      "Esta pesquisa ainda não está disponível sem ligação à Internet.",
    ),
  ).toBeVisible();
  await page.locator('a[href="/explore"]:visible').first().click();
  const pending = `Local-${unique()}`;
  await page.getByRole("button", { name: /No que estás a pensar/ }).click();
  await page.getByLabel("Título").fill(pending);
  await page.getByLabel("Conteúdo").fill("Entendimento guardado offline.");
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText(pending, { exact: true })).toBeVisible();
  await openList(page);
  await page.getByLabel("Estado da partilha").selectOption("local");
  await expect(
    page.getByRole("heading", { name: pending, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Aguardando envio", { exact: true }),
  ).toBeVisible();
  await expect(card(page, published.title)).toHaveCount(0);
  await signOut(page, { expectPending: true });
  await context.setOffline(false);
  await signIn(page, b);
  await openList(page);
  await expect(page.getByTestId("own-posts-total")).toHaveText("1");
  await expect(card(page, other.title)).toBeVisible();
  await expect(card(page, published.title)).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: pending, exact: true }),
  ).toHaveCount(0);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "As minhas partilhas" }),
  ).toBeVisible();
  await expect(card(page, other.title)).toBeVisible();
  await expect(card(page, published.title)).toHaveCount(0);
  await context.setOffline(false);
});

test.describe("Paginação da gestão", () => {
  test.use({ serviceWorkers: "block" });
  test("Perfil: pagina no servidor e apaga com confirmação", async ({
    page,
    request,
  }) => {
    const user = await createTestUser();
    const a = await publish(request, user);
    const b = await publish(request, user);
    await page.route(
      (url) => url.pathname === "/posts/mine",
      async (route) => {
        const url = new URL(route.request().url());
        url.searchParams.set("limit", "1");
        await route.continue({ url: url.toString() });
      },
    );
    await signIn(page, user);
    await openList(page);
    await expect(page.getByTestId("own-posts-total")).toHaveText("2");
    await expect(card(page, b.title)).toBeVisible();
    await expect(card(page, a.title)).toHaveCount(0);
    await page.getByRole("button", { name: "Ver mais" }).click();
    await expect(card(page, a.title)).toBeVisible();
    await expect(page.getByTestId("post-card")).toHaveCount(2);
    await card(page, a.title)
      .getByRole("button", { name: "Menu da partilha" })
      .click();
    await page.getByRole("menuitem", { name: "Apagar" }).click();
    const dialog = page.getByRole("dialog", { name: "Apagar partilha?" });
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(card(page, a.title)).toBeVisible();
    await card(page, a.title)
      .getByRole("button", { name: "Menu da partilha" })
      .click();
    await page.getByRole("menuitem", { name: "Apagar" }).click();
    await dialog.getByRole("button", { name: "Apagar" }).click();
    await expect(card(page, a.title)).toHaveCount(0);
    await expect(page.getByTestId("own-posts-total")).toHaveText("1", {
      timeout: 30_000,
    });
    await expect(card(page, b.title)).toBeVisible();
    const response = await request.get(`${E2E_API_URL}/posts/${a.id}`, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    });
    expect(response.status()).toBe(404);
    await page.getByRole("link", { name: "Voltar ao Perfil" }).click();
    await expect(
      page.getByRole("heading", { name: "Perfil", exact: true }),
    ).toBeVisible();
    await page.goto("/profile/posts");
    await expect(card(page, b.title)).toBeVisible();
    await expect(card(page, a.title)).toHaveCount(0);
  });
});
