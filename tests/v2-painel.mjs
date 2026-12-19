// "Contas" of the Central on the preview's data: the cards cut the list, a manager cuts it, one search finds companies and people, a line and each thing in it open the file, and the phone.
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
    // The old address leads to the same list.
    await p.waitForURL(/#contas$/);await p.getByRole("heading", {name:"Clientes", level:1}).waitFor();
    const list = p.getByRole("list", {name:"Clientes", exact:true});await list.waitFor();
    const all = await list.getByRole("listitem").count();
    assert.ok(all > 1, "lista com contas");
    // The first lines are the ones that ask to act now.
    assert.match(await list.getByRole("listitem").first().innerText(), /caiu|falha|vencido|liberação|sumido|desligada|pausada|atrasada/i);
    await p.getByRole("link", {name:/^WhatsApp desconectado/}).click();
    await p.waitForURL(/grupo=whatsapp/);
    await p.getByText(/ · \d+ clientes?/).waitFor();
    const cut = await list.getByRole("listitem").count();
    assert.ok(cut >= 1 && cut < all, "o cartão recorta a lista: " + cut + " de " + all);
    await p.getByRole("link", {name:"Tirar o filtro"}).click();
    await p.waitForURL(url => !/grupo=/.test(url.hash));
    await p.getByRole("list", {name:"Clientes por responsável"}).getByRole("link").first().click();
    await p.waitForURL(/gerente=/);
    await p.getByText(/Carteira de /).waitFor();
    await p.getByRole("link", {name:"Tirar o filtro"}).click();
    const search = p.getByRole("searchbox", {name:"Buscar cliente ou pessoa"}), people = p.getByRole("region", {name:"Pessoas encontradas"});
    await search.fill("zzz nenhuma");
    await p.getByText("Nenhum cliente com esse nome").waitFor();
    await search.fill("brisa");await people.waitFor();
    assert.equal(await list.getByRole("listitem").count(), 1);assert.ok(await people.getByRole("listitem").count() > 1, "a mesma busca acha as pessoas do cliente");
    assert.equal(await p.getByRole("region", {name:"Onde agir"}).count(), 1, "buscando, a faixa fica no lugar e a lista não pula");
    await p.waitForURL(/q=brisa/);
    await list.getByRole("link", {name:"Pessoas de Brisa Decor"}).click();
    await p.waitForURL(/#contas\/[\da-f-]{36}\/pessoas$/);await p.getByRole("list", {name:"Pessoas do cliente"}).waitFor();
    await p.goBack();await p.waitForURL(/q=brisa/);assert.equal(await search.inputValue(), "brisa", "voltar volta à mesma busca");
    await search.fill("");await p.getByRole("region", {name:"Onde agir"}).waitFor();
    await list.getByRole("listitem").first().getByRole("link").first().click();
    await p.waitForURL(/#contas\/[\da-f-]{36}$/);
    const tabs = p.getByRole("tablist", {name:"Páginas do cliente"});await tabs.waitFor();
    assert.deepEqual((await tabs.getByRole("tab").allInnerTexts()).map(x => x.replace(/ \d+$/, "")), ["Resumo", "Conversas", "Pessoas", "WhatsApps", "Plano", "Resultados", "Atendimento", "Histórico"]);
    if (viewport.width > 400) assert.equal(await p.getByRole("link", {name:"Lista de clientes", exact:true}).first().getAttribute("aria-current"), "page");
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("v2-painel OK");
} finally {
  await browser.close();await preview.close?.();await web.close();
}
