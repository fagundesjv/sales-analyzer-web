// "Hoje" of the Central on the preview's data: one queue with what waits for a person, what is open beside it, and the few things to do with it, for each role and on the phone.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host:"onboarding-teste.localhost", admin:true}), preview = await startPreview(web, {port:0, quiet:true});
const enter = async (role, viewport) => {
  const ctx = await browser.newContext({viewport, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
  p.errors = [];p.on("pageerror", e => p.errors.push(e.message));
  await p.goto(preview.origin + "/abrir/adm/" + role);await p.getByRole("list", {name:"Fila"}).getByRole("button").first().waitFor();
  return {ctx, p, queue:p.getByRole("list", {name:"Fila"}).getByRole("button"), work:p.getByRole("region", {name:"O que resolver"}), cut:name => p.getByRole("group", {name:"O que mostrar"}).getByRole("button", {name:new RegExp("^" + name)})};
};
try {
  {
    const {ctx, p, queue, work, cut} = await enter("dono", {width:1440, height:900}), menu = p.getByRole("navigation", {name:"Menu da Central ADM"});
    assert.deepEqual((await menu.getByRole("link").allInnerTexts()).map(t => t.split("\n")[0]), ["Hoje", "Lista de clientes", "Resultados", "Uso", "CRM", "Cobranças", "Custos e caixa", "Motor", "Logs", "Ajustes"]);
    await p.getByRole("heading", {level:1, name:/clientes? precisa/}).waitFor();
    const facts = p.getByRole("region", {name:"O dia em números"});
    await facts.getByRole("heading").nth(3).waitFor();assert.equal(await facts.getByRole("heading").count(), 4);
    // The arrows walk the queue and what is open follows.
    const name = () => work.getByRole("heading", {level:2}).innerText(), first = await name();
    await queue.first().focus();await p.keyboard.press("ArrowDown");await p.waitForFunction(old => document.querySelector('[aria-label="O que resolver"] h2')?.innerText !== old, first);
    await p.keyboard.press("ArrowUp");await p.waitForFunction(old => document.querySelector('[aria-label="O que resolver"] h2')?.innerText === old, first);
    // A note, "Avisei", and putting off: each is said and kept in what was already done.
    const problem = () => work.getByRole("article").first();
    await problem().getByRole("button", {name:"Anotar"}).click();await problem().getByRole("textbox").fill("Vai reconectar depois do almoço");
    await problem().getByRole("button", {name:"Salvar"}).click();await p.getByText(/^Anotação salva em/).waitFor();
    await work.getByText("“Vai reconectar depois do almoço”").waitFor();
    const before = Number((await cut("Clientes").innerText()).match(/\d+/)[0]), title = await problem().getByRole("heading", {level:3}).innerText();
    await problem().getByRole("button", {name:"Já avisei"}).click();await work.getByText(/avisado/i).first().waitFor();
    assert.equal(Number((await cut("Clientes").innerText()).match(/\d+/)[0]), before, "avisar não tira o cliente da fila");
    await queue.filter({hasText:"Casa Verde Móveis"}).click();
    await work.getByRole("button", {name:"Adiar"}).first().click();await p.getByRole("menuitem").first().click();
    await cut("Adiadas").waitFor();await cut("Adiadas").click();await queue.filter({hasText:"Casa Verde Móveis"}).click();
    await work.getByRole("button", {name:"Trazer de volta"}).click();await work.getByText("Nada adiado").waitFor();
    await cut("Tudo").click();await cut("Adiadas").waitFor({state:"hidden"});await queue.filter({hasText:"Casa Verde Móveis"}).waitFor();
    assert.ok(title);
    // A sale: the open task is done from here; the negotiation opens over the page.
    await cut("Vendas").click();await queue.filter({hasText:"Horizonte Decoração"}).click();
    await work.getByRole("button", {name:"Abrir negociação"}).click();const deal = p.getByRole("dialog");await deal.waitFor();await p.keyboard.press("Escape");await deal.waitFor({state:"hidden"});
    await work.getByRole("button", {name:"Concluir"}).click();await p.getByText(/concluíd/).first().waitFor();
    // What comes next of the same sale takes its place: the next action written on it, as the CRM shows.
    await work.getByRole("heading", {name:"Retomar apresentação", level:3}).waitFor();
    // With nothing left on it, the page asks for the next step at once; said, the sale leaves the queue until that day.
    await work.getByRole("button", {name:"Concluir"}).click();const ask = p.getByRole("dialog", {name:"Qual é o próximo passo?"});await ask.waitFor();
    assert.equal(await ask.getByRole("button", {name:"Salvar"}).isDisabled(), true);await ask.getByRole("button", {name:"Mandar proposta"}).click();assert.equal(await ask.locator("#step-what").inputValue(), "Mandar proposta");
    await ask.getByRole("button", {name:"Salvar"}).click();await ask.waitFor({state:"hidden"});await queue.filter({hasText:"Horizonte Decoração"}).waitFor({state:"detached"});
    // The engine's alert leads to the lines that explain it.
    await cut("Zoe").click();await work.getByRole("button", {name:"Ver nos logs"}).click();await p.waitForURL(/#zoe\/motor\/logs\?fonte=leituras&nivel=problema/);
    await p.goto(web.origin + "/dashboard#contas/pendencias");await p.waitForURL(/#geral$/);
    // The main button of a request opens the release without leaving the page.
    await queue.filter({hasText:"Urgente Móveis"}).click();await work.getByRole("button", {name:"Liberar"}).first().click();
    const release = p.getByRole("dialog");await release.waitFor();await p.keyboard.press("Escape");await release.waitFor({state:"hidden"});
    // Who looks after a client is chosen without leaving the page, and the page says it.
    const alone = queue.filter({hasText:"Sem responsável"}).first();await alone.click();const whose = await work.getByRole("heading", {level:2}).innerText();
    await work.getByRole("button", {name:"Escolher responsável"}).click();const keeper = p.getByRole("dialog", {name:"Responsável"});await keeper.getByRole("combobox", {name:"Quem atende este cliente"}).click();await p.getByRole("option", {name:"Rui Matos"}).click();
    await keeper.getByRole("button", {name:"Salvar"}).click();await keeper.waitFor({state:"hidden"});await p.getByText("Responsável salvo em " + whose + ".").waitFor();assert.match(p.url(), /#geral$/);
    const given = [...web.adm.companies.values()].find(c => c.name === whose);assert.equal(given.manager.name, "Rui Matos");given.manager = null;
    // The menu put away: the pages of the area stay at hand over the page.
    await p.goto(web.origin + "/dashboard#contas/painel");await p.getByRole("button", {name:"Esconder a coluna"}).click();
    await p.getByRole("navigation", {name:"Páginas de Clientes"}).getByRole("link", {name:"Resultados"}).click();await p.getByRole("table", {name:"Resultados por cliente"}).waitFor();
    assert.deepEqual(p.errors, []);await ctx.close();
  }
  {
    const {ctx, p} = await enter("gerente", {width:1440, height:900});
    assert.equal(await p.getByRole("navigation", {name:"Menu da Central ADM"}).getByRole("link", {name:"Zoe", exact:true}).count(), 0);
    const facts = p.getByRole("region", {name:"O dia em números"}).getByRole("heading");await facts.nth(2).waitFor();assert.equal(await facts.count(), 3);
    assert.deepEqual(p.errors, []);await ctx.close();
  }
  {
    const {ctx, p, work} = await enter("leitura", {width:1440, height:900});
    for (const label of ["Já avisei", "Adiar", "Anotar", "Concluir"]) assert.equal(await work.getByRole("button", {name:label}).count(), 0, "quem só lê não vê " + label);
    assert.deepEqual(p.errors, []);await ctx.close();
  }
  {
    const {ctx, p, queue} = await enter("dono", {width:390, height:780});
    await queue.filter({hasText:"Casa Verde Móveis"}).click();
    const sheet = p.getByRole("dialog");await sheet.waitFor();await sheet.getByRole("button", {name:"Adiar"}).first().waitFor();
    await p.keyboard.press("Escape");await sheet.waitFor({state:"hidden"});
    for (const hash of ["geral", "contas/painel", "resultados", "zoe", "zoe/motor", "zoe/motor/logs", "zoe/motor/volume"]) {
      await p.goto(web.origin + "/dashboard#" + hash);await p.waitForFunction(() => document.querySelector("h1") && !/Carregando|Juntando|Lendo o|Consolidando/.test(document.body.innerText));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hash + ": nada passa da largura");
    }
    // On the phone whose accounts are shown is in sight and takes the touch, above the search and the list.
    await p.goto(web.origin + "/dashboard#contas");const scope = p.getByText("Minha carteira", {exact:true});await scope.waitFor();
    assert.ok(await scope.evaluate(el => {const r = el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));}), "o recorte dos clientes recebe o toque");
    assert.deepEqual(p.errors, []);await ctx.close();
  }
  console.log("Hoje da Central: fila, anotar, avisar, adiar, concluir, liberar, papéis e celular ok");
} finally {await browser.close();await preview.close?.();await web.close?.();}
