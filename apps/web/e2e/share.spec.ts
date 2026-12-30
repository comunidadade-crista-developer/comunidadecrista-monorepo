import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, type TestUser } from "./helpers";
import { signIn } from "./session-helpers";

const origin = "http://localhost:4173";
const slug = "profecias-da-vinda-do-messias";
test.use({ baseURL: origin });
test.describe.configure({ timeout: 120_000 });

async function publish(
  request: APIRequestContext,
  user: TestUser,
  review = false,
) {
  const title = review
    ? "A".repeat(60)
    : `Partilha-${crypto.randomUUID().replace(/[0-9]/g, (d) => String.fromCharCode(103 + Number(d)))}`;
  const response = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${user.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      category: "entendimento",
      title,
      content: review
        ? "B".repeat(60)
        : "Partilha para validar uma ligação pública.",
    },
  });
  expect(response.ok()).toBeTruthy();
  const { post } = await response.json();
  expect(post.status).toBe(review ? "pending_review" : "published");
  return { id: post.id as string, title };
}

const card = (page: Page, title: string) =>
  page
    .getByTestId("post-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

async function verifyDestinations(page: Page, expected: string, name: string) {
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog.getByLabel("Ligação pública")).toHaveValue(expected);
  await expect(dialog.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
    "href",
    `https://wa.me/?text=${encodeURIComponent(expected)}`,
  );
  await expect(dialog.getByRole("link", { name: "Telegram" })).toHaveAttribute(
    "href",
    `https://t.me/share/url?url=${encodeURIComponent(expected)}`,
  );
  await expect(dialog.getByRole("link", { name: "Facebook" })).toHaveAttribute(
    "href",
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(expected)}`,
  );
  for (const name of ["WhatsApp", "Telegram", "Facebook"]) {
    await expect(dialog.getByRole("link", { name })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  }
  return dialog;
}

test("partilha publicada: copiar offline, ligação pública sem sessão e remoção revalidada", async ({
  page,
  context,
  browser,
  request,
}) => {
  const author = await createTestUser();
  const post = await publish(request, author);
  const url = `${origin}/share?post=${post.id}`;
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin,
  });
  await signIn(page, author);
  await page.goto("/explore");
  await expect(card(page, post.title)).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await card(page, post.title)
    .getByRole("button", { name: "Partilhar publicação" })
    .click();
  const dialog = await verifyDestinations(page, url, "Partilhar publicação");
  await dialog.getByRole("button", { name: "Copiar ligação" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Ligação copiada.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await context.setOffline(false);
  const guest = await browser.newContext({ baseURL: origin });
  try {
    const visitor = await guest.newPage();
    const read = visitor.waitForRequest(
      (req) =>
        req.method() === "GET" &&
        new URL(req.url()).pathname === `/posts/${post.id}`,
    );
    await visitor.goto(url);
    expect((await read).headers().authorization).toBeUndefined();
    await expect(card(visitor, post.title)).toBeVisible({ timeout: 20_000 });
    await expect(
      visitor.getByRole("link", { name: "Iniciar sessão" }),
    ).toBeVisible();
    await expect(visitor.getByRole("button", { name: "Dar Amém" })).toHaveCount(
      0,
    );
    await expect(
      visitor.getByRole("button", { name: "Menu da partilha" }),
    ).toHaveCount(0);
    await visitor.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    await guest.setOffline(true);
    await visitor.reload();
    await expect(
      visitor.getByText(
        "É necessária uma ligação para verificar a disponibilidade do conteúdo.",
      ),
    ).toBeVisible({ timeout: 20_000 });
    await expect(card(visitor, post.title)).toHaveCount(0);
    const removed = await request.delete(`${E2E_API_URL}/posts/${post.id}`, {
      headers: { Authorization: `Bearer ${author.accessToken}` },
    });
    expect(removed.ok()).toBeTruthy();
    await guest.setOffline(false);
    await visitor.reload();
    await expect(
      visitor.getByRole("heading", { name: "Conteúdo indisponível" }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(card(visitor, post.title)).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test("partilha em revisão não tem acção externa e ligação directa não revela conteúdo nem ao autor", async ({
  page,
  request,
}) => {
  const author = await createTestUser();
  const post = await publish(request, author, true);
  await signIn(page, author);
  await page.goto("/explore");
  await expect(card(page, post.title)).toBeVisible({ timeout: 20_000 });
  await expect(card(page, post.title).getByText("Em revisão")).toBeVisible();
  await expect(
    card(page, post.title).getByRole("button", {
      name: "Partilhar publicação",
    }),
  ).toHaveCount(0);
  const read = page.waitForRequest(
    (req) =>
      req.method() === "GET" &&
      new URL(req.url()).pathname === `/posts/${post.id}`,
  );
  await page.goto(`/share?post=${post.id}`);
  expect((await read).headers().authorization).toBeUndefined();
  await expect(
    page.getByRole("heading", { name: "Conteúdo indisponível" }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(card(page, post.title)).toHaveCount(0);
  await page.goto(`/share?post=${post.id}&teaching=${slug}`);
  await expect(
    page.getByRole("heading", { name: "Ligação inválida" }),
  ).toBeVisible();
});

test("ensinamento: ligação por slug, alternativa à clipboard e leitura pública", async ({
  page,
  browser,
}) => {
  const author = await createTestUser();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    });
  });
  await signIn(page, author);
  await page.goto(`/gospel/${slug}`);
  await page.getByRole("button", { name: "Partilhar ensinamento" }).click();
  const url = `${origin}/share?teaching=${slug}`;
  const dialog = await verifyDestinations(page, url, "Partilhar ensinamento");
  await dialog.getByRole("button", { name: "Copiar ligação" }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    "Não foi possível copiar automaticamente. Copia a ligação seleccionada.",
  );
  await expect(dialog.getByLabel("Ligação pública")).toBeFocused();
  const guest = await browser.newContext({ baseURL: origin });
  try {
    const visitor = await guest.newPage();
    await visitor.goto(url);
    await expect(
      visitor.getByRole("heading", {
        name: "Profecias da Vinda do Messias",
        exact: true,
      }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      visitor.getByRole("heading", { name: "Leia os versículos" }),
    ).toBeVisible();
    await expect(visitor.getByRole("checkbox", { name: "Lido" })).toHaveCount(
      0,
    );
    await expect(
      visitor.getByRole("link", { name: "Iniciar sessão" }),
    ).toBeVisible();
  } finally {
    await guest.close();
  }
});
