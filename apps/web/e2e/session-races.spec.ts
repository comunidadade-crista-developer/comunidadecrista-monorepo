import { expect, test, type Page } from "@playwright/test";
import { createTestUser, type TestUser } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";
import { E2E_API_URL } from "./environment";

test.use({ baseURL: "http://localhost:4173", serviceWorkers: "block" });
test.describe.configure({ timeout: 120_000 });

function gate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

// Comparar snapshots sem imprimir credenciais em mensagens de erro.
async function snapshot(page: Page) {
  return page.evaluate(() =>
    JSON.stringify(
      ["cc:session", "cc:access", "cc:refresh", "cc:user"].map((key) =>
        localStorage.getItem(key),
      ),
    ),
  );
}

async function generation(page: Page) {
  return page.evaluate(() => localStorage.getItem("cc:session"));
}

async function submitLogin(page: Page, user: TestUser) {
  await page.getByLabel("Nome de utilizador").fill(user.username);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

for (const scenario of [
  "200 outra conta",
  "401 outra conta",
  "200 mesma conta",
] as const) {
  test(`Gate E11.B: bootstrap tardio ${scenario} não modifica a sessão nova`, async ({
    page,
    context,
    request,
  }) => {
    const a = await createTestUser();
    const b = scenario.endsWith("mesma conta") ? a : await createTestUser();
    await signIn(page, a);
    const oldGeneration = await generation(page);
    expect(oldGeneration).toBeTruthy();
    if (scenario.startsWith("401")) {
      const refresh = await page.evaluate(() =>
        localStorage.getItem("cc:refresh"),
      );
      expect(
        (
          await request.post(`${E2E_API_URL}/auth/logout`, {
            data: { refreshToken: refresh },
          })
        ).ok(),
      ).toBeTruthy();
    }
    const stale = await context.newPage();
    const barrier = gate();
    let status: number | undefined;
    await stale.route("**/auth/refresh", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const response = await route.fetch();
      status = response.status();
      await barrier.wait;
      await route.fulfill({ response });
    });
    try {
      await stale.goto("/profile");
      await expect
        .poll(() => status)
        .toBe(scenario.startsWith("401") ? 401 : 200);
      await signOut(page);
      await signIn(page, b);
      await openProfile(page);
      const confirmed = await snapshot(page);
      expect(await generation(page)).not.toBe(oldGeneration);
      barrier.release();
      await expect(stale).toHaveURL(/\/login/, { timeout: 20_000 });
      await expect(
        page.getByRole("heading", { name: b.username, exact: true }),
      ).toBeVisible();
      expect((await snapshot(page)) === confirmed).toBe(true);
      await expect(
        stale.getByRole("heading", { name: a.username, exact: true }),
      ).toHaveCount(0);
    } finally {
      barrier.release();
    }
  });
}

test("Gate E11.B: bootstraps simultâneos partilham uma única rotação", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  const id = await generation(page);
  const before = await snapshot(page);
  const barrier = gate();
  let requests = 0;
  let status: number | undefined;
  await context.route("**/auth/refresh", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    requests++;
    const response = await route.fetch();
    status = response.status();
    await barrier.wait;
    await route.fulfill({ response });
  });
  const a = await context.newPage();
  const b = await context.newPage();
  try {
    await a.goto("/profile");
    await expect.poll(() => status).toBe(200);
    await b.goto("/profile");
    await expect
      .poll(async () =>
        page.evaluate(async (name) => {
          const locks = await navigator.locks.query();
          return locks.pending?.some((lock) => lock.name === name) ?? false;
        }, `comunidade-crista:session:refresh:${id}`),
      )
      .toBe(true);
    expect(requests).toBe(1);
    barrier.release();
    for (const tab of [a, b]) {
      await expect(
        tab.getByRole("heading", { name: user.username, exact: true }),
      ).toBeVisible({ timeout: 20_000 });
      expect(await generation(tab)).toBe(id);
    }
    expect(requests).toBe(1);
    expect((await snapshot(page)) !== before).toBe(true);
  } finally {
    barrier.release();
  }
});

