import { expect, type Page, test } from "@playwright/test";

// Same servers as auth.spec.ts: web on 3100, API on 3433 (ruby_test).
const SESSION_COOKIE = "better-auth.session_token";
const PASSWORD = "senha-segura-123";

async function signUp(page: Page, prefix: string) {
  const email = `${prefix}+${Date.now()}@ruby.dev`;
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("Zé");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  return email;
}

async function createBusiness(page: Page, name: string) {
  await page.goto("/onboarding");
  await page.getByLabel("Nome do negócio").fill(name);
  await expect(page.getByLabel("Fuso horário")).toHaveValue(
    "America/Sao_Paulo",
  );
  await page.getByRole("button", { name: "Criar negócio" }).click();
  await expect(page).toHaveURL(/\/configuracoes\/horarios$/);
}

async function dropSessionCookie(page: Page) {
  await page.context().clearCookies({ name: SESSION_COOKIE });
}

test("sem sessão, o painel e o onboarding mandam para o login", async ({
  page,
}) => {
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar\?next=%2Finicio$/);
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fonboarding$/);
});

test("usuário sem negócio que abre o painel vai para o onboarding", async ({
  page,
}) => {
  await signUp(page, "sem-negocio");
  const res = await page.goto("/inicio");
  expect(res?.status()).toBeLessThan(500);
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Vamos configurar seu negócio",
    }),
  ).toBeVisible();
});

test("criar negócio leva ao painel com o nome dele", async ({ page }) => {
  await signUp(page, "negocio");
  await createBusiness(page, "Barbearia do Zé");
  await expect(
    page.getByRole("complementary").getByText("Barbearia do Zé"),
  ).toBeVisible();

  await page.goto("/inicio");
  const setup = page.getByRole("region", { name: "Complete a configuração" });
  await expect(setup).toBeVisible();
  await expect(setup.getByText("Negócio (concluído)")).toBeVisible();
  await expect(setup.getByText("Horários (pendente)")).toBeVisible();
  await expect(setup.getByText("Serviços (pendente)")).toBeVisible();
  for (const soon of ["WhatsApp", "Google"]) {
    await expect(
      setup.getByRole("listitem").filter({ hasText: soon }),
    ).toContainText("em breve");
  }
});

test("sessão perdida volta ao login e depois à página de origem", async ({
  page,
}) => {
  const email = await signUp(page, "sessao");
  await createBusiness(page, "Clínica Sorriso");

  await dropSessionCookie(page);
  await page.goto("/configuracoes/servicos");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fconfiguracoes%2Fservicos$/);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/configuracoes\/servicos$/);
  await expect(
    page.getByRole("complementary").getByText("Clínica Sorriso"),
  ).toBeVisible();
});

test("sessão expirada (cookie inválido) também volta ao login", async ({
  page,
}) => {
  await signUp(page, "expirada");
  await createBusiness(page, "Café da Praça");

  await dropSessionCookie(page);
  await page.context().addCookies([
    {
      name: SESSION_COOKIE,
      value: "sessao-que-nao-existe.assinatura",
      url: "http://localhost:3100",
    },
  ]);
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar\?next=%2Finicio$/);
});

test("sair encerra a sessão", async ({ page }) => {
  await signUp(page, "sair");
  await createBusiness(page, "Lanchonete Boa");
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Sair" })
    .click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar\?next=%2Finicio$/);
});
