// A Visão geral da Central ADM (a da V1) no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json): o período, os quatro números, a saúde agora, o volume por dia,
// a composição das mensagens, o que está em andamento e os eventos recentes. Cada número da tela é conferido contra o que a API respondeu; as contas da equipe seguem embaixo.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {durationText, eventKinds, eventLines, perDay} from "../lib/panels-rules.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {},call => contract.look(call));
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
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};
const tile = (p, label) => p.getByRole("list", {name:"Números do período"}).getByRole("listitem").filter({hasText:label});

const web = await startOnboarding(bundle, {host, admin:true});
try {
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Saúde agora"}).waitFor();
    const data = await api(p, "overview?days=30"), an = data.analytics, ov = data.overview;
    assert.match(await p.locator("body").innerText(), /Atualizado agora\./);
    // The four numbers are the API's, each with its line.
    const conv = await tile(p, "Conversas analisadas").innerText();assert.ok(conv.includes(n(an.conversationsAnalyzed)) && conv.includes(an.completedRuns + " análises concluídas · Últimos 30 dias"), conv);
    const msg = await tile(p, "Mensagens processadas").innerText();assert.ok(msg.includes(n(an.messagesAnalyzed)) && msg.includes(n(perDay(an.messagesAnalyzed, data.period.days)) + " por dia, em média · Últimos 30 dias"), msg);
    const avg = await tile(p, "Tempo médio de análise").innerText();assert.ok(avg.includes(durationText(an.averageProcessingSeconds)) && avg.includes("Do início até a conclusão"), avg);
    const attention = await tile(p, "Precisam de atenção").innerText();assert.ok(attention.includes(String(ov.attentionRuns)) && attention.includes("Falhas, pausas e conexões perdidas"), attention);
    assert.equal(await tile(p, "Precisam de atenção").getByRole("link").getAttribute("href"), "#erros");assert.equal(await tile(p, "Tempo médio de análise").getByRole("link").getAttribute("href"), "#zoe/processamentos");
    // The health now.
    const health = (await p.getByRole("region", {name:"Saúde agora"}).innerText()).replace(/\s+/g, " ");
    for (const [label, value] of [["Em processamento", ov.activeRuns], ["WhatsApps conectados", ov.connectedWhatsapps], ["Empresas com WhatsApp conectado", ov.connectedCompanies + " de " + ov.totalCompanies], ["Usuários", ov.totalUsers]]) assert.ok(health.includes(label + " " + value), label);
    assert.match(health, /atualiza a cada 30 s/);
    // The volume per day: the chart says how many days and the total, the title says per day.
    const volume = p.getByRole("region", {name:"Volume processado por dia"});assert.match(await volume.getByRole("img").getAttribute("aria-label"), new RegExp("Mensagens processadas, " + data.analytics.daily.length + " dias, " + n(an.messagesAnalyzed) + " no total"));
    assert.match(await volume.innerText(), /Mensagens das análises concluídas · Últimos 30 dias\./);
    // The composition: only the text is stored, and the other formats say they are not measured.
    const comp = p.getByRole("region", {name:"Composição das mensagens"}), compText = (await comp.innerText()).replace(/\s+/g, " ");assert.ok(compText.includes("Textos " + n(an.content.text)), "textos");
    for (const label of ["Áudios", "Imagens", "Arquivos", "Vídeos e outros"]) assert.ok(compText.includes(label + " ainda não medido"), label);
    assert.match(await comp.getByRole("img").getAttribute("aria-label"), new RegExp(n(an.content.text) + " no total"));assert.match(compText, /A V2 guarda só o texto das mensagens/);
    // What is running: the two most recent, the rest counted, each opens the run.
    const running = p.getByRole("region", {name:"Em andamento agora"}), shown = data.ongoing.slice(0, 2);assert.equal(await running.getByRole("listitem").count(), shown.length);
    for (const [i, run] of shown.entries()) {const row = running.getByRole("listitem").nth(i);assert.ok((await row.innerText()).includes(run.company) && (await row.innerText()).includes(run.percent + "%"));assert.equal(await row.getByRole("link").getAttribute("href"), "#zoe/processamentos?abrir=" + run.id);}
    if (data.ongoing.length > 2) assert.match(await running.innerText(), new RegExp("Mais " + (data.ongoing.length - 2) + " em andamento"));assert.equal(await running.getByRole("link", {name:/^Ver todas/}).getAttribute("href"), "#zoe/processamentos");
    // The recent events: one row each, with the kind and the words of the V1.
    const events = p.getByRole("region", {name:"Eventos recentes"}), rows = events.getByRole("table").locator("tbody tr");assert.equal(await rows.count(), data.events.length);
    for (const [i, event] of data.events.entries()) {const lines = eventLines(event), text = await rows.nth(i).innerText();assert.ok(text.includes(lines.title) && text.includes(eventKinds[event.kind]), text);}
    // What the V2 keeps for the companies is still below, under its own heading.
    await p.getByRole("heading", {name:"Contas da equipe"}).waitFor();await p.getByRole("region", {name:"Precisam de você"}).waitFor();
    await t.close();}

  // The period asks the API for the window, in the address, and a half-chosen range asks nothing.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Saúde agora"}).waitFor();
    await pick(p, "Período", "Últimos 7 dias");await settle(p, async () => /periodo=7/.test(p.url()));const week = await api(p, "overview?days=7");
    await settle(p, async () => (await tile(p, "Conversas analisadas").innerText()).includes(n(week.analytics.conversationsAnalyzed) + "\n"));assert.match(await tile(p, "Conversas analisadas").innerText(), /Últimos 7 dias/);
    await p.reload();await p.getByRole("region", {name:"Saúde agora"}).waitFor();assert.equal((await p.getByRole("combobox", {name:"Período", exact:true}).innerText()).trim(), "Últimos 7 dias", "o período volta do endereço");
    await pick(p, "Período", "Hoje");await settle(p, async () => /periodo=1/.test(p.url()));const today = await api(p, "overview?days=1");   // what today holds depends on the hour: the tile says what the API says
    await settle(p, async () => (await tile(p, "Tempo médio de análise").innerText()).includes(durationText(today.analytics.averageProcessingSeconds)));
    if (today.analytics.averageProcessingSeconds === null) assert.match(await tile(p, "Tempo médio de análise").innerText(), /Nenhuma análise concluída neste período/);
    await pick(p, "Período", "Personalizado");await p.getByText("Escolha o primeiro e o último dia do período.").waitFor();const before = t.seen.length;
    await p.getByLabel("De", {exact:true}).fill("2026-11-10");await p.waitForTimeout(500);assert.equal(t.seen.slice(before).some(x => /overview\?.*from=/.test(x.url)), false, "meio período não pergunta nada");
    await p.getByLabel("Até", {exact:true}).fill("2026-11-20");await p.getByRole("region", {name:"Saúde agora"}).waitFor();assert.ok(t.seen.some(x => /overview\?.*from=2026-11-10&to=2026-11-20/.test(x.url)));await t.close();}

  // Who only sees reads it all; 390 and a tablet: nothing breaks.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Eventos recentes"}).waitFor();await t.close();}
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Eventos recentes"}).waitFor();await p.waitForTimeout(600);await t.clean("visão geral " + width);await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, visão geral");
} finally {await browser.close();await web.close();}
console.log("v2-overview OK");
