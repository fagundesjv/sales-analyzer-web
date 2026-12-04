// Processamentos e Erros e alertas da Central ADM (os da V1) no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json): a mesma lista de execuções,
// os três números do período (cada um um corte), a busca, o período, as páginas de vinte, a execução aberta com o registro e a página só do que precisa de uma pessoa.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {runProgress} from "../lib/run-progress-rules.mjs";
import {runStatusWords} from "../lib/panels-rules.mjs";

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
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const n = value => value.toLocaleString("pt-BR");
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};
const tile = (p, label) => p.getByRole("list", {name:"Volume dos processamentos"}).getByRole("listitem").filter({hasText:label});
const listOf = p => p.getByRole("region", {name:/^(Processamentos|Erros e alertas)$/}).getByRole("table");
const rowsOf = p => listOf(p).locator("tbody tr");
const names = p => listOf(p).locator("tbody th a").allInnerTexts();

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  // Processamentos: the three counts are the API's, the list is the API's first twenty, and the engine of the companies is still under it.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#zoe/processamentos");await p.getByRole("heading", {name:"Processamentos", level:1}).waitFor();await listOf(p).waitFor();
    const all = await api(p, "runs?days=30&limit=20"), counts = {};for (const status of ["active", "completed", "attention"]) counts[status] = (await api(p, "runs?status=" + status + "&days=30&limit=1")).total;
    for (const [label, status] of [["Em andamento", "active"], ["Concluídas", "completed"], ["Precisam de atenção", "attention"]]) await settle(p, async () => (await tile(p, label).innerText()).includes(n(counts[status])));
    await settle(p, async () => (await rowsOf(p).count()) === all.items.length);assert.deepEqual(await names(p), all.items.map(x => x.company), "a ordem é a da API");
    for (const [i, run] of all.items.entries()) {const text = await rowsOf(p).nth(i).innerText();assert.ok(text.includes(runStatusWords[run.status]) && text.includes(runProgress(run).conversations) && text.includes(run.line), text);}
    assert.equal((await listOf(p).innerText()).includes("0 de 0 conversas"),false);
    assert.match(await p.getByRole("navigation", {name:"Páginas dos processamentos"}).innerText(), new RegExp(all.total + " processamentos · página 1 de " + Math.ceil(all.total / 20)));
    await p.getByRole("table", {name:"Motor por empresa"}).waitFor();
    // A tile is a cut: the list, the address and the tile agree.
    await tile(p, "Precisam de atenção").getByRole("button").click();const attention = await api(p, "runs?status=attention&days=30&limit=20");await settle(p, async () => (await rowsOf(p).count()) === attention.total);assert.match(p.url(), /situacao=attention/);assert.equal(await tile(p, "Precisam de atenção").getByRole("button").getAttribute("aria-pressed"), "true");
    for (const text of await rowsOf(p).allInnerTexts()) assert.match(text, /Parada|Com falha/);await tile(p, "Precisam de atenção").getByRole("button").click();await settle(p, async () => (await rowsOf(p).count()) === all.items.length);
    // The situation, the period, the search and the page ask the API.
    await pick(p, "Situação", "Concluídas");await settle(p, async () => /situacao=completed/.test(p.url()));const done = await api(p, "runs?status=completed&days=30&limit=20");await settle(p, async () => (await names(p)).join() === done.items.map(x => x.company).join());await pick(p, "Situação", "Todas as situações");
    await pick(p, "Período", "Últimos 7 dias");await settle(p, async () => /dias=7/.test(p.url()));const week = await api(p, "runs?days=7&limit=20");await settle(p, async () => (await p.getByRole("navigation", {name:"Páginas dos processamentos"}).innerText()).includes(week.total + " processamentos"));await pick(p, "Período", "Últimos 30 dias");
    await p.getByPlaceholder("Nome da empresa ou do número").fill("aurora");const aurora = await api(p, "runs?days=30&q=aurora&limit=20");await settle(p, async () => (await rowsOf(p).count()) === aurora.items.length);for (const text of await rowsOf(p).allInnerTexts()) assert.match(text, /Aurora Casa/);
    await p.getByPlaceholder("Nome da empresa ou do número").fill("nada-assim");await p.getByText("Nenhum processamento encontrado").waitFor();await p.getByRole("button", {name:"Limpar filtros"}).click();await settle(p, async () => (await rowsOf(p).count()) === 20);
    await p.getByRole("button", {name:"Próxima"}).click();const second = await api(p, "runs?days=30&limit=20&page=2");await settle(p, async () => (await names(p))[0] === second.items[0].company);assert.match(p.url(), /pagina=2/);await p.getByRole("button", {name:"Anterior"}).click();await settle(p, async () => (await names(p))[0] === all.items[0].company);
    // One run open: where it stands and the log, in the address, and it stays open on a reload.
    const run = all.items[0], detail = await api(p, "runs/" + run.id);await p.getByRole("button", {name:"Abrir o processamento de " + run.company + ", " + run.line}).click();const dialog = p.getByRole("dialog", {name:"Processamento de " + run.company});await dialog.waitFor();
    assert.match(p.url(), new RegExp("abrir=" + run.id));assert.equal((await dialog.getByRole("region", {name:"Registro do processamento"}).locator("pre").innerText()).trim(), detail.log.trim());assert.match(await dialog.innerText(), /nenhuma conversa, chave ou endereço é lido/);
    assert.equal(await dialog.getByRole("link", {name:/Abrir a empresa/}).getAttribute("href"), "#contas/" + run.companyId);
    await p.reload();await p.getByRole("dialog", {name:"Processamento de " + run.company}).waitFor();await p.keyboard.press("Escape");await p.getByRole("dialog").waitFor({state:"detached"});assert.doesNotMatch(p.url(), /abrir=/);
    await t.close();}

  // Erros e alertas: only what needs a person, with its own page, its own place in the menu, and the way in from the overview.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Conexão das empresas"}).waitFor();
    const attention = (await api(p, "runs?status=attention&days=30&limit=20")), menu = p.getByRole("navigation", {name:"Central ADM"});
    await p.getByRole("link", {name:"Ver erros e alertas", exact:true}).click();await p.getByRole("heading", {name:"Erros e alertas", level:1}).waitFor();assert.equal(await menu.getByRole("link", {name:/^Erros e alertas/}).getAttribute("aria-current"), "page");
    assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "CentralADM›Errosealertas");await settle(p, async () => (await rowsOf(p).count()) === attention.total);assert.equal(await p.getByRole("combobox", {name:"Situação", exact:true}).count(), 0, "a página é só do que precisa de uma pessoa");
    assert.deepEqual(await names(p), attention.items.map(x => x.company));for (const text of await rowsOf(p).allInnerTexts()) assert.match(text, /Parada|Com falha/);assert.ok((await listOf(p).innerText()).includes(attention.items.find(x => x.error).error), "o erro aparece na linha");
    assert.equal(await tile(p, "Em andamento").count(), 0);assert.match(await tile(p, "Precisam de atenção").innerText(), new RegExp(String(attention.total)));
    // The run that is going on, from the overview, opens in its page.
    await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Em andamento agora"}).getByRole("listitem").first().getByRole("link").click();await p.getByRole("heading", {name:"Processamentos", level:1}).waitFor();await p.getByRole("dialog", {name:/^Processamento de /}).waitFor();
    await t.close();}
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");const menu = p.getByRole("navigation", {name:"Central ADM"});await p.goto(product.origin + "/dashboard#erros");await p.getByRole("heading", {name:"Erros e alertas", level:1}).waitFor();
    assert.ok((await menu.getByRole("link").allInnerTexts()).map(x => x.trim()).includes("Erros e alertas"), "o produto lista a tela que tem");assert.equal(await p.getByRole("img", {name:/exemplo/i}).count(), 0, "e nenhum exemplo");await t.close();}
  // Internal intelligence remains owner-only; 390 and a tablet: nothing breaks.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#zoe/processamentos");await p.getByRole("heading", {name:"Sem permissão",level:1}).waitFor();assert.equal(await p.evaluate(async()=>(await fetch("/api/admin/runs")).status),403);await t.close();}
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const [hash, heading] of [["zoe/processamentos", "Processamentos"], ["erros", "Erros e alertas"]]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("heading", {name:heading, level:1}).waitFor();await settle(p, async () => (await rowsOf(p).count()) > 0);await p.waitForTimeout(500);await t.clean(hash + " " + width);}
    await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, processamentos");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-runs OK");
