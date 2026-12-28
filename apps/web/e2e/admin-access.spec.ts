import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { createTestUser, type TestUser } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";
import { E2E_API_URL, E2E_REDIS_URL } from "./environment";
import { ageE2eReporter } from "./postgres-e2e";
import { adminBundlePaths } from "./admin-bundles";

// A CLI real, exclusivamente sobre a base E2E. Não depende do .env de desenvolvimento.
function changeRole(action: "promote" | "demote", username: string) {
  const cwd = fileURLToPath(new URL("../../api/", import.meta.url));
  const env = { ...process.env };
  delete env.DOTENV_CONFIG_OVERRIDE;
  execFileSync(
    process.execPath,
    ["--import", "tsx", `scripts/admin-${action}.ts`, username],
    {
      cwd,
      timeout: 30_000,
      encoding: "utf8",
      env: {
        ...env,
        DOTENV_CONFIG_PATH: fileURLToPath(
          new URL("../../api/test/test.env", import.meta.url),
        ),
        NODE_ENV: "test",
        DATABASE_URL:
          "postgres://comunidade_e2e:comunidade_e2e@127.0.0.1:5433/comunidade_e2e",
        REDIS_URL: E2E_REDIS_URL,
        EDGE_MODE: "none",
        TRUST_PROXY: "false",
      },
    },
  );
}

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 120_000 });

test("admin: acesso directo protegido e entrada ausente para irmãos", async ({
  page,
}) => {
  for (const path of [
    "/admin",
    "/admin/review",
    "/admin/reports",
    "/admin/audit",
    "/admin/posts/0190a0a0-0000-7000-8000-000000000001",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\/?$/);
  }
  const brother = await createTestUser();
  await signIn(page, brother);
  await openProfile(page);
  await expect(page.getByRole("link", { name: /Administração/ })).toHaveCount(
    0,
  );
  for (const path of [
    "/admin",
    "/admin/review",
    "/admin/reports",
    "/admin/audit",
    "/admin/posts/0190a0a0-0000-7000-8000-000000000001",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/home\/?$/);
    await expect(
      page.getByRole("navigation", { name: "Navegação administrativa" }),
    ).toHaveCount(0);
  }
});

test("admin: sessão real, navegação, offline, erro de rede e despromoção", async ({
  page,
  context,
  request,
}) => {
  const reserve = await createTestUser();
  const moderator = await createTestUser();
  changeRole("promote", reserve.username); // preservar a regra do último admin
  changeRole("promote", moderator.username);
  await signIn(page, moderator);
  await openProfile(page);
  await page.getByRole("link", { name: /Administração/ }).click();
  await expect(page).toHaveURL(/\/admin\/review\/?$/);
  const nav = page.getByRole("navigation", {
    name: "Navegação administrativa",
  });
  await expect(nav).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Fila de revisão" }),
  ).toBeVisible();
  await expect(page.locator('nav a[href="/profile"]')).toHaveCount(0);
  await nav.getByRole("link", { name: "Denúncias" }).click();
  await expect(page.getByRole("heading", { name: "Denúncias" })).toBeVisible();
  await nav.getByRole("link", { name: "Auditoria" }).click();
  await expect(page.getByRole("heading", { name: "Auditoria" })).toBeVisible();
  await page.getByRole("link", { name: "Voltar à comunidade" }).click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await page.getByRole("link", { name: /Administração/ }).click();
  await expect(nav).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(nav).toHaveCount(0);
  await context.setOffline(false);
  await expect(nav).toBeVisible();
  const cachedAdmin = await page.evaluate(async () => {
    const cachesByName = await Promise.all(
      (await caches.keys()).map((name) => caches.open(name)),
    );
    const entries = (
      await Promise.all(cachesByName.map((cache) => cache.keys()))
    ).flat();
    return entries.some(
      (entry) =>
        new URL(entry.url).origin === "http://127.0.0.1:3001" &&
        new URL(entry.url).pathname.startsWith("/admin/"),
    );
  });
  expect(cachedAdmin).toBe(false);
  // Falha real de autorização/rede não deve abrir o painel pela role em cache.
  await page.getByRole("link", { name: "Voltar à comunidade" }).click();
  await page.route("**/admin/session", async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({
        status: 503,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "unavailable" },
      });
    else await route.continue();
  });
  await page.getByRole("link", { name: /Administração/ }).click();
  await expect(
    page.getByText("Não foi possível confirmar o acesso administrativo."),
  ).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.unroute("**/admin/session");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(nav).toBeVisible();
  const access = await page.evaluate(() => localStorage.getItem("cc:access"));
  expect(access).toBeTruthy();
  changeRole("demote", moderator.username);
  // JWT ainda válido: a recusa tem de vir da role actual na base de dados.
  expect(
    (
      await request.get(`${E2E_API_URL}/admin/session`, {
        headers: { Authorization: `Bearer ${access}` },
      })
    ).status(),
  ).toBe(403);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page).toHaveURL(/\/home\/?$/, { timeout: 40_000 });
  await expect(nav).toHaveCount(0);
  await openProfile(page);
  await expect(page.getByRole("link", { name: /Administração/ })).toHaveCount(
    0,
  );
  await signOut(page);
  await signIn(page, moderator);
  await openProfile(page);
  await expect(page.getByRole("link", { name: /Administração/ })).toHaveCount(
    0,
  );
});

