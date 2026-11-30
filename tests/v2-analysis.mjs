// The analysis of the company on the compiled bundle (frequency and period), over the fixture that follows the contract of the package (openapi-analise.json):
// the step of the sign-up in the standard look, the choice that a floor tightens without erasing, the skip, the other looks that skip it, and the same choice in Ajustes › Operação › Configuração da Zoe, with the one button that saves and starts the reading.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {blockedWords, cadenceLabel, dayStrip, effectiveLine, heatmap, openHoursOf, perDayLine, reasonWords, windowLabel} from "../lib/reading-settings.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-analise.json"));
recordApi(() => {},call => contract.look(call));
async function open(web, {width = 1440, dark = false, as, experience}) {
  const ctx = await browser.newContext({viewport:{width,height:width < 600 ? 844 : 1000},locale:"pt-BR",timezoneId:"UTC",reducedMotion:"reduce"}), page = await ctx.newPage(), errors = [], calls = [];
  page.setDefaultTimeout(15000);page.on("pageerror",error => errors.push(error.message));
  page.on("response",response => {if (response.status() === 404 && !/\/api\/v2\/reading-settings/.test(response.url())) errors.push("404 " + new URL(response.url()).pathname);});
  page.on("request",request => {if (/\/api\/v2\/(?:reading-settings|onboarding$|diagnostics$)/.test(request.url()) && request.method() !== "GET") calls.push({method:request.method(), path:new URL(request.url()).pathname.replace("/api/v2/", ""), body:JSON.parse(request.postData() ?? "null")});});
  if (dark) await page.addInitScript(() => localStorage.setItem("sales-v2-integrated-theme","dark"));
  await ctx.addCookies([{name:"sa2_session",value:web.open(as,experience ? {experience} : undefined).token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
  return {page,ctx,errors,calls,async clean(name) {assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),name + " ultrapassa " + width);},async close() {assert.deepEqual(errors,[]);await ctx.close();}};
}
const group = (page, name) => page.getByRole("radiogroup",{name});
const on = group => group.getByRole("radio",{checked:true});
const api = (page, path) => page.evaluate(async path => {const s = await (await fetch("/api/v2/session")).json();return (await fetch("/api/v2/" + path,{headers:{"X-V2-Context":s.user.id + "/" + s.workspace.id}})).json();},path);

// The rules without a screen: the words, the floor, the picture.
{const data = {cadenceMinutes:30, effective:{cadenceMinutes:120, windowDays:30, reason:"trial_limit"}};
  assert.equal(effectiveLine(data), "Lendo a cada 2 horas: o teste cabe no limite de leitura.");assert.equal(effectiveLine({cadenceMinutes:60, effective:{cadenceMinutes:60, windowDays:7, reason:null}}), null);
  assert.deepEqual([5, 10, 15, 30, 60, 120, 360, 720, 1440].map(cadenceLabel), ["5 min", "10 min", "15 min", "30 min", "1 hora", "2 horas", "6 horas", "12 horas", "1 vez por dia"]);
  assert.deepEqual([7, 15, 30, 60, 90].map(windowLabel), ["7 dias", "15", "30", "60", "90"]);
  assert.equal(JSON.stringify(Object.values(reasonWords).concat(Object.values(blockedWords))).match(/US\$|dólar|real\b|Evolution|acalma/i), null, "nada de dólar, fornecedor nem silêncio");
  const open = Array.from({length:24}, (_, h) => h >= 8 && h < 18), strip = dayStrip(60, "08:00", open);assert.equal(perDayLine(strip), "24 leituras por dia, 10 com a loja aberta");
  assert.equal(perDayLine(dayStrip(360, "08:00", open)), "4 leituras por dia, 1 com a loja aberta");assert.equal(perDayLine(dayStrip(1440, "09:30", open)), "1 leitura por dia, 1 com a loja aberta");assert.equal(perDayLine(dayStrip(30, "08:00", null)), "48 leituras por dia");assert.equal(perDayLine(dayStrip(30, "08:00", open)), "48 leituras por dia, 20 com a loja aberta");
  assert.equal(heatmap(30, new Date(2026, 10, 24)).flat().filter(Boolean).filter(x => x.state !== "out").length, 30, "os dias do período, hoje incluso");assert.equal(openHoursOf({days:[{open:false}]}, () => null), null);}

const web = await startOnboarding(bundle,{host});
try {
  // The step: after the hours, before the WhatsApp; history and frequency as chips; the picture beside; the words of the skip.
  {const t = await open(web,{as:"ana-padrao"}), {page} = t;await page.goto(web.origin + "/#configurar/analise");await page.getByRole("heading",{name:"Como a Zoe analisa?",level:1}).waitFor();
    assert.equal(await page.title(), "Análise · Sales Analyzer");const steps = await page.getByRole("list",{name:"Etapas anteriores"}).innerText();assert.match(steps, /Empresa[\s\S]*Horário/);assert.match(await page.getByRole("list",{name:"Próximas etapas"}).innerText(), /WhatsApp[\s\S]*Primeira leitura/);
    const history = group(page,"Quanto do histórico"), often = group(page,"De quanto em quanto tempo");
    assert.deepEqual(await history.getByRole("radio").allInnerTexts(), ["7 dias", "15", "30", "60", "90"]);assert.deepEqual(await often.getByRole("radio").allInnerTexts(), ["5 min", "10 min", "15 min", "30 min", "1 hora", "2 horas", "6 horas", "12 horas", "1 vez por dia"]);
    assert.equal(await on(history).innerText(), "7 dias", "o padrão é 7 dias");assert.equal(await on(often).innerText(), "1 hora", "e de hora em hora");
    assert.match(await page.locator("body").innerText(), /Você muda quando quiser\.[\s\S]*Com a loja fechada, no máximo de hora em hora\.[\s\S]*Se pular, a Zoe lê 7 dias e volta de hora em hora\./);
    const scene = page.locator("aside");assert.match(await scene.innerText(), /Últimos 7 dias[\s\S]*A cada 1 hora[\s\S]*24 leituras por dia, 10 com a loja aberta[\s\S]*Se o celular só tiver 20 dias de conversa, começo dali e aviso\./);
    // A choice moves the picture.
    await history.getByRole("radio",{name:"30 dias"}).click();await often.getByRole("radio",{name:"6 horas"}).click();
    assert.match(await scene.innerText(), /Últimos 30 dias[\s\S]*A cada 6 horas[\s\S]*4 leituras por dia, 1 com a loja aberta/);assert.equal(await scene.locator('[data-state="in"], [data-state="today"]').count(), 30);
    assert.equal(await page.getByLabel("Horário da leitura").count(), 0, "o horário só aparece na leitura diária");
    await often.getByRole("radio",{name:"1 vez por dia"}).click();await page.getByLabel("Horário da leitura").waitFor();assert.match(await scene.innerText(), /Uma vez por dia[\s\S]*1 leitura por dia/);
    await often.getByRole("radio",{name:"6 horas"}).click();
    // Nothing of money, of the provider or of the silence of the AI.
    assert.equal((await page.locator("body").innerText()).match(/US\$|R\$|dólar|Evolution|acalm/i), null, "a tela não fala de custo, fornecedor nem silêncio");
    await page.getByRole("button",{name:"Continuar",exact:true}).click();await page.waitForURL(/#configurar\/whatsapp$/);
    const put = t.calls.find(call => call.method === "PUT");assert.deepEqual(put, {method:"PUT", path:"reading-settings", body:{version:0, cadenceMinutes:360, dailyTime:"08:00", windowDays:30}});
    assert.match(await page.getByRole("list",{name:"Etapas anteriores"}).innerText(), /Análise\s*30 dias, a cada 6 horas/, "a resposta fica no resumo");
    await page.getByRole("button",{name:"Editar Análise"}).click();await page.getByRole("heading",{name:"Como a Zoe analisa?"}).waitFor();assert.equal(await on(group(page,"Quanto do histórico")).innerText(), "30");
    await t.clean("análise");await t.close();}

  // Skipping takes the default and says so; the step stays "skipped" and the setup goes on.
  {const t = await open(web,{as:"ana-padrao"}), {page} = t;await page.goto(web.origin + "/#configurar/analise");await page.getByRole("button",{name:"Pular"}).click();await page.waitForURL(/#configurar\/whatsapp$/);
    assert.deepEqual(t.calls.find(call => call.path === "onboarding").body.skip, "analysis");assert.match(await page.getByRole("list",{name:"Etapas anteriores"}).innerText(), /Análise\s*Deixado para depois/);
    assert.equal(t.calls.some(call => call.method === "PUT"), false, "pular não grava escolha");await t.close();}

  // The size of the account asks for a longer interval: the short ones stay on the screen, off, with the reason.
  {const t = await open(web,{as:"ana-piso"}), {page} = t;await page.goto(web.origin + "/#configurar/analise");const often = group(page,"De quanto em quanto tempo");await often.waitFor();
    for (const label of ["5 min", "10 min", "15 min", "30 min"]) assert.equal(await often.getByRole("radio",{name:label,exact:true}).isDisabled(), true, label);
    for (const label of ["1 hora", "2 horas", "1 vez por dia"]) assert.equal(await often.getByRole("radio",{name:label,exact:true}).isDisabled(), false, label);
    assert.match(await page.locator("main").innerText(), /O tamanho da conta ou o teste pedem um intervalo maior\./);assert.equal(await often.getByRole("radio",{name:"30 min"}).getAttribute("title"), "O tamanho da conta ou o teste pedem um intervalo maior.");
    await often.getByRole("radio",{name:"30 min",exact:true}).click({force:true});assert.equal(await on(often).innerText(), "1 hora", "o que não cabe não se escolhe");await t.close();}

  // The trial tightens a saved choice: what holds now is said, with the reason, and the choice stays.
  {const t = await open(web,{as:"ana-teste"}), {page} = t;await page.goto(web.origin + "/#configurar/analise");const often = group(page,"De quanto em quanto tempo");await often.waitFor();
    assert.equal(await on(often).innerText(), "30 min", "a escolha da pessoa não some");assert.equal(await on(group(page,"Quanto do histórico")).innerText(), "30");
    const note = page.getByRole("status").filter({hasText:/Lendo a cada 2 horas/});assert.match(await note.innerText(), /Lendo a cada 2 horas: o teste cabe no limite de leitura\.\s*A sua escolha fica guardada: quando o motivo passa, ela volta sozinha\./);
    assert.match(await page.locator("aside").innerText(), /A cada 2 horas[\s\S]*12 leituras por dia/, "o desenho mostra como lê de fato");
    assert.equal(await page.locator("body").innerText().then(text => /US\$|R\$/.test(text)), false);await t.close();}

  // Another person saved first: the screen reads what is chosen now, says so, and the next save goes through.
  {const t = await open(web,{as:"ana-padrao"}), {page} = t;await page.goto(web.origin + "/#configurar/analise");await group(page,"Quanto do histórico").waitFor();
    await page.evaluate(async () => {const s = await (await fetch("/api/v2/session")).json();await fetch("/api/v2/reading-settings",{method:"PUT",headers:{"Content-Type":"application/json","X-V2-Context":s.user.id + "/" + s.workspace.id,"Idempotency-Key":crypto.randomUUID()},body:JSON.stringify({version:0,cadenceMinutes:720,dailyTime:"08:00",windowDays:90})});});
    await group(page,"Quanto do histórico").getByRole("radio",{name:"15 dias"}).click();await page.getByRole("button",{name:"Continuar",exact:true}).click();
    await page.getByRole("status").filter({hasText:"Outra pessoa mudou a análise"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Como a Zoe analisa?"}).count(), 1, "continua na mesma tela");
    await page.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-labelledby*="Quanto"] [aria-checked="true"]')?.textContent === "90");
    await page.getByRole("button",{name:"Continuar",exact:true}).click();await page.waitForURL(/#configurar\/whatsapp$/);await t.close();}

  // The other looks do not draw the step: the API is told to take the default, once, and the setup goes on.
  for (const look of ["conversa", "frase"]) {const t = await open(web,{as:"ana-padrao",experience:look}), {page} = t;await page.goto(web.origin + "/#configurar");
    for (let i = 0; i < 40; i++) {if ((await api(page,"onboarding")).steps.find(step => step.id === "analysis").state === "skipped") break;await page.waitForTimeout(150);}
    assert.equal((await api(page,"onboarding")).steps.find(step => step.id === "analysis").state, "skipped", look + ": o padrão vale");
    assert.equal(t.calls.filter(call => call.path === "onboarding" && call.body?.skip === "analysis").length, 1, look + ": uma vez só");assert.equal(await page.getByRole("heading",{name:"Como a Zoe analisa?"}).count(), 0, look + ": a tela é só do modelo padrão");
    assert.equal(t.calls.some(call => call.method === "PUT"), false);await t.close();}

  // Without the key (no capability): no step, no request, no section.
  {const t = await open(web,{as:"hor-sabado"}), {page} = t, asked = [];page.on("request",request => {if (/reading-settings/.test(request.url())) asked.push(request.url());});
    await page.goto(web.origin + "/#configurar/horario");await page.getByRole("heading",{name:/Quando vocês atendem/}).waitFor();assert.equal(await page.getByRole("list",{name:"Próximas etapas"}).innerText().then(text => /Análise/.test(text)), false);
    await page.goto(web.origin + "/#empresa");await page.getByRole("heading",{name:"Empresa",level:1}).waitFor();assert.equal(await page.getByText("Análise da Zoe").count(), 0);assert.deepEqual(asked, []);await t.close();}

  // Configuração da Zoe (Ajustes › Operação): the same choices and what was read, and one button that saves what changed and starts the reading of every connected line; the seller only reads.
  {const t = await open(web,{as:"ana-ajustes"}), {page} = t;await page.goto(web.origin + "/#config-zoe");await page.getByRole("heading",{name:"Configuração da Zoe",level:1}).waitFor();
    const main = page.locator("main"), lines = (await api(page,"reading-settings")).lines.length;assert.ok(lines >= 1,"o cenário tem linha conectada");
    assert.equal(await on(group(page,"Quanto do histórico")).innerText(), "60");assert.equal(await on(group(page,"De quanto em quanto tempo")).innerText(), "30 min");
    assert.match(await main.innerText(), /Lendo a cada 2 horas: fora do horário da loja, de hora em hora\./);assert.match(await main.getByRole("list",{name:"O que já foi lido"}).innerText(), /120 de 300 conversas lidas[\s\S]*mensagens desde \d+ de \w+/);
    assert.equal(await main.getByRole("button",{name:"Salvar e analisar"}).count(), 0, "sem mudança o botão é só analisar");assert.equal(await main.getByRole("button",{name:"Salvar análise"}).count(), 0);assert.equal(await main.getByRole("button",{name:"Analisar agora"}).isEnabled(), true);
    // A change: the button says it saves and analyses; one press sends the change (with the version) and then asks for the reading of each connected line, in that order.
    await group(page,"Quanto do histórico").getByRole("radio",{name:"15 dias"}).click();await group(page,"De quanto em quanto tempo").getByRole("radio",{name:"6 horas"}).click();
    const go = main.getByRole("button",{name:"Salvar e analisar"});await go.waitFor();await go.click();
    await page.getByRole("status").filter({hasText:"A Zoe está lendo suas conversas"}).waitFor();assert.ok(await page.getByRole("progressbar",{name:"Andamento da leitura"}).count() >= 1,"a leitura mostra o andamento");
    await page.getByRole("status").filter({hasText:"Leitura terminada"}).waitFor({timeout:20000});assert.equal(await page.getByRole("link",{name:"Abrir conversas"}).getAttribute("href"),"#entrada");
    const sent = t.calls.map(call => call.method + " " + call.path);assert.deepEqual(sent, ["PUT reading-settings", ...Array(lines).fill("POST diagnostics")], "primeiro salva a mudança, depois pede a leitura de cada linha");
    assert.deepEqual(t.calls[0].body, {version:1, cadenceMinutes:360, dailyTime:"08:00", windowDays:15});assert.ok(t.calls.slice(1).every(call => typeof call.body.connectionId === "string" && Object.keys(call.body).length === 1), "o pedido da leitura leva só a linha");
    assert.deepEqual([(await api(page,"reading-settings")).windowDays, (await api(page,"reading-settings")).cadenceMinutes], [15, 360]);
    // Without a change nothing is saved: "Analisar agora" only asks for the reading again.
    const before = t.calls.length;await main.getByRole("button",{name:"Analisar agora"}).click();await page.getByRole("status").filter({hasText:/A Zoe está lendo suas conversas|Leitura terminada/}).waitFor();
    await page.waitForTimeout(300);assert.deepEqual(t.calls.slice(before).map(call => call.method + " " + call.path), Array(lines).fill("POST diagnostics"), "sem mudança não se salva nada");
    await t.clean("config-zoe");await t.close();}
  {const t = await open(web,{as:"ana-ajustes-vendedor"}), {page} = t;await page.goto(web.origin + "/#config-zoe");await page.getByRole("heading",{name:"Configuração da Zoe",level:1}).waitFor();
    assert.equal(await on(group(page,"De quanto em quanto tempo")).innerText(), "6 horas");assert.equal(await group(page,"De quanto em quanto tempo").getByRole("radio",{name:"1 hora"}).isDisabled(), true);
    for (const name of ["Salvar e analisar", "Analisar agora", "Salvar análise"]) assert.equal(await page.getByRole("button",{name}).count(), 0, "o vendedor não vê " + name);
    assert.match(await page.locator("main").innerText(), /Quem muda a análise é o gestor\./);assert.equal(t.calls.length, 0);await t.close();}
  // The old place is gone: Empresa has no section of the analysis, and the Zoe configuration is in the settings of Operação.
  {const t = await open(web,{as:"ana-ajustes"}), {page} = t;await page.goto(web.origin + "/#empresa");await page.getByRole("heading",{name:"Empresa",level:1}).waitFor();assert.equal(await page.getByRole("region",{name:"Análise da Zoe"}).count(), 0);
    await page.goto(web.origin + "/#config-zoe");await page.getByRole("heading",{name:"Configuração da Zoe",level:1}).waitFor();await t.close();}

  // The phone and the dark: the picture shrinks to the hours of the day, nothing overflows, the words are readable.
  for (const [width, dark] of [[390,false],[390,true],[1440,true]]) {const t = await open(web,{as:"ana-teste",width,dark}), {page} = t;await page.goto(web.origin + "/#configurar/analise");await group(page,"Quanto do histórico").waitFor();await page.waitForTimeout(400);
    await t.clean("análise " + width);
    if (width === 390) assert.match(await page.locator("main").innerText(), /A cada 2 horas[\s\S]*12 leituras por dia/, "no celular o desenho é o do dia");
    const light = await page.locator("body").evaluate(el => getComputedStyle(el).color);assert.ok(light);
    const chip = await group(page,"Quanto do histórico").getByRole("radio",{name:"7 dias"}).evaluate(el => {const parse = v => v.match(/[\d.]+/g).slice(0,3).map(Number).map(n => v.startsWith("color(") ? n * 255 : n), lum = ([r,g,b]) => [r,g,b].map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((sum, x, i) => sum + x * [.2126,.7152,.0722][i], 0), s = getComputedStyle(el);return [s.color, s.backgroundColor].map(parse).map(lum);});
    assert.ok((Math.max(...chip) + .05) / (Math.min(...chip) + .05) >= 4.5, "o chip é legível " + width + (dark ? " escuro" : ""));
    const note = await page.getByRole("status").filter({hasText:/Lendo a cada/}).locator("span").evaluate(el => {const parse = v => v.match(/[\d.]+/g).slice(0,3).map(Number).map(n => v.startsWith("color(") ? n * 255 : n), lum = ([r,g,b]) => [r,g,b].map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((sum, x, i) => sum + x * [.2126,.7152,.0722][i], 0);let bg = el;while (bg && /rgba\(.*, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement;return [getComputedStyle(el).color, getComputedStyle(bg).backgroundColor].map(parse).map(lum);});
    assert.ok((Math.max(...note) + .05) / (Math.min(...note) + .05) >= 4.5, "a nota é legível " + width + (dark ? " escuro" : ""));await t.close();}
  const wrong = contract.report();
  for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong,[],"a prévia diverge do contrato do pacote da análise");
  console.log(contract.seen.size + " respostas conferidas no contrato da análise");
  console.log("v2-analysis OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const page of ctx.pages()) console.error("--- " + page.url() + "\n" + (await page.locator("body").innerText().catch(() => "")).slice(0,900));
} finally {
  await Promise.race([browser.close().catch(() => {}),new Promise(done => setTimeout(done,10000))]);
  await web.close().catch(() => {});
  process.exit();
}
