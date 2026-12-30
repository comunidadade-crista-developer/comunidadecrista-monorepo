import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { signIn } from "./session-helpers";

test.describe.configure({ timeout: 120_000 });

function testTitle(prefix: string) {
  // Evitar que dígitos consecutivos de UUID sejam confundidos com contactos.
  const suffix = crypto
    .randomUUID()
    .replace(/\d/g, (digit) => String.fromCharCode(103 + Number(digit)));
  return `${prefix} ${suffix}`;
}

async function publish(
  request: APIRequestContext,
  user: TestUser,
  content: string,
) {
  // Usar uma conta nova e a API E2E real, não injectar publicações no DOM.
  const title = testTitle("Reflexão");
  const response = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: { category: "ensinamento", title, content },
  });
  expect(response.ok()).toBeTruthy();
  const { post } = await response.json();
  expect(post.status).toBe("published");
  return { title, id: post.id as string };
}

function card(page: Page, title: string) {
  return page.getByTestId("post-card").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
}

function feed(page: Page) {
  return page.getByRole("region", { name: "Lista de partilhas", exact: true });
}

test.describe("E12.A.2c — composição e paginação", () => {
  test.use({ serviceWorkers: "block" });

  test("rolagem desktop por teclado, falha e retry da página seguinte, reflow mobile", async ({
    page,
    request,
  }) => {
    const user = await createTestUser();
    const older = await publish(request, user, "Uma reflexão sobre a fé.");
    const newer = await publish(
      request,
      user,
      Array.from(
        { length: 26 },
        () => "Que possamos ouvir com atenção e praticar o amor ao próximo.",
      ).join("\n\n"),
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, user);

    // O servidor real determina o cursor e os conteúdos de cada página.
    // Só controlar o tamanho da página e uma falha da página seguinte.
    let failNext = true;
    const cursors: string[] = [];
    await page.route(`${E2E_API_URL}/posts?**`, async (route) => {
      const url = new URL(route.request().url());
      if (
        route.request().method() !== "GET" ||
        url.searchParams.get("filter") !== "recent" ||
        url.searchParams.get("category") !== "ensinamento"
      ) {
        await route.continue();
        return;
      }
      const cursor = url.searchParams.get("cursor");
      if (cursor) {
        cursors.push(cursor);
        if (failNext) {
          await route.fulfill({
            status: 503,
            headers: { "Access-Control-Allow-Origin": "*" },
            json: { error: "service_unavailable" },
          });
          return;
        }
      }
      url.searchParams.set("limit", "1");
      const response = await route.fetch({ url: url.toString() });
      await route.fulfill({ response });
    });

    await page.goto("/explore");
    const category = page.getByLabel("Categoria", { exact: true });
    await category.selectOption("ensinamento");
    await expect(card(page, newer.title)).toHaveCount(1, { timeout: 20_000 });
    await expect(card(page, older.title)).toHaveCount(0);
    const region = feed(page);
    const composer = page.getByRole("button", {
      name: /No que estás a pensar/,
    });
    await expect(region).toHaveCSS("overflow-y", "auto");
    await expect
      .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(100);
    const controls = await category.boundingBox();
    const composerBefore = await composer.boundingBox();
    const regionBox = await region.boundingBox();
    if (!controls || !composerBefore || !regionBox)
      throw new Error("Layout não mensurável");
    expect(controls.x).toBeGreaterThan(regionBox.x + regionBox.width - 1);

    await region.focus();
    await expect(region).toBeFocused();
    const documentTop = await page.evaluate(() => window.scrollY);
    await region.press("End");
    await expect
      .poll(() => region.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(documentTop);
    const controlsAfter = await category.boundingBox();
    const composerAfter = await composer.boundingBox();
    if (!controlsAfter || !composerAfter)
      throw new Error("Controlos não mensuráveis após rolagem");
    expect(Math.abs(controlsAfter.y - controls.y)).toBeLessThan(2);
    expect(Math.abs(composerAfter.y - composerBefore.y)).toBeLessThan(2);

    const more = region.getByRole("button", { name: "Ver mais", exact: true });
    await more.click();
    await expect(
      region.getByText("Não foi possível actualizar todas as partilhas."),
    ).toBeVisible();
    await expect(card(page, newer.title)).toHaveCount(1);
    await expect(card(page, older.title)).toHaveCount(0);
    expect(cursors.length).toBeGreaterThan(0);
    const failedCursor = cursors[0];
    if (!failedCursor) throw new Error("Cursor da página seguinte ausente");
    expect(cursors.every((cursor) => cursor === failedCursor)).toBe(true);

    failNext = false;
    const failedCount = cursors.length;
    await more.click();
    await expect(card(page, older.title)).toHaveCount(1);
    await expect(card(page, newer.title)).toHaveCount(1);
    expect(cursors.length).toBeGreaterThan(failedCount);
    expect(
      cursors.slice(failedCount).every((cursor) => cursor === failedCursor),
    ).toBe(true);
    await expect(
      region.getByText("Não foi possível actualizar todas as partilhas."),
    ).toHaveCount(0);

    for (const size of [
      { width: 1280, height: 680 },
      { width: 768, height: 878 },
      { width: 393, height: 878 },
      { width: 320, height: 800 },
    ]) {
      await page.setViewportSize(size);
      await expect(region).toHaveCSS("overflow-y", "visible");
      await page.evaluate(() => window.scrollTo(0, 0));
      await card(page, older.title).scrollIntoViewIfNeeded();
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(0);
      expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await expect(card(page, newer.title)).toHaveCount(1);
      await expect(card(page, older.title)).toHaveCount(1);
    }
  });
});

test.describe("E12.A.2c — acções e offline", () => {
  test.use({ baseURL: "http://localhost:4173" });

  test("Amém acessível à esquerda, partilha à direita e intenções offline preservadas", async ({
    page,
    context,
    request,
  }) => {
    const user = await createTestUser();
    const published = await publish(
      request,
      user,
      "A comunhão fortalece a nossa fé.",
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, user);
    await page.goto("/explore");
    const post = card(page, published.title);
    await expect(post).toHaveCount(1, { timeout: 20_000 });
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );

    const like = post.getByRole("button", {
      name: "Dar Amém",
      exact: true,
    });
    const unlike = post.getByRole("button", {
      name: "Remover Amém",
      exact: true,
    });
    const share = post.getByRole("button", {
      name: "Partilhar publicação",
      exact: true,
    });
    await expect(like).toContainText("Amém");
    await expect(like.getByTestId("like-count")).toHaveText("0");
    await expect(like).toHaveAttribute("aria-pressed", "false");
    await like.scrollIntoViewIfNeeded();
    const likeBox = await like.boundingBox();
    const shareBox = await share.boundingBox();
    if (!likeBox || !shareBox) throw new Error("Acções não mensuráveis");
    expect(likeBox.height).toBeGreaterThanOrEqual(44);
    expect(shareBox.height).toBeGreaterThanOrEqual(44);
    expect(likeBox.x + likeBox.width).toBeLessThanOrEqual(shareBox.x);
    expect(Math.abs(likeBox.y - shareBox.y)).toBeLessThan(5);

    await context.setOffline(true);
    await like.focus();
    await expect(like).toBeFocused();
    await like.press("Space");
    await expect(unlike).toHaveAttribute("aria-pressed", "true");
    await expect(unlike.getByTestId("like-count")).toHaveText("1");

    const pendingTitle = testTitle("Entendimento");
    await page.getByRole("button", { name: /No que estás a pensar/ }).click();
    await page.getByLabel("Título").fill(pendingTitle);
    await page.getByLabel("Conteúdo").fill("Partilha preparada sem Internet.");
    await page.getByRole("button", { name: "Publicar", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Criar partilha" }),
    ).toHaveCount(0);
    await expect(
      feed(page).getByText(pendingTitle, { exact: true }),
    ).toHaveCount(1);
    await expect(feed(page).getByText("Aguardando envio")).toBeVisible();

    await page.reload();
    await expect(unlike.getByTestId("like-count")).toHaveText("1", {
      timeout: 20_000,
    });
    await expect(
      feed(page).getByText(pendingTitle, { exact: true }),
    ).toHaveCount(1);
    await expect(feed(page).getByText("Aguardando envio")).toBeVisible();
    await context.setOffline(false);
    await expect(card(page, pendingTitle)).toHaveCount(1, { timeout: 45_000 });
    await expect(
      feed(page).getByText(pendingTitle, { exact: true }),
    ).toHaveCount(1);
    await expect(feed(page).getByText("Aguardando envio")).toHaveCount(0);
    await expect
      .poll(
        async () => {
          const response = await request.get(
            `${E2E_API_URL}/posts/${published.id}`,
            { headers: { Authorization: `Bearer ${user.accessToken}` } },
          );
          expect(response.ok()).toBeTruthy();
          const { post: confirmed } = await response.json();
          return {
            likesCount: confirmed.likesCount,
            isLiked: confirmed.isLiked,
          };
        },
        { timeout: 45_000 },
      )
      .toEqual({ likesCount: 1, isLiked: true });
    await expect(unlike.getByTestId("like-count")).toHaveText("1");
  });
});
