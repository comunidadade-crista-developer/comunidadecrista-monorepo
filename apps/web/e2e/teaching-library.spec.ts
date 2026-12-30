import { expect, test, type Page } from "@playwright/test";
import { createTestUser } from "./helpers";
import { signIn, signOut } from "./session-helpers";
import { E2E_API_URL } from "./environment";

const origin = "http://localhost:4173";
test.use({ baseURL: origin });
test.describe.configure({ timeout: 120_000 });

const library = (page: Page) =>
  page.getByRole("region", { name: "Lista de ensinamentos" });
const search = (page: Page) =>
  page.getByRole("searchbox", { name: "Pesquisar por título ou passagem" });
const teaching = (page: Page, slug: string) =>
  library(page).locator(`a[href="/gospel/${slug}"]`).first();

async function openLibrary(page: Page) {
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Ensinamentos" })
    .click();
  await expect(library(page)).toBeVisible();
}

async function count(page: Page, expected: number, total = 71) {
  await expect(
    page.getByRole("status").filter({ hasText: "ensinamentos" }),
  ).toHaveText(`${expected} de ${total} ensinamentos`, { timeout: 20_000 });
  await expect(
    library(page).getByRole("link", { name: "Estudar", exact: true }),
  ).toHaveCount(expected, { timeout: 20_000 });
}

test("E12.A.2b: 71 ensinamentos acessíveis com grid responsivo e uma área de rolagem", async ({
  page,
  request,
}) => {
  const response = await request.get(`${E2E_API_URL}/gospel-cards`);
  expect(response.ok()).toBeTruthy();
  const { cards } = (await response.json()) as { cards: { slug: string }[] };
  expect(cards).toHaveLength(71);
  const last = cards.at(-1);
  if (!last) throw new Error("Seed sem ensinamentos.");
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await createTestUser());
  await openLibrary(page);
  await count(page, 71);
  for (const [width, height, columns] of [
    [1440, 900, 3],
    [768, 878, 2],
    [393, 878, 1],
    [320, 800, 1],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        library(page)
          .locator(".gospel-library-grid")
          .evaluate(
            (grid) =>
              getComputedStyle(grid).gridTemplateColumns.split(" ").length,
          ),
      )
      .toBe(columns);
    await expect
      .poll(() =>
        library(page).evaluate(
          (region) => region.scrollHeight - region.clientHeight,
        ),
      )
      .toBeGreaterThan(0);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      )
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollHeight - innerHeight,
        ),
      )
      .toBeLessThanOrEqual(2);
    await library(page).evaluate((region) => {
      region.scrollTop = region.scrollHeight;
    });
    await expect(teaching(page, last.slug)).toBeInViewport();
    await expect(search(page)).toBeInViewport();
  }
  // Altura reduzida, por exemplo com zoom ou orientação horizontal.
  await page.setViewportSize({ width: 640, height: 400 });
  await expect(library(page)).toHaveCSS("overflow-y", "visible");
  await teaching(page, last.slug).scrollIntoViewIfNeeded();
  await expect(teaching(page, last.slug)).toBeInViewport();
});

