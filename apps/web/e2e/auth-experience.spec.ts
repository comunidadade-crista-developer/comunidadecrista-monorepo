import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const intro = "**/intro.mp4";
const video = readFileSync(
  new URL("./fixtures/intro-test.webm", import.meta.url),
);

test.use({ serviceWorkers: "block", reducedMotion: "no-preference" });

test("E12.A.1a: splash não descarrega vídeo sem escolha e permite saltar", async ({
  page,
  context,
}) => {
  let heads = 0;
  let gets = 0;
  await page.route(intro, async (route) => {
    if (route.request().method() === "HEAD") {
      heads++;
      await route.fulfill({ status: 200, contentType: "video/mp4" });
    } else {
      gets++;
      await route.abort();
    }
  });
  await page.goto("/");
  await expect(page).toHaveURL(/\/intro$/);
  await expect(
    page.getByRole("button", { name: "Ver apresentação" }),
  ).toBeVisible();
  expect(heads).toBe(1);
  expect(gets).toBe(0);
  await expect(page.locator("video")).not.toHaveAttribute("src", /.+/);
  await context.setOffline(true);
  try {
    await expect(
      page.getByRole("button", { name: "Ver apresentação" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Saltar introdução" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Saltar introdução" }).click();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await context.setOffline(false);
  }
  expect(await page.evaluate(() => localStorage.getItem("cc:introSeen"))).toBe(
    "1",
  );
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  expect(heads).toBe(1);
  expect(gets).toBe(0);
});

test("E12.A.1a: clique reproduz vídeo real e fim permite entrar", async ({
  page,
}) => {
  let gets = 0;
  await page.route(intro, async (route) => {
    gets++;
    await route.fulfill({
      status: 200,
      contentType: "video/webm",
      body: video,
    });
  });
  await page.goto("/intro");
  await expect(
    page.getByRole("button", { name: "Ver apresentação" }),
  ).toBeVisible();
  expect(gets).toBe(0);
  await page.locator("video").evaluate((element) => {
    const media = element as HTMLVideoElement;
    media.addEventListener("timeupdate", () => {
      if (media.currentTime > 0)
        document.documentElement.dataset.e12IntroProgress = "1";
    });
  });
  await page.getByRole("button", { name: "Ver apresentação" }).click();
  await expect.poll(() => gets).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
  await expect(page.locator("html")).toHaveAttribute(
    "data-e12-intro-progress",
    "1",
  );
});

test("E12.A.1a: erro de vídeo não bloqueia acesso", async ({ page }) => {
  await page.route(intro, (route) => route.abort("failed"));
  await page.goto("/intro");
  await page.getByRole("button", { name: "Ver apresentação" }).click();
  await expect(
    page.getByText("Não foi possível reproduzir o vídeo.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("E12.A.1a: vídeo sem progresso deixa saída disponível", async ({
  page,
}) => {
  let requested = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(intro, async (route) => {
    requested = true;
    await gate;
    await route.abort().catch(() => {});
  });
  try {
    await page.goto("/intro");
    await page.getByRole("button", { name: "Ver apresentação" }).click();
    await expect.poll(() => requested).toBe(true);
    await expect(
      page.getByRole("button", { name: "Saltar introdução" }),
    ).toBeEnabled();
    await expect(
      page.getByText("Não foi possível reproduzir o vídeo.", { exact: false }),
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    release();
  }
});

test("E12.A.1a: verificação HEAD lenta não bloqueia a entrada", async ({
  page,
}) => {
  let requested = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(intro, async (route) => {
    requested = true;
    await gate;
    await route.abort().catch(() => {});
  });
  try {
    await page.goto("/");
    await expect.poll(() => requested).toBe(true);
    await expect(page).toHaveURL(/\/login$/, { timeout: 8_000 });
  } finally {
    release();
  }
});

test("E12.A.1a: fallback HTML não é confundido com vídeo", async ({ page }) => {
  await page.route(intro, (route) =>
    route.fulfill({ status: 200, contentType: "text/html" }),
  );
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("E12.A.1a: movimento reduzido não procura vídeo automaticamente", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let requests = 0;
  await page.route(intro, async (route) => {
    requests++;
    await route.abort();
  });
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  expect(requests).toBe(0);
});

test("E12.A.1a: login móvel comunica offline e preserva valores, foco e controlo de palavra-passe", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/login");
  const username = page.getByLabel("Nome de utilizador");
  const password = page.getByLabel("Palavra-passe", { exact: true });
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(username).toBeFocused();
  await expect(username).toHaveAttribute("aria-invalid", "true");
  await username.fill("utilizador-teste");
  await password.fill("exemplo-sem-credenciais-reais");
  const show = page.getByRole("button", { name: "Mostrar palavra-passe" });
  const size = await show.boundingBox();
  expect(size?.width).toBeGreaterThanOrEqual(44);
  expect(size?.height).toBeGreaterThanOrEqual(44);
  await show.focus();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar palavra-passe" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await context.setOffline(true);
  try {
    await expect(
      page.getByText("Estás sem ligação à Internet.", { exact: false }),
    ).toBeVisible();
    await expect(username).toHaveValue("utilizador-teste");
    await expect(password).toHaveValue("exemplo-sem-credenciais-reais");
    expect(
      await page.evaluate(() =>
        Object.values(localStorage).some((v) =>
          v.includes("exemplo-sem-credenciais-reais"),
        ),
      ),
    ).toBe(false);
  } finally {
    await context.setOffline(false);
  }
  await expect(
    page.getByText("Estás sem ligação à Internet.", { exact: false }),
  ).toHaveCount(0);
  await expect(username).toHaveValue("utilizador-teste");
  await expect(password).toHaveValue("exemplo-sem-credenciais-reais");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
