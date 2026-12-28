// Compiled onboarding, synthetic WhatsApp history only.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const host = "roda-teste.localhost";
const browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(resolve(process.argv[2]),{host});
const message = "Quero saber se vocês têm a mesa de madeira clara e a poltrona em outras cores. ".repeat(16) + "Qual é o prazo de entrega?";
const summary = "A cliente pediu um orçamento para entregar os móveis antes da mudança. ".repeat(9) + "Aguarda o prazo.";
async function check(width,height,scenario,exercise) {
  const mobile = width <= 600;
  const context = await browser.newContext({viewport:{width,height},locale:"pt-BR",hasTouch:mobile,isMobile:mobile,
    reducedMotion:width===1440 || width===390?"no-preference":"reduce"});
  const account = web.open(scenario);
  await context.addCookies([{name:"sa2_session",value:account.token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.addInitScript(theme=>localStorage.setItem("sales-v2-integrated-theme",theme),width===320?"light":"dark");
  const button = name => page.getByRole("button",{name,exact:true});
  const snapshot = async name => {
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"A página cabe na tela");
    if (process.env.SA_EVIDENCE_DIR) await page.screenshot({path:resolve(process.env.SA_EVIDENCE_DIR,name+"-"+width+".png")});
  };
  try {
    await exercise({account,page,button,snapshot,mobile});
    assert.deepEqual(errors,[]);
    console.log(scenario,width,height,"OK");
  } catch (err) {
    console.error(width,scenario,errors,(await page.locator("body").innerText()).slice(0,800));
    throw err;
  } finally {await context.close();}
}

async function reading({account,page,button,snapshot,mobile}) {
  const queries = [];
  let released = false;
  await page.route("**/api/v2/conversations?*",async route=>{
    const url = new URL(route.request().url());
    queries.push(url.searchParams.get("connectionId"));
    if (!released) return route.fulfill({json:{items:[],nextCursor:null}});
    await route.continue();
  });
  await page.goto(web.origin+"/#configurar/leitura");
  await page.getByRole("heading",{name:"Recebendo as conversas do seu WhatsApp"}).waitFor();
  await button("Histórico").waitFor();
  const field = await page.locator("canvas").elementHandle();
  assert.equal(await page.getByRole("region",{name:"Etapas da leitura"}).locator("img").count(),0);
  assert.equal(await page.title(),"Primeira leitura · Sales Analyzer");
  assert.doesNotMatch(await page.locator("body").innerText(),/%|Lendo as conversas/);
  await snapshot("historico");
  await button("Leitura").click();
  await page.getByText(/A Zoe lê as conversas e identifica/).waitFor();
  const firstList = page.waitForResponse(res=>res.url().includes("/api/v2/conversations?"));
  account.reading = {stage:"reading",read:11,total:24};
  await page.getByText("11 de 24 conversas",{exact:true}).waitFor();
  await page.getByText("45%",{exact:true}).first().waitFor();
  await firstList;
  await page.getByText(/Faltam 13 conversas/).waitFor();
  assert.equal(await page.locator("canvas").first().isVisible(),true);
  const percent = page.getByText("%",{exact:true});
  assert.equal(await percent.evaluate(el=>getComputedStyle(el).userSelect),"none","O percentual da roda não recebe o fundo de seleção");
  assert.equal(await percent.evaluate(el=>getComputedStyle(el).backgroundColor),"rgba(0, 0, 0, 0)");
  await page.mouse.move(0,0);
  await snapshot("leitura");
  // The first summaries replace the stage list mid-count. Both percentages keep the same clock.
  const meter = page.getByRole("progressbar",{name:"Progresso da leitura"});
  const samples = await meter.evaluateHandle(bar => {
    const values = [];
    const record = () => {
      const panel = bar.parentElement.parentElement.querySelector("p span").textContent;
      const wheel = [...document.querySelectorAll("small")].find(el=>el.textContent==="%").parentElement.textContent;
      values.push([panel,wheel,bar.getAttribute("aria-valuenow")]);
    };
    record();
    new MutationObserver(record).observe(bar,{attributeFilter:["aria-valuenow"]});
    return values;
  });
  released = true;
  account.reading = {stage:"reading",read:12,total:24};
  await page.getByText("Pediu o orçamento e ficou sem resposta").waitFor();
  await page.getByText("50%",{exact:true}).first().waitFor();
  const reduced = await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const expected = reduced ? [45,50] : [45,46,47,48,49,50];
  assert.deepEqual(await samples.jsonValue(),expected.map(n=>[n+"%",n+"%",String(n)]));
  await samples.dispose();
  assert.ok(await field.evaluate(canvas=>canvas.isConnected),"A animação continua no mesmo canvas entre etapas e resumos");
  assert.equal(await page.getByRole("button",{name:/rotação das conversas|Próxima conversa|Conversa anterior/}).count(),0);
  assert.equal(await page.getByText(/^Resumo \d+ de \d+$/).count(),0);
  await button("Rafael Nunes").click();
  await page.getByText("Perguntou sobre a entrega e o prazo").waitFor();
  await button("Bianca Rocha").click();
  await page.getByText("Comparou com outra loja").waitFor();
  await page.keyboard.press("Home");
  await page.getByText("Pediu o orçamento e ficou sem resposta").waitFor();
  if (!mobile) {
    await button("Marina Costa").hover();
    await page.mouse.wheel(0,120);
  } else await button("Rafael Nunes").tap();
  await page.getByText("Perguntou sobre a entrega e o prazo").waitFor();
  const finalList = page.waitForResponse(res=>res.url().includes("/api/v2/conversations?"));
  account.reading = {stage:"radar",report:{conversations:24,interested:20,open:19,recoverable:11}};
  await button("Ver o resultado").waitFor();
  await finalList;
  if (!reduced) await page.getByText("100%",{exact:true}).waitFor();
  await page.getByText("24",{exact:true}).waitFor();
  await page.getByText("Perguntou sobre a entrega e o prazo").waitFor();
  assert.ok(queries.length>=3 && queries.every(id=>id===account.lines[0].id));
  await page.mouse.move(0,0);
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))));
  await snapshot("concluida");
  await button("Ver o resultado").click();
  await page.getByRole("heading",{name:"Onze vendas ainda estão na mesa."}).waitFor();
}
async function rotate({account,page,button,snapshot}) {
  const line = account.lines[0].id;
  account.items = ["Alice","Bento","Clara"].map(title=>({id:crypto.randomUUID(),connectionId:line,title,summary:"Resumo de "+title}));
  account.reading = {stage:"reading",read:1,total:12};
  await page.goto(web.origin+"/#configurar/leitura");
  await page.getByText("Resumo de Alice").waitFor();
  const first = await button("Alice").boundingBox();
  account.reading = {stage:"reading",read:2,total:12};
  await page.getByText("2 de 12 conversas").waitFor();
  await page.getByText("Resumo de Bento").waitFor({timeout:4400});
  await button("Bento").click();
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))));
  assert.ok((await button("Alice").boundingBox()).y < first.y);
  assert.equal(await button("Bento").getAttribute("aria-pressed"),"true");
  assert.match(await button("Bento").getAttribute("aria-description"),/retomar/);
  await page.mouse.move(0,0);
  await snapshot("pausa");
  account.reading = {stage:"radar",report:{conversations:12}};
  await button("Ver o resultado").waitFor();
  await page.getByText("12",{exact:true}).waitFor();
  await page.getByText("Resumo de Bento").waitFor();
  await button("Bento").click();
  await page.getByText("Resumo de Clara").waitFor();
  await page.getByText("Resumo de Alice").waitFor();
}
// The first import may publish all summaries together, with no intermediate count at all.
async function batch({account,page,button,snapshot}) {
  account.scenario.only=0;
  await page.goto(web.origin+"/#configurar/leitura");
  await button("Leitura").waitFor();
  assert.doesNotMatch(await page.locator("body").innerText(),/%|de [0-9]+ conversas/);
  const names = ["Alice", "Bento", "Clara", "Davi", "Elisa", "Felipe", "Gabi", "Hugo"];
  account.items = names.map((name,i)=>({id:crypto.randomUUID(),connectionId:account.lines[0].id,
    title:name,summary:i===0?summary:"Resumo de "+name}));
  account.reading = {stage:"radar",report:{conversations:8}};
  await button("Ver o resultado").waitFor();
  await button("Alice").waitFor();
  await button("Alice").press("End");
  await page.getByText("Resumo de Hugo").waitFor();
  await button("Alice").click();
  await page.getByText(/Aguarda o prazo/).waitFor();
  await button("Ver resumo de Alice").click();
  await page.getByRole("dialog").getByText(/Aguarda o prazo/).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"detached"});
  await button("Bento").click();
  await page.getByText("Resumo de Bento").waitFor();
  await page.mouse.move(0,0);
  await snapshot("roda");
}
async function result({page,button,snapshot}) {
  await page.route("**/api/v2/radar?*",async route=>{
    const response = await route.fetch(), data = await response.json();
    for (const item of data.items) item.summary=summary;
    await route.fulfill({response,json:data});
  });
  await page.route(/\/api\/v2\/conversations\/[a-f0-9-]+$/,async route=>{
    const response = await route.fetch(), data = await response.json();
    data.evidence.at(-1).text=message;
    await route.fulfill({response,json:data});
  });
  await page.goto(web.origin+"/#configurar/resultado");
  const cta = button("Responder a Marina"), more = button("Ver mensagem completa de Marina Costa");
  await cta.waitFor();
  await more.waitFor();
  await button("Ver resumo de Marina Costa").waitFor();
  const contacts = page.getByRole("list",{name:"Por onde começar"});
  assert.equal(await contacts.getByRole("button").count(),3);
  assert.doesNotMatch(await contacts.innerText(),/A cliente pediu|Ver resumo$/m);
  assert.equal(await page.getByText(message,{exact:true}).evaluate(el=>el.clientHeight <= 2 * parseFloat(getComputedStyle(el).lineHeight) + 1),true);
  await snapshot("resultado");
  const height=page.viewportSize().height;
  for(const item of [cta,more,page.locator("aside dd").last()]){
    const box = await item.boundingBox();
    assert.ok(box.y>=0 && box.y+box.height<=height,JSON.stringify(box));
  }
  assert.equal(await page.locator("aside dd").count(),4);
  await more.click();
  await page.getByRole("dialog").getByText(/Qual é o prazo de entrega/).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"detached"});
  await button("Ver resumo de Marina Costa").click();
  await page.getByRole("dialog").getByText(/Aguarda o prazo/).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"detached"});
  await button("Ver resumo de Rafael Nunes").click();
  const dialog = page.getByRole("dialog",{name:"Rafael Nunes"});
  const open = dialog.getByRole("link",{name:"Abrir conversa"});
  const href = await open.getAttribute("href");
  assert.match(href,/^#entrada\/todos\/[a-f0-9-]+$/);
  await page.unrouteAll({behavior:"wait"});
  await open.click();
  await page.waitForURL(web.origin+"/"+href);
}
async function reconnect({account,page,button,snapshot,mobile}) {
  const line = account.lines[0];
  const asks = [], codes = [];
  page.on("request",req=>{
    if (req.method()==="POST" && req.url().endsWith("/api/v2/diagnostics")) asks.push(req.postDataJSON());
    if (req.method()==="POST" && req.url().endsWith("/lines/"+line.id+"/code")) codes.push(line.id);
  });
  account.reading = {stage:"radar",report:{conversations:8}};
  await page.goto(web.origin+"/#configurar/whatsapp");
  await button("Gerar código").click();
  if (mobile) {
    await page.getByRole("heading",{name:"O código precisa estar em outra tela"}).waitFor();
    assert.deepEqual(codes,[]);
    await button("O WhatsApp está em outro celular, mostrar o código aqui").click();
  }
  await page.getByRole("img",{name:"QR Code para conectar o WhatsApp"}).waitFor();
  assert.deepEqual(codes,[line.id]);
  line.status="connected";line.first=true;account.version++;
  await button("Iniciar nova leitura").waitFor();
  await snapshot("reconectado");
  await button("Ver última leitura").click();
  await button("Ver o resultado").waitFor();
  await page.getByText("8",{exact:true}).waitFor();
  assert.ok(await page.locator("canvas").isVisible());
  assert.deepEqual(asks,[]);
  await page.goto(web.origin+"/#configurar/whatsapp");
  await button("Iniciar nova leitura").click();
  await page.getByRole("heading",{name:"A leitura já vai começar"}).waitFor();
  assert.ok(await page.locator("canvas").isVisible());
  assert.equal(await button("Ver o resultado").count(),0);
  assert.deepEqual(asks,[{connectionId:line.id}]);
  account.started=Date.now()-9000;
  await page.getByRole("progressbar",{name:"Progresso da leitura"}).waitFor();
  account.started=Date.now()-48000;
  await button("Ver o resultado").waitFor();
  await button("Atualizar leitura").click();
  await page.getByRole("heading",{name:"A leitura já vai começar"}).waitFor();
  assert.deepEqual(asks,[{connectionId:line.id},{connectionId:line.id}]);
}
try {
  for(const [w,h] of [[1440,860],[390,844]]) await check(w,h,"wa-saiu",reconnect);
  for(const [w,h] of [[1440,860],[390,844],[320,650],[1024,680]]) await check(w,h,"res-contagem",result);
  for(const [w,h] of [[1366,768],[320,650]]) await check(w,h,"lei-sem-total",batch);
  for(const [w,h] of [[1440,860],[390,844],[375,812]]) await check(w,h,"lei-historico",reading);
  await check(1440,860,"lei-historico",rotate);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await web.close();
  // Chrome can exit before Playwright acknowledges the close on macOS.
  await Promise.race([browser.close(),new Promise(done=>setTimeout(done,10000))]);
  process.exit();
}
