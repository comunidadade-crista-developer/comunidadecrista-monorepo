import { expect, test } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser, textToken } from "./helpers";
import { openProfile, signIn, signOut } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 120_000 });

test("subpáginas do Perfil exigem sessão mesmo por acesso directo", async ({
  page,
}) => {
  for (const path of ["/profile/posts", "/profile/reports"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\/?$/);
  }
});

test("histórico privado, filtros, retirada offline e troca de conta", async ({
  page,
  context,
  request,
}) => {
  const author = await createTestUser();
  const reader = await createTestUser();
  const other = await createTestUser();
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const created = await request.post(`${E2E_API_URL}/posts`, {
      headers: {
        Authorization: `Bearer ${author.accessToken}`,
        "Idempotency-Key": crypto.randomUUID(),
      },
      data: {
        title: `Histórico ${textToken()}`,
        category: "entendimento",
        content: "Partilha para validar histórico privado.",
      },
    });
    expect(created.ok()).toBeTruthy();
    const { post } = await created.json();
    expect(post.status).toBe("published");
    ids.push(post.id);
    const report = await request.post(
      `${E2E_API_URL}/posts/${post.id}/report`,
      {
        headers: { Authorization: `Bearer ${reader.accessToken}` },
        data: { category: "other", reason: `Motivo privado ${i}` },
      },
    );
    expect(report.ok()).toBeTruthy();
  }
  await signIn(page, reader);
  await openProfile(page);
  await page.getByRole("link", { name: /As minhas denúncias/ }).click();
  await expect(page).toHaveURL(/\/profile\/reports$/);
  await expect(page.getByTestId("reports-open")).toHaveText("2");
  await expect(page.getByTestId("own-report")).toHaveCount(2);
  await expect(
    page.locator('nav a[href="/profile"]:visible').first(),
  ).toHaveAttribute("data-status", "active");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.locator('nav a[href="/profile"]:visible').first(),
  ).toHaveAttribute("data-status", "active");
  await page.getByLabel("Estado da denúncia").selectOption("closed");
  await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
  await page.getByLabel("Estado da denúncia").selectOption("all");
  const report = page.getByTestId("own-report").filter({ hasText: ids[0]! });
  await expect(report).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(
    report.getByRole("heading", { name: "Em análise" }),
  ).toBeVisible();
  await report.getByRole("button", { name: "Retirar denúncia" }).click();
  const dialog = page.getByRole("dialog", { name: "Cancelar denúncia?" });
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(
    report.getByRole("button", { name: "Retirar denúncia" }),
  ).toBeEnabled();
  await report.getByRole("button", { name: "Retirar denúncia" }).click();
  await dialog.getByRole("button", { name: "Retirar denúncia" }).click();
  await expect(report.getByText("Pedido a sincronizar")).toBeVisible();
  await page.reload();
  await expect(report.getByText("Pedido a sincronizar")).toBeVisible();
  await context.setOffline(false);
  await expect(report.getByRole("heading", { name: "Retirada" })).toBeVisible({
    timeout: 40_000,
  });
  await expect(page.getByTestId("reports-open")).toHaveText("1");
  await expect(page.getByTestId("reports-closed")).toHaveText("1");
  await page.getByLabel("Estado da denúncia").selectOption("closed");
  await expect(page.getByTestId("own-report")).toHaveCount(1);
  await page.getByRole("link", { name: "Voltar ao Perfil" }).click();
  await expect(
    page.getByRole("heading", { name: "Perfil", exact: true }),
  ).toBeVisible();
  await signOut(page);
  await signIn(page, other);
  await page.goto("/profile/reports");
  await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
  await expect(page.getByTestId("reports-open")).toHaveText("0");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
  await expect(page.getByText("Motivo privado", { exact: false })).toHaveCount(
    0,
  );
  await context.setOffline(false);
});
