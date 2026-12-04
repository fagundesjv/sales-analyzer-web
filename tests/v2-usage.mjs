// Uso e foco e Acessos da Central ADM (os da V1) e o sinal de uso da aba do cliente, no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json).
// O tempo só existe depois do primeiro sinal: antes dele é um traço, nunca um zero. O sinal sai só onde a sessão manda, a cada 30 s, e nunca com chave de operação.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {usageText} from "../lib/users-rules.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {}, call => contract.look(call));
async function page(web, {width = 1440} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 1100}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], seen = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));p.on("request", request => seen.push({method:request.method(), url:request.url()}));
  return {p, ctx, errors, seen, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button", {name:"Entrar"}).click();
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const n = value => value.toLocaleString("pt-BR");
const reais = cents => "R$ " + (Number(cents) / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};
const rowsOf = region => region.getByRole("table").locator("tbody tr");
const names = region => region.getByRole("table").locator("tbody th a").allInnerTexts();

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
async function customer(scenario) {
  const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  await ctx.addCookies([{name:"sa2_session", value:web.open(scenario).token, domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
  return {p, ctx, errors, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
try {
  // Use and focus: the totals are the API's; the table is its first ten, in the order asked; the rounds of a person open on request.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/uso");await p.getByRole("heading", {name:"Uso e foco", level:2}).waitFor();
    assert.deepEqual(await p.getByRole("tab").allInnerTexts().then(list => list.map(x => x.replace(/ · \d+$/, ""))), ["Panorama", "Uso e foco", "Empresas", "Usuários", "Acessos"]);assert.equal(await p.getByRole("tab", {name:"Uso e foco"}).getAttribute("aria-selected"), "true");
    const data = await api(p, "usage?days=30&sort=focus"), s = data.summary, tiles = (await p.getByRole("list", {name:"Uso e foco em números"}).innerText()).replace(/\s+/g, " ");
    for (const piece of ["Tempo de uso " + usageText(s.usageMs), "Tempo em foco " + usageText(s.focusMs), "Conversas abertas " + n(s.opened), "Conversas concluídas " + n(s.concluded), s.activeUsers + " de " + s.users + " pessoas com uso", reais(s.wonCents)]) assert.ok(tiles.includes(piece), piece + " em " + tiles);
    assert.match(await p.getByRole("region", {name:"Tempo de uso por dia"}).getByRole("img").getAttribute("aria-label"), /Tempo de uso, em minutos, 30 dias/);assert.match(await p.locator("main").innerText(), /Não é medida de produtividade/);assert.match(await p.locator("main").innerText(), /Medido desde/);
    const people = p.getByRole("region", {name:"Uso por pessoa"});assert.deepEqual(await names(people), data.items.map(x => x.name));
    for (const [i, x] of data.items.entries()) {const text = (await rowsOf(people).nth(i).innerText()).replace(/\s+/g, " ");for (const piece of [usageText(x.usageMs), usageText(x.focusMs), x.completed + "/" + x.rounds, reais(x.wonCents)]) assert.ok(text.includes(piece), x.name + ": " + piece + " em " + text);}
    await pick(p, "Ordenar o uso por", "Nome");const byName = await api(p, "usage?days=30&sort=name");await settle(p, async () => (await names(people))[0] === byName.items[0].name);assert.match(p.url(), /uordem=name/);await pick(p, "Ordenar o uso por", "Mais foco");
    await people.getByRole("button", {name:"Próxima"}).click();const second = await api(p, "usage?days=30&sort=focus&page=2");await settle(p, async () => (await names(people))[0] === second.items[0].name);assert.match(p.url(), /pagina=2/);await people.getByRole("button", {name:"Anterior"}).click();await settle(p, async () => (await names(people))[0] === data.items[0].name);
    await people.getByPlaceholder("Nome ou e-mail").fill("luísa");await settle(p, async () => (await rowsOf(people).count()) === 1);assert.match(await rowsOf(people).first().innerText(), /Luísa Lopes/);await people.getByPlaceholder("Nome ou e-mail").fill("");await settle(p, async () => (await rowsOf(people).count()) === 10);
    const first = data.items.find(x => x.focusMs > 0) ?? data.items[0], rounds = await api(p, "usage?days=30&sort=focus&personId=" + first.id);await people.getByRole("button", {name:"Ver as rodadas de " + first.name}).click();
    const section = p.getByRole("region", {name:"Rodadas de " + first.name});await section.waitFor();assert.match(p.url(), new RegExp("quem=" + first.id));if (rounds.rounds.length) await settle(p, async () => (await section.getByRole("table").locator("tbody tr").count()) === rounds.rounds.length);await section.getByRole("button", {name:"Fechar"}).click();await section.waitFor({state:"detached"});
    // The companies: their own time, not the sum of the people's.
    const comp = await api(p, "usage/companies?days=30"), byCompany = p.getByRole("region", {name:"Uso por empresa"});assert.deepEqual(await names(byCompany), comp.items.map(x => x.name));
    for (const [i, x] of comp.items.entries()) {const text = (await rowsOf(byCompany).nth(i).innerText()).replace(/\s+/g, " ");for (const piece of [usageText(x.usageMs), x.activeUsers + " de " + x.memberCount, reais(x.wonCents)]) assert.ok(text.includes(piece), x.name + ": " + piece + " em " + text);}
    assert.match(await byCompany.innerText(), /Os dois não se somam/);
    // Before the first signal nothing is measured: a dash, never a zero, and the page says so.
    await pick(p, "Período", "Personalizado");await p.getByLabel("De", {exact:true}).fill("2026-08-01");await p.getByLabel("Até", {exact:true}).fill("2026-08-10");
    await settle(p, async () => (await p.getByRole("list", {name:"Uso e foco em números"}).innerText()).includes("Ainda sem medição"));assert.match(await p.locator("main").innerText(), /O uso ainda não começou a ser medido/);
    const dash = (await p.getByRole("list", {name:"Uso e foco em números"}).innerText()).replace(/\s+/g, " ");assert.ok(dash.includes("Tempo de uso —") && dash.includes("Tempo em foco —"), "traço, não zero: " + dash);assert.equal(/Tempo de uso 0 min/.test(dash), false);
    assert.equal(await people.getByRole("table").getByText("0 min").count(), 0, "nenhuma linha diz 0 min onde nada foi medido");
    await t.close();}

  // Accesses: who is online now, company by company who came in, and the number on the tab is the API's.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/acessos");await p.getByRole("region", {name:"Online agora"}).waitFor();
    const presence = await api(p, "presence"), listed = p.getByRole("list", {name:"Pessoas online"});await listed.waitFor();assert.equal(await listed.getByRole("listitem").count(), presence.online.length);assert.deepEqual(await listed.locator("a").allInnerTexts(), presence.online.map(x => x.name));
    await settle(p, async () => (await p.getByRole("tab", {name:/^Acessos/}).innerText()).includes("· " + presence.online.length));assert.equal((await p.getByRole("region", {name:"Online agora"}).locator("b").innerText()).trim(), String(presence.online.length));
    const first = presence.companies[0], access = await api(p, "companies/" + first.id + "/accesses?days=30"), region = p.getByRole("region", {name:"Acessos por empresa"});
    await region.getByRole("table").waitFor();assert.equal(await rowsOf(region).count(), Math.min(10, access.total));assert.deepEqual(await names(region), access.items.map(x => x.name));assert.match(await region.getByRole("img").getAttribute("aria-label"), /Pessoas com acesso/);
    await pick(p, "Papel nos acessos", "Gestor");const managers = await api(p, "companies/" + first.id + "/accesses?days=30&role=manager");await settle(p, async () => (await region.getByRole("navigation", {name:"Páginas dos acessos da empresa"}).innerText()).includes(managers.total + (managers.total === 1 ? " acesso" : " acessos")));
    for (const text of await rowsOf(region).allInnerTexts()) assert.match(text, /Gestor/);assert.match(p.url(), /papel=manager/);await pick(p, "Papel nos acessos", "Todos os papéis");
    const other = (await api(p, "users?days=30")).companies.find(x => x.id !== first.id);await pick(p, "Empresa dos acessos", other.name);const theirs = await api(p, "companies/" + other.id + "/accesses?days=30");await settle(p, async () => (await region.getByRole("navigation", {name:"Páginas dos acessos da empresa"}).innerText()).includes(theirs.total + (theirs.total === 1 ? " acesso" : " acessos")));
    await p.reload();await region.getByRole("table").waitFor();assert.match(p.url(), new RegExp("empresa=" + other.id));
    await t.close();}
  {const t = await page(product), {p} = t;await signIn(t, product, "viewer");for (const hash of ["usuarios/uso", "usuarios/acessos"]) {await p.goto(product.origin + "/dashboard#" + hash);await p.getByRole("heading", {name:"Usuários", level:1}).waitFor();await p.waitForTimeout(800);assert.equal(await p.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, hash);}await t.close();}

  // The signal of use of a tab: only where the session says so, with the contract's three fields, no operation key, every thirty seconds while in front, and quiet about its own failures.
  {const c = await customer("uso-sinal"), {p} = c, before = web.control.pulses.length;await p.clock.install();await p.goto(web.origin + "/#dashboard");await settle(p, async () => web.control.pulses.length > before);
    const first = web.control.pulses.at(-1);assert.match(first.clientId, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);assert.equal(first.active, true);assert.equal(first.roundId, null);assert.match(first.context, /^[0-9a-f-]{36}\/[0-9a-f-]{36}$/);assert.equal(first.idempotency, null, "o sinal não leva chave de operação");
    const count = () => web.control.pulses.length;let was = count();await p.clock.fastForward(31000);await settle(p, async () => count() > was);assert.equal(web.control.pulses.at(-1).active, true, "a cada trinta segundos, com a aba na frente");assert.equal(web.control.pulses.at(-1).clientId, first.clientId, "a mesma aba, o mesmo id");
    was = count();await p.evaluate(() => {Object.defineProperty(document, "hidden", {value:true, configurable:true});document.dispatchEvent(new Event("visibilitychange"));});await settle(p, async () => count() > was);assert.equal(web.control.pulses.at(-1).active, false, "saiu da frente: o sinal diz");
    was = count();await p.clock.fastForward(61000);await p.waitForTimeout(300);assert.equal(count(), was, "fora da frente não há sinal de 30 s");
    await p.evaluate(() => {Object.defineProperty(document, "hidden", {value:false, configurable:true});document.dispatchEvent(new Event("visibilitychange"));});await settle(p, async () => count() > was);assert.equal(web.control.pulses.at(-1).active, true, "voltou à frente: o sinal diz");
    const id = first.clientId;await p.reload();was = count();await settle(p, async () => count() > was);assert.equal(web.control.pulses.at(-1).clientId, id, "recarregar é a mesma aba");
    const second = await c.ctx.newPage();second.setDefaultTimeout(15000);was = count();await second.goto(web.origin + "/#dashboard");await settle(p, async () => count() > was);assert.notEqual(web.control.pulses.at(-1).clientId, id, "outra aba é outro id");await c.close();}
  {const c = await customer("uso-sinal-desligado"), {p} = c, before = web.control.pulses.length;await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:/Panorama|Continue/}).first().waitFor().catch(() => {});await p.waitForTimeout(1500);assert.equal(web.control.pulses.length, before, "sem a chave na sessão, nada é enviado");await c.close();}
  {const c = await customer("uso-sinal-limite"), {p} = c, before = web.control.pulses.length;await p.clock.install();await p.goto(web.origin + "/#dashboard");await settle(p, async () => web.control.pulses.length > before);const sent = web.control.pulses.length;await p.clock.fastForward(95000);await p.waitForTimeout(300);
    assert.equal(web.control.pulses.length, sent, "abas demais: o sinal para, calado, e a tela segue");assert.equal((await p.getByRole("alert").allInnerTexts()).filter(text => /abas|sinal|uso|muitas/i.test(text)).length, 0, "a recusa do sinal não vira erro na tela");await c.close();}

  // The round of focus on the screen goes with the signal: null while there is none, its id while the bar is there (running or paused), null again when it ends or when the person leaves Conversas.
  {const c = await customer("uso-foco"), {p} = c, before = web.control.pulses.length, rounds = web.control.rounds.length;await p.clock.install();await p.goto(web.origin + "/#entrada");await settle(p, async () => web.control.pulses.length > before);
    assert.equal(web.control.pulses.at(-1).roundId, null, "sem rodada na tela, o sinal vai sem rodada");
    const tick = async () => {const was = web.control.pulses.length;await p.clock.fastForward(31000);await settle(p, async () => web.control.pulses.length > was);return web.control.pulses.at(-1);};
    const start = p.getByRole("button", {name:"Iniciar Foco da Zoe"});await start.waitFor();await settle(p, async () => await start.isEnabled());await start.click();await p.getByRole("region", {name:"Rodada de foco"}).waitFor();
    await settle(p, async () => web.control.rounds.length > rounds);const id = web.control.rounds.at(-1).id;assert.match(id, /^[0-9a-f-]{36}$/);
    assert.equal((await tick()).roundId, id, "com a rodada na tela, o sinal leva o id dela");
    await p.getByRole("button", {name:"Pausar rodada"}).click();await p.getByText("Pausada", {exact:true}).waitFor();assert.equal((await tick()).roundId, id, "pausada, a rodada ainda está na tela");
    await p.getByRole("button", {name:"Retomar rodada"}).click();await p.getByText("Em andamento", {exact:true}).waitFor();assert.equal((await tick()).roundId, id);
    await p.getByRole("button", {name:"Encerrar rodada"}).click();await p.getByRole("button", {name:"Encerrar agora"}).click();await p.getByRole("button", {name:"Iniciar Foco da Zoe"}).waitFor();
    assert.equal((await tick()).roundId, null, "encerrada, o sinal volta a ir sem rodada");
    assert.deepEqual(web.control.rounds.slice(rounds).map(x => x.event), ["start", "pause", "resume", "finish"], "o que a tela pediu à API, na ordem");
    await settle(p, async () => await p.getByRole("button", {name:"Iniciar Foco da Zoe"}).isEnabled());await p.getByRole("button", {name:"Iniciar Foco da Zoe"}).click();await p.getByRole("region", {name:"Rodada de foco"}).waitFor();const second = web.control.rounds.at(-1).id;assert.equal((await tick()).roundId, second);
    await p.goto(web.origin + "/#dashboard");await p.getByRole("heading", {name:/Panorama|Continue/}).first().waitFor().catch(() => {});assert.equal((await tick()).roundId, null, "fora de Conversas a rodada não está na tela");await c.close();}

  // 390 and a tablet: nothing breaks.
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const [hash, region] of [["usuarios/uso", "Uso por pessoa"], ["usuarios/acessos", "Acessos por empresa"]]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("region", {name:region}).waitFor();await p.waitForTimeout(700);await t.clean(hash + " " + width);}
    await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, uso e acessos");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-usage OK");
