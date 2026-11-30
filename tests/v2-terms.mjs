// The terms of a company opened by the team, on the customer's side: until the manager accepts, the only screen is the terms, in the pattern of the sign up.
// The manager reads and accepts; a seller reads that the manager has to; a changed version is shown and asked again; nothing else of the API answers meanwhile.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {}, call => contract.look(call));
const web = await startOnboarding(bundle, {host, admin:true});
async function open(scenario, {width = 1440, dark = false} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], sent = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));p.on("request", request => {if (request.method() === "POST" && /\/api\/v2\/terms$/.test(request.url())) sent.push(JSON.parse(request.postData() ?? "{}"));});
  if (dark) await p.addInitScript(() => localStorage.setItem("sales-v2-integrated-theme", "dark"));
  await ctx.addCookies([{name:"sa2_session", value:web.open(scenario).token, domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
  return {p, ctx, errors, sent, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
try {
  // The manager: the terms first, and nothing else of the product while they are pending.
  {const t = await open("termos-gestor"), {p} = t;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:"Termos de uso"}).waitFor();
    assert.match(await p.locator("main").innerText(), /A Aurora Casa foi aberta pela equipe do Sales Analyzer\. Para entrar, leia e aceite os termos\./);
    assert.equal(await p.getByRole("heading", {name:"Panorama comercial"}).count(), 0, "antes do painel, os termos");assert.equal(await p.getByRole("navigation", {name:"Áreas"}).count(), 0, "nem o quadro do produto");
    const refused = await p.evaluate(async () => {const s = await (await fetch("/api/v2/session")).json();const r = await fetch("/api/v2/summary", {headers:{"X-V2-Context":s.user.id + "/" + s.workspace.id}});return [r.status, (await r.json()).error.code, s.terms];});
    assert.deepEqual(refused, [403, "terms_required", {pending:true, version:web.control.termsVersion, canAccept:true}], "as outras rotas pedem os termos");
    // The text is the API's, with its version, in a box that reads and scrolls.
    const text = p.getByRole("region", {name:"Texto dos termos"});await text.waitFor();assert.match(await text.innerText(), new RegExp("Versão " + web.control.termsVersion));assert.ok((await text.innerText()).includes(web.control.termsText));
    const accept = p.getByRole("button", {name:"Aceitar e entrar"}), box = p.getByRole("checkbox", {name:/Aceito os/});
    assert.equal(await accept.isDisabled(), true, "só aceita quem marca");await p.getByRole("link", {name:"Termos de uso"}).click();await p.getByRole("dialog").waitFor();await p.keyboard.press("Escape");await p.getByRole("dialog").waitFor({state:"detached"});
    await box.check();assert.equal(await accept.isDisabled(), false);await accept.click();
    await p.getByRole("heading", {name:"Termos de uso"}).waitFor({state:"detached"});await p.getByRole("heading", {name:"Panorama comercial"}).waitFor();
    assert.deepEqual(t.sent, [{version:web.control.termsVersion}], "o aceite leva a versão que a sessão trouxe");
    await p.reload();await p.getByRole("heading", {name:"Panorama comercial"}).waitFor();assert.equal(await p.getByRole("heading", {name:"Termos de uso"}).count(), 0, "aceitou uma vez, aceitou");
    await t.close();}
  // The terms changed while the manager read: the new version is shown and asked again.
  {const t = await open("termos-gestor"), {p} = t;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:"Termos de uso"}).waitFor();
    const old = web.control.termsVersion;await p.getByRole("checkbox", {name:/Aceito os/}).check();web.control.termsVersion = "2026-12-05";
    await p.getByRole("button", {name:"Aceitar e entrar"}).click();await p.getByText("Os termos mudaram. Leia e aceite de novo para entrar.").waitFor();
    assert.equal(await p.getByRole("checkbox", {name:/Aceito os/}).isChecked(), false, "o aceite antigo não vale para o texto novo");
    await p.getByRole("checkbox", {name:/Aceito os/}).check();await p.getByRole("button", {name:"Aceitar e entrar"}).click();await p.getByRole("heading", {name:"Panorama comercial"}).waitFor();
    assert.deepEqual(t.sent.map(x => x.version), [old, "2026-12-05"], "primeiro a versão velha, depois a nova");web.control.termsVersion = old;await t.close();}
  // The operator has not registered the text yet: the page says so, shows nothing to accept and asks for nothing; the other routes still wait for the terms.
  {const t = await open("termos-gestor"), {p} = t, was = web.control.termsText;web.control.termsText = null;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:"Termos de uso"}).waitFor();
    await p.getByText("O texto dos termos ainda não está disponível.").waitFor();assert.equal(await p.getByRole("checkbox").count() + await p.getByRole("button", {name:"Aceitar e entrar"}).count() + await p.getByRole("region", {name:"Texto dos termos"}).count(), 0, "sem texto, nada a aceitar");
    await p.getByRole("button", {name:"Sair"}).waitFor();assert.deepEqual(t.sent, []);web.control.termsText = was;await t.close();}
  // A seller: only the sentence, and the way out; she cannot accept for the company.
  {const t = await open("termos-vendedor"), {p} = t;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:"Termos de uso"}).waitFor();
    assert.match(await p.locator("main").innerText(), /O gestor precisa aceitar os termos da empresa\./);assert.equal(await p.getByRole("checkbox").count() + await p.getByRole("button", {name:"Aceitar e entrar"}).count(), 0, "vendedor não aceita");
    await p.getByRole("button", {name:"Sair"}).waitFor();
    const refused = await p.evaluate(async () => {const s = await (await fetch("/api/v2/session")).json();const r = await fetch("/api/v2/terms", {method:"POST", headers:{"Content-Type":"application/json", "X-V2-Context":s.user.id + "/" + s.workspace.id, "Idempotency-Key":"vendedor-1"}, body:JSON.stringify({version:s.terms.version})});return [s.terms.canAccept, r.status];});
    assert.deepEqual(refused, [false, 403], "a API também diz não");await t.close();}
  // A company that was not opened by the team never sees this screen.
  {const t = await open("pay-gestor"), {p} = t;await p.goto(web.origin + "/#dashboard");await p.getByRole("dialog").waitFor();assert.equal(await p.getByRole("heading", {name:"Termos de uso"}).count(), 0);await t.close();}
  // 390 and the dark: the same screen, nothing breaks.
  for (const [width, dark] of [[390, false], [1440, true]]) {
    const t = await open("termos-gestor", {width, dark}), {p} = t;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:"Termos de uso"}).waitFor();await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "os termos ultrapassam " + width);
    assert.equal(await p.locator("main").evaluate(el => getComputedStyle(el).color !== getComputedStyle(el).backgroundColor), true);await t.close();}
  const wrong = contract.report();for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong, [], "a prévia diverge do contrato do pacote");
  console.log(contract.seen.size + " respostas conferidas no contrato");console.log("v2-terms OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, 700));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 8000))]);await web.close().catch(() => {});process.exit();
}
