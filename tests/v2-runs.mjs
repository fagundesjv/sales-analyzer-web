// The readings of the Central (the V1's "Processamentos" and "Erros e alertas"), now lines of the Zoe's logs, on the compiled package and the fixture that follows the contract (openapi-adm7.json):
// the API's order and words, the situations, a company, the search, older lines, one reading open with its log (also by the link alone), what needs a person, the roles and the phone.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {levels, runLine} from "../lib/logs-rules.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {},call => contract.look(call));
async function page(web, {width = 1440} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 1100}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  return {p, ctx, errors, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button", {name:"Entrar"}).click();
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"O que resolver"}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const pick = async (p, name, option) => {if (await p.getByRole("button", {name:"Filtros", exact:true}).getAttribute("aria-expanded") !== "true") await p.getByRole("button", {name:"Filtros", exact:true}).click();await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá: " + check + " em " + p.url());};
const linesOf = p => p.getByRole("list", {name:"Logs do motor da Zoe"}).getByRole("button");
const ids = p => linesOf(p).evaluateAll(all => all.map(x => x.dataset.line.slice(2)));
// The same readings as the API, newest first (two of the same second may trade places).
const same = async (p, items) => {await settle(p, async () => (await ids(p)).sort().join() === items.map(x => x.id).sort().join());
  const at = await linesOf(p).locator("time").evaluateAll(all => all.map(t => t.dateTime));assert.deepEqual(at, [...at].sort().reverse(), "a mais nova primeiro");};

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#zoe/processamentos");await p.waitForURL(/#zoe\/motor\/logs\?fonte=leituras$/);await p.getByRole("heading", {name:"Logs", level:1}).waitFor();
    // The lines are the API's, newest first, each with its words.
    const all = await api(p, "runs?days=30&limit=50");await same(p, all.items);
    for (const run of all.items.slice(0, 12)) {const line = runLine(run), text = await p.locator('li > [data-line="' + line.id + '"]').innerText();for (const piece of [line.step, line.company, line.text]) assert.ok(text.includes(piece), piece + " em " + text);}
    // Each situation asks the API and stays in the address; the whole count is said when there is more to bring.
    for (const [label, cut, status] of [["Em andamento", "andamento", "active"], ["Concluídas", "concluida", "completed"], ["Com problema", "problema", "attention"]]) {
      await pick(p, "Situação", label);await settle(p, async () => p.url().includes("nivel=" + cut));const want = await api(p, "runs?status=" + status + "&days=30&limit=50");await same(p, want.items);
      assert.match(await p.getByRole("status").filter({hasText:/linha/}).innerText(), want.total > 50 ? new RegExp("50 de " + want.total + " linhas") : new RegExp("^" + want.total + " linhas?$"));}
    await p.reload();await settle(p, async () => (await linesOf(p).count()) > 0);if (!await p.getByRole("combobox", {name:"Situação", exact:true}).count()) await p.getByRole("button", {name:"Filtros", exact:true}).click();assert.match(await p.getByRole("combobox", {name:"Situação", exact:true}).innerText(), /Com problema/, "o recorte volta do endereço");
    await p.getByRole("button", {name:"Limpar", exact:true}).click();await p.waitForURL(/#zoe\/motor\/logs$/);
    // A company, and the search over what is loaded.
    await p.goto(web.origin + "/dashboard#zoe/motor/logs?fonte=leituras");await same(p, all.items);await pick(p, "Cliente", "Aurora Casa");const aurora = all.items.find(x => x.company === "Aurora Casa");
    await same(p, (await api(p, "runs?days=30&limit=50&companyId=" + aurora.companyId)).items);await pick(p, "Cliente", "Todos os clientes");await same(p, all.items);
    const search = p.getByRole("searchbox", {name:"Buscar nas linhas carregadas"});await search.fill("aurora");await same(p, all.items.filter(x => (x.company + x.line).toLowerCase().includes("aurora")));
    await search.fill("nada-assim");await p.getByText("Nenhuma linha neste recorte.").waitFor();await search.fill("");
    if (all.total > 50) {await p.getByRole("button", {name:"Carregar mais antigas"}).click();const second = await api(p, "runs?days=30&limit=50&page=2");await same(p, [...all.items, ...second.items]);}
    const first = (await ids(p))[0];
    // One reading open: its log is the API's, in the address, and it opens again on a reload.
    const run = all.items.find(x => x.id === first), detail = await api(p, "runs/" + run.id), side = p.getByRole("complementary", {name:/^Detalhe/});await linesOf(p).first().click();await side.getByRole("heading", {name:/Passo a passo/}).waitFor();
    await settle(p, async () => (await side.locator("pre").first().innerText()).trim() === detail.log.trim());assert.match(p.url(), new RegExp("abrir=" + run.id));
    assert.equal(await side.getByRole("link", {name:/Abrir o cliente/}).getAttribute("href"), "#contas/" + run.companyId);
    await p.reload();await side.waitFor();await p.getByRole("button", {name:"Fechar detalhe"}).click();await side.waitFor({state:"detached"});assert.doesNotMatch(p.url(), /abrir=/);
    // A link to a reading that is not among the lines of the cut opens it alone; one that does not exist lets go of the address.
    const done = (await api(p, "runs?status=completed&days=30&limit=1")).items[0];await p.goto(web.origin + "/dashboard#zoe/motor/logs?fonte=leituras&nivel=problema&abrir=" + done.id);await side.getByText(done.id).first().waitFor();
    await p.goto(web.origin + "/dashboard#zoe/motor/logs?fonte=leituras&abrir=00000000-0000-4000-8000-000000000000");await settle(p, async () => !p.url().includes("abrir="));
    await t.close();}

  // What needs a person: the old address brings only that, each line with its error, and the menu marks the page.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#erros");await p.waitForURL(/#zoe\/motor\/logs\?fonte=leituras&nivel=problema/);
    const attention = await api(p, "runs?status=attention&days=30&limit=50");await same(p, attention.items);for (const level of await linesOf(p).evaluateAll(all => all.map(x => x.dataset.level))) assert.match(level, /erro|aviso/);
    assert.ok((await linesOf(p).allInnerTexts()).join("\n").includes(attention.items.find(x => x.error).error), "o erro aparece na linha");
    assert.equal(await p.getByRole("navigation", {name:"Central ADM"}).getByRole("link", {name:"Logs"}).getAttribute("aria-current"), "page");assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "Zoe›Logs");
    await t.close();}
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");await p.goto(product.origin + "/dashboard#zoe/motor/logs?fonte=leituras");await settle(p, async () => (await linesOf(p).count()) > 0);assert.equal(await p.getByRole("img", {name:/exemplo/i}).count(), 0, "nenhum exemplo no produto");await t.close();}
  // Internal intelligence remains owner-only; 390 and a tablet: nothing breaks.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#zoe/motor/logs");await p.getByRole("heading", {name:"Sem permissão",level:1}).waitFor();assert.equal(await p.evaluate(async()=>(await fetch("/api/admin/runs")).status),403);await t.close();}
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const cut of ["fonte=leituras", "fonte=leituras&nivel=problema"]) {await p.goto(web.origin + "/dashboard#zoe/motor/logs?" + cut);await settle(p, async () => (await linesOf(p).count()) > 0);await p.waitForTimeout(500);await t.clean(cut + " " + width);}
    await linesOf(p).first().click();await p.getByRole("dialog").getByRole("heading", {name:/Passo a passo/}).waitFor();await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, leituras nos logs");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-runs OK");
