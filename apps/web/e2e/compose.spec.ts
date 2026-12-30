import { expect, test } from "@playwright/test";
import { createTestUser, flushRateLimits, textToken } from "./helpers";

test.beforeEach(async () => {
  await flushRateLimits();
});

test.describe("Composer", () => {
  test("publicar online → aparece no feed", async ({ page }) => {
    test.setTimeout(60_000);

    const user = await createTestUser();
    const title = `E2E-${Date.now()}`;

    await test.step("Autenticar utilizador", async () => {
      await page.goto("/login");

      await page.getByLabel("Nome de utilizador").fill(user.username);

      await page
        .getByLabel("Palavra-passe", { exact: true })
        .fill(user.password);

      await page.getByRole("button", { name: "Entrar" }).click();

      await expect(page).toHaveURL(/\/home/, {
        timeout: 20_000,
      });
    });

    await test.step("Abrir Comunhão", async () => {
      await page.goto("/explore");

      await expect(
        page.getByRole("heading", { name: "Comunhão" }),
      ).toBeVisible();

      await expect(
        page.getByRole("button", {
          name: /No que estás a pensar/,
        }),
      ).toBeVisible();
    });

    // Registar a resposta da API para diagnóstico.
    page.on("response", async (response) => {
      if (
        new URL(response.url()).pathname === "/sync" &&
        response.request().method() === "POST"
      ) {
        console.log("[SYNC] HTTP:", response.status());

        const body = await response.text().catch(() => "");
        console.log("[SYNC] Body:", body);
      }
    });

    await test.step("Criar partilha", async () => {
      await page
        .getByRole("button", {
          name: /No que estás a pensar/,
        })
        .click();

      await page.getByLabel("Título").fill(title);

      await page.getByLabel("Conteúdo").fill("Teste E2E — conteúdo de teste.");

      await page.getByRole("button", { name: "Publicar" }).click();

      await expect(
        page.getByRole("dialog", {
          name: "Criar partilha",
        }),
      ).not.toBeVisible({
        timeout: 10_000,
      });
    });

    await test.step("Confirmar publicação no feed", async () => {
      const post = page.getByTestId("post-card").filter({
        has: page.getByRole("heading", {
          name: title,
          exact: true,
        }),
      });

      await expect(post).toHaveCount(1, {
        timeout: 20_000,
      });

      await expect(post).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Notificações" })
          .getByText(
            /A tua partilha foi (publicada|enviada e está em revisão)\./,
          ),
      ).toBeVisible();
    });

    await test.step("Confirmar ausência de posts pendentes", async () => {
      await expect(page.getByText("Aguardando envio")).toHaveCount(0);
    });
  });

  test("publicar offline → aguardando → online → sincroniza", async ({
    page,
    context,
  }) => {
    const user = await createTestUser();
    const title = `E2E-offline-${Date.now()}`;

    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(user.username);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 20_000 });

    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible();

    // Offline
    await context.setOffline(true);

    // Criar post offline
    await page.getByRole("button", { name: /No que estás a pensar/ }).click();
    await page.getByLabel("Título").fill(title);
    await page.getByLabel("Conteúdo").fill("Conteúdo offline.");
    await page.getByRole("button", { name: "Publicar" }).click();

    // Deve mostrar "Aguardando envio"
    await expect(page.getByText(title, { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("Aguardando envio")).toBeVisible();

    // Online
    await context.setOffline(false);

    // Sync acontece (via window 'online' listener)
    await expect(page.getByText("Aguardando envio")).toHaveCount(0, {
      timeout: 30_000,
    });
    await expect(page.getByText(title, { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page
        .getByRole("region", { name: "Notificações" })
        .getByText(
          /A tua partilha foi (publicada|enviada e está em revisão)\./,
        ),
    ).toBeVisible();
  });

  test("like → contagem actualiza", async ({ page, request }) => {
    const user = await createTestUser();
    const title = `Like-test-${Date.now()}`;
    const apiUrl = process.env.VITE_API_URL ?? "http://localhost:3000";

    // Criar uma publicação específica para este teste.
    const response = await request.post(`${apiUrl}/posts`, {
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
        "Idempotency-Key": `seed-${textToken()}`,
      },
      data: {
        category: "entendimento",
        title,
        content: "Post para like.",
      },
    });

    expect(response.ok()).toBeTruthy();

    // Autenticação.
    await page.goto("/login");

    await page.getByLabel("Nome de utilizador").fill(user.username);

    await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);

    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/home/, {
      timeout: 20_000,
    });

    await page.goto("/explore");

    await expect(page.getByRole("heading", { name: "Comunhão" })).toBeVisible({
      timeout: 20_000,
    });

    // Seleccionar exclusivamente a publicação criada.
    const post = page.getByTestId("post-card").filter({
      has: page.getByRole("heading", {
        name: title,
        exact: true,
      }),
    });

    await expect(post).toHaveCount(1, {
      timeout: 20_000,
    });

    const likeButton = post.getByRole("button", {
      name: "Dar Amém",
      exact: true,
    });

    const unlikeButton = post.getByRole("button", {
      name: "Remover Amém",
      exact: true,
    });

    // Estado inicial.
    await expect(likeButton.getByTestId("like-count")).toHaveText("0");
    await expect(likeButton).toHaveAttribute("aria-pressed", "false");

    // Dar Amém.
    await likeButton.click();

    await expect(unlikeButton.getByTestId("like-count")).toHaveText("1");
    await expect(unlikeButton).toHaveAttribute("aria-pressed", "true");

    // Remover Amém.
    await unlikeButton.click();

    await expect(likeButton.getByTestId("like-count")).toHaveText("0");
    await expect(likeButton).toHaveAttribute("aria-pressed", "false");
  });
});
