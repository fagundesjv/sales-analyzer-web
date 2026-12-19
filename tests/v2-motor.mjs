// "Motor da Zoe" of the Central on the preview's data: the window with its limits and stages, the logs with their cuts, one line open, a minute chosen, and the phone.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const bundle = resolve(process.argv[2]), browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host:"onboarding-teste.localhost", admin:true}), preview = await startPreview(web, {port:0, quiet:true});
try {
  // A viewer must not reach internal AI costs even by navigating directly.
  const viewer = await browser.newContext({locale:"pt-BR"});
  try {
    const p = await viewer.newPage();
    await p.goto(preview.origin + "/abrir/adm/leitura");
    await p.getByRole("button", {name:"Conta de " + staffLogins.viewer.name}).waitFor();
    await p.goto(web.origin + "/dashboard#zoe/motor");
    await p.getByRole("heading", {name:"Sem permissão", level:1}).waitFor();
    assert.equal(await p.getByRole("link",{name:"Zoe", exact:true}).count(),0);
    assert.equal(await p.getByRole("link",{name:"Central de IA"}).count(),0);
    assert.equal(await p.getByRole("region",{name:"Limites"}).count(),0);
  } finally {await viewer.close();}
  for (const viewport of [{width:1440, height:900}, {width:390, height:780}]) {
    const ctx = await browser.newContext({viewport, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    const errors = [];p.on("pageerror", e => errors.push(e.message));
    await p.goto(preview.origin + "/abrir/adm/dono");
    // The account menu is collapsed on mobile. Wait for the actual dashboard
    // and the owner identity before changing the hash during hydration.
    await p.locator('button[aria-label="Conta de ' + staffLogins.owner.name + '"]').first().waitFor({state:"attached"});
    await p.getByRole("region", {name:"O que resolver"}).waitFor();
    await p.goto(web.origin + "/dashboard#zoe/motor");
    await p.getByRole("heading", {name:"A Zoe está com problema.", level:1}).waitFor({state:"attached"});
    const limits = p.getByRole("region", {name:"Limites"});
    await limits.getByText("1 travada").waitFor();
    await p.getByRole("radio", {name:"24 horas"}).or(p.getByRole("button", {name:"24 horas"})).first().click();
    await p.getByRole("table", {name:"Chamadas por etapa"}).getByRole("link", {name:"Classificação"}).waitFor();
    // From a limit that is past to the lines that explain it: the address keeps the cut.
    await limits.getByRole("link", {name:"Ver nos logs"}).last().click();
    await p.waitForURL(/#zoe\/motor\/logs\?fonte=leituras/);
    const list = p.getByRole("list", {name:"Logs do motor da Zoe"}), lines = list.getByRole("button");await lines.first().waitFor();
    // Only the problems: every line says why.
    await p.getByRole("button", {name:"Chamadas de IA"}).or(p.getByRole("radio", {name:"Chamadas de IA"})).first().click();
    await p.getByRole("button", {name:"Só problemas"}).click();
    await p.waitForURL(/fonte=chamadas&nivel=problema/);
    await p.waitForFunction(() => {const all = [...document.querySelectorAll("li > [data-line]")];return all.length > 0 && all.every(x => ["erro", "aviso"].includes(x.dataset.level));});
    // The most common message cuts the list, and the search takes the cut off.
    const common = p.getByRole("list", {name:"Problemas mais comuns nas linhas carregadas"}).getByRole("button").first();
    await common.click();assert.equal(await common.getAttribute("aria-pressed"), "true");
    const search = p.getByRole("searchbox", {name:"Buscar nas linhas carregadas"});
    assert.match(await search.inputValue(), /429/);await search.fill("");await search.blur();
    // One line open: its facts and the raw record, never what was read or answered.
    await lines.first().click();
    const detail = viewport.width > 1180 ? p.getByRole("complementary", {name:/^Detalhe/}) : p.getByRole("dialog");await detail.waitFor();
    const facts = await detail.innerText();
    assert.match(facts, /Fornecedor[\s\S]*Modelo[\s\S]*Via[\s\S]*Registro/);assert.doesNotMatch(facts, /prompt|mensagem do cliente/i);
    if (viewport.width > 1180) {
      const open = () => p.locator('li > [data-line][aria-current="true"]').getAttribute("data-line"), before = await open();
      await p.keyboard.press("ArrowDown");await p.waitForFunction(id => document.querySelector('li > [data-line][aria-current="true"]')?.dataset.line !== id, before);
      await p.keyboard.press("ArrowUp");await p.waitForFunction(id => document.querySelector('li > [data-line][aria-current="true"]')?.dataset.line === id, before);
    }
    await p.keyboard.press("Escape");await detail.waitFor({state:"hidden"});
    // A minute of the hour: only what came before it.
    await p.getByRole("button", {name:"Só problemas"}).click();
    const minute = p.getByRole("button", {name:/^\d\d:\d\d: [1-9]\d* chamadas/}).nth(5);await minute.click();
    await p.waitForURL(/ate=/);const until = new URLSearchParams(p.url().split("?")[1]).get("ate");
    await p.waitForFunction(at => {const all = [...document.querySelectorAll("li > [data-line] time")];return all.length > 0 && all.every(t => t.dateTime <= at);}, until);
    await p.getByRole("button", {name:"Voltar para agora"}).click();await p.waitForURL(url => !url.hash.includes("ate="));
    const loaded = await lines.count();
    await p.getByRole("button", {name:"Carregar mais antigas"}).click();
    await p.waitForFunction(n => document.querySelectorAll("li > [data-line]").length > n, loaded);
    // The old addresses lead to the same lines.
    await p.goto(web.origin + "/dashboard#zoe/motor/chamadas?failed=true");await p.waitForURL(/#zoe\/motor\/logs\?fonte=chamadas&nivel=problema/);
    await p.goto(web.origin + "/dashboard#erros");await p.waitForURL(/#zoe\/motor\/logs\?fonte=leituras&nivel=problema/);
    if (viewport.width > 1180) {
      const run = lines.first();await run.click();await detail.waitFor();await detail.getByRole("heading", {name:/Passo a passo/}).waitFor();
      await detail.getByRole("button", {name:"Ler de novo"}).click();
      const ask = p.getByRole("dialog");await ask.getByRole("textbox").fill("Teste do registro de leituras");await ask.getByRole("button", {name:"Ler de novo"}).click();
      await p.getByText(/^Leitura pedida para/).waitFor();
      assert.equal(await p.getByRole("navigation", {name:"Menu da Central ADM"}).getByRole("link", {name:"Logs"}).getAttribute("aria-current"), "page");
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada passa da largura");
    await p.goto(web.origin + "/dashboard#zoe/motor/volume");
    const central = p.getByRole("link",{name:"Central de IA",exact:true});
    assert.equal(await central.getAttribute("href"),"/#central-ia");
    const box = await central.boundingBox();
    assert.ok(box && box.x >= 0 && box.x+box.width <= viewport.width);
    await central.click();
    await p.waitForURL(web.origin+"/#central-ia");
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("v2-motor OK");
} finally {
  await browser.close();await preview.close?.();await web.close();
}
