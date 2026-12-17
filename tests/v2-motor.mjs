// "Motor da Zoe" of the Central on the preview's data: the window with its alerts and stages, the call log with its cuts, one call open, and the phone.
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
    assert.equal(await p.getByRole("link",{name:"Motor da Zoe"}).count(),0);
    assert.equal(await p.getByRole("link",{name:"Central de IA"}).count(),0);
    assert.equal(await p.getByRole("region",{name:"Saúde agora"}).count(),0);
  } finally {await viewer.close();}
  for (const viewport of [{width:1440, height:900}, {width:390, height:780}]) {
    const ctx = await browser.newContext({viewport, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    const errors = [];p.on("pageerror", e => errors.push(e.message));
    await p.goto(preview.origin + "/abrir/adm/dono");
    // The account menu is collapsed on mobile. Wait for the actual dashboard
    // and the owner identity before changing the hash during hydration.
    await p.locator('button[aria-label="Conta de ' + staffLogins.owner.name + '"]').first().waitFor({state:"attached"});
    await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
    await p.goto(web.origin + "/dashboard#zoe/motor");
    await p.getByRole("heading", {name:"Motor da Zoe", level:1}).waitFor();
    const health = p.getByRole("region", {name:"Saúde agora"});
    await health.getByText("Com problema").waitFor();
    assert.ok(await p.getByText("Chamadas de IA", {exact:true}).first().isVisible());
    await p.getByRole("radio", {name:"24 horas"}).or(p.getByRole("button", {name:"24 horas"})).first().click();
    await p.getByRole("article", {name:"Classificação"}).waitFor();
    // From the limit past to the failed calls: the address keeps the cut.
    await health.getByRole("link", {name:"Ver chamadas"}).first().click();
    await p.waitForURL(/#zoe\/motor\/chamadas\?failed=true/);
    const list = p.getByRole("list", {name:"Chamadas de IA"});await list.waitFor();
    const states = await list.getByRole("listitem").allInnerTexts();
    assert.ok(states.length > 0 && states.every(t => /Recusada|Sem resposta/.test(t)), "só falhas");
    await list.getByRole("button").first().click();
    const drawer = p.getByRole("dialog");await drawer.waitFor();
    assert.match(await drawer.innerText(), /Fornecedor[\s\S]*Modelo[\s\S]*Pedido no fornecedor/);
    await p.keyboard.press("Escape");await drawer.waitFor({state:"hidden"});
    if (viewport.width > 400) {
      await p.getByRole("button", {name:"Mostrar mais 50"}).click();
      await list.getByRole("listitem").nth(50).waitFor();
      assert.equal(await p.getByRole("link", {name:"Motor da Zoe"}).getAttribute("aria-current"), "page");
    }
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