// Usar a API real para a fila e o detalhe; só reduzir a página no transporte
// para não depender do número de publicações acumuladas na DB E2E.
test("admin: fila paginada, detalhe integral e histórico real de leitura", async ({
  page,
  context,
  request,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  const reporter = await createTestUser();
  changeRole("promote", moderator.username);
  const content = "B".repeat(250) + " Fim do conteúdo integral para revisão.";
  const create = async () => {
    const res = await request.post(`${E2E_API_URL}/posts`, {
      headers: {
        Authorization: `Bearer ${author.accessToken}`,
        "Idempotency-Key": crypto.randomUUID(),
      },
      data: {
        title: "A".repeat(60),
        content,
        category: "entendimento",
        gospelCardSlug: "profecias-da-vinda-do-messias",
      },
    });
    expect(res.status()).toBe(201);
    const { post } = await res.json();
    expect(post.status).toBe("pending_review");
    return post.id as string;
  };
  const pending = await create();
  const decided = await create();
  await create();
  await signIn(page, moderator);
  const access = await page.evaluate(() => localStorage.getItem("cc:access"));
  const headers = { Authorization: `Bearer ${access}` };
  const approved = await request.post(
    `${E2E_API_URL}/admin/posts/${decided}/approve`,
    { headers, data: { note: "Nota de auditoria para teste de leitura." } },
  );
  expect(approved.status()).toBe(200);
  const report = await request.post(`${E2E_API_URL}/posts/${decided}/report`, {
    headers: { Authorization: `Bearer ${reporter.accessToken}` },
    data: {
      category: "other",
      reason: "Motivo de denúncia para leitura administrativa.",
    },
  });
  expect(report.ok()).toBeTruthy();
  const first = await request.get(`${E2E_API_URL}/admin/posts?limit=1`, {
    headers,
  });
  expect(first.ok()).toBeTruthy();
  const firstPage = await first.json();
  expect(firstPage.nextCursor).toBeTruthy();
  const second = await request.get(
    `${E2E_API_URL}/admin/posts?limit=1&cursor=${encodeURIComponent(firstPage.nextCursor)}`,
    { headers },
  );
  expect(second.ok()).toBeTruthy();
  const secondPage = await second.json();
  await page.route(
    (url) => url.origin === E2E_API_URL && url.pathname === "/admin/posts",
    async (route) => {
      const url = new URL(route.request().url());
      url.searchParams.set("limit", "1");
      await route.continue({ url: url.toString() });
    },
  );
  await page.goto("/admin/review");
  const cards = page.getByTestId("admin-review-post");
  await expect(cards).toHaveCount(1);
  await expect(
    cards
      .first()
      .locator(`a[href="/admin/posts/${firstPage.posts[0].id}"]`)
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Carregar mais" }).click();
  await expect(cards).toHaveCount(2);
  await expect(
    cards
      .nth(1)
      .locator(`a[href="/admin/posts/${secondPage.posts[0].id}"]`)
      .first(),
  ).toBeVisible();
  await cards
    .first()
    .getByRole("link", { name: /Analisar publicação/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Detalhe da publicação" }),
  ).toBeVisible();
  await expect(page.getByTestId("admin-post-detail")).toBeVisible();
  for (const width of [1440, 393]) {
    await page.setViewportSize({ width, height: 960 });
    const columns = await page
      .locator(".admin-detail-grid")
      .evaluate(
        (node) => getComputedStyle(node).gridTemplateColumns.split(" ").length,
      );
    expect(columns).toBe(width === 1440 ? 2 : 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByRole("link", { name: "Voltar à fila de revisão" }).click();
  await expect(page).toHaveURL(/\/admin\/review\/?$/);
  await page.goto(`/admin/posts/${pending}`);
  await expect(page.getByTestId("admin-post-content")).toHaveText(content);
  await expect(page.getByText("Em revisão", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "profecias-da-vinda-do-messias" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Aprovar", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Rejeitar", exact: true }),
  ).toBeEnabled();
  await page.goto(`/admin/posts/${decided}`);
  await expect(page.getByTestId("admin-report-detail")).toContainText(
    reporter.username,
  );
  await expect(
    page.getByText("Motivo de denúncia para leitura administrativa."),
  ).toBeVisible();
  await expect(
    page.getByText("Nota de auditoria para teste de leitura."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Aprovar|Rejeitar/ }),
  ).toHaveCount(0);
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(page.getByTestId("admin-post-detail")).toHaveCount(0);
  await expect(page.getByTestId("admin-report-detail")).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByTestId("admin-post-detail")).toBeVisible();
  await page.goto("/admin/posts/0190a0a0-0000-7000-8000-000000000001");
  await expect(
    page.getByRole("heading", { name: "Publicação indisponível" }),
  ).toBeVisible();
});

test("admin: erro de consulta, repetição e 403 no detalhe bloqueiam imediatamente o painel", async ({
  page,
  request,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  changeRole("promote", moderator.username);
  const created = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${author.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      title: "A".repeat(60),
      content: "B".repeat(60),
      category: "entendimento",
    },
  });
  expect(created.status()).toBe(201);
  const { post } = await created.json();
  await signIn(page, moderator);
  const detail = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === `/admin/posts/${post.id}`;
  await page.route(detail, async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({
        status: 503,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "unavailable" },
      });
    else await route.continue();
  });
  await page.goto(`/admin/posts/${post.id}`);
  await expect(
    page.getByRole("heading", {
      name: "Não foi possível carregar a publicação",
    }),
  ).toBeVisible();
  await page.unroute(detail);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByTestId("admin-post-detail")).toBeVisible();
  await page.route(detail, async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({
        status: 403,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "forbidden" },
      });
    else await route.continue();
  });
  // Nova consulta sem recarregar a guarda; o endpoint de sessão continua autorizado.
  await page.getByRole("link", { name: "Voltar à fila de revisão" }).click();
  await page.getByRole("heading", { name: "Fila de revisão" }).waitFor();
  // A fila pode ter muitas publicações anteriores. Navegação SPA pelo link do router
  // não depende de localizar a fixture; voltar no histórico remonta o detalhe.
  await page.goBack();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByTestId("admin-post-detail")).toHaveCount(0);
  await openProfile(page);
  await expect(page.getByRole("link", { name: /Administração/ })).toHaveCount(
    0,
  );
  await signOut(page);
  await signIn(page, author);
  await page.goto(`/admin/posts/${post.id}`);
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByTestId("admin-post-detail")).toHaveCount(0);
});

