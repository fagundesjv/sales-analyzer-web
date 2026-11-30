// Start tests/fixtures/budget_usage.py with the compiled Web bundle first.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";

const origin = new URL(process.env.SA_WEB_URL || "http://127.0.0.1:4399").origin;
assert.equal(new URL(origin).hostname,"127.0.0.1");
const health = await fetch(origin+"/healthz").then(response => response.json());
assert.equal(health.fixture,true);
const evidence = process.env.SA_EVIDENCE_DIR;
if (evidence) await mkdir(evidence,{recursive:true});
const now = new Date();
const month = offset => new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-offset,1)).toISOString().slice(0,7);
const monthName = offset => {
  const text = new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month(offset)+"-01T00:00:00Z"));
  return text[0].toUpperCase()+text.slice(1);
};
const blockText = "Novas análises pausadas neste mês";
const diagnostic = "A análise não iniciou porque o contador de tokens de entrada estava indisponível.";
const browser = await chromium.launch({channel:"chrome"});

async function scenario(width) {
  const context = await browser.newContext({viewport:{width,height:width < 600 ? 844 : 900},serviceWorkers:"block"});
  const unexpected = [];
  await context.route(/^https?:/, route => {
    const req = route.request();
    if (new URL(req.url()).origin === origin && req.method() === "GET") return route.continue();
    unexpected.push(req.method());
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror",e => unexpected.push(e.message));
  page.on("requestfailed",request => {
    if (request.resourceType() === "stylesheet") unexpected.push(request.url());
  });
  page.setDefaultTimeout(8000);
  const exact = text => page.getByText(text,{exact:true});
  // Provider cost, tariffs and tokens belong to the platform, never to the company screen.
  async function noProviderCost() {
    assert.doesNotMatch(await page.locator("body").innerText(),/US\$|custo|tarifa|token|provedor|\bUTC\b/i);
  }
  async function amount(label,expected) {
    const value = exact(label).locator("..").locator("dd");
    await value.filter({hasText:expected}).waitFor();
    assert.equal(await value.innerText(),expected);
  }
  async function capture(name,anchor) {
    await anchor.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));
    if (evidence) await page.screenshot({path:evidence+"/"+name+"-"+width+".png",animations:"disabled"});
  }
  try {
    await page.goto(origin+"/#dashboard");
    await page.locator(".sales-location").getByText("Dashboard",{exact:true}).waitFor();
    assert.equal(await exact("V2 · Homologação").count(),0);
    await page.goto(origin+"/#uso");
    await exact(blockText).waitFor();
    await amount("Usadas","11");
    await amount("Em análise","3");
    await amount("Disponíveis","86");
    await noProviderCost();
    await capture("uso-bloqueado",exact(blockText));

    const previous = page.getByRole("button",{name:"Mês anterior",exact:true});
    const next = page.getByRole("button",{name:"Próximo mês",exact:true});
    await exact(monthName(0)).waitFor();
    assert.equal(await next.isDisabled(),true);
    await previous.click();
    await exact(monthName(1)).waitFor();
    await amount("Disponíveis","Sem limite definido");
    assert.equal(await exact(blockText).count(),0);
    await noProviderCost();
    await capture("uso-medido",exact("Análises da empresa"));
    await previous.click();
    await exact(monthName(2)).waitFor();
    await amount("Usadas","11");
    await noProviderCost();
    await next.click();
    await exact(monthName(1)).waitFor();
    const api = "**/api/v2/budget/usage?*";
    async function changeReading(transform) {
      await page.unroute(api);
      await page.route(api,async route => {
        const res = await route.fetch();
        const data = await res.json();
        transform(data);
        await route.fulfill({json:data});
      });
      await page.reload();
    }
    for (const [consumedCalls,reservedCalls,badge] of [[70,5,null],[75,6,"Perto do limite"],[96,4,"Limite atingido"]]) {
      await changeReading(data => {
        delete data.cost.blockedReason;
        data.commercial={limitCalls:100,consumedCalls,reservedCalls};
      });
      await amount("Usadas",String(consumedCalls));
      for (const label of ["Perto do limite","Limite atingido"]) assert.equal(await exact(label).count(),badge === label ? 1 : 0);
      if (!badge) await page.getByText(/^Renova em 1º de /).waitFor();
    }
    await changeReading(data => {
      data.mode="local_simulated";
      delete data.cost.blockedReason;
      data.commercial={limitCalls:100,consumedCalls:0,reservedCalls:0};
      data.currentTariff=null;
    });
    await exact("Nenhuma análise neste mês").waitFor();
    await page.getByText(/Sua empresa tem 100 análises disponíveis/).waitFor();
    assert.equal(await exact("Análises da empresa").count(),0);
    await previous.click();
    await exact("Sem uso registrado neste mês").waitFor();
    await page.getByRole("button",{name:"Ver mês atual"}).click();
    await exact("Nenhuma análise neste mês").waitFor();
    for (const invalid of [{workspaceId:"outra-empresa"},{period:month(1)},{scope:"outro"},{mode:"desconhecido"}]) {
      await changeReading(data => Object.assign(data,invalid));
      await page.getByRole("alert").filter({hasText:/outra empresa ou período|incompatível/}).waitFor();
      assert.equal(await exact("Usadas").count(),0);
    }
    await page.goto(origin+"/#diagnosticos");
    const entry = page.getByRole("region",{name:"Histórico da conexão"}).locator("details").first();
    await entry.locator("summary").click();
    await entry.getByText(diagnostic,{exact:true}).waitFor();
    await entry.getByRole("button",{name:"Acompanhar execução"}).click();
    const alert = page.getByRole("region",{name:"Acompanhamento"}).getByRole("alert");
    await alert.getByText(diagnostic,{exact:true}).waitFor();
    await capture("contador-indisponivel",alert);
    await page.route("**/api/v2/session",async route => {
      const session=await (await route.fetch()).json();
      session.workspace.role="seller";
      session.workspaces=[session.workspace];
      await route.fulfill({json:session});
    });
    await page.unroute(api);
    const sellerUsage=[];
    page.on("request",r => {if(r.url().includes("/api/v2/budget/usage")) sellerUsage.push(r.method());});
    await page.goto(origin+"/?perfil=vendedor#uso");
    await exact("Uso disponível para gestores").waitFor();
    assert.deepEqual(sellerUsage,[]);
    assert.deepEqual(unexpected,[]);
    console.log(JSON.stringify({revision:health.revision,width,simulated:true,metered:true,providerCostHidden:true,
      levels:["normal","perto","atingido"],isolation:true,diagnostic:"ai_input_count_unavailable"}));
  } finally { await context.close(); }
}
try { for (const width of [1440,390]) await scenario(width); }
finally { await browser.close(); }