test("E12.A.2b: filtros combinados e progresso local offline; regresso conserva a pesquisa e rolagem", async ({
  page,
  context,
  request,
}) => {
  const response = await request.get(`${E2E_API_URL}/gospel-cards`);
  expect(response.ok()).toBeTruthy();
  const { cards } = (await response.json()) as {
    cards: { slug: string; gospelReference: string; ntReferences: string[] }[];
  };
  const matching = cards.filter((card) =>
    [card.gospelReference, ...card.ntReferences].some((reference) =>
      reference.split(";").some((part) => part.trim().startsWith("Mateus ")),
    ),
  );
  const last = matching.at(-1);
  if (!last) throw new Error("Seed sem referências a Mateus.");
  await page.setViewportSize({ width: 393, height: 878 });
  const user = await createTestUser();
  const post = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title: "Reflexão sobre a passagem bíblica",
      content: "Partilha para validar o filtro de entendimento confirmado.",
      gospelCardSlug: last.slug,
    },
  });
  expect(post.ok()).toBeTruthy();
  expect((await post.json()).post.status).toBe("published");
  await signIn(page, user);
  await openLibrary(page);
  await count(page, 71);
  await page.getByLabel("O meu progresso").selectOption("understood");
  await count(page, 1);
  await expect(teaching(page, last.slug)).toBeVisible();
  await page.getByLabel("O meu progresso").selectOption("all");
  await page.getByLabel("Evangelho", { exact: true }).selectOption("Mateus");
  await count(page, matching.length);
  await search(page).fill("Mateus");
  await count(page, matching.length);
  // O primeiro ensinamento é apresentado como Antigo Testamento, mas refere Mateus.
  await expect(teaching(page, "profecias-da-vinda-do-messias")).toHaveCount(1);
  await teaching(page, last.slug).scrollIntoViewIfNeeded();
  const before = await library(page).evaluate((region) => region.scrollTop);
  expect(before).toBeGreaterThan(0);
  await teaching(page, last.slug).click();
  await expect(
    page.getByRole("checkbox", { name: "Lido", exact: true }),
  ).toBeEnabled();
  await page.getByRole("checkbox", { name: "Lido", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Lido", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("link", { name: "Voltar", exact: true }).click();
  await expect(page.getByLabel("Evangelho", { exact: true })).toHaveValue(
    "Mateus",
  );
  await expect(search(page)).toHaveValue("Mateus");
  await expect
    .poll(() => library(page).evaluate((region) => region.scrollTop))
    .toBeGreaterThan(0);
  await expect(teaching(page, last.slug)).toBeInViewport();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    await count(page, 71);
    await page.getByLabel("Evangelho", { exact: true }).selectOption("Mateus");
    await page.getByLabel("O meu progresso").selectOption("read");
    await count(page, 1);
    await expect(teaching(page, last.slug)).toBeVisible();
    await page.getByLabel("O meu progresso").selectOption("understood");
    await count(page, 1);
    await expect(teaching(page, last.slug)).toBeVisible();
    await search(page).fill("pesquisa-sem-correspondencia-xyz");
    await count(page, 0);
    await expect(
      page.getByRole("heading", { name: "Sem resultados" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await count(page, 71);
  } finally {
    await context.setOffline(false);
  }
  await search(page).fill("Mateus");
  await signOut(page);
  await signIn(page, await createTestUser());
  await openLibrary(page);
  await expect(search(page)).toHaveValue("");
  await count(page, 71);
  await page.getByLabel("O meu progresso").selectOption("read");
  await count(page, 0);
});

test("E12.A.2b: etiquetas do menu por rato e teclado, e texto de contribuição maior em desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await createTestUser());
  await page.getByRole("button", { name: "Colapsar menu lateral" }).click();
  const nav = page.locator("#desktop-navigation");
  await nav.getByRole("link", { name: "Perfil", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toHaveText("Perfil");
  await page.mouse.move(400, 100);
  await nav.getByRole("link", { name: "Explorar", exact: true }).focus();
  await expect(page.getByRole("tooltip")).toHaveText("Explorar");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await nav.getByRole("link", { name: "Contribuir", exact: true }).click();
  await page.getByText("Contribuição não técnica", { exact: true }).click();
  const description = page.getByText(/Sugerir vídeos, artigos e recursos/);
  await expect(description).toHaveCSS("font-size", "16px");
  await expect(
    page.getByText("Conteúdo seleccionado", { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 393, height: 878 });
  await expect(description).toHaveCSS("font-size", "14px");
});

test("E12.A.2b: partilha nativa opcional recebe apenas a ligação pública e conserva alternativas", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        document.documentElement.dataset.testShare = JSON.stringify(data);
        throw new DOMException("Cancelled", "AbortError");
      },
    });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => true,
    });
  });
  await signIn(page, await createTestUser());
  await page.goto("/gospel/profecias-da-vinda-do-messias");
  await page.getByRole("button", { name: "Partilhar ensinamento" }).click();
  const dialog = page.getByRole("dialog", { name: "Partilhar ensinamento" });
  const url = `${origin}/share?teaching=profecias-da-vinda-do-messias`;
  await dialog.getByRole("button", { name: "Mais opções" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-test-share",
    JSON.stringify({ url }),
  );
  await expect(dialog.getByRole("status")).toHaveText("");
  await expect(dialog.getByRole("link", { name: "Facebook" })).toHaveAttribute(
    "href",
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  );
  await page.keyboard.press("Escape");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: undefined,
    }),
  );
  await page.getByRole("button", { name: "Partilhar ensinamento" }).click();
  await expect(dialog.getByRole("button", { name: "Mais opções" })).toHaveCount(
    0,
  );
  await expect(
    dialog.getByRole("button", { name: "Copiar ligação" }),
  ).toBeVisible();
});

test("E12.B.3: estado vazio da biblioteca permite limpar a pesquisa", async ({
  page,
}) => {
  await signIn(page, await createTestUser());
  await openLibrary(page);
  await search(page).fill("texto-sem-resultados-e12b3");
  await expect(
    library(page)
      .getByRole("status")
      .filter({ hasText: "Não encontrámos ensinamentos com esta selecção." }),
  ).toBeVisible();
  await library(page).getByRole("button", { name: "Limpar filtros" }).click();
  await count(page, 71);
  await expect(search(page)).toHaveValue("");
});
