// The sign-up where the API asks for no code (`codeRequired: false` in the answer of `signup/start`): the step of the code never shows, the page goes from the data to the account at once,
// the proof is asked in the way the API accepts without a code, and the account is made (here with the terms off too, the way the launch goes). The same in the three looks. And who already has an account is told at once.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const link = look => "/criar-conta" + (look === "padrao" ? "" : "/" + look);
const words = {padrao:{email:"Enviar código", account:"Criar conta"}, conversa:{email:"Enviar", account:"Enviar"}, frase:{email:"Enviar código", account:"Criar conta"}};
async function open(web, width) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 900}, locale:"pt-BR", reducedMotion:"reduce"}), page = await ctx.newPage(), errors = [], posts = [];
  page.setDefaultTimeout(15000);page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {if (request.method() === "POST" && /\/api\/v2\/signup\//.test(request.url())) posts.push({path:new URL(request.url()).pathname.split("/").pop(), body:JSON.parse(request.postData() || "{}")});});
  return {page, ctx, errors, posts, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
const web = await startOnboarding(bundle, {host});
try {
  web.control.termsVersion = null;web.control.codeRequired = false;
  for (const look of ["padrao", "conversa", "frase"]) {
    const width = look === "frase" ? 1440 : 390, t = await open(web, width), {page, posts} = t, w = words[look];
    const step = name => page.locator(`[data-look="${look}"][data-step="${name}"]`).waitFor({state:"attached"}), send = name => page.getByRole("button", {name, exact:true}).filter({visible:true}).first();
    const ref="792ea7b3-16b4-46ee-9c2e-551d2e2eede3";
    await page.goto(web.origin + link(look)+(look==="conversa"?"?ref=desconhecido":"?ref="+ref));await step("email");
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana-sem-codigo-" + look + "@example.test");await send(w.email).click();
    // The next screen is the account: the company and the password; a code box is never on the way.
    await step("account");assert.equal(await page.locator("[autocomplete=one-time-code]").count(), 0, look + ": sem a caixa do código");
    assert.doesNotMatch(await page.locator("body").innerText(), /código de 6|Enviamos um código|Reenviar código|Trocar e-mail/i, look + ": nada do código na tela");
    assert.deepEqual(posts.map(x => x.path), ["start", "verify"], look + ": pede o começo e a prova, nada mais");assert.deepEqual(posts[1].body, {email:"ana-sem-codigo-" + look + "@example.test", code:"000000"}, look + ": a prova sem código");
    await page.locator("#empresa").fill("Casa Sem Codigo " + look);await page.locator("#senha").fill("demonstracao1");await send(w.account).click();
    await page.waitForFunction(() => !document.querySelector("#senha"), null, {timeout:15000});
    const made = posts.find(x => x.path === "complete");assert.ok(made, look + ": a conta foi criada");assert.equal("termsVersion" in made.body, false, look + ": sem versão de termos");
    assert.equal(made.body.signupRef,look==="conversa"?undefined:ref);
    assert.equal(web.control.last.signupRef,made.body.signupRef);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), look + " ultrapassa " + width);
    await t.close();
  }
  // Who has an account already: told at once, with the way in, and no step further.
  {const t = await open(web, 390), {page, posts} = t;await page.goto(web.origin + link("padrao"));await page.locator('[data-look="padrao"][data-step="email"]').waitFor({state:"attached"});
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("existente@example.test");await page.getByRole("button", {name:"Enviar código", exact:true}).click();
    await page.getByRole("alert").filter({hasText:"Já existe conta."}).waitFor();await page.getByRole("link", {name:"Entrar", exact:true}).first().waitFor();
    assert.equal(await page.locator('[data-look="padrao"][data-step="email"]').count(), 1, "segue nos dados");assert.deepEqual(posts.map(x => x.path), ["start"]);await t.close();}
  // The API that still asks for the code (no `codeRequired` in the answer): the step of the code is the way it always was.
  web.control.codeRequired = true;
  {const t = await open(web, 390), {page, posts} = t;await page.goto(web.origin + link("padrao"));await page.locator('[data-look="padrao"][data-step="email"]').waitFor({state:"attached"});
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana-com-codigo@example.test");await page.getByRole("button", {name:"Enviar código", exact:true}).click();
    await page.locator('[data-look="padrao"][data-step="code"]').waitFor({state:"attached"});assert.equal(await page.locator("[autocomplete=one-time-code]").count() >= 1, true);assert.deepEqual(posts.map(x => x.path), ["start"], "o código vem por e-mail e a prova só sai com ele");await t.close();}
} finally {await browser.close();await web.close();}
console.log("v2-signup-no-code OK");
