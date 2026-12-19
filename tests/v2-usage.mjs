// Uso e foco e Acessos da Central ADM (os da V1) e o sinal de uso da aba do cliente, no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json).
// O tempo só existe depois do primeiro sinal: antes dele é um traço, nunca um zero. O sinal sai só onde a sessão manda, a cada 30 s, e nunca com chave de operação.
import {pickDay} from "./fixtures/days.mjs";
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {usageText} from "../lib/users-rules.mjs";
import {hoursText} from "../lib/usage-rules.mjs";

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
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"O que resolver"}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const n = value => value.toLocaleString("pt-BR");
const reais = cents => "R$ " + (Number(cents) / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};
const rowsOf = region => region.getByRole("table").locator("tbody tr");

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
async function customer(scenario) {
  const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  await ctx.addCookies([{name:"sa2_session", value:web.open(scenario).token, domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
  return {p, ctx, errors, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
try {
  // Who uses it: the totals are the API's, the chart draws one measure at a time, and the list is by company (its people day by day), by person (its rounds of focus) or our own team.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/uso");const band = p.getByRole("region", {name:"Uso em números"});await band.waitFor();
    assert.deepEqual(await p.getByRole("tab").allInnerTexts().then(list => list.map(x => x.replace(/ \d+$/, ""))), ["Panorama", "Quem usa", "Online"]);assert.equal(await p.getByRole("tab", {name:"Quem usa"}).getAttribute("aria-selected"), "true");
    const data = await api(p, "usage?days=30"), s = data.summary, text = async () => (await band.innerText()).replace(/\s+/g, " "), numbers = await text();
    for (const piece of ["Pessoas com uso " + s.activeUsers + " de " + s.users, "Tempo de uso " + hoursText(s.usageMs), "Em foco " + hoursText(s.focusMs), "Conversas concluídas " + n(s.concluded) + " de " + n(s.opened) + " abertas"]) assert.ok(numbers.includes(piece), piece + " em " + numbers);
    assert.match(await p.locator("[title^='Medido desde']").first().getAttribute("title"), /Medido desde/);
    const chart = p.getByRole("region", {name:"Uso por dia"}), says = () => chart.getByRole("img").first().getAttribute("aria-label");assert.match(await says(), /^Tempo de uso/);
    await chart.getByText("Ver valores").click();assert.equal(await rowsOf(chart).count(), data.daily.length);assert.ok((await rowsOf(chart).last().innerText()).includes(usageText(data.daily.at(-1).usageMs)));
    for (const [label, name] of [["Conversas", /^Conversas abertas e concluídas/], ["Ganhos", /^Ganhos registrados/], ["Tempo", /^Tempo de uso/]]) {await chart.getByRole("button", {name:label, exact:true}).or(chart.getByRole("radio", {name:label, exact:true})).first().click();await settle(p, async () => name.test(await says()));}
    // By company, the first one with use already open: who used it on which day is in sight without a click.
    const comp = await api(p, "usage/companies?days=30"), firms = p.getByRole("region", {name:"Uso por cliente"}), lines = region => region.locator("ol[data-kind] > li"), who = region => lines(region).locator("a:has(+ small)").allInnerTexts();
    await firms.waitFor();assert.deepEqual(await who(firms), comp.items.map(x => x.name));
    for (const [i, x] of comp.items.entries()) {const line = (await lines(firms).nth(i).innerText()).replace(/\s+/g, " ");for (const piece of [x.activeUsers + " de " + x.memberCount + (x.memberCount === 1 ? " pessoa usou" : " pessoas usaram"), usageText(x.usageMs), n(x.concluded) + " de " + n(x.opened), reais(x.wonCents)]) assert.ok(line.includes(piece), x.name + ": " + piece + " em " + line);}
    const opened = comp.items.find(x => x.usageMs > 0);assert.equal(await firms.locator("li[data-open]").count(), 1);assert.ok((await firms.locator("li[data-open]").innerText()).includes(opened.people[0].name));
    await firms.getByRole("button", {name:"Fechar " + opened.name}).click();assert.equal(await firms.locator("li[data-open]").count(), 0);
    await p.getByPlaceholder("Nome da empresa").fill(comp.items[1].name);await settle(p, async () => (await lines(firms).count()) === 1);assert.deepEqual(await who(firms), [comp.items[1].name]);await p.getByPlaceholder("Nome da empresa").fill("");await settle(p, async () => (await lines(firms).count()) === comp.items.length);
    // By person: the order is asked of the API, the pages and the open person are in the address.
    const by = name => p.getByRole("radio", {name, exact:true}).or(p.getByRole("button", {name, exact:true})).first().click();
    await by("Pessoas");const people = p.getByRole("region", {name:"Uso por pessoa"});await people.waitFor();assert.match(p.url(), /por=pessoas/);assert.deepEqual(await who(people), data.items.map(x => x.name));
    for (const [i, x] of data.items.entries()) {const line = (await lines(people).nth(i).innerText()).replace(/\s+/g, " ");for (const piece of [usageText(x.usageMs), x.completed + " de " + x.rounds, reais(x.wonCents)]) assert.ok(line.includes(piece), x.name + ": " + piece + " em " + line);}
    await pick(p, "Ordenar o uso por", "Nome");const byName = await api(p, "usage?days=30&sort=name");await settle(p, async () => (await who(people))[0] === byName.items[0].name);assert.match(p.url(), /uordem=name/);await pick(p, "Ordenar o uso por", "Mais tempo de uso");await settle(p, async () => (await who(people))[0] === data.items[0].name);
    if (data.total > data.limit) {await people.getByRole("button", {name:"Próxima"}).click();const second = await api(p, "usage?days=30&page=2");await settle(p, async () => (await who(people))[0] === second.items[0].name);assert.match(p.url(), /pagina=2/);await people.getByRole("button", {name:"Anterior"}).click();await settle(p, async () => (await who(people))[0] === data.items[0].name);}
    await p.getByPlaceholder("Nome ou e-mail").fill("luísa");await settle(p, async () => (await lines(people).count()) === 1);assert.match(await lines(people).first().innerText(), /Luísa Lopes/);await p.getByPlaceholder("Nome ou e-mail").fill("");await settle(p, async () => (await lines(people).count()) === data.items.length);
    const first = data.items.find(x => x.rounds > 0) ?? data.items[0], rounds = await api(p, "usage?days=30&personId=" + first.id);await people.getByRole("button", {name:"Ver as rodadas de " + first.name}).click();await settle(p, async () => new RegExp("quem=" + first.id).test(p.url()));
    const list = p.getByRole("list", {name:"Rodadas de " + first.name});if (rounds.rounds.length) await settle(p, async () => (await list.getByRole("listitem").count()) === rounds.rounds.length);await people.getByRole("button", {name:"Fechar as rodadas de " + first.name}).click();await list.waitFor({state:"detached"});
    // Before the first signal nothing is measured: a dash, never a zero, and the page says so.
    await pick(p, "Período", "Personalizado");await pickDay(p, "2026-08-01");await pickDay(p, "2026-08-10");await settle(p, async () => (await text()).includes("ainda sem medição"));
    assert.equal(await p.locator("[title='O uso ainda não começou a ser medido.']").count(), 1);const dash = await text();assert.ok(dash.includes("Tempo de uso —") && dash.includes("Em foco —"), "traço, não zero: " + dash);assert.equal(/Tempo de uso 0/.test(dash), false);
    await settle(p, async () => (await lines(people).count()) > 0 && (await people.innerText()).includes("sem medição"));assert.equal(await people.getByText("0 min", {exact:true}).count(), 0, "nenhuma linha diz 0 min onde nada foi medido");
    await t.close();}

  // Online: who is in now, every company by how it stands, and when the people of the chosen one came in.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/acessos");const now = p.getByRole("region", {name:"Online agora"});await now.waitFor();
    const presence = await api(p, "presence"), listed = p.getByRole("list", {name:"Pessoas online"});await listed.waitFor();assert.equal(await listed.getByRole("listitem").count(), presence.online.length);assert.deepEqual(await listed.locator("a b").allInnerTexts(), presence.online.map(x => x.name));
    await settle(p, async () => (await p.getByRole("tab", {name:/^Online/}).innerText()).includes("Online " + presence.online.length));assert.equal((await now.locator("strong").innerText()).trim(), String(presence.online.length));
    const companies = (await api(p, "users?days=30")).companies, firms = p.getByRole("list", {name:"Clientes por acesso"}), rows = firms.getByRole("button");await rows.first().waitFor();assert.equal(await rows.count(), companies.length, "todos os clientes, com ou sem acesso");
    const inside = new Set(presence.online.map(x => x.companyId));if (inside.size) assert.ok(companies.filter(c => inside.has(c.id)).map(c => c.name).includes(await rows.first().locator("b").innerText()), "quem está dentro vem primeiro");
    const cut = name => p.getByRole("group", {name:"Quais clientes"}).or(p.getByLabel("Quais clientes")).first().getByText(name).first().click();await cut("Online");await settle(p, async () => (await rows.count()) === inside.size);await cut("Sem acesso");await settle(p, async () => {const all = await rows.allInnerTexts();return all.length > 0 && all.every(line => /Sem acesso há|Nunca entrou/.test(line));});await cut("Todas");await settle(p, async () => (await rows.count()) === companies.length);
    // The chosen company: the people by day and each time they came in, with the cut by role asked of the API.
    const other = companies.find(x => x.name === "Aurora Casa"), theirs = await api(p, "companies/" + other.id + "/accesses?days=30"), many = total => total + (total === 1 ? " entrada" : " entradas");await rows.filter({hasText:other.name}).click();const history = p.getByRole("region", {name:"Entradas de " + other.name});await history.waitFor();
    await settle(p, async () => (await history.innerText()).includes(many(theirs.total)));assert.match(await history.getByRole("img").first().getAttribute("aria-label"), /^Pessoas com acesso por dia/);assert.ok((await history.innerText()).includes(theirs.items[0].name));assert.match(p.url(), new RegExp("empresa=" + other.id));
    const managers = await api(p, "companies/" + other.id + "/accesses?days=30&role=manager");await history.getByText("Gestores", {exact:true}).first().click();await settle(p, async () => /papel=manager/.test(p.url()) && (managers.total ? (await history.innerText()).includes(many(managers.total)) : (await history.getByText("Ninguém entrou neste período").count()) === 1));
    await p.reload();await history.waitFor();assert.match(p.url(), new RegExp("empresa=" + other.id));
    await t.close();}
  {const t = await page(product), {p} = t;await signIn(t, product, "viewer");for (const hash of ["usuarios/uso", "usuarios/acessos"]) {await p.goto(product.origin + "/dashboard#" + hash);await p.getByRole("heading", {name:"Uso", level:1}).waitFor();await p.waitForTimeout(800);assert.equal(await p.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, hash);}await t.close();}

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
    for (const [hash, region] of [["usuarios/uso", "Uso por cliente"], ["usuarios/uso?por=pessoas", "Uso por pessoa"], ["usuarios/acessos", "Online agora"]]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("region", {name:region}).waitFor();await p.waitForTimeout(700);await t.clean(hash + " " + width);}
    await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, uso e acessos");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-usage OK");
