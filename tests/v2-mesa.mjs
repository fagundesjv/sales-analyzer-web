// The desk of the V1 in the V2 (entrega 1 do porte) on the compiled bundle, over the fixture that follows the contract of the package (openapi-adm7.json):
// the menu in groups, the faces across the top, the four waves and the ring, the filters in the notch, the list in groups, the conversation whole read inside the desk (no entrance, with the record of who saw it),
// the examples of the preview (and their absence in the product).
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {badgeOf, summaryOf, tierOrder} from "../lib/desk-rules.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {},call => contract.look(call));
async function page(web, {width = 1440, height = 1100} = {}) {
  const ctx = await browser.newContext({viewport:{width, height}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {origin:web.origin}).catch(() => {});
  return {p, ctx, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button", {name:"Entrar"}).click();
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const ratioOf = locator => locator.first().evaluate(el => {
  const parse = value => {const nums = value.match(/[\d.]+/g).map(Number), scale = value.startsWith("color(") ? 255 : 1, alpha = value.includes("/") || /^rgba/.test(value) ? nums[3] : 1;return {rgb:nums.slice(0,3).map(n => n * scale), alpha};};
  const lum = ([r, g, b]) => [r,g,b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126,.7152,.0722][i], 0);
  const layers = [];for (let node = el; node; node = node.parentElement) {const c = parse(getComputedStyle(node).backgroundColor);if (c.alpha > 0) {layers.push(c);if (c.alpha >= 1) break;}}
  const ground = layers.reduceRight((under, c) => under ? under.map((u, i) => c.rgb[i] * c.alpha + u * (1 - c.alpha)) : c.rgb, null) ?? [255,255,255];
  const a = lum(parse(getComputedStyle(el).color).rgb), b = lum(ground);
  return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
});
const company = (web, name) => [...web.adm.companies.values()].find(x => x.name === name);
const faces = p => p.getByRole("navigation", {name:"Clientes"}).getByRole("list").getByRole("button");
const desk = (p, scope = "operacao") => p.evaluate(async scope => (await fetch("/api/admin/desk?scope=" + scope + "&limit=100")).json(), scope);
const mark = p => p.getByRole("region", {name:/^Atenção em /});
const settle = async (p, check) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  // The frame: the V1's menu in its groups, the path in the bar, the screens that are not in the V2 yet listed as such (only on the preview).
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas");await mark(p).waitFor();
    const menu = p.getByRole("navigation", {name:"Central ADM"});
    assert.match(await menu.innerText(), /Visão geral[\s\S]*Erros e alertas[\s\S]*GESTÃO[\s\S]*Contas de clientes[\s\S]*Usuários[\s\S]*Financeiro[\s\S]*COMERCIAL[\s\S]*CRM compartilhado[\s\S]*INTELIGÊNCIA[\s\S]*Relatórios[\s\S]*Zoe[\s\S]*Processamentos[\s\S]*Motor da Zoe$/);
    assert.equal(await menu.getByRole("link", {name:/^Contas de clientes/}).getAttribute("aria-current"), "page");assert.equal(await menu.getByRole("img", {name:"Exemplo da prévia"}).count(), 1, "o que a V2 ainda não tem leva um ponto discreto, sem palavra em cada linha");assert.equal(await menu.getByText("em breve").count(), 0);
    assert.match(await p.getByRole("note").innerText(), /Prévia com dados de exemplo/, "um aviso só, no topo da prévia");assert.equal(await p.getByRole("note").count(), 1);
    assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "Gestão›Contasdeclientes");
    await menu.getByRole("link", {name:/^Relatórios/}).click();await p.getByText(/Esta tela da V1 ainda não tem dados na V2/).waitFor();assert.equal((await p.getByLabel("Caminho").innerText()).replace(/\s+/g, ""), "Inteligência›Relatórios");
    await p.getByRole("button", {name:"Esconder a coluna"}).click();await menu.waitFor({state:"hidden"});await p.getByRole("button", {name:"Mostrar a coluna"}).click();await menu.waitFor({state:"visible"});
    await p.getByRole("button", {name:/Sales Analyzer · Equipe interna/}).click();await p.getByRole("menuitem", {name:"Ver todas as contas"}).waitFor();assert.ok(await p.getByRole("menuitem", {name:"Aurora Casa"}).count(), "trocar de espaço lista as contas");await p.keyboard.press("Escape");
    await t.close();}

  // The product: only what has a screen; no example anywhere.
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");await p.goto(product.origin + "/dashboard#contas");await mark(p).waitFor();
    const menu = p.getByRole("navigation", {name:"Central ADM"});assert.equal(await menu.getByRole("img", {name:/exemplo/i}).count(), 0);assert.equal(await p.getByRole("note").count(), 0, "o produto não tem o aviso da prévia");
    assert.deepEqual((await menu.getByRole("link").allInnerTexts()).map(x => x.trim()), ["Visão geral", "Erros e alertas", "Painel das contas", "Contas de clientes", "Resultados dos clientes", "Faturas dos clientes", "Usuários", "Financeiro", "CRM compartilhado", "Zoe", "Processamentos", "Motor da Zoe"], "o produto lista só o que tem tela");
    assert.equal(await p.getByRole("img", {name:/exemplo/i}).count(), 0, "nenhum dado de exemplo no produto");assert.equal(await p.getByText(/exemplo/i).count(), 0);assert.equal(await p.getByRole("button", {name:/Meus links/}).count(), 0);
    assert.match(await p.getByRole("button", {name:/^Com intenção de compra: /}).getAttribute("aria-label"), /\d+ conversas?/, "o que a API conta aparece com o número");
    assert.equal(await p.getByRole("button", {name:/^Quentes/}).count(), 0, "a V2 não separa quente de morno: não há onda de quentes");
    await t.close();}

  // The desk: the scopes, the faces with their numbers, the totals, the search, the keys.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas");await mark(p).waitFor();
    const data = await desk(p, "equipe"), online = data.items.filter(x => x.online);
    assert.deepEqual(await faces(p).evaluateAll(list => list.map(x => x.getAttribute("aria-label"))), tierOrder.flatMap(tier => online.filter(x => x.tier === tier)).map(summaryOf), "os rostos são as contas com WhatsApp, por quanto pedem, na ordem da mesa");
    assert.deepEqual(await faces(p).evaluateAll(list => list.map(x => x.querySelector("span:last-child").textContent)), tierOrder.flatMap(tier => online.filter(x => x.tier === tier)).map(x => badgeOf(x).text), "o número sob o rosto");
    assert.equal(await faces(p).first().getAttribute("aria-current"), "page", "abre na primeira, a que mais precisa");
    const bar = p.getByRole("navigation", {name:"Clientes"});assert.match(await bar.innerText(), new RegExp(data.totals.leadsEmRisco + "\\s*em risco\\s*" + data.totals.esperando + "\\s*esperando"));
    assert.deepEqual(await p.getByRole("group", {name:"Quais clientes"}).getByRole("button").allInnerTexts(), ["Helena · " + data.scopes.minha, "Equipe · " + data.scopes.equipe + " clientes", "Em operação · " + data.scopes.operacao, "Pendências · " + data.totals.contasComPendencia, "Resultados", "Carteiras"]);
    // The keys: "]" and "[" walk the faces, "/" opens the search that leads to a client.
    const first = p.url();await p.keyboard.press("]");await p.waitForFunction(old => location.href !== old && document.querySelectorAll('nav[aria-label="Clientes"] [role="list"] button')[1]?.getAttribute("aria-current") === "page", first);
    await p.keyboard.press("[");await p.waitForFunction(() => document.querySelector('nav[aria-label="Clientes"] [role="list"] button').getAttribute("aria-current") === "page");
    await p.keyboard.press("/");const search = p.getByRole("dialog").getByPlaceholder("Ex.: Rota Azul, Marina");await search.waitFor();await search.fill("decor");
    assert.deepEqual(await p.getByRole("dialog").getByRole("list").locator("b").allInnerTexts(), tierOrder.flatMap(tier => online.filter(x => x.tier === tier)).filter(x => /decor/i.test(x.account.name)).map(x => x.account.name));
    const target = tierOrder.flatMap(tier => online.filter(x => x.tier === tier)).find(x => /decor/i.test(x.account.name));await p.keyboard.press("Enter");await p.waitForFunction(id => location.hash.includes(id), target.account.id);await mark(p).waitFor();
    // The team: the ones without a WhatsApp wait in their own menu.
    const out = data.items.filter(x => !x.online);
    await p.getByRole("button", {name:new RegExp("^" + out.length + " (?:cliente|clientes) sem WhatsApp conectado")}).click();
    await p.getByRole("menuitem").first().waitFor();assert.equal(await p.getByRole("menuitem").count(), out.length);await p.getByRole("menuitem").first().click();await p.waitForFunction(() => /#contas\/[0-9a-f-]{36}/.test(location.hash));
    await t.close();}

  // One client: the facts, the four waves with their words, the ring, the notch and what its filters do.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("region", {name:"Atenção em Aurora Casa"}).waitFor();
    const row = (await desk(p, "equipe")).items.find(x => x.account.id === aurora.id), n = row.account.numbers, hero = p.getByRole("region", {name:"Atenção em Aurora Casa"});
    const head = p.getByRole("region", {name:"Aurora Casa", exact:true});assert.match(await head.innerText(), /Aurora Casa\s*Acompanhar/);assert.match(await head.innerText(), /Ana Prado\s*\+55 11 9\d{4}-\d{4}\s*entrou há/);
    const risk = hero.getByRole("button", {name:/^Em risco: /});assert.equal(await risk.getAttribute("aria-pressed"), "true", "a página abre no risco");
    assert.match(await risk.getAttribute("aria-label"), new RegExp(n.leadsEmRisco + " conversas, " + Math.round(100 * n.leadsEmRisco / n.conversas) + "% das conversas"));
    assert.match(await hero.locator('[data-id="risco"]').innerText(), new RegExp("^" + Math.round(100 * n.leadsEmRisco / n.conversas) + "\\s*%"), "a figura é a fatia das conversas");
    assert.equal(await hero.locator("svg path").count() >= 4, true, "a onda é uma só, desenhada sob os painéis");
    assert.match(await hero.getByRole("img", {name:/das conversas respondidas/}).getAttribute("aria-label"), new RegExp(Math.round(n.respondidas * 100) + "% das conversas respondidas"), "o anel");
    assert.match(await hero.innerText(), new RegExp(n.conversas + "\\s*conversas"));assert.match(await hero.innerText(), new RegExp("1ª resposta\\s*" + Math.round(n.respostaMediana) + " min"));
    assert.match(await hero.innerText(), /Quem segura\s*\S+ \d/);
    // What the V2 does not record shows only as an example, marked.
    assert.equal(await hero.getByRole("img", {name:"Exemplo da prévia"}).count(), 1, "só as novas de hoje são exemplo da prévia: a causa do risco e a intenção são da API");
    const causes = row.account.riskCauses ?? [], top = [...causes].sort((a, b) => b.conversations - a.conversations || (b.valueCents ?? 0) - (a.valueCents ?? 0))[0];
    if (top) assert.match(await hero.locator('[data-id="risco"]').innerText(), new RegExp("Maior causa: " + top.name), "a causa maior é a da API");
    assert.match(await hero.getByRole("button", {name:/^Com intenção de compra: /}).getAttribute("aria-label"), new RegExp(n.comIntencao + " conversas?"), "a intenção é o número da API");
    // A wave is a filter: its panel, its tab and its list agree.
    const notch = p.getByRole("group", {name:"Filtrar as conversas"});
    await hero.getByRole("button", {name:/^Esperando: /}).click();assert.equal(await notch.getByRole("button", {name:/^Esperando/}).getAttribute("aria-pressed"), "true");
    await settle(p, async () => (await p.getByRole("region", {name:"Conversas"}).getByRole("button").filter({has:p.locator("strong")}).count()) === n.esperando);
    for (const [name, value] of [["Em risco", n.leadsEmRisco], ["Esperando", n.esperando], ["Há +30 min", n.esperandoMais30], ["Todas", n.conversas]]) assert.match(await notch.getByRole("button", {name:new RegExp("^" + name.replace("+", "\\+"))}).innerText(), new RegExp(String(value)), name);
    await notch.getByRole("button", {name:/^Mais filtros/}).click();assert.equal(await p.getByRole("menuitem", {name:/Mornos/}).getAttribute("aria-disabled"), "true", "o que a V2 não mede não se escolhe");assert.match(await p.getByRole("menuitem", {name:/Contatos novos hoje/}).innerText(), /ainda não medido/);await p.keyboard.press("Escape");
    await notch.getByRole("button", {name:/^WhatsApp/}).click();await p.getByRole("menuitem", {name:"WhatsApp de Luísa"}).click();assert.match(await notch.getByRole("button", {name:/WhatsApp de Luísa/}).innerText(), /WhatsApp de Luísa/);
    await notch.getByRole("button", {name:/WhatsApp de Luísa/}).click();await p.getByRole("menuitem", {name:"Todos os WhatsApps"}).click();
    await t.close();}

  // The conversation whole, read inside the desk with no entrance into the account: no reason asked, the notice of the record, the risk with its cause, the messages (sixty, older on request), the reading, the star and the filters with the API's counts.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa"), seen = [];p.on("request", request => {if (/\/api\/admin\/(companies\/[^/]+\/conversations|desk\/conversations\/)/.test(request.url())) seen.push(request.method() + " " + new URL(request.url()).pathname.replace("/api/admin/", "") + new URL(request.url()).search);});
    const inbox = (query = "") => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), "companies/" + aurora.id + "/conversations?" + query);
    await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("region", {name:"Atenção em Aurora Casa"}).waitFor();
    const log = p.getByRole("region", {name:"Mensagens da conversa"});await log.waitFor();
    assert.equal(await p.getByLabel("Motivo").count(), 0, "ler a conversa não pede motivo nem entra na conta");assert.equal(await p.getByRole("button", {name:"Ver só olhando"}).count(), 0);assert.equal(await p.getByRole("button", {name:"Encerrar suporte"}).count(), 0, "sem entrar, nada a encerrar");
    assert.match(await p.locator("body").innerText(), /Você está vendo sem entrar\. Fica registrado quem viu\./);assert.ok(await log.locator("p").count() >= 5, "as mensagens guardadas");
    const risk = p.getByRole("status").filter({hasText:/em risco/});assert.match(await risk.innerText(), /R\$ [\d.]+ em risco\s*·\s*(Sem resposta|Aguardando a empresa)\.[\s\S]*Como a Zoe validou/);
    await risk.getByRole("button", {name:"Como a Zoe validou"}).click();const dialog = p.getByRole("dialog", {name:"Leitura da Zoe"});for (const text of [/Sobre:/, /Risco:/, /Valor:/, /Trechos que sustentam a leitura/]) assert.match(await dialog.innerText(), text);await p.keyboard.press("Escape");
    const suggestion = p.getByRole("region", {name:"Mensagem sugerida pela Zoe"});assert.match(await suggestion.innerText(), /Não enviada[\s\S]*Revise antes de usar/);assert.equal(await suggestion.getByRole("img", {name:"Exemplo da prévia"}).count(), 1, "a sugestão é exemplo da prévia");
    await suggestion.getByRole("button", {name:"Copiar mensagem"}).click();await suggestion.getByRole("status").waitFor();assert.match(await suggestion.getByRole("status").innerText(), /copiada|copiar agora/);
    assert.equal(await p.getByRole("button", {name:"Resolver"}).isDisabled(), true, "só olhando, ninguém resolve");
    // The counts of the tabs and the groups of the list are the API's.
    const notch = p.getByRole("group", {name:"Filtrar as conversas"}), all = await inbox("filter=todas"), c = all.counts;
    for (const [name, value] of [["Em risco", c.em_risco], ["Esperando", c.esperando], ["Há +30 min", c.esperando_30], ["Com intenção", c.intencao], ["Todas", c.todas]]) assert.match(await notch.getByRole("button", {name:new RegExp("^" + name.replace("+", "\\+"))}).innerText(), new RegExp(String(value)), name);
    await notch.getByRole("button", {name:/^Todas/}).click();const list = p.getByRole("region", {name:"Conversas"});await p.getByText(c.todas + " conversas", {exact:true}).waitFor();
    for (const [title, count] of [["Aguardando", all.groups.waiting], ["Em acompanhamento", all.groups.monitoring], ["Concluídas", all.groups.completed]]) assert.match(await p.getByRole("region", {name:title, exact:true}).getByRole("button").first().innerText(), new RegExp(title + "\\s*" + count), title);
    // The intention is the API's filter, with its own count and its own list.
    await notch.getByRole("button", {name:/^Com intenção/}).click();await p.getByText(new RegExp("^" + c.intencao + " conversas? com intenção de compra")).waitFor();await settle(p, async () => (await list.getByRole("button").filter({has:p.locator("strong")}).count()) === c.intencao);
    // The sales: the count and the value of the API, in a group of their own.
    await notch.getByRole("button", {name:/^Mais filtros/}).click();await p.getByRole("menuitem", {name:/Vendas no período/}).click();const sales = (await inbox("filter=vendas")).sales;
    await p.getByText(new RegExp("^" + sales.conversations + " vendas? · R\\$ ")).waitFor();assert.ok(await p.getByRole("region", {name:"Vendas", exact:true}).count() === 1);
    // The star is the team's: one request, the group of favorites, the count on the button, and back.
    await notch.getByRole("button", {name:/^Todas/}).click();await p.getByText(c.todas + " conversas", {exact:true}).waitFor();
    await p.getByRole("button", {name:"Marcar como favorita"}).click();await p.getByRole("button", {name:"Tirar dos favoritos"}).waitFor();assert.ok(seen.some(x => /^PUT desk\/conversations\/[0-9a-f-]{36}\/favorite$/.test(x)));
    await settle(p, async () => (await notch.getByRole("button", {name:/^Favoritas/}).innerText()).includes("1"));assert.equal((await inbox("favorites=true")).total, 1);await p.getByRole("region", {name:"Favoritas"}).waitFor();
    await p.getByRole("button", {name:"Tirar dos favoritos"}).click();await p.getByRole("button", {name:"Marcar como favorita"}).waitFor();await settle(p, async () => (await inbox("favorites=true")).total === 0);
    // The order, the seller and the search ask the API again, and the first line is the API's first line.
    await notch.getByRole("button", {name:/^Em risco/}).click();await p.getByText(/em risco/).first().waitFor();
    await notch.getByRole("button", {name:/Mais recentes/}).click();await p.getByRole("menuitem", {name:"Maior valor em risco"}).click();const byValue = await inbox("filter=em_risco&order=valor_em_risco");
    await settle(p, async () => (await list.getByRole("button").filter({has:p.locator("strong")}).first().innerText()).includes(byValue.items[0].contact));
    await notch.getByRole("button", {name:/^Vendedor/}).click();const seller = byValue.counts.todas ? (await inbox("")).sellers[0] : null;await p.getByRole("menuitem", {name:new RegExp("^" + seller.name)}).click();
    const mine = await inbox("filter=em_risco&sellerId=" + seller.id);await settle(p, async () => (await notch.getByRole("button", {name:/^Em risco/}).innerText()).includes(String(mine.counts.em_risco)));assert.equal(await list.getByRole("button").filter({has:p.locator("strong")}).count(), mine.total);
    await notch.getByRole("button", {name:seller.name}).click();await p.getByRole("menuitem", {name:"Todos os vendedores"}).click();
    await p.getByPlaceholder("Nome do contato").fill("zzzz");await p.getByText("Nenhuma conversa com esse nome neste recorte.").waitFor();await p.getByPlaceholder("Nome do contato").fill("");await settle(p, async () => (await list.getByRole("button").filter({has:p.locator("strong")}).count()) > 0);
    assert.ok(seen.some(x => /q=zzzz/.test(x)), "a busca é pergunta à API");
    // The older messages come when asked, from where the last page ended.
    const target = await p.evaluate(async path => {
      const rows = (await (await fetch("/api/admin/" + path)).json()).items, shown = ["waiting", "monitoring", "completed"].flatMap(state => rows.filter(row => row.state === state));
      for (const [index, row] of shown.entries()) {const page = await (await fetch("/api/admin/desk/conversations/" + row.id + "/messages")).json();if (page.older) return {index, count:page.items.length};}
      return null;
    }, "companies/" + aurora.id + "/conversations?filter=todas&order=valor_em_risco");
    assert.ok(target, "alguma conversa tem mais de sessenta mensagens");await notch.getByRole("button", {name:/^Todas/}).click();await p.getByText(c.todas + " conversas", {exact:true}).waitFor();
    await list.getByRole("button").filter({has:p.locator("strong")}).nth(target.index).click();
    await settle(p, async () => (await log.locator("p").count()) >= target.count);const before = await log.locator("p").count();await log.getByRole("button", {name:"Carregar anteriores"}).click();await settle(p, async () => (await log.locator("p").count()) > before);
    // The same conversation as the entrance to the customer's own page: the place is already chosen. Entering is the reason asked, in the support dialog.
    await p.getByRole("button", {name:"Entrar como cliente"}).click();await p.getByRole("dialog").getByRole("button", {name:"Ver esta conversa", pressed:true}).waitFor();await p.keyboard.press("Escape");
    // Who saw is recorded, each way once an hour, and the audit of the company says it without saying what was read.
    const reads = await p.evaluate(async id => (await (await fetch("/api/admin/audit?companyId=" + id + "&reads=true")).json()).items, aurora.id);assert.ok(reads.length > 3 && reads.every(x => x.action === "desk_read"));assert.deepEqual([...new Set(reads.map(x => x.route))].sort((a, b) => String(a).localeCompare(String(b))), ["conversa", "mensagens", null], "a última fala, a conversa e as mensagens, cada jeito de ver com o seu registro");
    const changes = await p.evaluate(async id => (await (await fetch("/api/admin/audit?companyId=" + id)).json()).items, aurora.id);assert.equal(changes.some(x => x.action === "desk_read"), false, "as leituras não se misturam com as mudanças");
    await p.goto(web.origin + "/dashboard#contas/" + aurora.id + "/historico");await p.getByRole("heading", {name:"Auditoria"}).waitFor();await p.getByRole("button", {name:"Quem viu conversas"}).click();await p.getByText(/viu uma conversa na mesa/).first().waitFor();
    assert.equal(JSON.stringify(reads).includes("Oi, ainda tem"), false, "a auditoria nunca guarda o que a conversa dizia");
    await t.close();}
  // Who only sees reads the conversation too, and the star is not theirs.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("region", {name:"Mensagens da conversa"}).waitFor();
    const star = p.getByRole("button", {name:"Marcar como favorita"});assert.equal(await star.isDisabled(), true, "a estrela é de quem cuida das contas");assert.equal(await p.getByRole("button", {name:"Entrar como cliente"}).count(), 1, "quem só vê ainda lê");await t.close();}

  // The pending of a client is a line with its action; "Perfil de atendimento" and "Cadastro" are where the V1 has them.
  {const t = await page(web), {p} = t, brisa = company(web, "Brisa Decor");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + brisa.id);await p.getByRole("region", {name:"Atenção em Brisa Decor"}).waitFor();
    const issues = p.getByRole("list", {name:"Pendências"});assert.match(await issues.innerText(), /WhatsApp .* desconectado\s*Entrar e reconectar/);
    await issues.getByRole("button", {name:"Entrar e reconectar"}).click();await p.getByRole("dialog").getByText(/Conectar WhatsApp/).first().waitFor();await p.keyboard.press("Escape");
    // The request and the expired plan are high, and lead to the file of the account where it is released; who has no manager leads to the wallets. Each is the contract's destination, never a guess.
    assert.match(await issues.innerText(), /Pediu a liberação de 6 acessos\s*Ver o pedido e liberar/);assert.match(await issues.innerText(), /Plano vencido\s*Liberar um novo período/);
    assert.ok((await issues.locator("li").evaluateAll(items => items.map(item => item.dataset.severity))).every(severity => severity === "alta"), "o pedido e o plano vencido são altos, como o WhatsApp caído e a leitura falhando");
    await issues.getByRole("button", {name:"Ver o pedido e liberar"}).click();await p.waitForFunction(() => /#contas\/[0-9a-f-]{36}\/resumo$/.test(location.hash));await p.goto(web.origin + "/dashboard#contas/" + brisa.id);await p.getByRole("region", {name:"Atenção em Brisa Decor"}).waitFor();
    const verde = company(web, "Casa Verde Móveis");await p.goto(web.origin + "/dashboard#contas/" + verde.id);await p.getByRole("list", {name:"Pendências"}).getByRole("button", {name:"Atribuir gerente"}).click();await p.waitForFunction(() => location.hash === "#contas/carteiras");await p.getByRole("region", {name:"Carteiras da equipe"}).waitFor();
    await p.goto(web.origin + "/dashboard#contas/" + brisa.id);await p.getByRole("region", {name:"Atenção em Brisa Decor"}).waitFor();
    await p.getByRole("button", {name:"Perfil de atendimento"}).click();await p.getByRole("dialog", {name:"Perfil de atendimento"}).getByText("Ritmo da loja").waitFor();await p.keyboard.press("Escape");
    await p.getByRole("button", {name:"Cadastro", exact:true}).click();await p.getByRole("heading", {name:"Brisa Decor", level:1}).waitFor();assert.match(p.url(), /#contas\/[0-9a-f-]{36}\/resumo$/);
    await t.close();}

  // The words of the desk are readable, in the light and in the dark.
  for (const dark of [false, true]) {const t = await page(web), {p} = t, brisa = company(web, "Brisa Decor");
    await p.addInitScript(on => localStorage.setItem("sales-v2-integrated-theme", on ? "dark" : "light"), dark);await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + brisa.id);await p.getByRole("list", {name:"Pendências"}).waitFor();
    const hero = p.getByRole("region", {name:"Atenção em Brisa Decor"}), notch = p.getByRole("group", {name:"Filtrar as conversas"});
    for (const [what, locator] of [["a figura", hero.locator('[data-id="esperando"] span span').first()], ["o mais antigo", hero.getByText(/^Mais antigo/)], ["o aviso", p.getByRole("list", {name:"Pendências"}).getByText(/desconectado/)],
      ["o filtro", notch.getByRole("button", {name:/^Esperando/})], ["o filtro marcado", notch.getByRole("button", {name:/^Em risco/})], ["o total", p.getByRole("region", {name:"Conversas"}).getByText(/conversas em risco/)],
      ["a prévia da lista", p.getByRole("region", {name:"Conversas"}).locator("small").first()], ["os fatos do cliente", p.getByRole("region", {name:"Brisa Decor", exact:true}).getByText(/entrou há/)]])
      assert.ok(await ratioOf(locator) >= 4.5, what + " é legível" + (dark ? " no escuro" : ""));
    // Resultados and Carteiras too.
    await p.goto(web.origin + "/dashboard#contas/resultados");await p.getByRole("table", {name:"Resultados por empresa"}).waitFor();
    for (const [what, locator] of [["a descrição", p.getByText(/Priorize pelo risco/)], ["a última leitura", p.getByText("Última leitura").first()], ["o ainda não medido", p.getByText("ainda não medido").first()], ["a nota", p.getByText(/Os ganhos seguem a data de confirmação/)], ["as pessoas ativas", p.getByRole("table").getByText(/\d+ de \d+ ativos/).first()], ["o risco", p.getByRole("table").getByText(/R\$ [\d.]+,00/).first()]])
      assert.ok(await ratioOf(locator) >= 4.5, what + " dos resultados é legível" + (dark ? " no escuro" : ""));
    await p.goto(web.origin + "/dashboard#contas/carteiras");await p.getByRole("region", {name:"Carteiras da equipe"}).waitFor();
    for (const [what, locator] of [["o resumo da pessoa", p.getByRole("navigation", {name:"Pessoas da equipe"}).locator("small").first()], ["o cabeçalho da carteira", p.getByText(/clientes · \d+ em risco/).first()], ["a linha do cliente", p.getByRole("region", {name:"Adicionar clientes"}).locator("small").first()]])
      assert.ok(await ratioOf(locator) >= 4.5, what + " das carteiras é legível" + (dark ? " no escuro" : ""));
    await t.close();}

  // On a phone and in the dark nothing breaks, and one column of the conversation shows at a time.
  for (const [width, height] of [[390, 844], [1024, 1100]]) {const t = await page(web, {width, height}), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas");await mark(p).waitFor();await p.waitForTimeout(300);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "ultrapassa " + width);
    if (width === 390) {
      const list = p.getByRole("region", {name:"Conversas"});assert.equal(await list.isVisible(), true, "no celular a lista é a primeira tela");
      await list.getByRole("button").filter({has:p.locator("strong")}).first().click();assert.equal(await list.isVisible(), false, "a conversa é outra tela");
      await p.getByRole("button", {name:"Voltar à lista de conversas"}).click();await list.waitFor({state:"visible"});}
    await t.close();}

  // The full reading on (the key of the package leitura): the temperature counts come filled and are chosen as filters, the rows and the reading carry the temperature, and the suggested message is the reading's own, with no mark of example.
  {web.adm.control.fullReading = true;const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");
    const inbox = (query = "") => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), "companies/" + aurora.id + "/conversations?" + query);
    await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("region", {name:"Atenção em Aurora Casa"}).waitFor();
    const notch = p.getByRole("group", {name:"Filtrar as conversas"}), c = (await inbox("filter=todas")).counts, keys = [["Quentes esperando", "quentes_esperando"], ["Quentes", "quentes"], ["Mornos", "mornos"], ["Frios", "frios"], ["Sem temperatura", "sem_temperatura"]];
    for (const [, key] of keys) assert.ok(Number.isInteger(c[key]), key + " vem contado com a leitura completa");assert.ok(c.quentes > 0, "há conversas quentes na prévia");
    await notch.getByRole("button", {name:/^Mais filtros/}).click();const items = (await p.getByRole("menuitem").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());
    for (const [name, key] of keys) {const line = items.find(x => x.startsWith(name + " ") && (name !== "Quentes" || !x.startsWith("Quentes esperando")));assert.ok(line, name + " está nos filtros");assert.doesNotMatch(line, /ainda não medido/, name);assert.ok(line.includes(String(c[key])), name + " traz o número da API: " + line);}
    const direct = await p.evaluate(async path => {const r = await fetch("/api/admin/" + path);return [r.status, (await r.json()).total ?? null];}, "companies/" + aurora.id + "/conversations?filter=quentes");assert.deepEqual(direct, [200, c.quentes], "o BFF deixa passar o filtro quentes e a API o conta");
    await p.getByRole("menuitem", {name:/^Quentes(?! esperando)/}).click();const list = p.getByRole("region", {name:"Conversas"}), rows = list.getByRole("button").filter({has:p.locator("strong")});
    let got = -1;for (let i = 0; i < 40 && got !== c.quentes; i++) {got = await rows.count();if (got !== c.quentes) await p.waitForTimeout(150);}assert.equal(got, c.quentes, "as conversas da lista quente: " + got + " de " + c.quentes + " (filtro " + (await notch.innerText()).replace(/\s+/g, " ").slice(0, 160) + ")");
    assert.equal(await list.getByText("Quente", {exact:true}).count(), c.quentes, "cada conversa quente leva o selo");
    assert.deepEqual((await inbox("filter=quentes")).items.map(x => x.temperature), Array(c.quentes).fill("quente"), "o filtro é da API e só traz quentes");
    await rows.first().click();
    await p.getByRole("button", {name:"Leitura da Zoe", exact:true}).click();const dialog = p.getByRole("dialog", {name:"Leitura da Zoe"});const said = (await dialog.innerText()).replace(/\s+/g, " ");
    for (const piece of ["Temperatura: Quente", "Etapa: Compra provável", "O cliente disse:", "Próximo passo:"]) assert.ok(said.includes(piece), piece + " em " + said);await p.keyboard.press("Escape");
    const written = p.getByRole("region", {name:"Mensagem sugerida pela Zoe"});assert.match(await written.innerText(), /Posso te ajudar a fechar hoje/);assert.equal(await written.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, "a mensagem da leitura não é exemplo");
    await t.close();web.adm.control.fullReading = false;}

  const wrong = contract.report();
  for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong, [], "a prévia diverge do contrato do pacote da ADM");
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, a mesa");
  console.log("v2-mesa OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, 1400));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 10000))]);
  await product.close().catch(() => {});await web.close().catch(() => {});
  process.exit();
}
