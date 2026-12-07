import { expect, type Page, test } from "@playwright/test";

// Same servers as auth.spec.ts: web on 3100, API on 3433 (ruby_test).
const PASSWORD = "senha-segura-123";

async function signUp(page: Page) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("Zé");
  await page.getByLabel("E-mail").fill(`landing+${Date.now()}@ruby.dev`);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
}

test("visitante sem sessão vê a landing no /", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Criar conta grátis" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/cadastro$/);
});

test("dono com sessão que abre / vai para /inicio", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  // /inicio sends an owner without a business on to /onboarding.
  await expect(page).toHaveURL(/\/(inicio|onboarding)$/);
});

test("painel sem sessão continua indo para o login", async ({ page }) => {
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar\?next=%2Finicio$/);
});

test("funcionalidade não entregue aparece como Em breve", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Agenda pelo WhatsApp" }),
  });
  await expect(card.getByText("Em breve")).toBeVisible();
  const available = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Horários e serviços" }),
  });
  await expect(available.getByText("Disponível")).toBeVisible();
});

test("planos mostram os preços de PLANS", async ({ page }) => {
  await page.goto("/");
  const pricing = page.locator("#planos");
  await expect(pricing.getByText("R$ 0", { exact: false })).toBeVisible();
  await expect(pricing.getByText("R$ 90", { exact: false })).toBeVisible();
  await expect(pricing.getByText("R$ 300", { exact: false })).toBeVisible();
});

test("escolher um segmento troca a conversa de exemplo", async ({ page }) => {
  await page.goto("/");
  const audience = page.locator("#para-quem");
  await audience.getByRole("button", { name: "Clínica" }).click();
  await expect(
    audience.getByRole("button", { name: "Clínica" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    audience.getByText("Clínica Bem Viver", { exact: true }),
  ).toBeVisible();
});

test("robots.txt bloqueia o painel", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.ok()).toBe(true);
  const body = await res.text();
  expect(body).toContain("Disallow: /inicio");
  expect(body).toContain("Sitemap:");
});

test("imagem de compartilhamento é pública", async ({ request }) => {
  const res = await request.get("/opengraph-image", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("barra do celular leva às seções e ao cadastro", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Navegação rápida" });
  await expect(bar).toBeVisible();
  await bar.getByRole("link", { name: "Planos" }).click();
  await expect(page).toHaveURL(/#planos$/);
  await expect(bar.getByRole("link", { name: "Planos" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await bar.getByRole("link", { name: "Criar conta grátis" }).click();
  await expect(page).toHaveURL(/\/cadastro$/);
});

test("barra do celular some no desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Navegação rápida" }),
  ).toBeHidden();
});
