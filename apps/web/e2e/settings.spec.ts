import { expect, type Page, test } from "@playwright/test";

// Same servers as auth.spec.ts: web on 3100, API on 3433 (ruby_test).
const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];

async function ownerWithBusiness(page: Page, prefix: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("Dona");
  await page.getByLabel("E-mail").fill(`${prefix}+${Date.now()}@ruby.dev`);
  await page.getByLabel("Senha", { exact: true }).fill("senha-segura-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Nome do negócio").fill("Studio Ana");
  await page.getByRole("button", { name: "Criar negócio" }).click();
  await expect(page).toHaveURL(/\/configuracoes\/horarios$/);
}

function day(page: Page, name: string) {
  return page.getByRole("group", { name });
}

async function setDay(
  page: Page,
  name: string,
  intervals: [open: string, close: string][],
) {
  const row = day(page, name);
  await row.getByRole("checkbox", { name: `Aberto ${name}` }).check();
  // Opening a day starts it with one interval; add the rest.
  for (let i = 1; i < intervals.length; i++) {
    await row.getByRole("button", { name: "Adicionar intervalo" }).click();
  }
  for (const [i, [open, close]] of intervals.entries()) {
    await row.getByLabel(`Abre, intervalo ${i + 1}`).fill(open);
    await row.getByLabel(`Fecha, intervalo ${i + 1}`).fill(close);
  }
}

test("horários: salvar semana com almoço, persistir e rejeitar fechamento antes da abertura", async ({
  page,
}) => {
  await ownerWithBusiness(page, "horarios");

  for (const name of WEEKDAYS) {
    await setDay(page, name, [
      ["09:00", "12:00"],
      ["13:00", "18:00"],
    ]);
  }
  await page.getByRole("button", { name: "Salvar horários" }).click();
  await expect(page.getByRole("status")).toHaveText("Horários salvos.");

  await page.reload();
  for (const name of WEEKDAYS) {
    const row = day(page, name);
    await expect(
      row.getByRole("checkbox", { name: `Aberto ${name}` }),
    ).toBeChecked();
    await expect(row.getByLabel("Abre, intervalo 1")).toHaveValue("09:00");
    await expect(row.getByLabel("Fecha, intervalo 1")).toHaveValue("12:00");
    await expect(row.getByLabel("Abre, intervalo 2")).toHaveValue("13:00");
    await expect(row.getByLabel("Fecha, intervalo 2")).toHaveValue("18:00");
  }
  await expect(
    day(page, "Sábado").getByRole("checkbox", { name: "Aberto Sábado" }),
  ).not.toBeChecked();

  await setDay(page, "Sábado", [["18:00", "09:00"]]);
  await page.getByRole("button", { name: "Salvar horários" }).click();
  await expect(
    day(page, "Sábado").getByText(
      "O horário de fechamento deve ser depois da abertura",
    ),
  ).toBeVisible();
  // Nothing was saved: Saturday is still closed after a reload.
  await page.reload();
  await expect(
    day(page, "Sábado").getByRole("checkbox", { name: "Aberto Sábado" }),
  ).not.toBeChecked();
});

test("serviços: criar, editar e remover; checklist do Início conclui", async ({
  page,
}) => {
  await ownerWithBusiness(page, "servicos");
  await setDay(page, "Segunda", [["09:00", "18:00"]]);
  await page.getByRole("button", { name: "Salvar horários" }).click();
  await expect(page.getByRole("status")).toHaveText("Horários salvos.");

  await page.goto("/configuracoes/servicos");
  const list = page.getByRole("list", { name: "Serviços cadastrados" });

  await page.getByLabel("Nome do serviço").fill("Corte");
  await page.getByLabel("Duração (min)").fill("30");
  await page.getByLabel("Preço (R$)").fill("40,00");
  await page.getByRole("radio", { name: "Presencial" }).check();
  await page.getByRole("button", { name: "Adicionar serviço" }).click();
  const corte = list.getByRole("listitem").filter({ hasText: "Corte" });
  await expect(corte).toContainText("30 min · R$ 40,00");

  await corte.getByRole("button", { name: "Editar Corte" }).click();
  await page.getByLabel("Nome do serviço").fill("Corte e barba");
  await page.getByLabel("Duração (min)").fill("45");
  await page.getByRole("button", { name: "Salvar serviço" }).click();
  const edited = list
    .getByRole("listitem")
    .filter({ hasText: "Corte e barba" });
  await expect(edited).toContainText("45 min · R$ 40,00");

  await page.reload();
  await expect(edited).toContainText("45 min · R$ 40,00");

  await page.goto("/inicio");
  const setup = page.getByRole("region", { name: "Complete a configuração" });
  await expect(setup.getByText("Horários (concluído)")).toBeVisible();
  await expect(setup.getByText("Serviços (concluído)")).toBeVisible();

  await page.goto("/configuracoes/servicos");
  await edited.getByRole("button", { name: "Remover Corte e barba" }).click();
  await edited.getByRole("button", { name: "Sim, remover" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByText("Nenhum serviço cadastrado ainda."),
  ).toBeVisible();
});

test("serviços: validação em pt-BR no formulário", async ({ page }) => {
  await ownerWithBusiness(page, "servicos-erro");
  await page.goto("/configuracoes/servicos");
  await page.getByLabel("Nome do serviço").fill("C");
  await page.getByLabel("Duração (min)").fill("2");
  await page.getByLabel("Preço (R$)").fill("quarenta");
  await page.getByRole("button", { name: "Adicionar serviço" }).click();
  await expect(
    page.getByText("Digite o nome do serviço, com 2 a 80 caracteres."),
  ).toBeVisible();
  await expect(
    page.getByText("A duração deve ser de 5 a 480 minutos."),
  ).toBeVisible();
  await expect(
    page.getByText("Digite um preço válido, como 40,00."),
  ).toBeVisible();
});
