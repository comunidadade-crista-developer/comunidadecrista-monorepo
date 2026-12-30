import { expect, test, type Page } from "@playwright/test";
import { createTestUser } from "./helpers";
import { signIn, signOut } from "./session-helpers";

test.use({ baseURL: "http://localhost:4173", colorScheme: "light" });

async function login(page: Page) {
  const user = await createTestUser();
  await page.goto("/login");
  await page.getByLabel("Nome de utilizador").fill(user.username);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/home$/, { timeout: 20_000 });
  return user;
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

async function expectSidebarAlignment(page: Page) {
  await expect
    .poll(() =>
      page.locator("#main-content").evaluate((main) => {
        const sidebar =
          document.getElementById("desktop-navigation")?.parentElement;
        if (!sidebar) return Infinity;
        return Math.abs(
          main.getBoundingClientRect().left -
            sidebar.getBoundingClientRect().right,
        );
      }),
    )
    .toBeLessThanOrEqual(1);
}

const author = "Por Gekko Dreamers (abre numa nova aba)";

async function expectAuthorCredit(page: Page) {
  const link = page.getByRole("link", { name: author, exact: true });
  await expect(link).toHaveAttribute("href", "https://example.com/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
}

test("E12.A.2a: menu desktop alinhado, logótipo único e Home responsiva", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  const desktop = page.locator("#desktop-navigation");
  await expect(desktop).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Navegação principal" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Comunidade Cristã", exact: true }),
  ).toHaveCount(1);
  await expect(page.locator('img[src="/favicon.png"]')).toHaveCount(1);
  const collapse = page.getByRole("button", { name: "Colapsar menu lateral" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await expect(
    desktop.getByText("Ensinamentos", { exact: true }),
  ).toBeVisible();
  await expectSidebarAlignment(page);
  await collapse.click();
  await expect(
    page.getByRole("button", { name: "Expandir menu lateral" }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(
    desktop.getByRole("link", { name: "Ensinamentos", exact: true }),
  ).toBeVisible();
  await expect(desktop.getByText("Ensinamentos", { exact: true })).toHaveCount(
    0,
  );
  await expectSidebarAlignment(page);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Expandir menu lateral" }),
  ).toBeVisible();
  await expectSidebarAlignment(page);
  await page.getByRole("button", { name: "Expandir menu lateral" }).click();
  await expectSidebarAlignment(page);
  const video = page.getByRole("link", { name: /ver no YouTube/ });
  const teaching = page.getByRole("heading", {
    name: "Ensinamentos de Cristo",
  });
  await expect(video).toBeVisible();
  await expect(teaching).toBeVisible();
  await expect
    .poll(
      async () =>
        (await teaching.boundingBox())!.x -
        (await video.boundingBox())!.x -
        (await video.boundingBox())!.width,
    )
    .toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);

  for (const width of [768, 393, 320]) {
    await page.setViewportSize({ width, height: 878 });
    await expect(desktop).toBeHidden();
    const mobile = page.getByRole("navigation", {
      name: "Navegação principal",
    });
    await expect(mobile).toBeVisible();
    await expect(mobile.getByRole("link")).toHaveCount(5);
    await expect
      .poll(
        async () =>
          (await teaching.boundingBox())!.y -
          (await video.boundingBox())!.y -
          (await video.boundingBox())!.height,
      )
      .toBeGreaterThan(0);
    await expectNoHorizontalOverflow(page);
  }
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Perfil" })
    .click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await expectAuthorCredit(page);
});

