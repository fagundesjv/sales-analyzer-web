// The second part of the Central ADM on the compiled bundle, over the fixture that follows the contract of the package (openapi-adm7.json):
// the second factor in every sign in, the people of the customers, the invitations, the company opened by the team, name and contact, results and coverage, and the engine.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins, totp} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));
recordApi(() => {},call => contract.look(call));
async function page(web, {width = 1440} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 900}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], seen = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  p.on("response", response => {if (response.status() === 404 && !/\/api\/(?:admin|v2)\//.test(response.url())) errors.push("404 " + new URL(response.url()).pathname);});
  p.on("request", request => seen.push({url:request.url(), body:request.postData() ?? ""}));
  return {p, ctx, errors, seen, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
async function password(p, web, email, secret) {
  await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(email);await p.locator("#staff-password").fill(secret);await p.getByRole("button", {name:"Entrar"}).click();
}
async function signIn(t, web, who) {
  const {p} = t;await password(p, web, staffLogins[who].email, staffLogins[who].password);
  await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
}
const ratioOf = locator => locator.first().evaluate(el => {
  // Colors come as rgb(), rgba() or color(srgb …), maybe with alpha: the ground is the layers composed over the first opaque one.
  const parse = value => {const nums = value.match(/[\d.]+/g).map(Number), scale = value.startsWith("color(") ? 255 : 1, alpha = value.includes("/") || /^rgba/.test(value) ? nums[3] : 1;return {rgb:nums.slice(0,3).map(n => n * scale), alpha};};
  const lum = ([r, g, b]) => [r,g,b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126,.7152,.0722][i], 0);
  const layers = [];for (let node = el; node; node = node.parentElement) {const c = parse(getComputedStyle(node).backgroundColor);if (c.alpha > 0) {layers.push(c);if (c.alpha >= 1) break;}}
  const ground = layers.reduceRight((under, c) => under ? under.map((u, i) => c.rgb[i] * c.alpha + u * (1 - c.alpha)) : c.rgb, null) ?? [255,255,255];
  const a = lum(parse(getComputedStyle(el).color).rgb), b = lum(ground);
  return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
});
// One menu: open, it is the column with the V1's groups; put away, the rail of icons has the same areas.
const rail = p => p.getByRole("navigation", {name:"Central ADM"});
const signOut = async p => {await p.getByRole("button", {name:/^Conta de/}).click();await p.getByRole("menuitem", {name:"Sair"}).click();};
// What a row offers: the main action in sight, the others in its "…", the risky one last.
const rowMenu = async (p, row, name) => {await row.getByRole("button", {name:/^Mais ações de/}).click();await p.getByRole("menuitem", {name}).click();};
const act = async (p, name) => {const b = p.getByRole("button", {name, exact:true});if (await b.count()) return b.first().click();await p.getByRole("button", {name:"Mais ações", exact:true}).click();await p.getByRole("menuitem", {name}).click();};
const company = (web, name) => [...web.adm.companies.values()].find(x => x.name === name);
const staffOf = (web, email) => web.adm.staff.find(x => x.email === email);
const choose = async (p, scope, label) => {await (scope.getByRole("combobox").count().then(n => n ? scope.getByRole("combobox").first() : scope)).then(x => x.click());await p.getByRole("option", {name:label}).first().click();};

const web = await startOnboarding(bundle, {host, admin:true}), auroraId = company(web, "Aurora Casa").id;
try {
  // The second factor: nothing opens before it, a wrong code is said in words, the tries run out, a reserve code works once, and an app code works once.
  {const t = await page(web), {p} = t;await password(p, web, "vera@equipe.test", staffLogins.viewer.password);
    await p.getByRole("heading", {name:"Segundo fator"}).waitFor();assert.equal(await rail(p).count(), 0, "a Central não abre só com a senha");
    assert.equal(await p.evaluate(async () => {const r = await fetch("/api/admin/companies");return r.status + " " + (await r.json()).error.code;}), "403 second_factor_required", "o resto responde que falta o segundo fator");
    await t.clean("segundo fator");
    for (let i = 0; i < 4; i++) {await p.locator("#factor-code").fill("00000" + i);await p.getByRole("button", {name:"Entrar"}).click();await p.getByText("Código inválido. Confira e tente de novo.").waitFor();}
    // A code of the app is good once: used here, it does not open another sign in.
    const used = web.adm.codeFor("vera@equipe.test");await p.locator("#factor-code").fill(used);await p.getByRole("button", {name:"Entrar"}).click();await rail(p).waitFor();
    await signOut(p);await password(p, web, "vera@equipe.test", staffLogins.viewer.password);await p.locator("#factor-code").fill(used);await p.getByRole("button", {name:"Entrar"}).click();
    await p.getByText("Código inválido. Confira e tente de novo.").waitFor();
    // A reserve code: another field, once, and when few are left the shell says so.
    await p.getByRole("button", {name:"Usar código de reserva"}).click();assert.equal(await p.getByLabel("Código de reserva").count(), 1);
    const spare = staffOf(web, "vera@equipe.test").factor.reserve;staffOf(web, "vera@equipe.test").factor.reserve = spare.slice(0, 5);
    await p.getByLabel("Código de reserva").fill(spare[0]);await p.getByRole("button", {name:"Entrar"}).click();await rail(p).waitFor();
    assert.equal(await p.getByText(/Restam \d+ códigos de reserva/).count(), 0, "com quatro que sobram, ainda sem aviso");
    await signOut(p);await password(p, web, "vera@equipe.test", staffLogins.viewer.password);await p.getByRole("button", {name:"Usar código de reserva"}).click();
    await p.getByLabel("Código de reserva").fill(spare[0]);await p.getByRole("button", {name:"Entrar"}).click();await p.getByText("Código inválido. Confira e tente de novo.").waitFor();
    await p.getByLabel("Código de reserva").fill(spare[1]);await p.getByRole("button", {name:"Entrar"}).click();await rail(p).waitFor();
    assert.equal(await p.getByText("Restam 3 códigos de reserva. Peça ao dono para trocar o segundo fator.").count(), 1);staffOf(web, "vera@equipe.test").factor.reserve = [];
    await signOut(p);await t.close();}
  // The tries run out: five wrong codes in fifteen minutes.
  {const t = await page(web), {p} = t;await password(p, web, "rui@equipe.test", staffLogins.manager.password);
    for (let i = 0; i < 5; i++) {await p.locator("#factor-code").fill("11111" + i);await p.getByRole("button", {name:"Entrar"}).click();await p.getByText(/Código inválido|Muitas tentativas/).first().waitFor();}
    await p.locator("#factor-code").fill(web.adm.codeFor("rui@equipe.test"));await p.getByRole("button", {name:"Entrar"}).click();await p.getByText("Muitas tentativas. Tente de novo em 15 min.").waitFor();await t.close();}
  // The owner changes the factor of a person who lost it; the person enrols another on the next sign in.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#ajustes/equipe");
    await p.getByRole("list", {name:"Equipe"}).waitFor();const mine = p.getByRole("listitem").filter({hasText:"você"});assert.equal(await mine.getByRole("button").count(), 0, "ninguém troca o próprio");
    const rui = p.getByRole("list", {name:"Equipe"}).getByRole("listitem").filter({hasText:"Rui Matos"});await rui.getByText("segundo fator cadastrado").waitFor();await rui.getByRole("button", {name:/^Mais ações de/}).click();await p.getByRole("menuitem", {name:"Trocar segundo fator"}).click();
    await p.getByRole("dialog").getByLabel("Motivo").fill("Perdeu o celular");await p.getByRole("dialog").getByRole("button", {name:"Trocar o segundo fator"}).click();await rui.getByText(/sem segundo fator/).waitFor();
    await t.close();
    const again = await page(web), q = again.p;await password(q, web, "rui@equipe.test", staffLogins.manager.password);await q.getByRole("heading", {name:"Cadastre o segundo fator"}).waitFor();await again.close();}

  // The users of the customers, their file and what the team does about each are in tests/v2-users.mjs.

  // The company: invitations (the code goes by e-mail and is never seen), name and contact, results and coverage.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id + "/resumo");await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    assert.match(await p.locator("[data-contact]").innerText(), /^Ana Prado · gestor@auroracasa\.test · sem telefone \(o primeiro gestor\)$/);
    await p.getByRole("tab", {name:"Pessoas"}).click();
    const invites = p.getByRole("list", {name:"Convites abertos"});await invites.waitFor();assert.equal(await invites.getByRole("listitem").count(), 2);assert.match(await invites.innerText(), /novo\.vendedor@auroracasa\.test[\s\S]*vendedor[\s\S]*sem\.entrega@auroracasa\.test[\s\S]*ainda não entregue/);
    await invites.getByRole("listitem").filter({hasText:"sem.entrega"}).getByRole("button", {name:"Reenviar"}).click();await p.getByText("Convite reenviado a sem.entrega@auroracasa.test. O código antigo deixou de valer.").waitFor();
    await invites.getByRole("listitem").filter({hasText:"novo.vendedor"}).getByRole("button", {name:"Cancelar"}).click();await p.getByText("Convite de novo.vendedor@auroracasa.test cancelado.").waitFor();assert.equal(await invites.getByRole("listitem").count(), 1);
    await p.getByRole("button", {name:"Convidar"}).click();assert.match(await p.getByRole("dialog").innerText(), /O código vai para o e-mail da pessoa\. Você não o vê\./);
    await p.getByRole("dialog").getByLabel("E-mail").fill("Luiza@Auroracasa.test");await p.getByRole("dialog").getByRole("button", {name:"Enviar convite"}).click();await p.getByText("Convite enviado.").waitFor();
    assert.match(await invites.innerText(), /luiza@auroracasa\.test[\s\S]*enviado pela equipe/);assert.equal(/[a-f0-9]{40,}/.test(await p.locator("main").innerText()), false, "nenhum código na tela");
    // Name and contact; the e-mail is not changed from here.
    await act(p, "Dados da empresa");const edit = p.getByRole("dialog");assert.match(await edit.innerText(), /O e-mail do contato é o da pessoa e não muda por aqui\./);
    await edit.getByLabel("Nome da empresa").fill("Aurora Casa e Decoração");await edit.getByLabel("Nome do contato (opcional)").fill("Ana P. Souza");await edit.getByLabel("Telefone (opcional)").fill("11 91234-5678");await edit.getByRole("button", {name:"Salvar"}).click();
    await p.getByRole("heading", {name:"Aurora Casa e Decoração", level:1}).waitFor();await p.getByRole("tab", {name:"Resumo"}).click();assert.match(await p.locator("[data-contact]").innerText(), /^Ana P\. Souza · gestor@auroracasa\.test · 11 91234-5678$/);
    // Results and coverage, by period: a value always with how many have none, and what is not measured says so.
    await p.getByRole("tab", {name:"Uso e resultados"}).click();const report = p.getByRole("tabpanel");await report.getByText("Vendas confirmadas").waitFor();
    assert.match(await report.innerText(), /Vendas confirmadas\s+6\s+R\$ 1\.875,00 · 1 sem valor/);assert.match(await report.innerText(), /Presença\s+ainda não medido\s+a V2 ainda não mede/);assert.match(await report.innerText(), /Tempo de uso\s+ainda não medido\s+a V2 ainda não mede/);
    assert.match(await report.getByRole("list", {name:"Uso por pessoa"}).innerText(), /última ação ainda não medido/, "sem ação gravada não é zero");assert.equal(/\b0 min\b/.test(await report.innerText()), false);
    await report.getByRole("group", {name:"Período"}).getByRole("button", {name:"90 dias"}).click();await report.getByText(/Vendas confirmadas\s*18/).waitFor();assert.equal(await report.getByRole("group", {name:"Período"}).getByRole("button", {name:"90 dias"}).getAttribute("aria-pressed"), "true");
    assert.ok(await ratioOf(report.getByText("a V2 ainda não mede").first()) >= 4.5, "o texto de apoio é legível");
    await t.clean("ficha");await t.close();}
  // The results of every account, the V1's "Do risco ao ganho": the totals, the period, the cut, the order and who looks after it; the sales of a company; the evolution.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas");await p.getByRole("group", {name:"Quais clientes"}).getByRole("button", {name:"Resultados"}).click();
    const table = p.getByRole("table", {name:"Resultados por empresa"}), body = () => table.locator("tbody tr");await table.waitFor();
    await p.getByRole("heading", {name:"Do risco ao ganho"}).waitFor();
    assert.ok(await body().count() >= 9);assert.match(await p.getByRole("list", {name:"Totais de todos os clientes do recorte"}).innerText(), /Grana em risco[\s\S]*Vendas confirmadas[\s\S]*Uso ativo dos clientes[\s\S]*Clientes no recorte/);assert.match(await p.locator("main").innerText(), /a V2 ainda não mede/);
    const settle = async check => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(250);}throw new Error("a tabela não chegou lá");};
    const first = await body().first().innerText();await p.getByRole("group", {name:"Período das vendas e do uso"}).getByRole("button", {name:"7 dias"}).click();
    await settle(async () => (await body().first().innerText()) !== first);
    const none = await body().filter({hasText:"Mobília Norte"}).innerText();assert.match(none, /ainda não medido/, "conta sem leitura: não medido, não zero");assert.match(none, /Sem leitura da Zoe/);
    const risk = await p.evaluate(async () => (await (await fetch("/api/admin/desk/results?filter=risk")).json()).items.length);
    await choose(p, p.getByRole("combobox", {name:"Mostrar"}), "Com grana em risco");await settle(async () => (await body().count()) === risk);assert.ok(risk > 0 && risk < 9, "só as que têm valor em risco");
    assert.match(await p.locator("main").innerText(), /no recorte · indicadores e gráfico seguem os mesmos filtros/);await p.getByRole("button", {name:"Limpar filtros"}).first().click();await settle(async () => (await body().count()) >= 9);
    await choose(p, p.getByRole("combobox", {name:"Ordenar por"}), "Nome da empresa");await settle(async () => /^Ateliê Prado/.test(await body().first().innerText()));
    await choose(p, p.getByRole("combobox", {name:"Responsável"}), "Sem responsável");await settle(async () => (await body().count()) === 1);assert.match(await body().first().innerText(), /Casa Verde Móveis/);
    // The sales of a company, and the evolution of the wins.
    await p.getByRole("button", {name:"Limpar filtros"}).first().click();await settle(async () => (await body().count()) >= 9);
    await p.getByRole("group", {name:"Período das vendas e do uso"}).getByRole("button", {name:"30 dias"}).click();await p.waitForTimeout(600);
    await p.getByRole("button", {name:/^Ver ganhos de Aurora Casa/}).click();const sales = p.getByRole("dialog", {name:/Ganhos de Aurora Casa/});await sales.getByRole("list", {name:"Vendas confirmadas"}).waitFor();assert.ok(await sales.getByRole("list", {name:"Vendas confirmadas"}).getByRole("listitem").count() >= 1);assert.match(await sales.innerText(), /confirmada \d\d\/\d\d/);await p.keyboard.press("Escape");
    await p.getByRole("button", {name:"Ver evolução dos ganhos"}).click();const evolution = p.getByRole("region", {name:"Evolução das vendas confirmadas"});await evolution.waitFor();assert.equal(await evolution.getByRole("listitem").count(), await p.evaluate(async () => (await (await fetch("/api/admin/desk/results?days=30")).json()).daily.length), "um item por dia da API");assert.equal(await evolution.getByRole("img").count(), 1);
    await t.clean("resultados");await t.close();}

  // The wallets, the V1's: the people on the left (without a manager first, who left the team last), one at a time on the right with their clients and the ones to add; a change is one click.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/carteiras");
    const team = p.getByRole("navigation", {name:"Pessoas da equipe"}), editor = name => p.getByRole("region", {name});await team.waitFor();
    assert.deepEqual((await team.getByRole("button").evaluateAll(list => list.map(x => x.querySelector("b").textContent))), ["Sem gerente", "Helena Prado · você", "Rui Matos"], "sem gerente primeiro, depois cada pessoa; a sua carteira abre primeiro");
    assert.equal(await team.getByRole("button", {name:/Helena Prado/}).getAttribute("aria-pressed"), "true");assert.match(await editor("Na carteira").innerText(), /Helena ainda não tem clientes\. Adicione ao lado\./);
    await team.getByRole("button", {name:/Rui Matos/}).click();assert.equal(await editor("Na carteira").getByRole("listitem").count(), 8);assert.match(await p.locator("main, #os-page").first().innerText(), /8 clientes · \d+ em risco · \d+ esperando/);
    await team.getByRole("button", {name:/Sem gerente/}).click();assert.match(await editor("Sem gerente").innerText(), /Casa Verde Móveis/);
    await editor("Sem gerente").getByRole("button", {name:"Dar para Casa Verde Móveis"}).click();await p.getByRole("menuitem", {name:"Helena Prado"}).click();
    await p.getByRole("status").filter({hasText:/Casa Verde Móveis agora está com Helena\./}).waitFor();assert.equal(company(web, "Casa Verde Móveis").manager.name, "Helena Prado");
    await team.getByRole("button", {name:/Sem gerente/}).waitFor({state:"detached"});await team.getByRole("button", {name:/Helena Prado/}).click();
    await editor("Na carteira").getByRole("link", {name:"Abrir Casa Verde Móveis"}).waitFor();
    // Adding from the other side: the ones with someone, with whose they are.
    const add = editor("Adicionar clientes");assert.match(await add.innerText(), /com Rui Matos/);await add.getByRole("button", {name:"Adicionar Ateliê Prado"}).click();
    await p.getByRole("status").filter({hasText:/Ateliê Prado agora está com Helena\. Saiu da carteira de Rui\./}).waitFor();assert.equal(company(web, "Ateliê Prado").manager.name, "Helena Prado");
    await add.getByRole("searchbox", {name:"Buscar cliente"}).fill("zzzz");await add.getByText("Nenhum cliente com esse nome.").waitFor();
    // Who left the team and still holds accounts shows up last, said so, and gets no account.
    web.adm.staff.find(x => x.email === "rui@equipe.test").active = false;await p.reload();await team.waitFor();
    assert.equal(await team.getByRole("button").last().evaluate(x => x.querySelector("b").textContent), "Rui Matos · saiu da equipe", "quem saiu, por último");
    await team.getByRole("button", {name:/Helena Prado/}).click();await editor("Na carteira").getByRole("button", {name:/^Mover /}).first().click();assert.equal(await p.getByRole("menuitem", {name:"Rui Matos"}).count(), 0, "ninguém dá conta a quem saiu");await p.keyboard.press("Escape");
    web.adm.staff.find(x => x.email === "rui@equipe.test").active = true;await t.clean("carteiras");await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#contas/carteiras");await p.getByRole("navigation", {name:"Pessoas da equipe"}).getByRole("button", {name:/Rui Matos/}).click();
    assert.equal(await p.getByRole("button", {name:/^(Mover|Dar para|Adicionar) /}).count(), 0, "quem só vê não move conta");await t.close();}

  // The way in, with its reason and place: the conversation that asks for attention, and the WhatsApp that left; the audit keeps the reason, the place and the conversation.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa e Decoração");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id + "/resumo");
    const talks = p.getByRole("list", {name:"Conversas que pedem atenção"});await talks.waitFor();assert.ok(await talks.getByRole("listitem").count() >= 2);assert.match(await talks.innerText(), /esperando há/);
    const wait = await talks.getByRole("listitem").first().evaluate(item => item.querySelector("button").getAttribute("aria-label"));
    await talks.getByRole("button", {name:wait}).click();const dialog = p.getByRole("dialog");const places = dialog.getByRole("group", {name:"Para quê"});assert.equal(await places.getByRole("button", {pressed:true}).innerText(), "Ver esta conversa", "a conversa já vai como destino");
    assert.equal(await dialog.getByLabel("Motivo").inputValue(), "Acompanhar uma conversa esperando resposta", "cada lugar sugere o seu motivo, como na V1");assert.match(await dialog.innerText(), /Abre direto na conversa com /);
    await places.getByRole("button", {name:"Dashboard do cliente"}).click();assert.equal(await dialog.getByLabel("Motivo").inputValue(), "Ajudar o cliente no portal");await places.getByRole("button", {name:"Ver esta conversa"}).click();
    assert.deepEqual(await places.getByRole("button").allInnerTexts(), ["Conectar WhatsApp", "Ativar ou ajustar a Zoe", "Ver esta conversa", "Dashboard do cliente"], "os quatro da V1");
    await dialog.getByLabel("Motivo").fill("Cliente pediu para olhar esta conversa");await dialog.getByRole("button", {name:"Entrar"}).click();
    await p.getByRole("region", {name:"Modo suporte"}).waitFor();assert.match(p.url(), new RegExp("^" + web.origin.replace(/[.]/g, "\\.") + "/#entrada/todos/[0-9a-f-]{36}$"), "o endereço vem da resposta");
    const kept = web.adm.audit.find(x => x.action === "support_start");assert.deepEqual([kept.reason, kept.route, /^[0-9a-f-]{36}$/.test(kept.target)], ["Cliente pediu para olhar esta conversa", "conversa", true]);
    await t.close();}
  {const t = await page(web), {p} = t, brisa = company(web, "Brisa Decor");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + brisa.id + "/resumo");
    await p.getByRole("list", {name:"O que pede atenção"}).getByRole("button", {name:"Entrar e reconectar"}).click();assert.equal(await p.getByRole("dialog").getByRole("group", {name:"Para quê"}).getByRole("button", {pressed:true}).innerText(), "Conectar WhatsApp");
    await p.getByRole("dialog").getByLabel("Motivo").fill("Reconectar o número do vendedor");await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"Modo suporte"}).waitFor();assert.equal(p.url(), web.origin + "/#whatsapps");
    await t.close();}
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa e Decoração");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id + "/resumo");
    // The conversation has to be visible to the person looked at: another seller's is not found.
    const talks = p.getByRole("list", {name:"Conversas que pedem atenção"});await talks.waitFor();const item = talks.getByRole("listitem").first(), owner = (await item.innerText()).match(/· ([^·\n]+?)(?: · |\n|$)/)?.[1]?.trim();
    await item.getByRole("button").click();const other = aurora.crew.find(x => x.role === "seller" && x.name !== owner);
    await p.getByRole("dialog").getByRole("button", {name:"Vendedores",exact:true}).click();await p.getByRole("dialog").getByRole("radio", {name:/Só olhar/}).check();
    await p.getByRole("dialog").getByRole("combobox", {name:"Ver como"}).click();await p.getByRole("option", {name:new RegExp(other.name)}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Ver a conversa de outra pessoa");await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).click();
    await p.getByRole("dialog").getByText("Essa conversa não está visível para essa pessoa.").waitFor();await t.close();}

  // The rhythm of the company in the file: what comes, and "ainda não medido" for what is null; without the cut point, none.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa e Decoração");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id + "/ritmo");
    const rhythm = p.getByRole("tabpanel");await rhythm.getByText("Primeira resposta").waitFor();
    assert.match(await rhythm.innerText(), /Primeira resposta\s*\d+ min[\s\S]*Depois do primeiro retorno\s*\d+ min[\s\S]*Esperando além do usual/);assert.match(await rhythm.innerText(), /Formatos\s*ainda não medido\s*a V2 não guarda o formato/);
    assert.equal(await rhythm.getByRole("region", {name:"Envios por dia da semana"}).locator("dt").count(), 7);assert.match(await rhythm.innerText(), /A loja responde a primeira mensagem em cerca de \d+ minutos/);
    const before = await rhythm.innerText();await rhythm.getByRole("group", {name:"Período"}).getByRole("button", {name:"90 dias"}).click();await p.waitForFunction(text => document.querySelector('[role="tabpanel"]').innerText !== text, before);
    await p.goto(web.origin + "/dashboard#contas/" + company(web, "Mobília Norte").id + "/ritmo");await p.getByText(/Sem o ponto de corte, a V2 ainda não mede o ritmo/).waitFor();
    await t.clean("ritmo");await t.close();}
  // The desk still counting: the page says so and asks again soon.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");web.adm.control.deskPending = 1;await p.goto(web.origin + "/dashboard#contas/cadastro?vista=todas");
    await p.getByText("Contando 1 cliente…").waitFor();await p.getByText("Contando 1 cliente…").waitFor({state:"detached", timeout:8000});await t.close();}

  // A company opened by the team: the invitation goes to the first manager; where the operator has not defined the numbers, the refusal says so.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/cadastro");await p.getByRole("button", {name:"Nova empresa"}).click();const dialog = p.getByRole("dialog");
    await dialog.getByLabel("Nome da empresa").fill("Casa do Sol");await dialog.getByLabel("E-mail do primeiro gestor").fill("gestor@casadosol.test");await choose(p, dialog, "Rui Matos");
    assert.match(await dialog.innerText(), /O gestor recebe o convite no e-mail\. O código vai só para ele; você não o vê\./);
    web.adm.control.signupUnset = true;await dialog.getByRole("button", {name:"Abrir a empresa"}).click();await dialog.getByText("O cadastro aberto ainda não tem os números definidos pelo operador.").waitFor();
    web.adm.control.signupUnset = false;await dialog.getByRole("button", {name:"Abrir a empresa"}).click();await p.getByRole("heading", {name:"Casa do Sol", level:1}).waitFor();assert.match(await p.locator("body").innerText(), /Sem contato: a empresa ainda não tem gestor\./);await p.getByRole("tab", {name:"Pessoas"}).click();
    assert.match(await p.getByRole("list", {name:"Convites abertos"}).innerText(), /gestor@casadosol\.test[\s\S]*gestor/);await t.close();}

  // The engine: the numbers, the held ones by reason, the companies, and what needs attention, with its two actions and their reason.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#zoe");await p.getByRole("heading", {name:"Zoe", level:1}).waitFor();
    const numbers = p.getByLabel("Números do motor");assert.match(await numbers.innerText(), /Na fila\s*3[\s\S]*Lendo agora\s*2[\s\S]*Paradas[\s\S]*1[\s\S]*Retidas\s*2[\s\S]*Falhas em 24 h\s*1[\s\S]*Concluídas em 24 h\s*14[\s\S]*Duração mediana\s*2 min[\s\S]*Custo do mês\s*US\$ 48,20/);
    const attention = p.getByRole("list", {name:"Atenção"});assert.equal(await attention.getByRole("listitem").count(), 2);
    await attention.getByRole("listitem").filter({hasText:"Brisa Decor"}).getByRole("button", {name:"Ler de novo"}).click();assert.equal(await p.getByRole("dialog").getByRole("button", {name:"Ler de novo"}).isDisabled(), true, "sem motivo, não lê");
    await p.getByRole("dialog").getByLabel("Motivo").fill("Linha reconectada");await p.getByRole("dialog").getByRole("button", {name:"Ler de novo"}).click();await p.getByText(/Leitura pedida para .+\./).waitFor();
    await attention.getByRole("listitem").filter({hasText:"Brisa Decor"}).getByText("Lendo de novo").waitFor();
    await attention.getByRole("listitem").filter({hasText:"Estofados Lima"}).getByRole("button", {name:/^Mais ações de/}).click();await p.getByRole("menuitem", {name:"Pausar a leitura diária"}).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Número em troca");await p.getByRole("dialog").getByRole("button", {name:"Pausar"}).click();await p.getByText(/Leitura diária de .+ pausada\./).waitFor();
    await t.clean("motor");
    // The second page of the engine: what is held and why, and every account's queue.
    await p.getByRole("link", {name:"Processamentos"}).click();await p.getByRole("table", {name:"Motor por empresa"}).waitFor();
    assert.match(await p.getByRole("region", {name:"Retidas por motivo"}).innerText(), /Leituras dos testes pausadas[\s\S]*1[\s\S]*Linha sem ninguém atendendo[\s\S]*1/);
    assert.ok(await p.getByRole("table", {name:"Motor por empresa"}).locator("tbody tr").count() >= 3);await t.clean("processamentos");await t.close();}
  // The audit tells what was done, and a viewer sees no action on people or on the engine.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#ajustes/auditoria");await p.getByRole("list", {name:"Auditoria"}).waitFor();
    for (let i = 0; i < 12 && await p.getByRole("button", {name:"Ver mais"}).count(); i++) {await p.getByRole("button", {name:"Ver mais"}).click();await p.waitForTimeout(350);}
    const text = await p.getByRole("list", {name:"Auditoria"}).innerText();for (const phrase of ["Convidou uma pessoa para a empresa", "Abriu uma empresa", "Pediu uma leitura nova", "Trocou o segundo fator de uma pessoa da equipe"]) assert.ok(text.toLowerCase().includes(phrase.toLowerCase()), phrase);
    assert.match(text, /Saiu da empresa|Linha reconectada/, "o motivo aparece");await t.close();}
  {const t = await page(web), {p} = t;
    await signIn(t, web, "viewer");
    await p.goto(web.origin + "/dashboard#zoe");await p.getByLabel("Números do motor").waitFor();await p.getByRole("list", {name:"Atenção"}).waitFor();assert.equal(await p.getByRole("button", {name:"Ler de novo"}).count(), 0);
    await p.goto(web.origin + "/dashboard#contas/" + auroraId + "/resumo");await p.getByRole("heading", {name:/Aurora Casa/, level:1}).waitFor();await p.getByRole("tab", {name:"Pessoas"}).click();await p.getByRole("heading", {name:"Convites", level:2}).waitFor();assert.equal(await p.getByRole("button", {name:"Convidar"}).count(), 0);await t.close();}
  // The keyboard: "/" goes to the search, the arrows go down the list, Enter opens the account in focus; the bar's search leads here too.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/cadastro");await p.getByRole("navigation", {name:"Contas"}).getByRole("link").first().waitFor();
    const search = p.getByPlaceholder("Buscar conta, pessoa ou e-mail"), active = () => p.evaluate(() => document.activeElement?.getAttribute("placeholder") ?? document.activeElement?.querySelector?.("strong")?.textContent ?? document.activeElement?.tagName);
    await p.locator("main").click({position:{x:5, y:5}});await p.keyboard.press("/");assert.equal(await active(), "Buscar conta, pessoa ou e-mail", "a barra leva à busca");
    await p.keyboard.type("/");assert.equal(await search.inputValue(), "/", "dentro da busca a barra é só uma letra");await search.fill("");
    const api = await p.evaluate(async () => (await (await fetch("/api/admin/desk?scope=equipe")).json()).items.map(x => x.account.name));
    await p.keyboard.press("ArrowDown");assert.equal(await active(), api[0], "a primeira é a que mais precisa");await p.keyboard.press("ArrowDown");assert.equal(await active(), api[1]);
    await p.keyboard.press("ArrowUp");assert.equal(await active(), api[0]);await p.keyboard.press("ArrowUp");assert.equal(await active(), "Buscar conta, pessoa ou e-mail", "a primeira seta para cima volta à busca");
    await p.keyboard.press("ArrowDown");await p.keyboard.press("ArrowDown");await p.keyboard.press("Enter");await p.getByRole("heading", {name:api[1], level:1}).waitFor();assert.match(p.url(), /#contas\/[0-9a-f-]{36}\/resumo$/);
    assert.equal(await p.getByRole("navigation", {name:"Contas"}).getByRole("link", {name:new RegExp("^" + api[1])}).getAttribute("aria-current"), "page", "a aberta fica marcada");
    // The bar's search, from another page, leads to the search of the accounts.
    await p.goto(web.origin + "/dashboard#geral");await p.getByRole("region", {name:"Precisam de você"}).waitFor();await p.getByText("Buscar na operação").first().click();
    await p.getByRole("dialog").getByPlaceholder("Ex.: Rota Azul, Marina").waitFor();assert.equal(await p.evaluate(() => document.activeElement?.getAttribute("placeholder")), "Ex.: Rota Azul, Marina", "a busca abre com o cursor nela");await t.close();}
  // The four states of a read: loading, error with a way to try again, empty and no permission.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");let slow = true, broken = true;
    await p.route("**/api/admin/companies**", async route => {if (route.request().method() !== "GET") return route.fallback();if (slow) await new Promise(done => setTimeout(done, 900));if (broken) return route.fulfill({status:500, contentType:"application/json", body:JSON.stringify({error:{code:"internal", message:"A Central não respondeu."}})});return route.fallback();});
    await p.goto(web.origin + "/dashboard#geral");await p.reload();await p.getByText("Carregando a visão geral…").waitFor();slow = false;
    await p.getByRole("alert").getByText("A Central não respondeu.").waitFor();broken = false;await p.getByRole("button", {name:"Tentar de novo"}).click();await p.getByRole("region", {name:"Precisam de você"}).waitFor();
    await p.goto(web.origin + "/dashboard#contas/cadastro");await p.getByPlaceholder("Buscar conta, pessoa ou e-mail").fill("nada-assim");await p.getByText("Nenhuma conta encontrada").waitFor();
    await p.goto(web.origin + "/dashboard#contas/00000000-0000-4000-8000-000000000000");await p.getByRole("heading", {name:"Página não encontrada"}).waitFor();await t.close();}
  // 390 and a tablet: nothing breaks.
  for (const width of [390, 768]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");
    for (const [id, wait] of [["usuarios", "Usuários"], ["zoe", "Zoe"], ["zoe/processamentos", "Processamentos"]]) {await p.goto(web.origin + "/dashboard#" + id);await p.getByRole("heading", {name:wait, level:1}).waitFor();await p.waitForTimeout(400);await t.clean(id + " " + width);}
    await p.goto(web.origin + "/dashboard#contas/resultados");await p.getByRole("heading", {name:"Do risco ao ganho"}).waitFor();await p.waitForTimeout(400);await t.clean("resultados " + width);
    await p.goto(web.origin + "/dashboard#contas/carteiras");await p.getByRole("region", {name:"Carteiras da equipe"}).waitFor();await p.waitForTimeout(400);await t.clean("carteiras " + width);
    await p.goto(web.origin + "/dashboard#contas/" + auroraId);await p.getByRole("region", {name:"Atenção em Aurora Casa"}).waitFor();await p.waitForTimeout(400);await t.clean("mesa " + width);
    await p.goto(web.origin + "/dashboard#contas/" + auroraId + "/resumo");await p.getByRole("heading", {name:/Aurora Casa/, level:1}).waitFor();await p.waitForTimeout(400);await t.clean("conta " + width);await t.close();}

  const wrong = contract.report();
  for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong, [], "a prévia diverge do contrato do pacote da ADM");
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM, parte 2");
  console.log("v2-staff2 OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, Number(process.env.DUMP ?? 1100)));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 10000))]);
  process.exit();
}
