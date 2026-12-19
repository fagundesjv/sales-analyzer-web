// Usuários da Central ADM (entrega 4 do porte da V1) no pacote compilado, sobre o fixture que segue o contrato do pacote (openapi-adm7.json): o panorama, as empresas com "Do risco ao ganho",
// a lista das pessoas dos clientes, a ficha da pessoa (resumo, acessos, empresas e Zoe, segurança) e "Criar usuário". Cada número da tela é conferido contra o que a API respondeu.
import {pickDay} from "./fixtures/days.mjs";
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
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"O que resolver"}).waitFor();
}
const api = (p, path) => p.evaluate(async path => (await fetch("/api/admin/" + path)).json(), path);
const reais = cents => "R$ " + (Number(cents) / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
const pick = async (p, name, option) => {await p.getByRole("combobox", {name, exact:true}).click();await p.getByRole("option", {name:option, exact:true}).first().click();};
const records = n => n + (n === 1 ? " registro" : " registros");
const percent = (a, b) => Math.round(a / b * 100) + "%";
const company = (web, name) => [...web.adm.companies.values()].find(x => x.name === name);
const tile = (p, list, label) => p.getByRole("list", {name:list}).getByRole("listitem").filter({hasText:label});
const open = async (p, hash, heading = "Uso") => {await p.goto(p.url().replace(/\/dashboard.*$/, "/dashboard") + hash);await p.getByRole("heading", {name:heading, level:1}).waitFor();};
const rowsOf = region => region.getByRole("table").locator("tbody tr");
const settle = async (p, check) => {for (let i = 0; i < 40; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá");};

const web = await startOnboarding(bundle, {host, admin:true}), product = await startOnboarding(bundle, {host:"onboarding-produto.localhost", admin:true, examples:false});
try {
  // The panorama: every number is the API's, and every shortcut leads to the people behind it.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("heading", {name:"Uso", level:1}).waitFor();
    assert.equal(await p.getByRole("tab", {name:"Panorama"}).getAttribute("aria-selected"), "true");assert.deepEqual((await p.getByRole("tab").allInnerTexts()).map(x => x.replace(/ \d+$/, "")), ["Panorama", "Quem usa", "Online"]);
    await p.getByRole("region", {name:"Funil de ativação"}).waitFor();const ins = (await api(p, "users?days=30")).insights, flat = async name => (await p.getByRole("region", {name, exact:true}).innerText()).replace(/\s+/g, " ");
    // Each number is said once, and leads to who is behind it.
    const band = p.getByRole("region", {name:"O uso em números"}), numbers = await flat("O uso em números");
    for (const piece of ["Novos cadastros " + ins.signups, "Pessoas usando " + ins.usage.active, "Pararam de usar " + ins.inactive14d + " há 14 dias", ins.neverSignedIn + (ins.neverSignedIn === 1 ? " nunca entrou" : " nunca entraram"), ins.pending + " sem confirmar", "Clientes com Zoe " + ins.zoeCompanies]) assert.ok(numbers.includes(piece), piece + " em " + numbers);
    for (const [label, cut] of [["Novos cadastros", /cadastro=period/], ["Pessoas usando", /uso=period/], ["Pararam de usar", /uso=inactive/]]) assert.match(await band.getByRole("link", {name:new RegExp("^" + label)}).getAttribute("href"), cut);
    // The growth: the switch changes the series, the table holds the values, and the base ends in the total of the API.
    const growth = p.getByRole("region", {name:"Crescimento da base"}), says = () => growth.getByRole("img").first().getAttribute("aria-label");assert.match(await says(), /^Pessoas na base por dia/);assert.ok((await growth.innerText()).includes(String(ins.total)));
    await growth.getByText("Ver valores").click();assert.equal(await rowsOf(growth).count(), ins.timeline.length);assert.ok((await rowsOf(growth).last().innerText()).includes(String(ins.total)));
    await growth.getByText("Usando", {exact:true}).first().click();await settle(p, async () => /^Pessoas com uso por dia/.test(await says()));assert.match(p.url(), /serie=acessos/);
    // The funnel is the API's parts of one whole; a step is never larger than the one before.
    const funnel = p.getByRole("region", {name:"Funil de ativação"}), steps = ins.activation, path = await funnel.locator("[aria-label^='Funil de ativação:']").first().getAttribute("aria-label");
    for (const [label, value] of [["Cadastraram", steps.registered], ["Confirmaram", steps.confirmed], ["Primeiro acesso", steps.signedIn]]) assert.ok(path.includes(label + " " + value), label + " " + value + " em " + path);
    await funnel.getByRole("link", {name:/ainda sem primeiro acesso/}).click();await p.getByRole("region", {name:"Pessoas dos clientes"}).waitFor();assert.match(p.url(), /contas\/pessoas\?.*cadastro=period/);assert.match(p.url(), /uso=never/);
    const never = await api(p, "users?days=30&signup=period&activity=never");assert.equal(await p.getByRole("region", {name:"Pessoas dos clientes"}).getByText(new RegExp(never.total + " (pessoas?|pessoa)")).count(), 1);
    await t.close();}

  // The period: the answer is the API's for the window asked, in the address, and a half-chosen range asks nothing.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();
    await pick(p, "Período", "Últimos 7 dias");await settle(p, async () => /periodo=7/.test(p.url()));const seven = (await api(p, "users?days=7")).insights;
    await settle(p, async () => (await p.getByRole("region", {name:"O uso em números"}).innerText()).replace(/\s+/g, " ").includes("Novos cadastros " + seven.signups + " "));
    assert.match(await p.getByRole("region", {name:"Funil de ativação"}).innerText(), /Últimos 7 dias|últimos 7 dias/);
    await p.reload();await p.getByRole("region", {name:"Funil de ativação"}).waitFor();assert.equal(await p.getByRole("combobox", {name:"Período", exact:true}).innerText().then(x => x.trim()), "Últimos 7 dias", "o período volta do endereço");
    await pick(p, "Período", "Hoje");await settle(p, async () => /periodo=1/.test(p.url()));await pick(p, "Período", "Todo o período");await settle(p, async () => /periodo=all/.test(p.url()));
    const all = (await api(p, "users?all=true")).insights;await p.getByRole("region", {name:"Crescimento da base"}).getByText("Ver valores").click();await settle(p, async () => (await rowsOf(p.getByRole("region", {name:"Crescimento da base"})).count()) === all.timeline.length);
    await pick(p, "Período", "Personalizado");await p.getByText("Escolha o primeiro e o último dia do período.").waitFor();const before = t.seen.length;
    await pickDay(p, "2026-11-10");await p.waitForTimeout(500);assert.equal(t.seen.slice(before).some(x => /users\?.*from=/.test(x.url)), false, "meio período não pergunta nada");
    await pickDay(p, "2026-11-20");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();assert.ok(t.seen.some(x => /users\?.*from=2026-11-10&to=2026-11-20/.test(x.url)));
    assert.match(await p.getByRole("region", {name:"Funil de ativação"}).innerText(), /10\/11\/2026 a 20\/11\/2026|10 a 20/);await t.close();}

  // Who won the most leads to the person, and the old addresses of the lists open the one page of the accounts.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#usuarios");const best = p.getByRole("list", {name:"Ganhos por pessoa"});await best.waitFor();
    const gains = await api(p, "gains?days=30");assert.equal(await best.getByRole("listitem").count(), Math.min(5, gains.people.length));assert.ok((await best.innerText()).includes(reais(Math.max(...gains.people.map(x => Number(x.wonCents))))));
    await best.getByRole("link").first().click();await p.waitForURL(/#usuarios\/[0-9a-f-]{36}/);await p.getByRole("tab", {name:"Resumo"}).waitFor();
    await p.goto(web.origin + "/dashboard#usuarios/lista");await p.waitForURL(/#contas\/pessoas/);await p.getByRole("region", {name:"Pessoas dos clientes"}).waitFor();await t.close();}

  // The people: order, search, role, cuts, pages. The first line of each answer is the API's first line.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/pessoas");const region = p.getByRole("region", {name:"Pessoas dos clientes"});await region.getByRole("table").waitFor();
    const first = await api(p, "users?days=30"), names = rows => rows.locator("th b").allInnerTexts();
    assert.equal(await region.getByText(new RegExp("^" + first.total + " pessoas")).count(), 1);assert.equal(await rowsOf(region).count(), 10);assert.deepEqual(await names(rowsOf(region)), first.items.map(x => x.name), "do acesso mais recente");
    await region.getByPlaceholder("Nome, e-mail ou cliente").fill("luísa");await settle(p, async () => (await rowsOf(region).count()) === 1);assert.match(await rowsOf(region).first().innerText(), /Luísa Lopes/);assert.match(await rowsOf(region).first().innerText(), /Aurora Casa/);assert.match(p.url(), /q=lu%C3%ADsa|q=luísa/);
    await region.getByPlaceholder("Nome, e-mail ou cliente").fill("");await settle(p, async () => (await rowsOf(region).count()) === 10);
    await pick(p, "Papel no cliente", "Gestor");const managers = await api(p, "users?days=30&role=manager");await settle(p, async () => (await region.getByText("página 1 de " + Math.ceil(managers.total / 10)).count()) === 1);for (const text of await rowsOf(region).allInnerTexts()) assert.match(text, /Gestor/);
    await pick(p, "Papel no cliente", "Todos os papéis");await pick(p, "Ordenar por", "Cadastro mais antigo");const oldest = await api(p, "users?days=30&sort=created_asc");await settle(p, async () => (await names(rowsOf(region)))[0] === oldest.items[0].name);assert.deepEqual(await names(rowsOf(region)), oldest.items.map(x => x.name));
    await pick(p, "Ordenar por", "Acesso mais recente");await settle(p, async () => (await names(rowsOf(region)))[0] === first.items[0].name);
    // The cuts of the dialog, counted on the button, and the list that answers them.
    await region.getByRole("button", {name:/^Filtros/}).click();const dialog = p.getByRole("dialog");await pick(p, "Situação do acesso", "Confirmação pendente");await dialog.getByRole("button", {name:"Ver resultados"}).click();
    const pending = await api(p, "users?days=30&account=pending");await settle(p, async () => (await rowsOf(region).count()) === pending.total);assert.match(await region.getByRole("button", {name:/^Filtros/}).innerText(), /Filtros · 1/);for (const text of await rowsOf(region).allInnerTexts()) assert.match(text, /Confirmação pendente/);
    await region.getByRole("button", {name:/^Filtros/}).click();await p.getByRole("dialog").getByRole("button", {name:"Limpar filtros"}).click();await p.getByRole("dialog").getByRole("button", {name:"Ver resultados"}).click();await settle(p, async () => (await rowsOf(region).count()) === 10);
    // Pages of ten, in the address.
    await region.getByRole("button", {name:"Próxima"}).click();const second = await api(p, "users?days=30&page=2");await settle(p, async () => (await names(rowsOf(region)))[0] === second.items[0].name);assert.match(p.url(), /pagina=2/);
    assert.match(await region.getByRole("navigation", {name:"Páginas da lista"}).innerText(), new RegExp("página 2 de " + Math.ceil(first.total / 10)));await p.reload();await region.getByRole("table").waitFor();await settle(p, async () => (await names(rowsOf(region)))[0] === second.items[0].name);
    await region.getByRole("button", {name:"Anterior"}).click();await settle(p, async () => (await names(rowsOf(region)))[0] === first.items[0].name);
    await region.getByPlaceholder("Nome, e-mail ou cliente").fill("sem-ninguem-assim");await region.getByText("Nenhuma pessoa encontrada").waitFor();await t.close();}

  // The person's file: the summary, the accesses, the companies with the Zoe, and the security, with what the team does about each.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/pessoas");const region = p.getByRole("region", {name:"Pessoas dos clientes"});
    const find = async name => {await p.goto(web.origin + "/dashboard#contas/pessoas?q=" + encodeURIComponent(name));await settle(p, async () => (await rowsOf(region).count()) === 1);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("heading", {name, level:1}).waitFor();};
    await find("Luísa Lopes");const id = p.url().match(/usuarios\/([0-9a-f-]{36})/)[1], file = await api(p, "users/" + id + "?days=30");
    assert.deepEqual(await p.getByRole("tab").allInnerTexts(), ["Resumo", "Acessos", "Clientes e Zoe", "Segurança"]);assert.equal(await p.getByRole("tab", {name:"Resumo"}).getAttribute("aria-selected"), "true");
    const metrics = await p.getByRole("list", {name:"Uso da pessoa"}).or(p.locator("dl[aria-label='Uso da pessoa']")).innerText();assert.ok(metrics.includes(String(file.activeDays)) && metrics.includes("/ 30 dias") && metrics.includes("Sessões abertas"), metrics);
    assert.ok((await p.getByRole("region", {name:"Clientes vinculados"}).innerText()).includes("Aurora Casa") && (await p.getByRole("region", {name:"Clientes vinculados"}).innerText()).includes("Ateliê Prado"), "uma pessoa em duas empresas");
    // The name: one request, the person's name in every company, and a record in the audit of each.
    await p.getByRole("button", {name:"Editar nome"}).click();await p.getByRole("dialog").getByLabel("Nome").fill("Luísa Lopes Dias");await p.getByRole("dialog").getByRole("button", {name:"Salvar o nome"}).click();
    await p.getByRole("heading", {name:"Luísa Lopes Dias", level:1}).waitFor();await p.getByText("Nome atualizado.").waitFor();assert.ok(t.seen.some(x => x.method === "PATCH" && x.url.endsWith("/api/admin/users/" + id) && JSON.parse(x.body).name === "Luísa Lopes Dias"));
    assert.ok(aurora.crew.some(x => x.name === "Luísa Lopes Dias") && company(web, "Ateliê Prado").crew.some(x => x.name === "Luísa Lopes Dias"));
    assert.ok((await api(p, "audit?companyId=" + aurora.id)).items.some(x => x.action === "user_rename") && (await api(p, "audit?companyId=" + company(web, "Ateliê Prado").id)).items.some(x => x.action === "user_rename"));
    // The accesses: the window, the kind of record, the company.
    await p.getByRole("tab", {name:"Acessos"}).click();const access = p.getByRole("region", {name:"Acessos da pessoa"});await access.getByRole("table").waitFor();assert.match(p.url(), /usuarios\/[0-9a-f-]{36}\/acessos/);
    const month = await api(p, "users/" + id + "?days=30");assert.equal(await rowsOf(access).count(), Math.min(10, month.total));assert.match(await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText(), new RegExp(records(month.total)));
    await pick(p, "Período", "Últimos 7 dias");const week = await api(p, "users/" + id + "?days=7");await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(week.total)));
    await pick(p, "Cliente do acesso", "Aurora Casa");const mineOnly = await api(p, "users/" + id + "?days=7&companyId=" + aurora.id);await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(mineOnly.total)));for (const text of await rowsOf(access).allInnerTexts()) assert.match(text, /Aurora Casa/);
    await pick(p, "Tipo de registro", "Uso na plataforma");const platform = await api(p, "users/" + id + "?days=7&scope=platform");await settle(p, async () => (await access.getByRole("navigation", {name:"Páginas dos acessos"}).innerText()).includes(records(platform.total)));assert.equal(await access.getByRole("columnheader", {name:"Cliente"}).count(), 0, "o uso na plataforma é da pessoa, não do cliente");
    // The companies with the Zoe: the role in each, the numbers she attends, and the actions of her place in the company.
    await p.getByRole("tab", {name:"Clientes e Zoe"}).click();const places = p.getByRole("list", {name:"Clientes da pessoa"});await places.getByRole("listitem").first().waitFor();assert.equal(await places.getByRole("listitem").count(), 2);await settle(p, async () => !/lendo/.test(await places.innerText()));assert.match(await places.innerText(), /Zoe (ligada|pausada|desligada)/);
    await t.close();}

  // What the team does about a person in a company, and about the person: ported from the old list, now in the file.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");const region = p.getByRole("region", {name:"Pessoas dos clientes"});
    const find = async (name, tab = "") => {await p.goto(web.origin + "/dashboard#contas/pessoas?q=" + encodeURIComponent(name));await settle(p, async () => (await rowsOf(region).count()) === 1);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("heading", {name, level:1}).waitFor();if (tab) await p.getByRole("tab", {name:tab}).click();};
    const membership = async item => {await p.getByRole("list", {name:"Clientes da pessoa"}).getByRole("button", {name:/^Mais ações de .* em /}).click();await p.getByRole("menuitem", {name:item}).click();};
    // The only manager does not become a seller; a seller becomes a manager.
    await find("Ana Prado", "Clientes e Zoe");await membership("Mudar papel");await p.getByRole("dialog").getByLabel("Motivo").fill("Teste do último gestor");await p.getByRole("dialog").getByRole("combobox").waitFor();await p.getByRole("dialog").getByRole("button", {name:"Mudar papel"}).click();
    await p.getByRole("dialog").getByText("É o único gestor do cliente que pode entrar. Convide outro antes.").waitFor();await p.keyboard.press("Escape");
    await find("Davi Souza", "Clientes e Zoe");await membership("Mudar papel");await p.getByRole("dialog").getByLabel("Motivo").fill("Assumiu a gestão");await p.getByRole("dialog").getByRole("button", {name:"Mudar papel"}).click();await p.getByRole("list", {name:"Clientes da pessoa"}).getByText(/gestor · atende/).waitFor();
    assert.match(await p.getByRole("list", {name:"Clientes da pessoa"}).innerText(), /gestor · atende 2 números: WhatsApp da empresa, WhatsApp de Davi/);
    await membership("Tirar do cliente");
    await p.getByRole("dialog").getByText(/Os outros clientes, o histórico e a identidade são preservados/).waitFor();
    await p.keyboard.press("Escape");await p.getByRole("dialog").waitFor({state:"detached"});
    await membership("Linhas");await p.getByRole("dialog").getByRole("checkbox").first().waitFor();assert.equal(await p.getByRole("dialog").getByRole("checkbox").count(), 3);
    await p.getByRole("dialog").getByLabel(/WhatsApp da empresa/).uncheck();await p.getByRole("dialog").getByRole("button", {name:"Salvar"}).click();await p.getByRole("dialog").waitFor({state:"detached"});await p.getByRole("list", {name:"Clientes da pessoa"}).getByText(/atende 1 número: WhatsApp de Davi/).waitFor();
    // The person herself: access by e-mail (no password anywhere), sessions, suspension and return, each with its note and its record.
    await p.getByRole("tab", {name:"Segurança"}).click();const security = p.getByRole("region", {name:"Segurança da conta"});
    await security.getByRole("button", {name:"Reenviar acesso"}).click();await security.getByText("E-mail para escolher outra senha enviado a vendedor2@auroracasa.test.").waitFor();assert.equal(/senha de \w+:|password/i.test(await p.locator("main").innerText()), false, "nenhuma senha aparece");
    await security.getByRole("button", {name:"Encerrar sessões"}).click();await p.getByRole("dialog").getByRole("button", {name:"Encerrar as sessões"}).click();await security.getByText("Sessões encerradas.").waitFor();
    await security.getByRole("button", {name:"Suspender"}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Saiu do cliente");await p.getByRole("dialog").getByRole("button", {name:"Suspender"}).click();await p.getByText("Suspensa", {exact:true}).waitFor();
    await settle(p, async () => (await security.getByRole("button", {name:"Devolver"}).count()) === 1);
    const changes = p.getByRole("region", {name:"Alterações administrativas"});await settle(p, async () => /Suspendeu uma pessoa de cliente/.test(await changes.innerText()));assert.match(await changes.innerText(), /Saiu do cliente/);
    const blocked = await api(p, "users?days=30&account=blocked");assert.equal(blocked.items.some(x => x.name === "Davi Souza"), true, "bloqueado na lista da API");
    await p.goto(web.origin + "/dashboard#contas/pessoas?situacao=blocked");await settle(p, async () => (await rowsOf(region).count()) === 1);assert.match(await rowsOf(region).first().innerText(), /Bloqueado/);await rowsOf(region).first().getByRole("link").first().click();await p.getByRole("tab", {name:"Segurança"}).click();
    await security.getByRole("button", {name:"Devolver"}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Voltou");await p.getByRole("dialog").getByRole("button", {name:"Devolver"}).click();await p.getByText("Ativa", {exact:true}).waitFor();
    // Taking someone out of the company: the numbers that will be disconnected, and the ones that stay.
    await p.getByRole("tab", {name:"Clientes e Zoe"}).click();await membership("Tirar do cliente");const out = p.getByRole("dialog");
    await out.getByText("Números que serão desconectados. Marque os que ficam conectados.").waitFor();assert.equal(await out.getByRole("checkbox").count(), 1);await out.getByRole("checkbox").first().check();
    await out.getByLabel("Motivo").fill("Pediu para sair");await out.getByRole("button", {name:"Tirar do cliente"}).click();await p.getByText("Esta pessoa não está em nenhum cliente.").waitFor();
    assert.ok(aurora.crew.every(x => x.name !== "Davi Souza"));assert.ok(aurora.history.length >= 1);await t.close();}

  // "Nova pessoa": which company, then the invitation, from the page of the accounts; nobody of the team chooses or sees a client's password. "Novo cliente" is beside it.
  for (const who of ["owner", "manager"]) {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa"), email = "nova." + who + "@auroracasa.test";await signIn(t, web, who);
    // A seller invites from the page of one of their own companies: the list of everyone is not theirs.
    if (who === "manager") {await p.goto(web.origin + "/dashboard#contas");await p.getByRole("button", {name:"Novo cliente"}).waitFor();assert.equal(await p.getByRole("button", {name:"Nova pessoa"}).count(), 0);await p.goto(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("button", {name:"Convidar", exact:true}).first().click();}
    else {await p.goto(web.origin + "/dashboard#contas/pessoas");await p.getByRole("region", {name:"Pessoas dos clientes"}).waitFor();
    await p.getByRole("button", {name:"Nova pessoa"}).click();assert.equal(/senha|password/i.test(await p.getByRole("dialog").innerText()), false, "nenhuma senha de cliente");
    await pick(p, "Em qual cliente?", "Aurora Casa");await p.getByRole("dialog").getByRole("button", {name:"Continuar"}).click();}
    await p.getByRole("dialog").getByLabel("E-mail").fill(email);await p.getByRole("dialog").getByRole("button", {name:"Enviar convite"}).click();await p.getByRole("dialog").waitFor({state:"detached"});
    assert.ok(aurora.invitations.some(x => x.email === email && x.role === "seller"), "o convite é o do cliente");
    if (who === "owner") {await p.getByRole("button", {name:"Novo cliente"}).click();await p.getByLabel("Nome da empresa").fill("Loja Criada Aqui");await p.getByLabel("WhatsApp com DDD").fill("87 99999-0000");await p.getByLabel("E-mail de quem vai usar primeiro").fill("gestor@lojacriada.test");await p.getByRole("button", {name:"Criar cliente"}).click();
      await p.getByRole("heading", {name:"Loja Criada Aqui", level:1}).waitFor();assert.ok(company(web, "Loja Criada Aqui"));}
    await t.close();}

  // Who only sees: everything is readable, and nothing offers to change anything.
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#usuarios");await p.getByRole("region", {name:"Funil de ativação"}).waitFor();
    await p.goto(web.origin + "/dashboard#contas/pessoas");const region = p.getByRole("region", {name:"Pessoas dos clientes"});await region.getByRole("table").waitFor();for (const name of ["Nova pessoa", "Novo cliente"]) assert.equal(await p.getByRole("button", {name}).count(), 0, "quem só vê não cria");await region.getByPlaceholder("Nome, e-mail ou cliente").fill("Luísa Lopes");await rowsOf(region).filter({hasText:"Luísa Lopes Dias"}).first().getByRole("link").first().click();await p.getByRole("tab", {name:"Resumo"}).waitFor();
    assert.equal(await p.getByRole("button", {name:"Editar nome"}).count(), 0);assert.equal(await p.getByRole("button", {name:/^Mais ações/}).count(), 0);await p.getByRole("tab", {name:"Segurança"}).click();await p.getByText("O seu papel só visualiza.").waitFor();
    await p.getByRole("tab", {name:"Clientes e Zoe"}).click();await p.getByRole("list", {name:"Clientes da pessoa"}).waitFor();assert.equal(await p.getByRole("button", {name:/^Mais ações/}).count(), 0);await t.close();}

  // The product: the same screens with no example anywhere, and none of the values of the preview.
  {const t = await page(product), {p} = t;await signIn(t, product, "owner");
    for (const [hash, name] of [["usuarios", "Uso"], ["contas", "Clientes"], ["contas/pessoas", "Clientes"]]) {await p.goto(product.origin + "/dashboard#" + hash);await p.getByRole("heading", {name, level:1}).waitFor();await p.waitForTimeout(700);assert.equal(await p.getByRole("img", {name:"Exemplo da prévia"}).count(), 0, hash);}
    await t.close();}

  // 390 and a tablet: nothing breaks.
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const [hash, wait] of [["usuarios", "Funil de ativação"], ["contas", "Lista de clientes"], ["contas/pessoas", "Pessoas dos clientes"]]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("region", {name:wait}).waitFor();await p.waitForTimeout(600);await t.clean(hash + " " + width);}
    await p.getByRole("region", {name:"Pessoas dos clientes"}).getByRole("link").first().click();await p.getByRole("tab", {name:"Resumo"}).waitFor();await p.waitForTimeout(400);await t.clean("ficha " + width);
    for (const tab of ["Acessos", "Clientes e Zoe", "Segurança"]) {await p.getByRole("tab", {name:tab}).click();await p.waitForTimeout(500);await t.clean("ficha " + tab + " " + width);}
    await t.close();}
  const wrong = contract.report();assert.deepEqual(wrong, [], "respostas fora do contrato:\n" + wrong.join("\n"));
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, usuários");
} finally {await browser.close();await web.close();await product.close();}
console.log("v2-users OK");
