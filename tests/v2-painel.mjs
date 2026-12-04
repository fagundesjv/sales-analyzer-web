// "Painel das contas" of the Central on the preview's data: the four cards cut the list, a manager cuts it, the search, a line opens the desk, and the phone.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host:"onboarding-teste.localhost", admin:true}), preview = await startPreview(web, {port:0, quiet:true});
try {
  for (const viewport of [{width:1440, height:900}, {width:390, height:780}]) {
    const ctx = await browser.newContext({viewport, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    const errors = [];p.on("pageerror", e => errors.push(e.message));
    await p.goto(preview.origin + "/abrir/adm/leitura");await p.waitForURL(/\/dashboard/);
    await p.goto(web.origin + "/dashboard#contas/painel");
    await p.getByRole("heading", {name:"Painel das contas", level:1}).waitFor();
    const list = p.getByRole("list", {name:"Contas", exact:true});await list.waitFor();
    const all = await list.getByRole("listitem").count();
    assert.ok(all > 1, "lista com contas");
    // The first lines are the ones that ask to act now.
    assert.match(await list.getByRole("listitem").first().innerText(), /caiu|falha|vencido|liberação|sumido|desligada|pausada|atrasada/i);
    await p.getByRole("link", {name:"Abrir WhatsApp desconectado"}).click();
    await p.waitForURL(/grupo=whatsapp/);
    await p.getByText(/WhatsApp desconectado · \d+ conta/).waitFor();
    const cut = await list.getByRole("listitem").count();
    assert.ok(cut >= 1 && cut < all, "o cartão recorta a lista: " + cut + " de " + all);
    await p.getByRole("link", {name:"Tirar o filtro"}).click();
    await p.waitForURL(url => !/grupo=/.test(url.hash));
    await p.getByRole("list", {name:"Contas por gerente"}).getByRole("link").first().click();
    await p.waitForURL(/gerente=/);
    await p.getByText(/Carteira de /).waitFor();
    await p.getByRole("link", {name:"Tirar o filtro"}).click();
    await p.getByRole("searchbox", {name:"Buscar conta"}).fill("zzz nenhuma");
    await p.getByText("Nenhuma conta neste recorte").waitFor();
    await p.getByRole("searchbox", {name:"Buscar conta"}).fill("");
    const first = list.getByRole("listitem").first();
    await first.getByRole("link", {name:"Abrir"}).click();
    await p.waitForURL(/#contas\/[\da-f-]{36}$/);
    if (viewport.width > 400) {
      await p.goto(web.origin + "/dashboard#contas/painel");
      assert.equal(await p.getByRole("link", {name:"Painel das contas"}).getAttribute("aria-current"), "page");
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("v2-painel OK");
} finally {
  await browser.close();await preview.close?.();await web.close();
}
