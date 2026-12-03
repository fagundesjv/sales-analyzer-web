// Comercial da Central ADM (entrega 3 do porte da V1) no pacote compilado: Propostas (formulário, prévia dos slides, PDF pela impressão) e Playbook (roteiros por situação e canal).
// São telas sem API: nada vai ao servidor, e o contato da Sales Analyzer fica só neste navegador.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {SALES_PLAYBOOK} from "../lib/playbook.mjs";
import {readdir, readFile} from "node:fs/promises";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
async function page(web, {width = 1440, height = 1000} = {}) {
  const ctx = await browser.newContext({viewport:{width, height}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], misses = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  p.on("response", response => {if (response.status() >= 400 && !/\/api\//.test(response.url())) misses.push(response.status() + " " + new URL(response.url()).pathname);});
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {origin:web.origin}).catch(() => {});
  // The print window of the browser is not opened here: the page's own print() only says it was asked, with the title that becomes the name of the file.
  await p.addInitScript(() => {window.print = () => {(window.top.__prints ??= []).push(window.top.document.title);};});
  return {p, ctx, async close() {assert.deepEqual(errors, []);assert.deepEqual(misses, [], "arquivos que faltam");await ctx.close();}};
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button", {name:"Entrar"}).click();
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const deck = p => p.getByTitle("Prévia da proposta").evaluate(frame => frame.getAttribute("srcdoc"));
const settle = async (p, check) => {for (let i = 0; i < 40; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a prévia não chegou lá");};

// The public repository and the package carry no price, no goal and no provider's name: the values are fields of the proposal, filled by the team.
async function* files(dir) {for (const entry of await readdir(dir, {withFileTypes:true})) {const path = resolve(dir, entry.name);if (entry.isDirectory()) yield* files(path);else if (/\.(js|css|html|json|mjs|txt|svg)$/.test(entry.name)) yield path;}}
for await (const file of files(resolve(bundle, "site"))) {const text = await readFile(file, "utf8");
  for (const forbidden of ["Clicksign", "R$ 2.000", "R$ 4.000", "R$ 1.500", "R$ 500", "R$\u00a02.000", "R$\u00a0500"]) assert.equal(text.includes(forbidden), false, forbidden + " em " + file);}

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  // Propostas: the form, the preview of the eleven slides, the pending fields, the contact kept in this browser, the PDF through the print window.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");
    const menu = p.getByRole("navigation", {name:"Central ADM"});await menu.getByRole("link", {name:"Propostas"}).click();
    await p.getByRole("heading", {name:"Propostas", level:1}).waitFor();assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "Comercial›Propostas");
    assert.match(await p.locator("body").innerText(), /Preencha os dados do cliente e baixe o PDF da proposta comercial\./);
    const form = p.getByRole("region", {name:"Gerador de propostas"});
    assert.match(await form.getByRole("status").innerText(), /Ainda falta preencher\s*Nome do cliente, Telefone de contato, E-mail de contato, WhatsApps, Vendedores\./);
    await settle(p, async () => /R\$\u00a01\.200/.test(await deck(p)));let html = await deck(p);assert.equal((html.match(/<section class="slide/g) ?? []).length, 11, "os onze slides, com as metas preenchidas");assert.match(html, /\[Nome do cliente\]/, "sem nome, a capa diz onde ele entra");
    assert.match(html, /R\$\u00a01\.200/, "na prévia os valores são fictícios, vindos só do fixture");assert.equal(await form.getByRole("group", {name:/Valores da proposta/}).getByRole("img", {name:"Exemplo da prévia"}).count(), 1);
    await form.getByLabel("Nome do cliente").fill("Distribuidora Aurora");await form.getByLabel("WhatsApps").fill("2");await form.getByLabel("Vendedores").fill("4");
    await form.getByLabel("Telefone de contato").fill("+55 11 91234-5678");await form.getByLabel("E-mail de contato").fill("comercial@salesanalyzer.app");
    await settle(p, async () => /Distribuidora Aurora/.test(await deck(p)));html = await deck(p);
    assert.match(html, /2 números de WhatsApp<\/b> e <b>4 vendedores/, "o escopo vem dos campos");assert.match(html, /salesanalyzer\.app · \+55 11 91234-5678 · comercial@salesanalyzer\.app/, "o contato no fechamento");
    assert.equal(await form.getByRole("status").count(), 0, "nada mais falta");
    // The number is automatic from the date, and the validity counts from it.
    await form.getByLabel("Data de emissão").fill("2026-11-24");await form.getByLabel("Validade (dias)").fill("20");await settle(p, async () => /Válida até <b>14\/12\/2026/.test(await deck(p)));
    assert.match(await deck(p), /Proposta nº SA-20261124-01/);assert.match(await deck(p), /Emissão <b>24\/11\/2026/);
    // The human closer can be hidden.
    assert.match(await deck(p), /Closer humano/);await form.getByRole("group", {name:"Closer humano"}).getByRole("button", {name:"Esconder"}).click();await settle(p, async () => !/Closer humano/.test(await deck(p)));
    // Only the contact of Sales Analyzer is kept in this browser: the client's data is not.
    await form.getByLabel("Telefone de contato").blur();await p.reload();await form.getByLabel("Nome do cliente").waitFor();await p.waitForTimeout(400);
    assert.equal(await form.getByLabel("Nome do cliente").inputValue(), "", "os dados do cliente não ficam guardados");assert.equal(await form.getByLabel("Telefone de contato").inputValue(), "+55 11 91234-5678", "o contato volta");assert.equal(await form.getByLabel("E-mail de contato").inputValue(), "comercial@salesanalyzer.app");
    // The PDF: the print window is asked with the name of the file.
    await form.getByLabel("Nome do cliente").fill("Casa/Verde: Móveis");await p.getByRole("button", {name:"Baixar PDF"}).click();await p.waitForFunction(() => window.__prints?.length === 1);
    assert.deepEqual(await p.evaluate(() => window.__prints), ["Proposta Sales Analyzer - CasaVerde Móveis"], "o nome do arquivo sem os caracteres que o sistema recusa");
    assert.match(await p.locator("body").innerText(), /Na janela que abrir, escolha Salvar como PDF/);
    // The style, the backgrounds and the font of the deck are the site's own.
    for (const path of ["/propostas/proposta.css", "/propostas/fundos/capa.jpg", "/propostas/manrope-variable.ttf", "/propostas/brand/logo-horizontal-on-dark.svg", "/propostas/zoe/happy_body.png", "/propostas/platform-screen.webp"])
      assert.equal(await p.evaluate(async path => (await fetch(path)).status, path), 200, path);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);await t.close();}

  // The product: the values begin empty, the pending list asks for them, and the deck without a value has no price card, no "R$ 0" and no goal slide.
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");await p.goto(product.origin + "/dashboard#propostas");const form = p.getByRole("region", {name:"Gerador de propostas"});await form.waitFor();
    assert.match(await form.getByRole("status").innerText(), /Nome do cliente, Adesão, Mensalidade, Telefone de contato, E-mail de contato, WhatsApps, Vendedores\./);
    for (const label of ["Adesão (R$)", "Mensalidade (R$)", "Meta na adesão (R$)", "Meta na mensalidade (R$)", "Meses da mensalidade"]) assert.equal(await form.getByLabel(label, {exact:true}).inputValue(), "", label);
    let html = await deck(p);assert.equal((html.match(/<section class="slide/g) ?? []).length, 10, "sem as metas, sem o slide delas");assert.equal(/class="glass preco/.test(html), false, "sem valor, sem cartão de preço");assert.equal(/R\$[\s\u00a0]0\b/.test(html), false);
    await form.getByLabel("Adesão (R$)", {exact:true}).fill("900");await settle(p, async () => /class="glass preco/.test(await deck(p)));html = await deck(p);assert.equal((html.match(/class="glass preco/g) ?? []).length, 1, "só o cartão do valor preenchido");assert.match(html, /R\$\u00a0900/);
    await form.getByLabel("Meta na adesão (R$)", {exact:true}).fill("1800");await settle(p, async () => (await deck(p)).match(/<section class="slide/g).length === 11);assert.match(await deck(p), /2×/, "a meta cobre a adesão duas vezes");
    assert.equal(await p.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, "no produto nada é exemplo");await t.close();}

  // The values of the team come from the API: saved with the version that was read, a newer version is loaded instead of overwritten, nothing of them goes to the audit, and the viewer does not read them.
  {const t = await page(product), {p} = t, asked = [];p.on("request", request => {if (/proposal-terms/.test(request.url())) asked.push(request.method());});
    await signIn(t, product, "owner");await p.goto(product.origin + "/dashboard#propostas");const form = p.getByRole("region", {name:"Gerador de propostas"}), group = form.getByRole("group", {name:/Valores da proposta/});await group.waitFor();
    await group.getByText("A equipe ainda não guardou valores.").waitFor();assert.equal(await group.getByRole("button", {name:"Guardar para a equipe"}).isDisabled(), true, "sem mudança, nada a guardar");
    await form.getByLabel("Adesão (R$)", {exact:true}).fill("900.5");await form.getByLabel("Mensalidade (R$)", {exact:true}).fill("199");await form.getByLabel("Meta na adesão (R$)", {exact:true}).fill("1800");await form.getByLabel("Meta na mensalidade (R$)", {exact:true}).fill("600");await form.getByLabel("Meses da mensalidade").fill("12");
    await settle(p, async () => /R\$\u00a0900,50/.test(await deck(p)));
    await group.getByRole("button", {name:"Guardar para a equipe"}).click();await group.getByText("Valores da equipe, versão 1.").waitFor();await group.getByText("Valores guardados para a equipe.").waitFor();
    assert.deepEqual(await p.evaluate(async () => (await (await fetch("/api/admin/proposal-terms")).json())), {adesaoCents:90050, mensalidadeCents:19900, mesesMensalidade:12, metaAdesaoCents:180000, metaMensalidadeCents:60000, version:1}, "a API guarda em centavos");
    await p.reload();await group.waitFor();await form.getByLabel("Adesão (R$)", {exact:true}).waitFor();await settle(p, async () => (await form.getByLabel("Adesão (R$)", {exact:true}).inputValue()) === "900.5");
    assert.equal(await form.getByLabel("Meses da mensalidade").inputValue(), "12", "os valores da equipe preenchem o formulário");assert.match(await deck(p), /R\$\u00a0900,50/, "o centavo aparece na proposta");
    // Another person of the team saves first: the next save of this page is not allowed to overwrite it.
    const other = await page(product);await signIn(other, product, "manager");await other.p.goto(product.origin + "/dashboard#propostas");const again = other.p.getByRole("region", {name:"Gerador de propostas"});await again.getByText("Valores da equipe, versão 1.").waitFor();
    await settle(other.p, async () => (await again.getByLabel("Mensalidade (R$)", {exact:true}).inputValue()) === "199");await again.getByLabel("Mensalidade (R$)", {exact:true}).fill("250");await again.getByRole("button", {name:"Guardar para a equipe"}).click();await again.getByText("Valores da equipe, versão 2.").waitFor();await other.close();
    await form.getByLabel("Adesão (R$)", {exact:true}).fill("950");await group.getByRole("button", {name:"Guardar para a equipe"}).click();
    await group.getByText(/mudaram enquanto você olhava/).waitFor();await group.getByText("Valores da equipe, versão 2.").waitFor();await settle(p, async () => (await form.getByLabel("Mensalidade (R$)", {exact:true}).inputValue()) === "250");
    assert.equal(await form.getByLabel("Adesão (R$)", {exact:true}).inputValue(), "900.5", "o que a outra pessoa guardou voltou ao formulário");
    const rows = await p.evaluate(async () => (await (await fetch("/api/admin/audit")).json()).items.filter(x => x.action === "proposal_terms"));assert.deepEqual(rows.map(x => x.target), ["2", "1"], "a auditoria diz a versão");assert.equal(JSON.stringify(rows).includes("90050"), false, "e nunca os valores");
    assert.deepEqual(asked.filter(x => x === "PUT"), ["PUT", "PUT"], "desta página: uma guardada e uma recusada por versão velha");await t.close();}
  {const t = await page(product), {p} = t, asked = [];p.on("request", request => {if (/proposal-terms/.test(request.url())) asked.push(request.method());});
    await signIn(t, product, "viewer");await p.goto(product.origin + "/dashboard#propostas");const form = p.getByRole("region", {name:"Gerador de propostas"});await form.getByText("O seu papel só visualiza").waitFor();
    assert.equal(await form.getByLabel("Adesão (R$)", {exact:true}).inputValue(), "", "quem só visualiza não recebe os valores");await p.waitForTimeout(400);assert.deepEqual(asked, [], "e nem pergunta por eles");await t.close();}

  // Playbook: the situations by group, the script for the channel, the greeting with the contact's name, copying.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");
    await p.getByRole("navigation", {name:"Central ADM"}).getByRole("link", {name:"Playbook"}).click();await p.getByRole("heading", {name:"Playbook", level:1}).waitFor();
    assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "Comercial›Playbook");
    const rail = p.getByRole("navigation", {name:"Situação da conversa"});assert.match(await rail.innerText(), new RegExp(SALES_PLAYBOOK.length + " situações"));
    assert.deepEqual(await rail.getByRole("heading", {level:2}).allInnerTexts(), ["COMEÇAR", "RETOMAR", "OBJEÇÕES", "DECISÃO"]);
    assert.equal(await rail.getByRole("button").count(), SALES_PLAYBOOK.length);assert.equal(await rail.getByRole("button", {name:"Primeiro contato"}).getAttribute("aria-current"), "true");
    const card = p.getByRole("article", {name:"Primeiro contato"});assert.match(await card.innerText(), /Use quando:\s*Ainda não há uma conversa sobre a operação\./);assert.match(await card.innerText(), /Como conduzir:/);
    assert.match(await card.getByText("Mensagem inicial").locator("..").innerText(), /^Mensagem inicial\s*Oi! Sou da Sales Analyzer\./, "sem nome, a saudação é só Oi!");
    await p.getByLabel("Nome do contato (opcional)").fill("Ana Maria");assert.match(await card.innerText(), /Oi, Ana Maria! Sou da Sales Analyzer/);
    assert.equal(await card.getByRole("listitem").count(), 4, "as quatro perguntas SPIN");assert.deepEqual(await card.getByRole("listitem").evaluateAll(list => list.map(x => x.querySelector("strong").textContent)), ["Situação", "Problema", "Impacto", "Valor"]);
    // Copying is local: the text goes to the clipboard and the button says so.
    await card.getByRole("button", {name:"Copiar mensagem inicial"}).click();await card.getByRole("button", {name:"Copiar mensagem inicial"}).getByText("Copiado").waitFor();
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^Oi, Ana Maria! Sou da Sales Analyzer\. Posso te fazer uma pergunta rápida/);assert.match(await p.getByRole("status").innerText(), /Texto copiado/);
    // Another situation and the other channel.
    await rail.getByRole("button", {name:"Perguntou preço"}).click();await p.getByRole("article", {name:"Perguntou preço"}).waitFor();assert.match(await p.getByRole("article").innerText(), /Não invente preço nem esconda a pergunta/);
    await p.getByRole("group", {name:"Canal da conversa"}).getByRole("button", {name:"Reunião ou chamada"}).click();assert.match(await p.getByRole("article").innerText(), /Objeções · Reunião/i);
    assert.equal(await p.getByLabel("Nome do contato (opcional)").count(), 0, "o nome só personaliza o WhatsApp");assert.equal(await p.getByRole("article").getByText("Fala inicial").count(), 1);
    await t.close();}

  // On a phone the situations become one choice and the page does not overflow.
  for (const width of [390, 1024]) {const t = await page(web, {width, height:width < 600 ? 844 : 900}), {p} = t;await signIn(t, web, "owner");
    await p.goto(web.origin + "/dashboard#playbook");await p.getByRole("heading", {name:"Playbook", level:1}).waitFor();
    if (width === 390) {assert.equal(await p.getByRole("navigation", {name:"Situação da conversa"}).isVisible(), false);assert.equal(await p.getByRole("combobox", {name:"O que aconteceu na conversa?"}).isVisible(), true);}
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, "playbook ultrapassa " + width);
    await p.goto(web.origin + "/dashboard#propostas");await p.getByRole("heading", {name:"Propostas", level:1}).waitFor();await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, "propostas ultrapassa " + width);await t.close();}
  console.log("v2-comercial OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, 1200));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 10000))]);
  await web.close().catch(() => {});await product.close().catch(() => {});
  process.exit();
}
