import { expect, test } from "@playwright/test";
import { E2E_API_URL } from "./environment";
import { createTestUser } from "./helpers";
import { signIn } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173" });
test.describe.configure({ timeout: 90_000 });

test("Gate E11.E: SW conserva recursos estáticos mas não serve respostas privadas offline", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  await signIn(page, user);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const online = await page.evaluate(async (url) => {
    const response = await fetch(`${url}/auth/me`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("cc:access")}` },
    });
    return {
      status: response.status,
      cacheControl: response.headers.get("cache-control"),
    };
  }, E2E_API_URL);
  expect(online.status).toBe(200);
  expect(online.cacheControl).toContain("no-store");

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Política de Privacidade" }),
  ).toBeVisible();
  await expect(
    page.getByText(/localStorage: preferências locais, tokens de sessão/),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Terminar sessão não apaga automaticamente os dados guardados no dispositivo/,
    ),
  ).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cached = await page.evaluate(async () => {
    const stores = await Promise.all(
      (await caches.keys()).map((name) => caches.open(name)),
    );
    return (await Promise.all(stores.map((store) => store.keys())))
      .flat()
      .map((req) => req.url);
  });
  expect(cached.some((url) => new URL(url).pathname === "/index.html")).toBe(
    true,
  );
  expect(
    cached.filter(
      (url) =>
        new URL(url).origin === new URL(E2E_API_URL).origin ||
        new URL(url).pathname.startsWith("/api/"),
    ),
  ).toEqual([]);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Política de Privacidade" }),
    ).toBeVisible();
    const result = await page.evaluate(async (url) => {
      try {
        await fetch(`${url}/auth/me`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("cc:access")}`,
          },
        });
        return "response";
      } catch {
        return "network_error";
      }
    }, E2E_API_URL);
    expect(result).toBe("network_error");
    // Uma navegação /api não pode receber index.html do fallback offline.
    const probe = await context.newPage();
    try {
      await expect(probe.goto("/api/e11e-offline-probe")).rejects.toThrow();
    } finally {
      await probe.close();
    }
  } finally {
    await context.setOffline(false);
  }
});
