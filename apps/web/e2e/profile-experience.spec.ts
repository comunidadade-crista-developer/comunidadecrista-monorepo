import { expect, test, type Locator, type Page } from "@playwright/test";
import { createTestUser } from "./helpers";
import {
  removeProfileHistory,
  seedProfileHistory,
} from "./profile-history-fixture";
import { openProfile, signIn, signOut } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173", colorScheme: "light" });
test.describe.configure({ timeout: 120_000 });

async function noHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

async function box(locator: Locator) {
  const value = await locator.boundingBox();
  if (!value) throw new Error("Elemento sem dimensões visíveis.");
  return value;
}

async function contrast(locator: Locator) {
  return locator.evaluate((node) => {
    const style = getComputedStyle(node);
    const luminance = (color: string) => {
      const rgb = color
        .match(/[\d.]+/g)
        ?.slice(0, 3)
        .map(Number);
      if (!rgb || rgb.length !== 3) throw new Error("Cor RGB inválida");
      const linear = rgb.map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return linear.reduce(
        (sum, v, i) => sum + v * ([0.2126, 0.7152, 0.0722][i] ?? 0),
        0,
      );
    };
    const values = [luminance(style.color), luminance(style.backgroundColor)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
  });
}

test("E12.A.3a: perfil responsivo conserva a ordem e as acções da conta", async ({
  page,
  context,
}) => {
  const user = await createTestUser();
  await page.setViewportSize({ width: 1440, height: 960 });
  await signIn(page, user);
  await openProfile(page);
  const identity = page.getByTestId("profile-identity");
  const management = page.getByTestId("profile-management");
  const left = await box(identity);
  const right = await box(management);
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  expect(Math.abs(right.y - left.y)).toBeLessThanOrEqual(2);
  for (const width of [1024, 768, 393, 320]) {
    await page.setViewportSize({ width, height: 878 });
    // Medir os dois no mesmo instante: o progresso carrega depois e muda alturas.
    await expect
      .poll(async () => {
        const [first, second] = await page.evaluate(() =>
          ["profile-identity", "profile-management"].map((id) => {
            const rect = document
              .querySelector(`[data-testid="${id}"]`)!
              .getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom };
          }),
        );
        return second!.top - first!.bottom;
      })
      .toBeGreaterThanOrEqual(0);
    await noHorizontalOverflow(page);
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Alterar nome de utilizador" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Alterar palavra-passe" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("link", { name: /As minhas partilhas/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /As minhas denúncias/ }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("E12.A.3a: históricos extensos paginados, rolagem e contraste sem misturar contas", async ({
  page,
}) => {
  const owner = await createTestUser();
  const author = await createTestUser();
  try {
    await seedProfileHistory(owner.username, author.username);
    await page.setViewportSize({ width: 1440, height: 960 });
    await signIn(page, owner);
    await openProfile(page);
    await page.getByRole("link", { name: /As minhas partilhas/ }).click();
    const posts = page.getByRole("region", {
      name: "Lista das minhas partilhas",
    });
    await expect(page.getByTestId("own-posts-total")).toHaveText("100");
    await expect(posts.getByTestId("post-card")).toHaveCount(20);
    const badges = ["Publicado", "Em revisão", "Rejeitado", "Oculto"].map(
      (name) => posts.getByText(name, { exact: true }).first(),
    );
    for (const badge of badges) {
      await expect(badge).toBeVisible();
      expect(await contrast(badge)).toBeGreaterThanOrEqual(4.5);
    }
    await page.getByRole("button", { name: "Activar modo escuro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    for (const badge of badges)
      expect(await contrast(badge)).toBeGreaterThanOrEqual(4.5);
    const filter = page.getByLabel("Estado da partilha", { exact: true });
    const before = await box(filter);
    await posts.focus();
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => posts.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
    expect(Math.abs((await box(filter)).y - before.y)).toBeLessThanOrEqual(2);
    for (const count of [40, 60, 80, 100]) {
      await posts.getByRole("button", { name: "Ver mais" }).click();
      await expect(posts.getByTestId("post-card")).toHaveCount(count);
    }
    const titles = await posts
      .getByRole("heading", { level: 3 })
      .allTextContents();
    expect(new Set(titles).size).toBe(100);
    await expect(posts.getByRole("button", { name: "Ver mais" })).toHaveCount(
      0,
    );
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(posts).toHaveCSS("overflow-y", "visible");
    await noHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole("link", { name: "Voltar ao Perfil" }).click();
    await page.getByRole("link", { name: /As minhas denúncias/ }).click();
    const reports = page.getByRole("region", {
      name: "Lista das minhas denúncias",
    });
    await expect(page.getByTestId("reports-open")).toHaveText("50");
    await expect(reports.getByTestId("own-report")).toHaveCount(20);
    const reportFilter = page.getByLabel("Estado da denúncia", { exact: true });
    const reportFilterBefore = await box(reportFilter);
    await reports.focus();
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => reports.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
    expect(
      Math.abs((await box(reportFilter)).y - reportFilterBefore.y),
    ).toBeLessThanOrEqual(2);
    for (const count of [40, 50]) {
      await reports.getByRole("button", { name: "Ver mais" }).click();
      await expect(reports.getByTestId("own-report")).toHaveCount(count);
    }
    const reasons = await reports
      .getByText(/^O teu motivo: Motivo privado /)
      .allTextContents();
    expect(new Set(reasons).size).toBe(50);
    await page.setViewportSize({ width: 393, height: 878 });
    await expect(reports).toHaveCSS("overflow-y", "visible");
    await noHorizontalOverflow(page);
    await page
      .getByLabel("Estado da denúncia", { exact: true })
      .selectOption("closed");
    await expect(
      reports.getByText("Sem denúncias neste filtro."),
    ).toBeVisible();
    await signOut(page);
    await signIn(page, author);
    await openProfile(page);
    await page.getByRole("link", { name: /As minhas denúncias/ }).click();
    await expect(page.getByTestId("reports-open")).toHaveText("0");
    await expect(page.getByText("Sem denúncias neste filtro.")).toBeVisible();
    await expect(page.getByText(/^O teu motivo: Motivo privado /)).toHaveCount(
      0,
    );
  } finally {
    await removeProfileHistory(owner.username, author.username);
  }
});
