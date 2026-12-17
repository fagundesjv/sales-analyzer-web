// Usuários da Central ADM (entrega 4 do porte da V1) no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json): o panorama, as empresas com "Do risco ao ganho",
// a lista das pessoas dos clientes, a ficha da pessoa (resumo, acessos, empresas e Zoe, segurança) e "Criar usuário". Cada número da tela é conferido contra o que a API respondeu.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {},call => contract.look(call));
async function page(web, {width = 1440} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 1000}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], seen = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  p.on("response", response => {if (response.status() === 404 && !/\/api\/(?:admin|v2)\//.test(response.url())) errors.push("404 " + new URL(response.url()).pathname);});
  p.on("request", request => seen.push({method:request.method(), url:request.url(), body:request.postData() ?? ""}));
  return {p, ctx, errors, seen, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button", {name:"Entrar"}).click();
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const reais = cents => "R$ " + (Number(cents) / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const records = n => n + (n === 1 ? " registro" : " registros");
const percent = (a, b) => Math.round(a / b * 100) + "%";
const company = (web, name) => [...web.adm.companies.values()].find(x => x.name === name);
const tile = (p, list, label) => p.getByRole("list", {name:list}).getByRole("listitem").filter({hasText:label});
const open = async (p, hash, heading = "Usuários") => {await p.goto(p.url().replace(/\/dashboard.*$/, "/dashboard") + hash);await p.getByRole("heading", {name:heading, level:1}).waitFor();};
const rowsOf = region => region.getByRole("table").locator("tbody tr");
const settle = async (p, check) => {for (let i = 0; i < 40; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  // The panorama: every number is the API's, and every shortcut leads to the people behind it.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("heading", {name:"Usuários", level:1}).waitFor();
    assert.equal(await p.getByRole("tab", {name:"Panorama"}).getAttribute("aria-selected"), "true");assert.deepEqual((await p.getByRole("tab").allInnerTexts()).map(x => x.replace(/ · \d+$/, "")), ["Panorama", "Uso e foco", "Empresas", "Usuários", "Acessos"]);
    await p.getByRole("region", {name:"Funil de ativação"}).waitFor();const ins = (await api(p, "users?days=30")).insights;
    const tiles = p.getByRole("list", {name:"Números do período"});
    const novos = await tile(p, "Números do período", "Novos cadastros").innerText();assert.ok(novos.includes(String(ins.signups)) && novos.includes(ins.signupsToday + " hoje · " + ins.previousSignups + " no período anterior"), novos);
    const usando = await tile(p, "Números do período", "Pessoas usando").innerText();assert.ok(usando.includes(String(ins.active)) && usando.includes(percent(ins.active, ins.total) + " da base de " + ins.total + " pessoas") && usando.includes("Usuários únicos · Últimos 30 dias"), usando);
    const ativ = await tile(p, "Números do período", "Ativação dos cadastros").innerText();assert.ok(ativ.includes(percent(ins.activation.signedIn, ins.activation.registered)) && ativ.includes(ins.activation.signedIn + " de " + ins.activation.registered + " fizeram o primeiro acesso"), ativ);
    const zoe = await tile(p, "Números do período", "Zoe para revisar").innerText();assert.ok(zoe.includes(String(ins.zoeReviewCompanies)) && zoe.includes(ins.zoeCompanies + " empresas com Zoe ativa"), zoe);
    assert.equal(await tiles.getByRole("listitem").count(), 4);
    // The growth: the chart says how many days and the total, the switch changes the series, the table holds the values.
    const growth = p.getByRole("region", {name:"Crescimento da base"});assert.match(await growth.getByRole("img").getAttribute("aria-label"), new RegExp("Novos cadastros por dia, " + ins.timeline.length + " dias, " + ins.signups + " no total"));
    await growth.getByText("Ver valores e base de cálculo").click();assert.equal(await growth.getByRole("table").locator("tbody tr").count(), ins.timeline.length);assert.equal(await growth.getByRole("columnheader").count(), 3, "cadastros, com o período anterior ao lado");
    await growth.getByRole("button", {name:"Acessos"}).click();assert.match(await growth.getByRole("img").getAttribute("aria-label"), /Pessoas com uso por dia/);assert.equal(await growth.getByRole("columnheader").count(), 2);assert.match(p.url(), /serie=acessos/);await growth.getByRole("button", {name:"Cadastros"}).click();
    // The adoption and the funnel are the API's parts of one whole; a step is never larger than the one before.
    const adoption = p.getByRole("region", {name:"Adoção da plataforma"}), text = await adoption.innerText();
    for (const [label, value] of [["Usaram no período", ins.usage.active], ["Sem uso no período", ins.usage.inactive], ["Nunca acessaram", ins.usage.never], ["Histórico insuficiente", ins.usage.unmeasured]]) assert.match(text.replace(/\s+/g, " "), new RegExp(label + " " + value + "\\b"), label);
    assert.match(text, new RegExp(percent(ins.usage.active, ins.total) + "\\s*usaram no período"));
    const funnel = p.getByRole("region", {name:"Funil de ativação"}), steps = ins.activation, shares = await funnel.locator("dl").innerText();
    for (const [label, value] of [["Cadastraram", steps.registered], ["Confirmaram", steps.confirmed], ["Primeiro acesso", steps.signedIn], ["Usaram a plataforma", steps.used]]) assert.match(shares.replace(/\s+/g, " "), new RegExp(label + " " + percent(Math.min(value, steps.registered), steps.registered)), label);
    // Each leads to the people: the link keeps the question in the address and the list answers it.
    await funnel.getByRole("link", {name:/cadastro ainda sem primeiro acesso/}).click();await p.getByRole("region", {name:"Usuários dos clientes"}).waitFor();assert.match(p.url(), /usuarios\/lista\?.*cadastro=period/);assert.match(p.url(), /uso=never/);
    const never = await api(p, "users?days=30&signup=period&activity=never");assert.equal(await p.getByRole("region", {name:"Usuários dos clientes"}).getByText(new RegExp(never.total + " (pessoas?|pessoa)")).count(), 1);
    await t.close();}

  // The period: the answer is the API's for the window asked, in the address, and a half-chosen range asks nothing.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();
    await pick(p, "Período", "Últimos 7 dias");await settle(p, async () => /periodo=7/.test(p.url()));const seven = (await api(p, "users?days=7")).insights;
    await settle(p, async () => (await tile(p, "Números do período", "Novos cadastros").innerText()).split("\n")[1] === String(seven.signups));
    assert.match(await p.getByRole("region", {name:"Funil de ativação"}).innerText(), /Últimos 7 dias|últimos 7 dias/);
    await p.reload();await p.getByRole("region", {name:"Funil de ativação"}).waitFor();assert.equal(await p.getByRole("combobox", {name:"Período", exact:true}).innerText().then(x => x.trim()), "Últimos 7 dias", "o período volta do endereço");
    await pick(p, "Período", "Hoje");await settle(p, async () => /periodo=1/.test(p.url()));await pick(p, "Período", "Todo o período");await settle(p, async () => /periodo=all/.test(p.url()));
    const all = (await api(p, "users?all=true")).insights;assert.match(await p.getByRole("region", {name:"Crescimento da base"}).getByRole("img").getAttribute("aria-label"), new RegExp(all.timeline.length + " dias"));
    await pick(p, "Período", "Personalizado");await p.getByText("Escolha o primeiro e o último dia do período.").waitFor();const before = t.seen.length;
    await p.getByLabel("De", {exact:true}).fill("2026-11-10");await p.waitForTimeout(500);assert.equal(t.seen.slice(before).some(x => /users\?.*from=/.test(x.url)), false, "meio período não pergunta nada");
    await p.getByLabel("Até", {exact:true}).fill("2026-11-20");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();assert.ok(t.seen.some(x => /users\?.*from=2026-11-10&to=2026-11-20/.test(x.url)));
    assert.match(await p.getByRole("region", {name:"Funil de ativação"}).innerText(), /10\/11\/2026 a 20\/11\/2026|10 a 20/);await t.close();}

  // The companies: risk and gain are the API's figures, the highlights are the three that won the most, and the list cuts by the Zoe.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/empresas");const gainsRegion = p.getByRole("region", {name:"Do risco ao ganho"});await gainsRegion.getByRole("list", {name:"Do risco ao ganho, em números"}).waitFor();
    const gains = await api(p, "gains?days=30"), users = await api(p, "users?days=30");
    const tiles = await gainsRegion.getByRole("list", {name:"Do risco ao ganho, em números"}).innerText();assert.ok(tiles.includes(reais(gains.riskCents)) && tiles.includes(reais(gains.wonCents)) && tiles.includes(String(gains.sales)), tiles);
    assert.match(await gainsRegion.getByRole("img", {name:/Vendas confirmadas por dia/}).getAttribute("aria-label"), /milhares de reais/);
    const top = [...gains.companies].sort((a, b) => Number(b.wonCents) - Number(a.wonCents) || (b.riskCents ?? 0) - (a.riskCents ?? 0)).slice(0, 3), highlight = rowsOf(p.getByRole("region", {name:"Empresas em destaque"}));assert.equal(await highlight.count(), 3);
    assert.deepEqual(await highlight.locator("th").allInnerTexts(), top.map(x => x.name));assert.ok((await highlight.first().innerText()).includes(reais(top[0].wonCents)));
    await highlight.first().getByRole("link", {name:"Ver usuários"}).click();await p.getByRole("region", {name:"Usuários dos clientes"}).waitFor();assert.match(p.url(), new RegExp("usuarios/lista\\?.*empresa=" + top[0].id));
    await settle(p, async () => (await rowsOf(p.getByRole("region", {name:"Usuários dos clientes"})).count()) > 0);const mine = (await api(p, "users?days=30&companyId=" + top[0].id)).items;
    assert.equal(await rowsOf(p.getByRole("region", {name:"Usuários dos clientes"})).count(), mine.length);for (const text of await rowsOf(p.getByRole("region", {name:"Usuários dos clientes"})).allInnerTexts()) assert.ok(text.includes(top[0].name), "só as pessoas da empresa");
    await p.goto(web.origin + "/dashboard#usuarios/empresas");const list = p.getByRole("region", {name:"Empresas", exact:true});await list.getByRole("table").waitFor();assert.equal(await rowsOf(list).count(), users.companies.length);
    const review = users.companies.filter(x => x.review).length;await pick(p, "Situação da Zoe", "Para revisar · " + review);assert.equal(await rowsOf(list).count(), review);assert.match(p.url(), /zoecorte=review/);assert.match(await list.innerText(), /Para revisar/);
    await pick(p, "Situação da Zoe", "Todas · " + users.companies.length);await list.getByPlaceholder("Nome ou e-mail").fill("aurora");await settle(p, async () => (await rowsOf(list).count()) === 1);assert.match(await rowsOf(list).first().innerText(), /Aurora Casa/);
    await list.getByPlaceholder("Nome ou e-mail").fill("nada-assim");await list.getByText("Nenhuma empresa encontrada").waitFor();await list.getByRole("button", {name:"Limpar filtros"}).click();await settle(p, async () => (await rowsOf(list).count()) === users.companies.length);
    await t.close();}

  // The people: order, search, role, cuts, pages. The first line of each answer is the API's first line.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/lista");const region = p.getByRole("region", {name:"Usuários dos clientes"});await region.getByRole("table").waitFor();
    const first = await api(p, "users?days=30"), names = rows => rows.locator("th b").allInnerTexts();
    assert.equal(await p.getByText(first.total + " usuários clientes").count(), 1);assert.equal(await rowsOf(region).count(), 10);assert.deepEqual(await names(rowsOf(region)), first.items.map(x => x.name), "do acesso mais recente");
    const gains = await api(p, "gains?days=30"), gainsRegion = p.getByRole("region", {name:"Ganhos registrados por usuário"});assert.ok((await gainsRegion.innerText()).includes(reais(gains.people.reduce((sum, x) => sum + Number(x.wonCents), 0))));
    assert.equal(await rowsOf(p.getByRole("region", {name:"Usuários com ganhos"})).count(), gains.people.length);
    await region.getByPlaceholder("Nome, e-mail ou empresa").fill("luísa");await settle(p, async () => (await rowsOf(region).count()) === 1);assert.match(await rowsOf(region).first().innerText(), /Luísa Lopes/);assert.match(await rowsOf(region).first().innerText(), /Aurora Casa/);assert.match(p.url(), /q=lu%C3%ADsa|q=luísa/);
    await region.getByPlaceholder("Nome, e-mail ou empresa").fill("");await settle(p, async () => (await rowsOf(region).count()) === 10);
    await pick(p, "Papel na empresa", "Gestor");const managers = await api(p, "users?days=30&role=manager");await settle(p, async () => (await region.getByText("página 1 de " + Math.ceil(managers.total / 10)).count()) === 1);for (const text of await rowsOf(region).allInnerTexts()) assert.match(text, /Gestor/);
    await pick(p, "Papel na empresa", "Todos os papéis");await pick(p, "Ordenar por", "Cadastro mais antigo");const oldest = await api(p, "users?days=30&sort=created_asc");await settle(p, async () => (await names(rowsOf(region)))[0] === oldest.items[0].name);assert.deepEqual(await names(rowsOf(region)), oldest.items.map(x => x.name));
    await pick(p, "Ordenar por", "Acesso mais recente");await settle(p, async () => (await names(rowsOf(region)))[0] === first.items[0].name);
    // The cuts of the dialog, counted on the button, and the list that answers them.
    await region.getByRole("button", {name:/^Filtros/}).click();const dialog = p.getByRole("dialog");await pick(p, "Situação do acesso", "Confirmação pendente");await dialog.getByRole("button", {name:"Ver resultados"}).click();
    const pending = await api(p, "users?days=30&account=pending");await settle(p, async () => (await rowsOf(region).count()) === pending.total);assert.match(await region.getByRole("button", {name:/^Filtros/}).innerText(), /Filtros · 1/);for (const text of await rowsOf(region).allInnerTexts()) assert.match(text, /Confirmação pendente/);
    await region.getByRole("button", {name:/^Filtros/}).click();await p.getByRole("dialog").getByRole("button", {name:"Limpar filtros"}).click();await p.getByRole("dialog").getByRole("button", {name:"Ver resultados"}).click();await settle(p, async () => (await rowsOf(region).count()) === 10);
    // Pages of ten, in the address.
    await region.getByRole("button", {name:"Próxima"}).click();const second = await api(p, "users?days=30&page=2");await settle(p, async () => (await names(rowsOf(region)))[0] === second.items[0].name);assert.match(p.url(), /pagina=2/);
    assert.match(await region.getByRole("navigation", {name:"Páginas da lista"}).innerText(), new RegExp("página 2 de " + Math.ceil(first.total / 10)));await p.reload();await region.getByRole("table").waitFor();await settle(p, async () => (await names(rowsOf(region)))[0] === second.items[0].name);
    await region.getByRole("button", {name:"Anterior"}).click();await settle(p, async () => (await names(rowsOf(region)))[0] === first.items[0].name);
    await region.getByPlaceholder("Nome, e-mail ou empresa").fill("sem-ninguem-assim");await region.getByText("Nenhuma pessoa encontrada").waitFor();await t.close();}

  // The person's file: the summary, the accesses, the companies with the Zoe, and the security, with what the team does about each.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios/lista");const region = p.getByRole("region", {name:"Usuários dos clientes"});
    const find = async name => {await p.goto(web.origin + "/dashboard#usuarios/lista?q=" + encodeURIComponent(name));await settle(p, async () => (await rowsOf(region).count()) === 1);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("heading", {name, level:1}).waitFor();};
    await find("Luísa Lopes");const id = p.url().match(/usuarios\/([0-9a-f-]{36})/)[1], file = await api(p, "users/" + id + "?days=30");
    assert.deepEqual(await p.getByRole("tab").allInnerTexts(), ["Resumo", "Acessos", "Empresas e Zoe", "Segurança"]);assert.equal(await p.getByRole("tab", {name:"Resumo"}).getAttribute("aria-selected"), "true");
    const metrics = await p.getByRole("list", {name:"Uso da pessoa"}).or(p.locator("dl[aria-label='Uso da pessoa']")).innerText();assert.ok(metrics.includes(String(file.activeDays)) && metrics.includes("/ 30 dias") && metrics.includes("Sessões abertas"), metrics);
    assert.ok((await p.getByRole("region", {name:"Empresas vinculadas"}).innerText()).includes("Aurora Casa") && (await p.getByRole("region", {name:"Empresas vinculadas"}).innerText()).includes("Ateliê Prado"), "uma pessoa em duas empresas");
    // The name: one request, the person's name in every company, and a record in the audit of each.
    await p.getByRole("button", {name:"Editar nome"}).click();await p.getByRole("dialog").getByLabel("Nome").fill("Luísa Lopes Dias");await p.getByRole("dialog").getByRole("button", {name:"Salvar o nome"}).click();
    await p.getByRole("heading", {name:"Luísa Lopes Dias", level:1}).waitFor();await p.getByText("Nome atualizado.").waitFor();assert.ok(t.seen.some(x => x.method === "PATCH" && x.url.endsWith("/api/admin/users/" + id) && JSON.parse(x.body).name === "Luísa Lopes Dias"));
    assert.ok(aurora.crew.some(x => x.name === "Luísa Lopes Dias") && company(web, "Ateliê Prado").crew.some(x => x.name === "Luísa Lopes Dias"));
    assert.ok((await api(p, "audit?companyId=" + aurora.id)).items.some(x => x.action === "user_rename") && (await api(p, "audit?companyId=" + company(web, "Ateliê Prado").id)).items.some(x => x.action === "user_rename"));
    // The accesses: the window, the kind of record, the company.
    await p.getByRole("tab", {name:"Acessos"}).click();const access = p.getByRole("region", {name:"Acessos da pessoa"});await access.getByRole("table").waitFor();assert.match(p.url(), /usuarios\/[0-9a-f-]{36}\/acessos/);
    const month = await api(p, "users/" + id + "?days=30");assert.equal(await rowsOf(access).count(), Math.min(10, month.total));assert.match(await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText(), new RegExp(records(month.total)));
    await pick(p, "Período", "Últimos 7 dias");const week = await api(p, "users/" + id + "?days=7");await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(week.total)));
    await pick(p, "Empresa do acesso", "Aurora Casa");const mineOnly = await api(p, "users/" + id + "?days=7&companyId=" + aurora.id);await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(mineOnly.total)));for (const text of await rowsOf(access).allInnerTexts()) assert.match(text, /Aurora Casa/);
    await pick(p, "Tipo de registro", "Uso na plataforma");const platform = await api(p, "users/" + id + "?days=7&scope=platform");await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(platform.total)));assert.equal(await access.getByRole("columnheader", {name:"Empresa"}).count(), 0, "o uso na plataforma é da pessoa, não da empresa");
    // The companies with the Zoe: the role in each, the numbers she attends, and the actions of her place in the company.
    await p.getByRole("tab", {name:"Empresas e Zoe"}).click();const places = p.getByRole("list", {name:"Contas da pessoa"});await places.getByRole("listitem").first().waitFor();assert.equal(await places.getByRole("listitem").count(), 2);await settle(p, async () => !/lendo/.test(await places.innerText()));assert.match(await places.innerText(), /Zoe (ligada|pausada|desligada)/);
    await t.close();}

  // What the team does about a person in a company, and about the person: ported from the old list, now in the file.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");const region = p.getByRole("region", {name:"Usuários dos clientes"});
    const find = async (name, tab = "") => {await p.goto(web.origin + "/dashboard#usuarios/lista?q=" + encodeURIComponent(name));await settle(p, async () => (await rowsOf(region).count()) === 1);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("heading", {name, level:1}).waitFor();if (tab) await p.getByRole("tab", {name:tab}).click();};
    const membership = async item => {await p.getByRole("list", {name:"Contas da pessoa"}).getByRole("button", {name:/^Mais ações de .* em /}).click();await p.getByRole("menuitem", {name:item}).click();};
    // The only manager does not become a seller; a seller becomes a manager.
    await find("Ana Prado", "Empresas e Zoe");await membership("Mudar papel");await p.getByRole("dialog").getByLabel("Motivo").fill("Teste do último gestor");await p.getByRole("dialog").getByRole("combobox").waitFor();await p.getByRole("dialog").getByRole("button", {name:"Mudar papel"}).click();
    await p.getByRole("dialog").getByText("É o único gestor da empresa que pode entrar. Convide outro antes.").waitFor();await p.keyboard.press("Escape");
    await find("Davi Souza", "Empresas e Zoe");await membership("Mudar papel");await p.getByRole("dialog").getByLabel("Motivo").fill("Assumiu a gestão");await p.getByRole("dialog").getByRole("button", {name:"Mudar papel"}).click();await p.getByRole("list", {name:"Contas da pessoa"}).getByText(/gestor · atende/).waitFor();
    assert.match(await p.getByRole("list", {name:"Contas da pessoa"}).innerText(), /gestor · atende 2 números: WhatsApp da empresa, WhatsApp de Davi/);
    await membership("Tirar da empresa");
    await p.getByRole("dialog").getByText(/As outras empresas, o histórico e a identidade são preservados/).waitFor();
    await p.keyboard.press("Escape");await p.getByRole("dialog").waitFor({state:"detached"});
    await membership("Linhas");await p.getByRole("dialog").getByRole("checkbox").first().waitFor();assert.equal(await p.getByRole("dialog").getByRole("checkbox").count(), 3);
    await p.getByRole("dialog").getByLabel(/WhatsApp da empresa/).uncheck();await p.getByRole("dialog").getByRole("button", {name:"Salvar"}).click();await p.getByRole("dialog").waitFor({state:"detached"});await p.getByRole("list", {name:"Contas da pessoa"}).getByText(/atende 1 número: WhatsApp de Davi/).waitFor();
    // The person herself: access by e-mail (no password anywhere), sessions, suspension and return, each with its note and its record.
    await p.getByRole("tab", {name:"Segurança"}).click();const security = p.getByRole("region", {name:"Segurança da conta"});
    await security.getByRole("button", {name:"Reenviar acesso"}).click();await security.getByText("E-mail para escolher outra senha enviado a vendedor2@auroracasa.test.").waitFor();assert.equal(/senha de \w+:|password/i.test(await p.locator("main").innerText()), false, "nenhuma senha aparece");
    await security.getByRole("button", {name:"Encerrar sessões"}).click();await p.getByRole("dialog").getByRole("button", {name:"Encerrar as sessões"}).click();await security.getByText("Sessões encerradas.").waitFor();
    await security.getByRole("button", {name:"Suspender"}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Saiu da empresa");await p.getByRole("dialog").getByRole("button", {name:"Suspender"}).click();await p.getByText("Suspensa", {exact:true}).waitFor();
    await settle(p, async () => (await security.getByRole("button", {name:"Devolver"}).count()) === 1);
    const changes = p.getByRole("region", {name:"Alterações administrativas"});await settle(p, async () => /Suspendeu uma pessoa de cliente/.test(await changes.innerText()));assert.match(await changes.innerText(), /Saiu da empresa/);
    const blocked = await api(p, "users?days=30&account=blocked");assert.equal(blocked.items.some(x => x.name === "Davi Souza"), true, "bloqueado na lista da API");
    await p.goto(web.origin + "/dashboard#usuarios/lista?situacao=blocked");await settle(p, async () => (await rowsOf(region).count()) === 1);assert.match(await rowsOf(region).first().innerText(), /Bloqueado/);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("tab", {name:"Segurança"}).click();
    await security.getByRole("button", {name:"Devolver"}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Voltou");await p.getByRole("dialog").getByRole("button", {name:"Devolver"}).click();await p.getByText("Ativa", {exact:true}).waitFor();
    // Taking someone out of the company: the numbers that will be disconnected, and the ones that stay.
    await p.getByRole("tab", {name:"Empresas e Zoe"}).click();await membership("Tirar da empresa");const out = p.getByRole("dialog");
    await out.getByText("Números que serão desconectados. Marque os que ficam conectados.").waitFor();assert.equal(await out.getByRole("checkbox").count(), 1);await out.getByRole("checkbox").first().check();
    await out.getByLabel("Motivo").fill("Pediu para sair");await out.getByRole("button", {name:"Tirar da empresa"}).click();await p.getByText("Esta pessoa não está em nenhuma empresa.").waitFor();
    assert.ok(aurora.crew.every(x => x.name !== "Davi Souza"));assert.ok(aurora.history.length >= 1);await t.close();}

  // "Criar usuário": the three ways, each by the route that already exists; nobody of the team chooses or sees a client's password.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();
    await p.getByRole("button", {name:"Criar usuário"}).click();const choices = p.getByRole("dialog").getByRole("list", {name:"Que usuário criar"});assert.deepEqual((await choices.getByRole("button").allInnerTexts()).map(x => x.split("\n")[0]), ["Cliente novo", "Pessoa numa empresa", "Pessoa da equipe"]);
    assert.equal(/senha|password/i.test(await p.getByRole("dialog").innerText()), false, "nenhuma senha de cliente");
    await choices.getByRole("button", {name:/^Pessoa numa empresa/}).click();await pick(p, "Empresa", "Aurora Casa");await p.getByRole("dialog").getByRole("button", {name:"Continuar"}).click();
    await p.getByRole("dialog").getByLabel("E-mail").fill("Nova.Pessoa@AuroraCasa.test");await p.getByRole("dialog").getByRole("button", {name:"Enviar convite"}).click();await p.getByText("Convite enviado.").waitFor();
    assert.ok(aurora.invitations.some(x => x.email === "nova.pessoa@auroracasa.test" && x.role === "seller"), "o convite é o da empresa");
    await p.getByRole("button", {name:"Criar usuário"}).click();await p.getByRole("dialog").getByRole("button", {name:/^Cliente novo/}).click();await p.getByRole("dialog", {name:"Nova empresa"}).waitFor();
    await p.getByLabel("Nome da empresa").fill("Loja Criada Aqui");await p.getByLabel("E-mail do primeiro gestor").fill("gestor@lojacriada.test");await p.getByRole("button", {name:"Abrir a empresa"}).click();await p.waitForURL(/#contas\/[0-9a-f-]{36}\/resumo/);
    assert.ok(company(web, "Loja Criada Aqui"));await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();
    await p.getByRole("button", {name:"Criar usuário"}).click();await p.getByRole("dialog").getByRole("button", {name:/^Pessoa da equipe/}).click();await p.waitForURL(/#ajustes\/equipe$/);await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "manager");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();await p.getByRole("button", {name:"Criar usuário"}).click();
    const team = p.getByRole("dialog").getByRole("button", {name:/^Pessoa da equipe/});assert.equal(await team.isDisabled(), true);assert.match(await team.innerText(), /Só o dono da equipe cria acessos da equipe/);await t.close();}

  // Who only sees: everything is readable, and nothing offers to change anything.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();assert.equal(await p.getByRole("button", {name:"Criar usuário"}).count(), 0);
    await p.goto(web.origin + "/dashboard#usuarios/lista");const region = p.getByRole("region", {name:"Usuários dos clientes"});await region.getByRole("table").waitFor();await rowsOf(region).filter({hasText:"Luísa Lopes Dias"}).first().getByRole("link").first().click();await p.getByRole("tab", {name:"Resumo"}).waitFor();
    assert.equal(await p.getByRole("button", {name:"Editar nome"}).count(), 0);assert.equal(await p.getByRole("button", {name:/^Mais ações/}).count(), 0);await p.getByRole("tab", {name:"Segurança"}).click();await p.getByText("O seu papel só visualiza.").waitFor();
    await p.getByRole("tab", {name:"Empresas e Zoe"}).click();await p.getByRole("list", {name:"Contas da pessoa"}).waitFor();assert.equal(await p.getByRole("button", {name:/^Mais ações/}).count(), 0);await t.close();}

  // The product: the same screens with no example anywhere, and none of the values of the preview.
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");
    for (const hash of ["usuarios", "usuarios/empresas", "usuarios/lista"]) {await p.goto(product.origin + "/dashboard#" + hash);await p.getByRole("heading", {name:"Usuários", level:1}).waitFor();await p.waitForTimeout(700);assert.equal(await p.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, hash);}
    await t.close();}

  // 390 and a tablet: nothing breaks.
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const [hash, wait] of [["usuarios", "Funil de ativação"], ["usuarios/empresas", "Empresas em destaque"], ["usuarios/lista", "Usuários dos clientes"]]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("region", {name:wait}).waitFor();await p.waitForTimeout(600);await t.clean(hash + " " + width);}
    await p.getByRole("region", {name:"Usuários dos clientes"}).getByRole("link").first().click();await p.getByRole("tab", {name:"Resumo"}).waitFor();await p.waitForTimeout(400);await t.clean("ficha " + width);
    for (const tab of ["Acessos", "Empresas e Zoe", "Segurança"]) {await p.getByRole("tab", {name:tab}).click();await p.waitForTimeout(500);await t.clean("ficha " + tab + " " + width);}
    await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, usuários");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-users OK");
