// The cut point on the compiled bundle, over the fixture that follows the contract of the package (openapi-corte.json): the line of the store's pace and the cut in the conversation, the mark and the filter in the lists, and the card of the Dashboard.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {scenarios,startOnboarding} from "./fixtures/onboarding/server.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-corte.json"));
recordApi(() => {},call => contract.look(call));
async function open(web, {width = 1440, dark = false, as}) {
  const ctx = await browser.newContext({viewport:{width,height:width < 600 ? 844 : 900},locale:"pt-BR",reducedMotion:"reduce"}), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);page.on("pageerror",error => errors.push(error.message));
  page.on("response",response => {if (response.status() === 404) errors.push("404 " + new URL(response.url()).pathname);});
  if (dark) await page.addInitScript(() => localStorage.setItem("sales-v2-integrated-theme","dark"));
  await ctx.addCookies([{name:"sa2_session",value:web.open(as).token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
  return {page,ctx,errors,async clean(name) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),name + " ultrapassa " + width);
  },async close() {assert.deepEqual(errors,[]);await ctx.close();}};
}
// The words are readable on the paper they are on, in light and in dark.
const ratio = (page, selector) => page.locator(selector).first().evaluate(el => {
  // Colours from color-mix() come as color(srgb 0.2 0.4 0.1), on a scale of 0 to 1.
  const parse = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(n => value.startsWith("color(") ? n * 255 : n), lum = ([r, g, b]) => [r,g,b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126,.7152,.0722][i], 0);
  let ground = el;while (ground && /rgba\(.*, 0\)|transparent/.test(getComputedStyle(ground).backgroundColor)) ground = ground.parentElement;
  const a = lum(parse(getComputedStyle(el).color)), b = lum(parse(getComputedStyle(ground).backgroundColor));
  return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
});
const thread = page => page.getByRole("region",{name:"Mensagens da conversa"});
// The conversation is the chat (messages and composer) with the reading of the Zoe beside it; on a narrow screen they are two panes with a switch. The summary of the cut is the head of the reading.
const reading = async page => {const pane = page.getByRole("button",{name:"Leitura da Zoe",exact:true});if (await pane.isVisible().catch(() => false)) await pane.click();return page.getByRole("complementary",{name:"Leitura da Zoe"});};
const chat = async page => {const pane = page.getByRole("button",{name:"Conversa",exact:true});if (await pane.isVisible().catch(() => false)) await pane.click();};
const sequence = log => log.evaluate(el => [...el.children].map(child => child.matches("[data-cutoff]") ? "linha" : child.matches("[data-pace-cut]") ? "corte" : child.matches("[data-out]") ? (child.querySelector("p")?.textContent ?? "").slice(0,14) : "-"));
const row = (page, name) => page.locator('a[href^="#entrada/todos/"]').filter({hasText:name});