async function createModerationPost(
  request: APIRequestContext,
  author: TestUser,
  title: string,
  review = true,
): Promise<string> {
  const res = await request.post(`${E2E_API_URL}/posts`, {
    headers: {
      Authorization: `Bearer ${author.accessToken}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      title,
      content: review
        ? "B".repeat(60)
        : "Uma partilha sobre os ensinamentos de Cristo e o serviço ao próximo.",
      category: "entendimento",
    },
  });
  expect(res.status()).toBe(201);
  const { post } = await res.json();
  expect(post.status).toBe(review ? "pending_review" : "published");
  return post.id as string;
}

async function adminHeaders(page: Page) {
  const access = await page.evaluate(() => localStorage.getItem("cc:access"));
  expect(access).toBeTruthy();
  return { Authorization: `Bearer ${access}` };
}

async function openDecision(
  page: Page,
  id: string,
  action: "Aprovar" | "Rejeitar",
) {
  await page.goto(`/admin/posts/${id}`);
  await page.getByRole("button", { name: action, exact: true }).click();
  return page.getByRole("dialog");
}

async function assertEmptyOutbox(page: Page) {
  // Esperar a abertura da base pela aplicação, sem criar uma base de teste vazia.
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await indexedDB.databases()).some(
          (db) => db.name === "comunidade-crista",
        ),
      ),
    )
    .toBe(true);
  const count = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("comunidade-crista");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("outbox", "readonly");
          const count = tx.objectStore("outbox").count();
          count.onerror = () => reject(count.error);
          count.onsuccess = () => resolve(count.result);
          tx.oncomplete = () => db.close();
        };
      }),
  );
  expect(count).toBe(0);
}

test("admin: aprovar e rejeitar com confirmação, efeitos no autor e nas denúncias", async ({
  page,
  request,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  const reporters = [
    await createTestUser(),
    await createTestUser(),
    await createTestUser(),
  ];
  changeRole("promote", moderator.username);
  const approved = await createModerationPost(
    request,
    author,
    "Uma reflexão sobre a fé",
    false,
  );
  const rejected = await createModerationPost(
    request,
    author,
    "Uma reflexão sobre o serviço",
    false,
  );
  for (const reporter of reporters) {
    ageE2eReporter(reporter.username);
    await createModerationPost(
      request,
      reporter,
      "Uma partilha para participação na comunidade",
      false,
    );
    for (const id of [approved, rejected]) {
      const response = await request.post(`${E2E_API_URL}/posts/${id}/report`, {
        headers: { Authorization: `Bearer ${reporter.accessToken}` },
        data: { category: "doctrine" },
      });
      expect(response.ok()).toBeTruthy();
    }
  }
  // O terceiro denunciante elegível coloca ambas as publicações em revisão pela API real.
  await signIn(page, moderator);
  const headers = await adminHeaders(page);
  for (const id of [approved, rejected]) {
    const detail = await request.get(`${E2E_API_URL}/admin/posts/${id}`, {
      headers,
    });
    expect(detail.ok()).toBeTruthy();
    expect((await detail.json()).post.status).toBe("pending_review");
  }
  const approval = await openDecision(page, approved, "Aprovar");
  await approval.getByRole("button", { name: "Cancelar", exact: true }).click();
  const unchanged = await request.get(
    `${E2E_API_URL}/admin/posts/${approved}`,
    { headers },
  );
  expect((await unchanged.json()).moderation).toHaveLength(0);
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await approval
    .getByLabel("Nota interna (opcional)")
    .fill("Nota interna da aprovação.");
  let approvalWrites = 0;
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      req.url().endsWith(`/admin/posts/${approved}/approve`)
    )
      approvalWrites++;
  });
  // Dois cliques síncronos no mesmo botão não podem iniciar dois POSTs.
  const confirmApproval = approval.getByRole("button", {
    name: "Confirmar aprovação",
  });
  await expect(confirmApproval).toBeEnabled();
  await confirmApproval.evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(
    page.getByText(
      /Decisão confirmada pelo servidor. Estado actual: Publicado/,
    ),
  ).toBeVisible();
  expect(approvalWrites).toBe(1);
  await expect(
    page
      .getByTestId("admin-report-detail")
      .filter({ hasText: "Publicação mantida" }),
  ).toHaveCount(3);
  await expect(
    page.getByText("Nota interna da aprovação.", { exact: true }),
  ).toBeVisible();
  expect((await request.get(`${E2E_API_URL}/posts/${approved}`)).status()).toBe(
    200,
  );
  const rejection = await openDecision(page, rejected, "Rejeitar");
  const confirm = rejection.getByRole("button", { name: "Confirmar rejeição" });
  await expect(confirm).toBeDisabled();
  await rejection.getByLabel("Motivo da rejeição (obrigatório)").fill("curto");
  await expect(confirm).toBeDisabled();
  const reason =
    "A partilha precisa de maior fundamentação nas referências bíblicas.";
  await rejection.getByLabel("Motivo da rejeição (obrigatório)").fill(reason);
  await confirm.click();
  await expect(
    page.getByText(
      /Decisão confirmada pelo servidor. Estado actual: Rejeitado/,
    ),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("admin-report-detail")
      .filter({ hasText: "Publicação removida" }),
  ).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: /^(Aprovar|Rejeitar)$/ }),
  ).toHaveCount(0);
  expect((await request.get(`${E2E_API_URL}/posts/${rejected}`)).status()).toBe(
    404,
  );
  await assertEmptyOutbox(page);
  await page.getByRole("link", { name: "Voltar à comunidade" }).click();
  await signOut(page);
  await signIn(page, author);
  await page.goto("/profile/posts");
  await expect(page.getByText(`Motivo da moderação: ${reason}`)).toBeVisible();
  await signOut(page);
  await signIn(page, reporters[0]!);
  await page.goto("/profile/reports");
  await expect(
    page.getByTestId("own-report").filter({ hasText: approved }),
  ).toContainText("Publicação mantida");
  await expect(
    page.getByTestId("own-report").filter({ hasText: rejected }),
  ).toContainText("Publicação removida");
});

test("admin: conflito real e resposta de decisão perdida não repetem POST", async ({
  page,
  request,
}) => {
  const moderator = await createTestUser();
  const other = await createTestUser();
  const author = await createTestUser();
  changeRole("promote", moderator.username);
  changeRole("promote", other.username);
  const conflict = await createModerationPost(request, author, "A".repeat(60));
  const lost = await createModerationPost(request, author, "A".repeat(60));
  // Login do segundo admin depois da promoção, para obter um JWT actual.
  const login = await request.post(`${E2E_API_URL}/auth/login`, {
    data: { username: other.username, password: other.password },
  });
  expect(login.ok()).toBeTruthy();
  const otherHeaders = {
    Authorization: `Bearer ${(await login.json()).accessToken}`,
  };
  await signIn(page, moderator);
  const headers = await adminHeaders(page);
  const decision = await openDecision(page, conflict, "Rejeitar");
  await decision
    .getByLabel("Motivo da rejeição (obrigatório)")
    .fill("Motivo de rejeição concorrente.");
  const winner = await request.post(
    `${E2E_API_URL}/admin/posts/${conflict}/approve`,
    {
      headers: otherHeaders,
      data: { note: "Decisão do outro administrador." },
    },
  );
  expect(winner.status()).toBe(200);
  // Submissão do formulário com o estado antigo tem de receber 409 real.
  const conflictResponse = page.waitForResponse(
    (r) =>
      r.url().endsWith(`/admin/posts/${conflict}/reject`) &&
      r.request().method() === "POST",
  );
  await decision.getByRole("button", { name: "Confirmar rejeição" }).click();
  expect((await conflictResponse).status()).toBe(409);
  await expect(
    page.getByText(/O estado mudou antes da decisão. Estado actual: Publicado/),
  ).toBeVisible();
  await expect(page.getByText("Decisão do outro administrador.")).toBeVisible();
  const conflictDetail = await request.get(
    `${E2E_API_URL}/admin/posts/${conflict}`,
    { headers },
  );
  expect((await conflictDetail.json()).moderation).toHaveLength(1);

  const approve = await openDecision(page, lost, "Aprovar");
  let writes = 0;
  let committed = 0;
  let failRead = false;
  const detailPath = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === `/admin/posts/${lost}`;
  await page.route(detailPath, async (route) => {
    if (route.request().method() === "GET" && failRead) {
      await route.fulfill({
        status: 503,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "unavailable" },
      });
    } else await route.continue();
  });
  await page.route(`**/admin/posts/${lost}/approve`, async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    writes++;
    const actual = await route.fetch({ maxRetries: 0 });
    committed = actual.status();
    failRead = true;
    await route.abort("failed"); // servidor respondeu, browser não recebe a resposta
  });
  await approve
    .getByLabel("Nota interna (opcional)")
    .fill("Aprovação com resposta perdida.");
  await approve.getByRole("button", { name: "Confirmar aprovação" }).click();
  await expect(
    page.getByText(
      "Resultado não confirmado. Consulta o estado antes de decidir novamente.",
    ),
  ).toBeVisible();
  expect(committed).toBe(200);
  expect(writes).toBe(1);
  await expect(
    page.getByRole("button", { name: /^(Aprovar|Rejeitar)$/ }),
  ).toHaveCount(0);
  failRead = false;
  await page
    .getByRole("button", { name: "Consultar estado novamente" })
    .click();
  await expect(
    page.getByText(
      /Não foi possível confirmar o resultado do pedido original. Estado actual: Publicado/,
    ),
  ).toBeVisible();
  await expect(page.getByText("Aprovação com resposta perdida.")).toBeVisible();
  expect(writes).toBe(1);
  const detail = await request.get(`${E2E_API_URL}/admin/posts/${lost}`, {
    headers,
  });
  expect((await detail.json()).moderation).toHaveLength(1);
  await assertEmptyOutbox(page);
});

test("admin: offline cancela confirmação; 401 e 403 na escrita bloqueiam sem reenviar", async ({
  page,
  context,
  request,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  changeRole("promote", moderator.username);
  const id = await createModerationPost(request, author, "A".repeat(60));
  await signIn(page, moderator);
  const headers = await adminHeaders(page);
  await openDecision(page, id, "Aprovar");
  let writes = 0;
  let refusal = 401;
  await page.route(`**/admin/posts/${id}/approve`, async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    writes++;
    await route.fulfill({
      status: refusal,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { error: refusal === 401 ? "unauthorized" : "forbidden" },
    });
  });
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toBe(0);
  await context.setOffline(false);
  await expect(
    page.getByRole("button", { name: "Aprovar", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar aprovação" }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  expect(writes).toBe(1);
  await expect(page.getByTestId("admin-post-detail")).toHaveCount(0);
  // Uma nova entrada é autorizada pelo servidor; só uma nova confirmação pode emitir POST.
  refusal = 403;
  await openDecision(page, id, "Aprovar");
  await page.getByRole("button", { name: "Confirmar aprovação" }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  expect(writes).toBe(2);
  await expect(page.getByTestId("admin-post-detail")).toHaveCount(0);
  const actual = await request.get(`${E2E_API_URL}/admin/posts/${id}`, {
    headers,
  });
  expect(actual.ok()).toBeTruthy();
  expect((await actual.json()).post.status).toBe("pending_review");
  await assertEmptyOutbox(page);
});

test("admin: denúncias agrupadas com totais reais, lista individual paginada e publicação abaixo do limiar", async ({
  page,
  request,
  context,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  const firstReporter = await createTestUser();
  const secondReporter = await createTestUser();
  changeRole("promote", moderator.username);
  const title = `Reflexão para denúncias ${crypto.randomUUID().slice(0, 8)}`;
  const id = await createModerationPost(request, author, title, false);
  for (const reporter of [firstReporter, secondReporter]) {
    const result = await request.post(`${E2E_API_URL}/posts/${id}/report`, {
      headers: { Authorization: `Bearer ${reporter.accessToken}` },
      data: { category: "off_topic" },
    });
    expect(result.ok()).toBeTruthy();
  }
  await signIn(page, moderator);
  const isGroup = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === "/admin/reports/groups";
  const isIndividual = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === "/admin/reports";
  // Limite reduzido só para a lista individual; a API real processa o cursor.
  await page.route(isIndividual, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const url = new URL(route.request().url());
    url.searchParams.set("limit", "1");
    await route.continue({ url: url.toString() });
  });
  await page.goto("/admin/reports");
  const group = page
    .getByTestId("admin-report-group")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(group).toBeVisible();
  await expect(
    group.getByText("2 denúncias no total · 2 neste filtro"),
  ).toBeVisible();
  await expect(group.getByText("2 denúncias abertas")).toBeVisible();
  await expect(
    group.getByText("Não é possível aprovar ou rejeitar neste estado."),
  ).toBeVisible();
  await group.getByRole("button", { name: /Consultar denúncias/ }).click();
  const rows = page.getByTestId("admin-report-item");
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Carregar mais" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: firstReporter.username })).toHaveCount(1);
  await expect(rows.filter({ hasText: secondReporter.username })).toHaveCount(
    1,
  );
  await page.getByLabel("Estado da denúncia").selectOption("withdrawn");
  await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
  await page.getByLabel("Estado da denúncia").selectOption("open");
  await expect(rows).toHaveCount(1);
  await rows
    .first()
    .getByRole("link", { name: /Consultar publicação/ })
    .click();
  await expect(page.getByTestId("admin-post-detail")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^(Aprovar|Rejeitar)$/ }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Voltar às denúncias" }).click();
  await expect(group).toBeVisible();
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(group).toHaveCount(0);
  await context.setOffline(false);
  await expect(group).toBeVisible();
  await page.route(isGroup, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 403,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { error: "forbidden" },
    });
  });
  await page.getByRole("button", { name: "Actualizar denúncias" }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(group).toHaveCount(0);
  await assertEmptyOutbox(page);
});

test("admin: auditoria real, filtros, paginação, offline e 403", async ({
  page,
  context,
  request,
}) => {
  const moderator = await createTestUser();
  const target = await createTestUser();
  const author = await createTestUser();
  changeRole("promote", moderator.username);
  changeRole("promote", target.username);
  changeRole("demote", target.username);
  const approved = await createModerationPost(
    request,
    author,
    `Auditoria ${crypto.randomUUID().slice(0, 8)}`,
  );
  const rejected = await createModerationPost(
    request,
    author,
    `Auditoria ${crypto.randomUUID().slice(0, 8)}`,
  );
  await signIn(page, moderator);
  const headers = await adminHeaders(page);
  const note = `Nota privada ${crypto.randomUUID()}`;
  expect(
    (
      await request.post(`${E2E_API_URL}/admin/posts/${approved}/approve`, {
        headers,
        data: { note },
      })
    ).ok(),
  ).toBeTruthy();
  expect(
    (
      await request.post(`${E2E_API_URL}/admin/posts/${rejected}/reject`, {
        headers,
        data: { reason: "Motivo de rejeição para auditoria." },
      })
    ).ok(),
  ).toBeTruthy();
  const isAudit = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === "/admin/moderation-log";
  await page.route(isAudit, async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set("limit", "1");
    await route.continue({ url: url.toString() });
  });
  await page.goto("/admin/audit");
  const rows = page.getByTestId("admin-audit-entry");
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Carregar mais" }).click();
  await expect(rows).toHaveCount(2);
  await page.getByLabel("Tipo de acção").selectOption("approved");
  await page.getByLabel("Identificador da publicação").fill("inválido");
  await page.getByRole("button", { name: "Aplicar referência" }).click();
  await expect(page.getByText("Introduz um UUID válido.")).toBeVisible();
  await page.getByLabel("Identificador da publicação").fill(approved);
  await page.getByRole("button", { name: "Aplicar referência" }).click();
  await expect(rows).toHaveCount(1);
  await rows.first().getByText("Ver detalhes", { exact: true }).click();
  await expect(rows.first().getByText(note, { exact: true })).toBeVisible();
  await rows
    .first()
    .getByRole("button", { name: "Ver histórico desta publicação" })
    .click();
  await expect(page.getByLabel("Tipo de acção")).toHaveValue("all");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Tipo de acção").selectOption("rejected");
  await expect(page.getByText("Sem registos neste filtro.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.getByLabel("Tipo de acção").selectOption("admin.demoted");
  await expect(
    rows.first().getByText(`Conta: ${target.username}`, { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Tipo de acção").selectOption("admin.promoted");
  await expect(
    rows.first().getByText(`Conta: ${target.username}`, { exact: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(rows).toHaveCount(0);
  await context.setOffline(false);
  await expect(rows.first()).toBeVisible();
  await page.unroute(isAudit);
  await page.route(isAudit, (route) =>
    route.fulfill({
      status: 503,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { error: "unavailable" },
    }),
  );
  await page.getByRole("button", { name: "Actualizar auditoria" }).click();
  await expect(
    page.getByText("Não foi possível carregar a auditoria", { exact: true }),
  ).toBeVisible();
  await page.unroute(isAudit);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(rows.first()).toBeVisible();
  await page.route(isAudit, (route) =>
    route.fulfill({
      status: 403,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { error: "forbidden" },
    }),
  );
  await page.getByRole("button", { name: "Actualizar auditoria" }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(rows).toHaveCount(0);
  await assertEmptyOutbox(page);
});

// Gate: uma resposta privada iniciada antes da saída não pode repovoar o painel.
test("admin gate: resposta tardia após saída e isolamento da persistência", async ({
  page,
  request,
}) => {
  const moderator = await createTestUser();
  const author = await createTestUser();
  changeRole("promote", moderator.username);
  const id = await createModerationPost(
    request,
    author,
    `Revisão ${crypto.randomUUID()}`,
  );
  await signIn(page, moderator);
  const marker = `Motivo privado ${crypto.randomUUID()}`;
  const decision = await request.post(
    `${E2E_API_URL}/admin/posts/${id}/reject`,
    {
      headers: await adminHeaders(page),
      data: { reason: marker },
    },
  );
  expect(decision.status()).toBe(200);
  await page.goto(`/admin/posts/${id}`);
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Voltar à fila de revisão" }).click();
  await expect(
    page.getByRole("heading", { name: "Fila de revisão" }),
  ).toBeVisible();
  const detail = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === `/admin/posts/${id}`;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let captured!: () => void;
  const received = new Promise<void>((resolve) => {
    captured = resolve;
  });
  let finished!: () => void;
  const completed = new Promise<void>((resolve) => {
    finished = resolve;
  });
  await page.route(detail, async (route) => {
    try {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      captured();
      await gate;
      // O browser pode já ter cancelado o pedido ao desmontar o painel.
      await route.fulfill({ response }).catch(() => {});
    } finally {
      finished();
    }
  });
  try {
    await page.goBack();
    await received;
    await page.getByRole("link", { name: "Voltar à comunidade" }).click();
    await expect(page).toHaveURL(/\/profile\/?$/);
  } finally {
    release();
  }
  await completed;
  await page.unroute(detail);
  await expect(page.getByText(marker, { exact: true })).toHaveCount(0);
  await assertEmptyOutbox(page);
  const persisted = await page.evaluate(async (secret) => {
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const open = indexedDB.open("comunidade-crista");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const names = Array.from(db.objectStoreNames);
        const tx = db.transaction(names, "readonly");
        const values: unknown[] = [];
        for (const name of names) {
          const result = tx.objectStore(name).getAll();
          result.onsuccess = () => {
            values.push(result.result);
          };
        }
        tx.oncomplete = () => {
          db.close();
          resolve(values);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
    const cacheNames = await caches.keys();
    const requests = (
      await Promise.all(
        cacheNames.map(async (name) => (await caches.open(name)).keys()),
      )
    ).flat();
    return (
      JSON.stringify(rows).includes(secret) ||
      JSON.stringify(localStorage).includes(secret) ||
      requests.some(
        (entry) =>
          new URL(entry.url).pathname.startsWith("/admin/") ||
          new URL(entry.url).pathname.startsWith("/api/admin/"),
      )
    );
  }, marker);
  expect(persisted).toBe(false);
  await signOut(page);
  await signIn(page, await createTestUser());
  await page.goto(`/admin/posts/${id}`);
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByText(marker, { exact: true })).toHaveCount(0);
});

test("admin gate: bundles reais e execução lazy apenas após autorização", async ({
  page,
  request,
}) => {
  const paths = adminBundlePaths();
  const ordinary = await createTestUser();
  const moderator = await createTestUser();
  changeRole("promote", moderator.username);
  const id = await createModerationPost(
    request,
    ordinary,
    `Revisão ${crypto.randomUUID()}`,
  );
  const nav = page.getByRole("navigation", {
    name: "Navegação administrativa",
  });
  // Cobertura JS do Chromium, não pedidos de rede: a PWA pode precachear
  // os ficheiros estáticos sem executar os módulos administrativos.
  const adminScripts = (
    entries: Awaited<ReturnType<typeof page.coverage.stopJSCoverage>>,
  ) =>
    entries.filter(
      (entry) =>
        URL.canParse(entry.url) && paths.includes(new URL(entry.url).pathname),
    );
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.goto("/login");
  await page.goto("/admin/audit");
  await expect(page).toHaveURL(/\/login\/?$/);
  expect(
    adminScripts(await page.coverage.stopJSCoverage()),
    "Módulos no acesso anónimo recusado",
  ).toHaveLength(0);
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await signIn(page, ordinary);
  await page.goto("/admin/review");
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(nav).toHaveCount(0);
  expect(
    adminScripts(await page.coverage.stopJSCoverage()),
    "Módulos no acesso de um irmão recusado",
  ).toHaveLength(0);
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await signOut(page);
  await signIn(page, moderator);
  const marker = `Motivo privado do gate ${crypto.randomUUID()}`;
  const rejected = await request.post(
    `${E2E_API_URL}/admin/posts/${id}/reject`,
    {
      headers: await adminHeaders(page),
      data: { reason: marker },
    },
  );
  expect(rejected.status()).toBe(200);
  await openProfile(page);
  expect(
    adminScripts(await page.coverage.stopJSCoverage()),
    "Módulos antes de entrar na administração",
  ).toHaveLength(0);

  // Reter uma resposta 204 real: o layout ainda não pode ser executado.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received = false;
  const session = (url: URL) =>
    url.origin === E2E_API_URL && url.pathname === "/admin/session";
  await page.route(session, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(204);
    received = true;
    await gate;
    await route.fulfill({ response });
  });
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  try {
    await page.getByRole("link", { name: /Administração/ }).click();
    await expect.poll(() => received).toBe(true);
    await expect(
      page.getByText("A verificar permissões administrativas…"),
    ).toBeVisible();
    await expect(nav).toHaveCount(0);
    expect(
      adminScripts(await page.coverage.stopJSCoverage()),
      "Módulos enquanto se aguarda a autorização",
    ).toHaveLength(0);
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
  } finally {
    release();
  }
  await expect(nav).toBeVisible();
  await page.unroute(session);
  await expect(
    page.getByRole("button", { name: "Actualizar fila" }),
  ).toBeVisible();
  await nav.getByRole("link", { name: "Denúncias" }).click();
  await expect(
    page.getByRole("button", { name: "Por publicação" }),
  ).toBeVisible();
  await nav.getByRole("link", { name: "Auditoria" }).click();
  await page.getByLabel("Identificador da publicação").fill(id);
  await page.getByRole("button", { name: "Aplicar referência" }).click();
  const entry = page
    .getByTestId("admin-audit-entry")
    .filter({ has: page.getByText(marker, { exact: true }) });
  await expect(entry).toHaveCount(1);
  await entry.getByText("Ver detalhes", { exact: true }).click();
  // Manter o percurso SPA para não depender de cobertura sobrevivendo a reloads.
  await entry.getByRole("link", { name: "Consultar publicação" }).click();
  await expect(page.getByTestId("admin-post-detail")).toBeVisible();
  const evaluated = new Set(
    adminScripts(await page.coverage.stopJSCoverage())
      .filter((entry) =>
        entry.functions.some((fn) =>
          fn.ranges.some(
            (range) => range.count > 0 && range.endOffset > range.startOffset,
          ),
        ),
      )
      .map((entry) => new URL(entry.url).pathname),
  );
  expect(
    [...evaluated].sort(),
    "Módulos executados no percurso autorizado",
  ).toEqual([...paths].sort());
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const persisted = await page.evaluate(async (secret) => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        if (/^\/(?:api\/)?admin(?:\/|$)/.test(new URL(request.url).pathname))
          return true;
        const response = await cache.match(request);
        if (!response) continue;
        const type = response.headers.get("content-type") ?? "";
        if (
          /javascript|json|text\//i.test(type) &&
          (await response.text()).includes(secret)
        )
          return true;
      }
    }
    return false;
  }, marker);
  expect(persisted, "Dados privados em Cache Storage").toBe(false);
  await assertEmptyOutbox(page);
});

test("E12.A.4: navegação responsiva, tema e auditoria acessível", async ({
  page,
  context,
}) => {
  const moderator = await createTestUser();
  changeRole("promote", moderator.username);
  await page.setViewportSize({ width: 1440, height: 960 });
  await signIn(page, moderator);
  await openProfile(page);
  await expect(page.getByText("Administrador", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Administração/ }).click();
  const nav = page.getByRole("navigation", {
    name: "Navegação administrativa",
  });
  await expect(nav).toBeVisible();
  await page
    .getByRole("button", { name: "Recolher menu administrativo" })
    .click();
  const audit = nav.getByRole("link", { name: "Auditoria", exact: true });
  await audit.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Auditoria");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Auditoria", exact: true }),
  ).toBeVisible();
  await expect(audit).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Tipo de acção", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Registos de auditoria" }),
  ).toBeVisible();
  const theme = await page.locator("html").getAttribute("data-theme");
  await page
    .getByRole("button", {
      name: theme === "dark" ? "Activar modo claro" : "Activar modo escuro",
    })
    .click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    theme === "dark" ? "light" : "dark",
  );
  for (const size of [
    { width: 393, height: 878 },
    { width: 320, height: 800 },
    { width: 640, height: 400 },
  ]) {
    await page.setViewportSize(size);
    await expect(audit).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Expandir menu administrativo" }),
    ).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await context.setOffline(true);
  await expect(
    page.getByText(
      /A administração não está disponível sem ligação à Internet/,
    ),
  ).toBeVisible();
  await expect(page.getByTestId("admin-audit-entry")).toHaveCount(0);
  await context.setOffline(false);
  await expect(nav).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Registos de auditoria" }),
  ).toBeVisible();
});
