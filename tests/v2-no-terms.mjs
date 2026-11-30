// Lançamento sem termos e sem aceite: com a chave de termos desligada (a API não manda `termsVersion`), o cadastro dos três visuais não tem a frase de aceite, a caixa, nem os links de termos e privacidade,
// não deixa buraco no desenho, não manda `termsVersion` ao criar a conta e nada na tela diz que a pessoa aceitou algo. Com a chave ligada, o aceite segue como era (coberto por v2-onboarding e v2-terms).
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const link = look => "/criar-conta" + (look === "padrao" ? "" : "/" + look);
const words = {padrao:{email:"Enviar código", account:"Criar conta"}, conversa:{email:"Enviar", account:"Enviar"}, frase:{email:"Enviar código", account:"Criar conta"}};
const said = /aceit|termos|privacidade|política de/i;
async function open(web, width) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 900}, locale:"pt-BR", reducedMotion:"reduce"}), page = await ctx.newPage(), errors = [], bodies = [];
  page.setDefaultTimeout(15000);page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {if (request.method() === "POST" && /\/api\/v2\/signup\//.test(request.url())) bodies.push({path:new URL(request.url()).pathname.split("/").pop(), body:JSON.parse(request.postData() || "{}")});});
  return {page, ctx, errors, bodies, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
const web = await startOnboarding(bundle, {host});
try {
  // The key is off: the API names no version.
  web.control.termsVersion = null;
  for (const look of ["padrao", "conversa", "frase"]) {
    const width = look === "frase" ? 1440 : 390, t = await open(web, width), {page} = t, w = words[look];
    const step = name => page.locator(`[data-look="${look}"][data-step="${name}"]`).waitFor({state:"attached"}), send = name => page.getByRole("button", {name, exact:true}).filter({visible:true}).first();
    await page.goto(web.origin + link(look));await step("email");
    // Nothing of the terms: no box, no phrase, no link, no word of acceptance on the first screen.
    assert.equal(await page.locator("#aceite").count(), 0, look + ": sem a caixa de aceite");assert.equal(await page.getByRole("link", {name:/Termos de uso|Política de privacidade/i}).count(), 0, look + ": sem os links");
    assert.doesNotMatch(await page.locator("body").innerText(), said, look + ": nada de aceite na tela");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), look + " ultrapassa " + width);
    // No hole where the box was: no block of the screen (the slot below the form, the extra line) is left standing empty, with its own space and nothing in it.
    const holes = await page.evaluate(() => [...document.querySelectorAll('[class*="below"],[class*="extra"],[class*="terms"]')].filter(el => el.offsetParent && el.getBoundingClientRect().height > 0 && !el.textContent.trim() && !el.querySelector("input,button,a,svg,img")).map(el => el.className));
    assert.deepEqual(holes, [], look + ": sobrou um bloco vazio onde ficava o aceite");
    // The validation does not ask for what is not there: both fields are the only ones named.
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana@example.test");await send(w.email).click();await step("code");
    await page.locator("[autocomplete=one-time-code]").first().focus();await page.keyboard.type("123456");await step("account");
    assert.equal(await page.locator("#aceite").count(), 0, look + ": sem a caixa no passo da conta");assert.doesNotMatch(await page.locator("body").innerText(), said, look + ": nada de aceite no passo da conta");
    await page.locator("#empresa").fill("Casa Sem Termos");await page.locator("#senha").fill("demonstracao1");await send(w.account).click();
    await page.waitForFunction(() => !document.querySelector("#senha"), null, {timeout:15000});
    // Nothing was said to have been accepted, and no version went with the account.
    const made = t.bodies.find(x => x.path === "complete");assert.ok(made, look + ": a conta foi criada");assert.equal("termsVersion" in made.body, false, look + ": sem termsVersion no pedido");
    assert.deepEqual(t.bodies.filter(x => x.path === "start").map(x => Object.keys(x.body)), [["email"]], look + ": o primeiro passo só leva o e-mail");
    assert.doesNotMatch(await page.locator("body").innerText(), /você aceitou|termos aceitos|aceitou os termos/i, look + ": nada diz que a pessoa aceitou algo");
    await t.close();
  }

  // The key is on again: the box and the links are back, and the sign-up still asks for them.
  web.control.termsVersion = "2026-11-01";
  {const t = await open(web, 390), {page} = t;await page.goto(web.origin + link("padrao"));await page.locator('[data-look="padrao"][data-step="email"]').waitFor({state:"attached"});
    assert.equal(await page.locator("#aceite").count(), 1, "com a chave ligada a caixa volta");assert.equal(await page.getByRole("link", {name:/Termos de uso|Política de privacidade/i}).count(), 2, "e os dois links");
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana@example.test");await page.getByRole("button", {name:"Enviar código", exact:true}).click();await page.getByText("Aceite os termos para continuar.").first().waitFor();await t.close();}
} finally {await browser.close();await web.close();}
console.log("v2-no-terms OK");
