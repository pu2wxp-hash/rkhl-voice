/**
 * Capturas das telas da marca do RKHL Voice (especificação V1, D2 passo 8 e D3): login, lateral,
 * suspensão, convite e compartilhamento, cada uma em tema claro e escuro, em 1440 px e 390 px,
 * mais a aba do navegador (document.title, o ícone respondendo 200 como image/svg+xml e o ícone
 * renderizado a 16 e 32 px).
 *
 * Este arquivo mora em rkhl/capturas/ e o rkhl-release.yml o copia para apps/panel/test/e2e/ SÓ
 * NO RUNNER, sem commit, depois de aplicar a marca: os imports são relativos a esse destino. Ele
 * roda com `pnpm test:e2e -g rkhl-capturas`, contra a instalação que o próprio job subiu — nunca
 * contra uma instalação em uso: ele cria convites e uma organização suspensa de exemplo.
 *
 * A régua das capturas é o molde aprovado (cérebro, 01 Projetos/RKHL Voice/Arquivos/
 * V1-molde-aprovado/), comparado captura por captura.
 */
import fs from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { fill } from "../../src/i18n/locales";
import common from "../../src/i18n/pt-BR/common";
import installation from "../../src/i18n/pt-BR/installation";
import invite from "../../src/i18n/pt-BR/invite";
import login from "../../src/i18n/pt-BR/login";
import share from "../../src/i18n/pt-BR/share";
import team from "../../src/i18n/pt-BR/team";
import { signIn, unique } from "./session";

// As telas dependem de estado criado em ordem (convite, organização suspensa): em série, e uma
// falha para as seguintes, que capturariam a tela errada.
test.describe.configure({ mode: "serial" });

const MARCA = "RKHL Voice";
const org = installation.organizations;

const COMBOS = [
  { tema: "claro", colorScheme: "light", largura: 1440, altura: 900 },
  { tema: "escuro", colorScheme: "dark", largura: 1440, altura: 900 },
  { tema: "claro", colorScheme: "light", largura: 390, altura: 844 },
  { tema: "escuro", colorScheme: "dark", largura: 390, altura: 844 },
] as const;

function baseURL(): string {
  const url = process.env.DESKVOICE_E2E_URL;
  if (!url) throw new Error("Set DESKVOICE_E2E_URL to the panel under test (the same one the e2e config uses)");
  return url;
}

const pathOf = (link: string): string => new URL(link).pathname;

/** Uma captura por combinação de tema e largura, cada uma num contexto novo e limpo. */
async function capturar(browser: Browser, tela: string, agir: (page: Page) => Promise<void>): Promise<void> {
  for (const combo of COMBOS) {
    const context = await browser.newContext({
      baseURL: baseURL(),
      locale: "pt-BR",
      colorScheme: combo.colorScheme,
      viewport: { width: combo.largura, height: combo.altura },
    });
    const page = await context.newPage();
    await agir(page);
    await page.screenshot({ path: test.info().outputPath(`${tela}-${combo.tema}-${combo.largura}.png`), fullPage: true });
    await context.close();
  }
}

test("rkhl-capturas: login, claro e escuro, 1440 e 390", async ({ browser }) => {
  await capturar(browser, "login", async (page) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1, name: login.title })).toBeVisible();
  });
});

test("rkhl-capturas: lateral do painel, claro e escuro, 1440 e 390", async ({ browser }) => {
  await capturar(browser, "lateral", async (page) => {
    await signIn(page);
    await page.goto("/calls");
    await expect(page.getByRole("navigation", { name: common.shell.mainNav }).first()).toBeVisible();
  });
});

test("rkhl-capturas: convite, claro e escuro, 1440 e 390", async ({ browser }) => {
  // O convite pendente nasce uma vez, pelo mesmo fluxo de team-invite.spec.ts; abrir o link não o
  // consome, então as quatro capturas usam o mesmo.
  const context = await browser.newContext({ baseURL: baseURL(), locale: "pt-BR" });
  const page = await context.newPage();
  const id = unique();
  await signIn(page);
  await page.goto("/team");
  await page.getByRole("button", { name: team.invite, exact: true }).click();
  await page.getByLabel(team.email, { exact: true }).fill(`captura-${id}@example.test`);
  await page.getByLabel(team.name, { exact: true }).fill(`Captura da marca ${id}`);
  await page.getByRole("button", { name: team.createInvite, exact: true }).click();
  await expect(page.getByRole("heading", { name: fill(team.linkTitle, { name: `Captura da marca ${id}` }) })).toBeVisible();
  const link = await page.getByLabel(team.linkLabel).inputValue();
  await context.close();

  await capturar(browser, "convite", async (captura) => {
    await captura.goto(pathOf(link));
    await expect(captura.getByRole("button", { name: invite.submit, exact: true })).toBeVisible();
  });
});