const web = await startOnboarding(bundle,{host});
try {
  for (const [width, dark] of [[1440,false],[390,false],[1440,true],[390,true]]) {
    const label = width + (dark ? " escuro" : "");
    // The lists: the mark on two rows, and the filter that stays in the address.
    {const t = await open(web,{width,dark,as:"corte-lista"}), {page} = t;await page.goto(web.origin + "/#entrada");await row(page,"Marina Costa").waitFor();
      assert.equal(await page.locator("[data-pace-mark]").count(),2,label + ": a marca está nas duas conversas");
      assert.equal(await page.locator('[data-pace-mark="waiting"]').count(),1);assert.equal(await page.locator('[data-pace-mark="answered"]').count(),1);
      assert.ok((await row(page,"Marina Costa").innerText()).includes("Passou do tempo · esperando"));assert.ok((await row(page,"Rafael Nunes").innerText()).includes("Passou do tempo · respondida"));assert.equal(await row(page,"Bianca Rocha").locator("[data-pace-mark]").count(),0);
      const looks = await page.locator("[data-pace-mark]").evaluateAll(list => list.map(el => [el.dataset.paceMark,getComputedStyle(el).fontSize,getComputedStyle(el).color]));
      assert.deepEqual(looks.map(x => x[1]),["12px","12px"],label + ": a marca tem o tamanho da linha de cima");assert.notEqual(looks[0][2],looks[1][2],label + ": esperando é verde, respondida é cinza");
      assert.ok(await ratio(page,'[data-pace-mark="waiting"]') >= 4.5 && await ratio(page,'[data-pace-mark="answered"]') >= 4.5,label + ": as marcas são legíveis");
      await t.clean(label + " lista");
      const choices = page.getByRole("group",{name:"Filtro da caixa"});assert.deepEqual(await choices.getByRole("button").allInnerTexts(),["Todas","Favoritas","Passou do tempo"],label + ": é a terceira opção da linha");
      const toggle = choices.getByRole("button",{name:"Passou do tempo"});assert.equal(await toggle.getAttribute("aria-pressed"),"false");
      await toggle.click();await row(page,"Bianca Rocha").waitFor({state:"detached"});assert.equal(await page.locator('a[href^="#entrada/todos/"]').count(),2);
      assert.equal(new URL(page.url()).searchParams.get("passou"),"1","o filtro entra no endereço");
      await page.reload();await row(page,"Marina Costa").waitFor();assert.equal(await page.getByRole("group",{name:"Filtro da caixa"}).getByRole("button",{name:"Passou do tempo"}).getAttribute("aria-pressed"),"true","volta ao recarregar");assert.equal(await page.locator('a[href^="#entrada/todos/"]').count(),2);
      // It combines with the search; choosing another view of the row takes it out of the address.
      await page.getByPlaceholder("Buscar conversas…").fill("marina");await page.waitForFunction(() => document.querySelectorAll('a[href^="#entrada/todos/"]').length === 1);assert.equal(await row(page,"Marina Costa").count(),1);await page.getByPlaceholder("Buscar conversas…").fill("");await page.waitForFunction(() => document.querySelectorAll('a[href^="#entrada/todos/"]').length === 2);
      await choices.getByRole("button",{name:"Favoritas"}).click();await page.getByText("Nenhuma conversa encontrada").waitFor();assert.equal(await page.locator('a[href^="#entrada/todos/"]').count(),0);
      assert.equal(new URL(page.url()).searchParams.has("passou"),false);assert.equal(await toggle.getAttribute("aria-pressed"),"false");
      await page.getByRole("button",{name:"Mostrar todas"}).click();await row(page,"Bianca Rocha").waitFor();assert.equal(await choices.getByRole("button",{name:"Todas"}).getAttribute("aria-pressed"),"true");
      // By keyboard.
      await toggle.focus();await page.keyboard.press("Space");await row(page,"Bianca Rocha").waitFor({state:"detached"});await choices.getByRole("button",{name:"Todas"}).focus();await page.keyboard.press("Space");await row(page,"Bianca Rocha").waitFor();
      // The Radar shows the mark, and reads the same list.
      await page.goto(web.origin + "/#radar");await page.reload();await page.locator("[data-pace-mark]").first().waitFor();assert.equal(await page.locator("[data-pace-mark]").count(),2);await t.clean(label + " radar");
      // The Radar has the same option, with the same address, and asks the API for it.
      const radarChoices = page.getByRole("group",{name:"Situação da negociação"}), asked = [];page.on("request",request => {if (/passedStorePace=true/.test(request.url())) asked.push(new URL(request.url()).pathname);});
      const radarPassed = radarChoices.getByRole("button",{name:"Passou do tempo"});assert.equal(await radarPassed.getAttribute("aria-pressed"),"false");await radarPassed.click();
      await page.waitForFunction(() => document.querySelectorAll("[data-pace-mark]").length === 2 && !/Paulo Siqueira|Bianca Rocha/.test(document.body.innerText));assert.deepEqual([...new Set(asked)],["/api/v2/radar"],label + ": o Radar pede ao API");
      assert.equal(new URL(page.url()).searchParams.get("passou"),"1","o filtro do Radar entra no endereço");await page.reload();await page.locator("[data-pace-mark]").first().waitFor();assert.equal(await radarChoices.getByRole("button",{name:"Passou do tempo"}).getAttribute("aria-pressed"),"true","volta ao recarregar");
      await radarChoices.getByRole("button",{name:"Todas"}).click();await page.getByText("Paulo Siqueira").first().waitFor();assert.equal(new URL(page.url()).searchParams.has("passou"),false);
      await t.close();}
    // The conversation that was answered: the line sits at its instant, then the cut, and what came after carries the impact.
    {const t = await open(web,{width,dark,as:"corte-lista"}), {page} = t;await page.goto(web.origin + "/#entrada");await row(page,"Rafael Nunes").click();
      const log = thread(page), rule = log.locator("[data-cutoff]");await rule.waitFor();
      assert.equal(await rule.getByText("Passou do tempo da loja").count(),1);assert.match(await rule.locator("time").innerText(),/\d\d:\d\d/);
      assert.match(await rule.innerText(),/Depois do primeiro retorno, a loja responde em cerca de 5 minutos dentro do expediente\. Depois desta linha é onde a Zoe gera impacto\./);
      assert.equal(await rule.getByText("Nada registrado depois do corte").count(),0);
      const order = await sequence(log), at = order.indexOf("linha");
      assert.deepEqual(order.slice(at - 1,at + 3),["a verde. ainda","linha","corte","Tem sim, na co"],label + ": a linha fica no ponto exato");
      const pill = log.locator("[data-pace-cut]");assert.match(await pill.getAttribute("aria-label"),/^Ponto de corte em \d\d\/\d\d às \d\d:\d\d: 8 h de conversa, quanto duravam as que não fechavam\. A partir daqui, venda com a Zoe\.$/,label + ": a conversa passa de um dia ao outro, a pílula diz o dia");
      assert.match(await pill.innerText(),/^Ponto de corte · \d\d\/\d\d · \d\d:\d\d$/);
      assert.ok((await log.innerText()).includes("Oi, Rafael!") && !(await log.innerText()).includes("Marina"),label + ": cada conversa cumprimenta o seu cliente");assert.equal(await pill.getAttribute("role"),"separator");
      const impact = await log.locator("[data-out]").evaluateAll(list => list.map(item => getComputedStyle(item).borderLeftWidth));assert.deepEqual(impact.slice(-3),["2px","2px","2px"],"o que veio depois leva o traço de impacto");assert.notEqual(impact[0],"2px");
      assert.ok(await ratio(page,"[data-cutoff] strong") >= 4.5 && await ratio(page,"[data-pace-cut] span") >= 4.5,label + ": a linha e a pílula são legíveis");
      // The summary of the V1 at the top of the reading: which side of the cut it is on, and when. The count of the assistant's messages is not drawn: the API does not mark them.
      const aside = await reading(page), summary = aside.locator("[data-pace-summary]");assert.match(await summary.innerText(),/^Depois do corte\s*corte \d\d:\d\d$/,label + ": o resumo diz de que lado do corte está");assert.equal(await summary.getByText(/Zoe \d+\/\d+/).count(),0);
      assert.ok(await ratio(page,"[data-pace-summary] small") >= 4.5 && await ratio(page,"[data-pace-summary] [data-tone], [data-pace-summary] span span") >= 4.5,label + ": o resumo é legível");
      const first = await page.evaluate(() => {const el = document.querySelector("[data-pace-summary]"), side = document.querySelector('aside[aria-label="Leitura da Zoe"]');return el.getBoundingClientRect().top <= side.getBoundingClientRect().top + 60;});assert.equal(first,true,label + ": o resumo abre a leitura");
      await summary.locator("[tabindex]").focus();await page.keyboard.press("Shift+Tab");await page.keyboard.press("Tab");
      const why = page.locator('[role="tooltip"]').filter({visible:true}).first();await why.waitFor();assert.equal(await why.innerText(),"Ponto de corte: 8 h de conversa. É quanto duravam, em média, as conversas desta empresa que não fecharam. Uma venda depois dele conta com a Zoe, quem quer que tenha mandado a mensagem.");await page.keyboard.press("Escape");await chat(page);
      await t.clean(label + " conversa");await rule.scrollIntoViewIfNeeded();
      if (width === 1440 && !dark) {await page.screenshot({path:"logs/corte-conversa.png"}).catch(() => {});}
      await t.close();}
    // The one still waiting: the line closes the thread and says the customer waits.
    {const t = await open(web,{width,dark,as:"corte-lista"}), {page} = t;await page.goto(web.origin + "/#entrada");await row(page,"Marina Costa").click();
      const log = thread(page), rule = log.locator("[data-cutoff]");await rule.waitFor();const order = await sequence(log);
      assert.ok((await log.innerText()).includes("Oi, Marina!"));
      assert.equal(order.at(-1),"linha",label + ": a linha fecha a conversa");assert.equal(await rule.getByText("Nada registrado depois do corte: o cliente segue esperando.").count(),1);
      assert.equal(await log.locator("[data-out]").evaluateAll(list => list.filter(item => getComputedStyle(item).borderLeftWidth === "2px").length),0);
      await t.close();}
    // The card.
    {const t = await open(web,{width,dark,as:"corte-dash"}), {page} = t;await page.goto(web.origin + "/#dashboard");const card = page.getByRole("region",{name:"Ponto de corte"});await card.waitFor();
      assert.match(await card.innerText(),/fixado em \d\d\/\d\d/);assert.match(await card.innerText(),/vendas de \d\d\/\d\d a \d\d\/\d\d/);
      assert.deepEqual(await card.locator("dd").allInnerTexts(),["8 h","42%","R$ 1.875","R$ 420"]);
      assert.deepEqual(await card.locator("dt").allInnerTexts(),["duração média de uma conversa sem venda","das conversas sem venda foram abandonadas","3 vendas recuperadas depois do corte","1 venda fechada antes do corte"]);
      const split = card.locator("[data-cut-split]");assert.equal(await split.innerText().then(text => text.replace(/\s+/g," ")),"Das 48 conversas que pararam sem venda antes da Zoe: 42% abandonadas 42% o vendedor retomou 16% o cliente voltou sozinho");
      assert.ok(await ratio(page,"[data-pace-credit] [data-by=zoe] dd") >= 4.5,label + ": o valor recuperado é legível");
      // The explanation of the tag opens with the keyboard.
      const tag = card.getByText(/fixado em/);await tag.focus();await page.keyboard.press("Shift+Tab");await page.keyboard.press("Tab");assert.ok(await tag.evaluate(el => el === document.activeElement),"a etiqueta recebe o foco do teclado");const tip = page.locator('[role="tooltip"]').filter({visible:true}).first();await tip.waitFor();assert.match(await page.evaluate(id => document.getElementById(id.split(" ").at(-1))?.textContent ?? "",await tag.getAttribute("aria-describedby")),/^O ponto de corte é 8 h/,"o leitor de tela lê a explicação");assert.match(await tip.innerText(),/^O ponto de corte é 8 h: é quanto durava, em média/);assert.match(await tip.innerText(),/Medido em 48 conversas de \d\d\/\d\d a \d\d\/\d\d, antes da Zoe; 42% delas foram abandonadas/);
      await t.clean(label + " dashboard");await t.close();}
  }
  // Provisional, empty, a seller, and the key off.
  {const t = await open(web,{as:"corte-prov"}), {page} = t;await page.goto(web.origin + "/#dashboard");const card = page.getByRole("region",{name:"Ponto de corte"});await card.waitFor();
    assert.match(await card.innerText(),/provisório · 12 conversas/);assert.match(await card.innerText(),/Das 12 conversas que pararam sem venda antes da Zoe:/);await t.close();}
  {const t = await open(web,{as:"corte-vazio"}), {page} = t;await page.goto(web.origin + "/#dashboard");await page.getByText("Oportunidades no Radar").waitFor();await page.waitForTimeout(500);assert.equal(await page.getByRole("region",{name:"Ponto de corte"}).count(),0,"corte nulo: o card não aparece");await t.close();}
  {const t = await open(web,{as:"corte-vendedor"}), {page} = t;await page.goto(web.origin + "/#dashboard");const card = page.getByRole("region",{name:"Ponto de corte"});await card.waitFor();
    assert.deepEqual(await card.locator("dt").allInnerTexts(),["duração média de uma conversa sem venda","das conversas sem venda foram abandonadas","1 venda recuperada depois do corte","0 vendas fechadas antes do corte"],"o vendedor só vê as vendas dele");
    assert.deepEqual(await card.locator("dd").allInnerTexts(),["8 h","42%","R$ 625","R$ 0"]);await page.goto(web.origin + "/#entrada");await row(page,"Marina Costa").waitFor();assert.equal(await page.locator("[data-pace-mark]").count(),2);await t.close();}
  {const t = await open(web,{as:"corte-desligado"}), {page} = t;const calls = [];page.on("request",request => {const path = new URL(request.url()).pathname;if (path.startsWith("/api/v2/")) calls.push(path.slice(8) + new URL(request.url()).search);});
    await page.goto(web.origin + "/#entrada");await row(page,"Marina Costa").waitFor();
    assert.equal(await page.locator("[data-pace-mark]").count(),0);assert.equal(await page.getByRole("button",{name:"Passou do tempo"}).count(),0,"sem a chave, sem filtro");
    await row(page,"Marina Costa").click();await thread(page).waitFor();assert.equal(await page.locator("[data-cutoff],[data-pace-cut]").count(),0,"sem a chave, a conversa é só as mensagens");
    await page.goto(web.origin + "/#dashboard");await page.getByText("Oportunidades no Radar").waitFor();assert.equal(await page.getByRole("region",{name:"Ponto de corte"}).count(),0);
    assert.equal(calls.some(call => /cut-point|passedStorePace/.test(call)),false,"sem a chave, nada do corte é pedido: " + calls.join(" "));await t.close();}
  // Whose the sale is: after the cut, the assistant's; before it, the team's.
  for (const [as, title] of [["corte-ganho","Ganho com a Zoe"],["corte-ganho-equipe","Ganho da equipe"]]) {
    const t = await open(web,{as}), {page} = t;await page.goto(web.origin + "/#entrada");await row(page,"Rafael Nunes").click();const summary = (await reading(page)).locator("[data-pace-summary]");await summary.waitFor();
    assert.match(await summary.innerText(),new RegExp("^" + title + "\\s*corte \\d\\d:\\d\\d$"));assert.equal(await summary.getAttribute("data-by"),as === "corte-ganho" ? "zoe" : "team");
    await t.close();}
  // The period of the card: seven, fifteen, thirty, sixty and ninety days. Changing it keeps the screen as it is until the new numbers come.
  {const t = await open(web,{as:"corte-lento"}), {page} = t, asked = [];page.on("request",request => {if (/\/cut-point/.test(request.url())) asked.push(new URL(request.url()).search);});
    await page.goto(web.origin + "/#dashboard");const card = page.getByRole("region",{name:"Ponto de corte"});await card.waitFor();
    const periods = card.getByRole("group",{name:"Período das vendas"});assert.deepEqual(await periods.getByRole("button").allInnerTexts(),["7 dias","15 dias","30 dias","60 dias","90 dias"]);assert.equal(await periods.getByRole("button",{name:"7 dias"}).getAttribute("aria-pressed"),"true");
    const box = () => card.evaluate(el => {const r = el.getBoundingClientRect();return [Math.round(r.top + scrollY),Math.round(r.height)];}), before = await box();
    await page.evaluate(() => {const el = document.querySelector("[data-pace-credit]");window.__card = el;window.__gone = false;new MutationObserver(() => {if (!el.isConnected) window.__gone = true;}).observe(document.body,{childList:true,subtree:true});});
    const tail = await page.getByText(/^vendas de \d\d\/\d\d a \d\d\/\d\d$/).innerText();
    await periods.getByRole("button",{name:"30 dias"}).click();await page.waitForTimeout(300);
    assert.equal(await periods.getByRole("button",{name:"30 dias"}).getAttribute("aria-pressed"),"true");assert.equal(await card.getAttribute("aria-busy"),"true");
    assert.deepEqual(await card.locator("dd").allInnerTexts(),["8 h","42%","R$ 1.875","R$ 420"],"enquanto os novos não chegam, os de antes");assert.deepEqual(await box(),before,"a tela não pula");
    await page.waitForFunction(() => document.querySelector("[data-pace-credit]")?.getAttribute("aria-busy") === null);
    assert.deepEqual(await card.locator("dd").allInnerTexts(),["8 h","42%","R$ 8.036","R$ 1.800"]);assert.deepEqual(await card.locator("dt").allInnerTexts(),["duração média de uma conversa sem venda","das conversas sem venda foram abandonadas","13 vendas recuperadas depois do corte","4 vendas fechadas antes do corte"]);
    assert.notEqual(await page.getByText(/^vendas de \d\d\/\d\d a \d\d\/\d\d$/).innerText(),tail,"o período do texto acompanha");assert.deepEqual(await box(),before,"depois de trocar, no mesmo lugar");assert.equal(await page.evaluate(() => window.__gone),false,"o card nem piscou: é o mesmo");assert.ok(asked.includes("?days=30"),asked.join(" "));
    for (const days of ["15","60","90"]) {await periods.getByRole("button",{name:days + " dias"}).click();await page.waitForFunction(day => document.querySelector("[data-pace-credit]")?.dataset.days === day && document.querySelector("[data-pace-credit]").getAttribute("aria-busy") === null,days);}
    await t.clean("período");await t.close();}
  const wrong = contract.report();
  for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong,[],"a prévia diverge do contrato do pacote do corte");
  console.log(contract.seen.size + " respostas conferidas no contrato do corte");
  console.log("v2-cut-point OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const page of ctx.pages()) console.error("--- " + page.url() + "\n" + (await page.locator("body").innerText().catch(() => "")).slice(0,700));
} finally {
  await Promise.race([browser.close().catch(() => {}),new Promise(done => setTimeout(done,10000))]);
  process.exit();
}
