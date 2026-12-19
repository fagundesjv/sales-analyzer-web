// Exercise the integrated build against local in-memory sessions only.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {setTimeout as delay} from "node:timers/promises";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {staffWeb, json} from "./fixtures/staff-web.mjs";

const bundle = process.argv[2];
assert.ok(bundle, "Informe a pasta do pacote integrado.");
const evidence = process.env.SA_EVIDENCE_DIR;
if (evidence) await mkdir(evidence, {recursive:true});
const browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host:"acesso-teste.localhost", admin:true});
const staff = {id:randomUUID(), name:"Equipe de teste", role:"owner"};
const ai = await staffWeb(bundle, (req, res, path, body, token) => {
  if (path === "auth/session") return json(res, 200, {token, session:{staff, secondFactor:{state:"required"}}});
  if (path === "session" && req.method === "DELETE") return json(res, 204);
  if (path === "factor") return json(res, 400, {error:{message:"Confira o código e tente novamente."}});
  return json(res, 404, {});
});

async function checkAccess(width, height, dark) {
  const ctx = await browser.newContext({viewport:{width,height}, locale:"pt-BR", reducedMotion:width === 1440 ? "no-preference" : "reduce", hasTouch:width < 500});
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  const toggle = page.getByRole("switch", {name:"Tema escuro"});
  const signature = page.getByRole("img", {name:"Sales Analyzer", exact:true});
  let mode = "dark";
  async function checkTheme() {
    assert.equal(await toggle.getAttribute("aria-checked"), String(mode === "dark"));
    assert.equal(await page.locator(".sales-surface").getAttribute("data-color-scheme"), mode);
    assert.equal(await signature.getAttribute("src"), "/assets/logo-horizontal-on-" + mode + ".svg");
    await signature.evaluate(img => img.decode());
    const background = await page.locator("main > div").first().evaluate(el => getComputedStyle(el).backgroundColor);
    assert.equal(background, mode === "dark" ? "rgb(16, 17, 16)" : "rgb(255, 255, 255)");
  }
  async function switchTheme(keyboard = false) {
    if (keyboard) await toggle.press("Space");
    else if (width < 500) await toggle.tap();
    else await toggle.click();
    mode = mode === "dark" ? "light" : "dark";
    await checkTheme();
  }
  const button = name => page.getByRole("button", {name, exact:true});
  const link = name => page.getByRole("link", {name, exact:true});
  const password = page.getByLabel("Senha", {exact:true});
  const email = page.getByLabel("E-mail", {exact:true});
  const heading = name => page.getByRole("heading", {name, level:1, exact:true}).waitFor();
  async function layout(title, shot) {
    await heading(title);
    await page.evaluate(() => document.fonts.ready);
    await checkTheme();
    const logo = await signature.boundingBox(), control = await toggle.boundingBox();
    assert.ok(logo.width >= 180 && logo.x + logo.width < control.x, "Espaço da assinatura");
    const head = await page.locator("main h1").boundingBox();
    assert.ok(logo && head, title);
    if (width > 860) assert.ok(logo.x + logo.width < width / 2 && head.x >= width / 2, title);
    else assert.ok(logo.y + logo.height < head.y && head.x < width / 2, title);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), title + " em " + width);
    if (shot) {
      for (let i = 0; i < 2; i++) {
        if (["login", "equipe", "central"].includes(shot)) {
          const primary = page.locator('main form button[data-variant="primary"]').first();
          const fill = await primary.evaluate(el => getComputedStyle(el).backgroundColor);
          assert.equal(fill, mode === "dark" ? "rgb(118, 227, 75)" : "rgb(5, 5, 5)");
        }
        if (evidence) {
          await page.mouse.move(0, 0);
          await toggle.evaluate(el => el.blur());
          await page.screenshot({path:evidence + "/" + shot + "-" + width + "-" + mode + ".png", fullPage:true, animations:"disabled"});
        }
        await switchTheme();
      }
    }
  }
  try {
    await page.goto(web.origin + "/dashboard");
    await layout("Equipe");
    await page.goto(web.origin + "/");
    await layout("Entrar no Sales Analyzer", "login");
    await switchTheme(true);
    await page.reload();
    await layout("Entrar no Sales Analyzer");
    assert.equal(await page.getByText("Toda venda começa com uma conversa.").isVisible(), width > 860);
    assert.equal(await password.getAttribute("autocomplete"), "current-password");
    await email.fill("pessoa@example.test");
    await password.fill("senha-incorreta");
    await switchTheme();
    if (!dark) await switchTheme();
    assert.equal(await email.inputValue(), "pessoa@example.test");
    assert.equal(await password.inputValue(), "senha-incorreta");
    await button("Mostrar senha").click();
    assert.equal(await password.getAttribute("type"), "text");
    await button("Mostrar senha").click();
    assert.equal(await password.getAttribute("type"), "password");
    await button("Entrar").click();
    await page.getByRole("alert").filter({hasText:/senha/i}).waitFor();
    await link("Tenho um convite").click();
    await layout("Aceitar convite", "convite");
    await page.getByRole("radio", {name:"Criar conta"}).check({force:true});
    await page.getByLabel("Criar senha", {exact:true}).waitFor();
    await link("Voltar para entrar").click();
    await link("Esqueci minha senha").click();
    await layout("Recuperar senha", "recuperar");
    await email.fill("pessoa@example.test");
    await button("Solicitar código").click();
    await layout("Crie outra senha");
    await page.locator("[autocomplete=one-time-code]").first().focus();
    await page.keyboard.type("123456");
    await page.locator("#recuperar-senha").fill("demonstracao1");
    await page.locator("#recuperar-repete").fill("demonstracao1");
    await button("Atualizar senha").click();
    await layout("Senha atualizada");
    await link("Voltar ao login").click();
    assert.equal(await email.inputValue(), "pessoa@example.test");
    await link("Criar conta").click();
    await layout("Crie sua conta", "cadastro");
    await link("Entrar").click();
    await heading("Entrar no Sales Analyzer");
    await email.fill("pessoa@example.test");
    await password.fill("demonstracao1");
    await password.press("Enter");
    await page.locator("#login-senha").waitFor({state:"detached"});

    assert.equal(await page.locator(".sales-surface").getAttribute("data-color-scheme"), mode);
    await page.goto(web.origin + "/equipe");
    await layout("Equipe", "equipe");
    assert.equal(new URL(page.url()).pathname, "/dashboard");
    assert.equal(await link("Criar conta").count(), 0);
    await button("Tenho um código").click();
    await layout("Ativar o seu acesso");
    await button("Voltar para entrar").click();
    await email.fill(staffLogins.viewer.email);
    await password.fill(staffLogins.viewer.password);
    await button("Entrar").click();
    await layout("Segundo fator");
    await button("Usar código de reserva").click();
    await page.getByLabel("Código de reserva", {exact:true}).waitFor();
    await button("Sair").click();
    await heading("Equipe");

    await page.goto(ai.origin + "/#central-ia");
    mode = "dark"; // The Central fixture has its own local origin.
    await layout("Central de IA", "central");
    if (!dark) await switchTheme();
    await email.fill("equipe@example.test");
    await password.fill("teste-local");
    await button("Entrar na Central").click();
    await layout("Confirmar segundo fator");
    await page.getByLabel("Código do autenticador ou de reserva").fill("000000");
    await button("Confirmar código").click();
    await page.getByRole("alert").filter({hasText:"Confira o código"}).waitFor();
    await button("Sair da Central").click();
    await button("Entrar na Central").waitFor();
    assert.deepEqual(errors, []);
    console.log("Acessos verificados", width, dark ? "escuro" : "claro");
  } catch (error) {
    console.error(width, error.message);
    throw error;
  } finally {
    await ctx.close();
  }
}

try {
  for (const [width, height, dark] of [[1440,900,false], [1024,768,true], [768,1024,false], [390,844,false], [360,740,true], [320,640,false]]) {
    console.log("Verificando acessos", width);
    await checkAccess(width, height, dark);
  }
} finally {
  // Chrome can exit before Playwright acknowledges close. Always release both local servers.
  await Promise.all([web.close(), ai.close(), Promise.race([browser.close(), delay(8000, undefined, {ref:false})])]);
}