test("rkhl-capturas: suspensão, claro e escuro, 1440 e 390", async ({ browser }) => {
  // O mesmo fluxo de varias-organizacoes-suspensa.spec.ts: uma organização de exemplo, uma dona
  // só dela, a suspensão com motivo; a dona vê a tela de suspensa.
  const context = await browser.newContext({ baseURL: baseURL(), locale: "pt-BR" });
  const page = await context.newPage();
  const id = unique();
  const client = `Cliente da captura ${id}`;
  const email = `captura-suspensa-${id}@example.test`;
  const password = `senha de captura ${id}`;
  const reason = `Organização de exemplo da captura da marca ${id}`;

  await signIn(page);
  await page.goto("/installation");
  const createForm = page.locator("form").filter({ has: page.getByRole("button", { name: org.create, exact: true }) });
  await createForm.getByLabel(org.nameLabel, { exact: true }).fill(client);
  await createForm.getByRole("button", { name: org.create, exact: true }).click();
  const confirm = page.getByRole("button", { name: org.confirm, exact: true });
  const created = page.getByText(fill(org.createdTitle, { name: client }), { exact: true });
  await expect(confirm.or(created)).toBeVisible();
  if (await confirm.isVisible()) await confirm.click();
  await expect(created).toBeVisible();

  const inviteForm = page.locator("form").filter({ has: page.getByRole("button", { name: org.inviteSend, exact: true }) });
  await inviteForm.getByLabel(org.inviteName, { exact: true }).fill("Dona do cliente");
  await inviteForm.getByLabel(org.inviteEmail, { exact: true }).fill(email);
  await inviteForm.getByRole("button", { name: org.inviteSend, exact: true }).click();
  const link = await page.getByLabel(org.linkLabel).inputValue();
  await page.context().clearCookies();

  await page.goto(pathOf(link));
  await page.getByRole("textbox", { name: `${invite.password} ${invite.passwordHint}`, exact: true }).fill(password);
  await page.getByLabel(invite.repeat, { exact: true }).fill(password);
  await page.getByRole("button", { name: invite.submit, exact: true }).click();
  await expect(page).toHaveURL(/\/calls$/);
  await page.context().clearCookies();

  await signIn(page);
  await page.goto("/installation");
  const row = page.getByRole("listitem").filter({ has: page.getByText(client, { exact: true }) });
  await row.getByRole("button", { name: org.suspend, exact: true }).click();
  await expect(page.getByText(fill(org.suspendTitle, { name: client }), { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: `${org.reasonLabel} ${org.reasonHint}`, exact: true }).fill(reason);
  await page.getByRole("button", { name: fill(org.suspendYes, { name: client }), exact: true }).click();
  await expect(page.getByText(fill(org.suspendedDone, { name: client, n: 0 }), { exact: true })).toBeVisible();
  await context.close();

  await capturar(browser, "suspensao", async (captura) => {
    const response = await captura.request.post("/api/v1/auth/login", { data: { email, password } });
    expect(response.status(), "the suspended example owner could not sign in").toBe(200);
    await captura.goto("/calls");
    await expect(captura.getByRole("heading", { level: 1, name: common.suspended.title })).toBeVisible();
  });
});

test("rkhl-capturas: compartilhamento sem link válido, claro e escuro, 1440 e 390", async ({ browser }) => {
  await capturar(browser, "compartilhamento", async (page) => {
    await page.goto(`/s/link-que-nao-existe-${unique()}`);
    await expect(page.getByRole("heading", { level: 1, name: share.page.goneTitle })).toBeVisible();
  });
});

test("rkhl-capturas: a aba do navegador (título e ícone)", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveTitle(MARCA);
  const href = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(href, "the page has no <link rel=icon>").toBeTruthy();
  const absolute = new URL(href ?? "", baseURL()).toString();
  const icon = await page.request.get(absolute);
  expect(icon.status(), `GET ${absolute}`).toBe(200);
  expect(icon.headers()["content-type"], `content-type of ${absolute}`).toContain("image/svg+xml");
  fs.writeFileSync(
    test.info().outputPath("aba.txt"),
    [`document.title: ${await page.title()}`, `link rel=icon href: ${href}`, `GET ${absolute}: ${icon.status()} ${icon.headers()["content-type"]}`, ""].join("\n"),
  );
  // O ícone a 16 e 32 px, como na aba do molde.
  await page.setContent(
    `<main style="display:flex;align-items:flex-end;gap:24px;padding:16px;background:#ffffff"><img src="${absolute}" width="16" height="16" alt="16 px"><img src="${absolute}" width="32" height="32" alt="32 px"></main>`,
    { waitUntil: "networkidle" },
  );
  await page.screenshot({ path: test.info().outputPath("icone-16-32.png") });
});
