// Clientes da Zoe da Central ADM (o radar da V1) no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json): os seis números, a lista com o interruptor, o estado das leituras,
// a frequência, a última e a próxima leitura, os WhatsApps, as leituras e chamadas, os catorze dias, a busca, o estado e os pedidos. O motor continua embaixo.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {cadenceText, zoeStateWords, zoeSwitchWords} from "../lib/zoe-rules.mjs";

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
const n = value => value.toLocaleString("pt-BR");
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá: " + check + " em " + p.url());};
const region = p => p.getByRole("region", {name:"Clientes da Zoe"});
const rowsOf = p => region(p).getByRole("table").locator("tbody tr");

const web = await startOnboarding(bundle, {host, admin:true});
try {
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#zoe");await p.getByRole("heading", {name:"Motor da Zoe", level:1}).waitFor();await region(p).getByRole("table").waitFor();
    const data = await api(p, "zoe"), tot = data.totals;
    // The totals are the API's, each once.
    const tiles = (await p.getByRole("region", {name:"Números da Zoe"}).innerText()).replace(/\s+/g, " ");
    for (const [label, value] of [["Com a Zoe ligada", tot.on], ["Leituras em 24 h", tot.readings24h], ["Precisam de atenção", tot.attention], ["Pedidos abertos", tot.requests]]) assert.ok(tiles.includes(label + " " + n(value)), label + ": " + tiles);
    assert.match(tiles, new RegExp("de " + tot.companies + " clientes?"));assert.match(tiles, new RegExp(n(tot.ai24h).replace(".", "\\.") + " chamadas? de IA"));
    // One line per company, the API's order (what needs attention first), each with its words.
    assert.equal(await rowsOf(p).count(), data.items.length);assert.deepEqual(await rowsOf(p).locator("td:first-child a").allInnerTexts(), data.items.map(x => x.name));
    for (const [i, x] of data.items.entries()) {
      const text = (await rowsOf(p).nth(i).innerText()).replace(/\s+/g, " ");
      for (const piece of [zoeSwitchWords[x.switch], zoeStateWords[x.state], ...(cadenceText(x.cadenceMinutes) === "—" ? [] : [cadenceText(x.cadenceMinutes)]), x.whatsappsConnected + " de " + x.whatsapps, n(x.readings24h) + " " + n(x.readings30d) + " em 30 d", n(x.ai24h) + " " + n(x.ai30d) + " em 30 d", x.requestedAt ? "pediu liberação" : x.managerName ?? "Sem responsável"]) assert.ok(text.includes(piece), x.name + ": " + piece + " em " + text);
      assert.equal(await rowsOf(p).nth(i).getByRole("img", {name:new RegExp("Leituras de " + x.name + ": " + x.days.reduce((sum, d) => sum + d.readings, 0) + " leituras em 14 dias")}).count(), 1, "os catorze dias de " + x.name);
    }
    // A company that has a request shows it.
    const asked = data.items.find(x => x.requestedAt);if (asked) assert.match(await rowsOf(p).filter({hasText:asked.name}).innerText(), /pediu liberação/);
    // The cuts: the state, the search and the requests ask the API, and the address keeps them.
    await pick(p, "Situação da Zoe", "Precisam de atenção");const attention = await api(p, "zoe?state=atencao");await settle(p, async () => (await rowsOf(p).count()) === attention.items.length);assert.match(p.url(), /situacao=atencao/);
    for (const text of await rowsOf(p).allInnerTexts()) assert.match(text, /Tentando de novo|Atrasada|Sem leitura/);
    await pick(p, "Situação da Zoe", "Pausada");const paused = await api(p, "zoe?state=pausado");await (paused.items.length ? settle(p, async () => (await rowsOf(p).count()) === paused.items.length) : region(p).getByText("Nenhum cliente encontrado").waitFor());await pick(p, "Situação da Zoe", "Todas as situações");await settle(p, async () => (await rowsOf(p).count()) === data.items.length);
    await region(p).getByPlaceholder("Cliente ou responsável").fill("aurora");await settle(p, async () => (await rowsOf(p).count()) === 1);assert.match(await rowsOf(p).first().innerText(), /Aurora Casa/);
    await region(p).getByPlaceholder("Cliente ou responsável").fill("zzzz");await region(p).getByText("Nenhum cliente encontrado").waitFor();await region(p).getByRole("button", {name:"Limpar filtros"}).click();await settle(p, async () => (await rowsOf(p).count()) === data.items.length);
    await region(p).getByRole("group", {name:"O que listar"}).getByRole("button", {name:"Pedidos"}).click();const requests = await api(p, "zoe?view=pedidos");await settle(p, async () => (await rowsOf(p).count()) === requests.items.length);assert.match(p.url(), /ver=pedidos/);
    for (const text of await rowsOf(p).allInnerTexts()) assert.match(text, /pediu liberação/);
    await p.reload();await region(p).getByRole("table").waitFor();assert.equal(await region(p).getByRole("group", {name:"O que listar"}).getByRole("button", {name:"Pedidos"}).getAttribute("aria-pressed"), "true", "o corte volta do endereço");
    await t.close();}
  // Internal intelligence is the owner's; 390 and a tablet: nothing breaks.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#zoe");await p.getByRole("heading", {name:"Sem permissão", level:1}).waitFor();await t.close();}
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#zoe");await region(p).getByRole("table").waitFor();await p.waitForTimeout(600);await t.clean("zoe " + width);await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, clientes da Zoe");
} finally {await browser.close();await web.close();}
console.log("v2-zoe OK");