test("Gate E11.B: 401 tardio de uma mutação não renova nem repete com a conta nova", async ({
  page,
  context,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  // Atrasar a notificação local neste cenário: o interceptor deve proteger-se
  // independentemente da entrega do evento storage ou do regresso do foco.
  await page.addInitScript(() => {
    for (const event of ["storage", "focus"]) {
      window.addEventListener(
        event,
        (e) => {
          if (sessionStorage.getItem("e2e:delay-session-events"))
            e.stopImmediatePropagation();
        },
        true,
      );
    }
  });
  await signIn(page, a);
  await openProfile(page);
  const other = await context.newPage();
  await other.goto("/profile");
  await expect(
    other.getByRole("heading", { name: a.username, exact: true }),
  ).toBeVisible();
  await page.evaluate(() =>
    sessionStorage.setItem("e2e:delay-session-events", "1"),
  );
  const barrier = gate();
  let writes = 0;
  let refreshes = 0;
  let status: number | undefined;
  await page.route("**/auth/refresh", (route) => {
    if (route.request().method() === "POST") refreshes++;
    return route.continue();
  });
  await page.route("**/users/me/username", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    writes++;
    // A resposta 401 é da API real, com assinatura deliberadamente inválida.
    const response = await route.fetch({
      headers: {
        ...route.request().headers(),
        authorization: "Bearer invalid",
      },
    });
    status = response.status();
    await barrier.wait;
    await route.fulfill({ response });
  });
  try {
    await page
      .getByRole("button", { name: "Alterar nome de utilizador" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Alterar nome de utilizador",
    });
    await dialog
      .getByLabel("Novo nome de utilizador")
      .fill(`novo-${crypto.randomUUID().slice(0, 12)}`);
    await dialog.getByLabel("Palavra-passe actual").fill(a.password);
    await dialog.getByRole("button", { name: "Guardar alteração" }).click();
    await expect.poll(() => status).toBe(401);
    await signOut(other);
    await signIn(other, b);
    const confirmed = await snapshot(other);
    barrier.release();
    await expect(dialog.getByRole("alert")).toHaveText(
      "A conta mudou. Volta a abrir o formulário.",
    );
    expect(writes).toBe(1);
    expect(refreshes).toBe(0);
    expect((await snapshot(other)) === confirmed).toBe(true);
    await page.evaluate(() => {
      sessionStorage.removeItem("e2e:delay-session-events");
      window.dispatchEvent(new Event("focus"));
    });
    await expect(page).toHaveURL(/\/login/);
  } finally {
    barrier.release();
  }
});

test("Gate E11.B: login tardio não substitui o login entretanto confirmado", async ({
  page,
  context,
}) => {
  const a = await createTestUser();
  const b = await createTestUser();
  await page.goto("/login");
  const other = await context.newPage();
  await other.goto("/login");
  await expect(other.getByRole("button", { name: "Entrar" })).toBeVisible();
  const barrier = gate();
  let status: number | undefined;
  await page.route("**/auth/login", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    status = response.status();
    await barrier.wait;
    await route.fulfill({ response });
  });
  try {
    await submitLogin(page, a);
    await expect.poll(() => status).toBe(200);
    await signIn(other, b);
    const confirmed = await snapshot(other);
    barrier.release();
    await expect(page.getByRole("alert")).toHaveText(
      "Não foi possível iniciar sessão.",
    );
    await expect(page).toHaveURL(/\/login/);
    expect((await snapshot(other)) === confirmed).toBe(true);
    await openProfile(other);
    await expect(
      other.getByRole("heading", { name: b.username, exact: true }),
    ).toBeVisible();
  } finally {
    barrier.release();
  }
});