test("E12.A.2a: reprodução com contraste nos dois temas e acesso offline à Home", async ({
  page,
  context,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await login(page);
  const video = page.getByRole("link", { name: /ver no YouTube/ });
  await expect(video).toHaveAttribute(
    "href",
    "https://www.youtube.com/watch?v=9-O5sx1YWTM",
  );
  await expect(video).toHaveAttribute("rel", "noopener noreferrer");
  const play = video.locator("svg");
  await expect(play).toHaveCSS("color", "rgb(28, 25, 23)");
  await expect(play.locator("..")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Activar modo escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(play).toHaveCSS("color", "rgb(28, 25, 23)");
  await expect(play.locator("..")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect
    .poll(() =>
      video
        .locator("img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const remoteThumbnails: string[] = [];
  context.on("request", (request) => {
    if (request.url().startsWith("https://img.youtube.com/"))
      remoteThumbnails.push(request.url());
  });
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Ensinamentos de Cristo" }),
    ).toBeVisible();
    await expect(
      page.getByText("Ver no YouTube · Requer ligação à Internet"),
    ).toBeVisible();
    await expect(play).toHaveCSS("color", "rgb(28, 25, 23)");
    expect(remoteThumbnails).toEqual([]);
    expect(pageErrors).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test("E12.A.2a: Suporte e Contribuir em dois formatos, FAQ e ligações oficiais", async ({
  page,
  context,
}) => {
  const externalRequests: string[] = [];
  context.on("request", (request) => {
    if (
      /^https:\/\/(?:www\.)?(?:facebook\.com|youtube\.com|github\.com|example\.com)(?:\/|$)/.test(
        request.url(),
      )
    ) {
      externalRequests.push(request.url());
    }
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/support");
  const contact = page.getByRole("heading", { name: "Fala connosco" });
  const faq = page.getByRole("heading", { name: "Perguntas frequentes" });
  await expect(contact).toBeVisible();
  await expect(faq).toBeVisible();
  await expect
    .poll(
      async () =>
        (await faq.boundingBox())!.x - (await contact.boundingBox())!.x,
    )
    .toBeGreaterThan(200);
  const skip = page.getByRole("link", { name: "Saltar para o conteúdo" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  const recovery = page
    .locator("details")
    .filter({ hasText: "Como recupero a minha conta?" });
  await recovery.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(
    recovery.getByText(/Algumas contas antigas ainda necessitam do nome/),
  ).toBeVisible();
  await expectAuthorCredit(page);
  await page.getByRole("link", { name: /Ajuda a contribuir/ }).click();
  await expect(page).toHaveURL(/\/contribute$/);
  const source = page.getByRole("heading", { name: "Código aberto" });
  const alternatives = page.getByRole("heading", {
    name: "Outras formas de contribuir",
  });
  await expect(source).toBeVisible();
  await expect(alternatives).toBeVisible();
  await expect
    .poll(
      async () =>
        (await alternatives.boundingBox())!.x - (await source.boundingBox())!.x,
    )
    .toBeGreaterThan(200);
  await page.setViewportSize({ width: 393, height: 878 });
  await expect
    .poll(
      async () =>
        (await alternatives.boundingBox())!.y - (await source.boundingBox())!.y,
    )
    .toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  try {
    await page.reload();
    const social = page.getByRole("navigation", {
      name: "Redes sociais do projecto",
    });
    for (const [name, href] of [
      [
        "GitHub",
        "https://github.com/comunidadade-crista-developer/comunidadecrista-monorepo",
      ],
      ["Facebook", "https://www.facebook.com/"],
      ["YouTube", "https://www.youtube.com/"],
    ]) {
      const link = social.getByRole("link", {
        name: `${name} (abre num novo separador)`,
      });

      if (href === undefined) {
        throw new Error("URL esperada não configurada no teste E2E.");
      }

      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    const nontechnical = page.locator("details").filter({
      has: page.locator("summary", { hasText: "Contribuição não técnica" }),
    });
    await nontechnical.locator("summary").click();
    await expect(
      nontechnical.getByRole("link", {
        name: /Acompanha o projecto no Facebook/,
      }),
    ).toHaveAttribute("href", "https://www.facebook.com/");
    await expectAuthorCredit(page);
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.setOffline(false);
  }
  await page.goto("/terms");
  await expectAuthorCredit(page);
  await page.goto("/login");
  await expectAuthorCredit(page);
  expect(externalRequests).toEqual([]);
});

test("E12.A.2a: recuperar apenas o nome mantém a acção de reset secundária", async ({
  page,
}) => {
  const user = await createTestUser();
  await page.goto("/recover");
  await page
    .getByRole("button", { name: "Esqueceste-te do nome de utilizador?" })
    .click();
  await page
    .getByLabel("Código de recuperação", { exact: true })
    .fill(user.recoveryCode);
  await page
    .getByRole("button", { name: "Recuperar nome de utilizador" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Encontrámos a tua conta" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.getByRole("link", { name: "Iniciar sessão" })).toHaveCSS(
    "background-color",
    "rgb(139, 90, 43)",
  );
  await expect(
    page.getByRole("button", { name: "Redefinir palavra-passe" }),
  ).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("E12.B.3: orientação inicial clara, dispensável e isolada por conta", async ({
  page,
}) => {
  const firstUser = await createTestUser();
  await signIn(page, firstUser);
  const firstUserId = await page.evaluate(() => {
    const cached = localStorage.getItem("cc:user");
    return cached ? (JSON.parse(cached) as { id: string }).id : "";
  });
  expect(firstUserId).not.toBe("");

  const guide = page.getByRole("region", {
    name: "Um ponto de partida simples",
  });
  await expect(guide).toBeVisible();
  await expect(guide.getByRole("link", { name: /1\. Estuda/ })).toHaveAttribute(
    "href",
    "/gospel",
  );
  await expect(
    guide.getByRole("link", { name: /2\. Partilha/ }),
  ).toHaveAttribute("href", "/explore");
  await expect(
    guide.getByRole("link", { name: /3\. Conhece o teu perfil/ }),
  ).toHaveAttribute("href", "/profile");

  await guide
    .getByRole("button", { name: "Dispensar orientação inicial" })
    .click();
  await expect(guide).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        (id) => localStorage.getItem(`cc:gettingStartedDismissed:${id}`),
        firstUserId,
      ),
    )
    .toBe("1");

  await page.reload();
  await expect(guide).toHaveCount(0);

  await signOut(page);
  const secondUser = await createTestUser();
  await signIn(page, secondUser);
  await expect(
    page.getByRole("region", { name: "Um ponto de partida simples" }),
  ).toBeVisible();
});

test("E12.B.4: início sugere retomar o primeiro ensinamento ainda por ler", async ({
  page,
}) => {
  await login(page);
  const resume = page.getByRole("link", {
    name: "Continuar a estudar",
  });
  await expect(resume).toBeVisible({ timeout: 20_000 });
  await expect(resume).toHaveAttribute("href", /^\/gospel\/.+/);
  await resume.click();
  await expect(page).toHaveURL(/\/gospel\/[^/]+$/);
  await expect(
    page.getByRole("heading", { name: "O teu progresso" }),
  ).toBeVisible();
});
