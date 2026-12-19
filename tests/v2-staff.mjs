// The Central ADM on the compiled bundle, over the fixture that follows the contract of the package (openapi-adm7.json):
// the team's door, the companies and their file, the invoiced flow, the support session, the team, the audit, and the key that never reaches the browser.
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
async function page(web, {width = 1440, height} = {}) {
  const ctx = await browser.newContext({viewport:{width, height:height ?? (width < 600 ? 844 : 900)}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], seen = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  p.on("response", response => {if (response.status() === 404 && !/\/api\/(?:admin|v2)\//.test(response.url())) errors.push("404 " + new URL(response.url()).pathname);});
  p.on("request", request => seen.push({url:request.url(), headers:request.headers(), body:request.postData() ?? ""}));
  return {p, ctx, errors, seen, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
// Password, then the code of the app, as the team's door asks in every sign in.
async function pass(p, web, email) {
  await p.locator("#factor-code").fill(web.adm.codeFor(email));await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"O que resolver"}).waitFor();
}
async function signIn(t, web, who) {
  const {p} = t;await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);
  await p.getByRole("button", {name:"Entrar"}).click();await pass(p, web, staffLogins[who].email);
}
// The words are readable on the paper they are on.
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
// An action of an account: in sight when it is of every day, in the "⋯" when it is rare or risky.
const more = p => p.getByRole("button", {name:/^Mais de /});
const act = async (p, name) => {const b = p.getByRole("button", {name, exact:true});if (await b.count()) return b.first().click();await more(p).click();await p.getByRole("menuitem", {name}).click();};
const menuItems = async p => {await more(p).click();await p.getByRole("menuitem").first().waitFor();await p.waitForFunction(() => [...document.querySelectorAll('[role="menuitem"]')].every(x => x.innerText.trim() !== ""));const items = await p.getByRole("menuitem").allInnerTexts();await more(p).click();await p.getByRole("menuitem").first().waitFor({state:"detached"});return items.map(x => x.trim());};
const enterButton = p => p.getByRole("button", {name:"Entrar como cliente"});
const company = (web, name) => [...web.adm.companies.values()].find(x => x.name === name);
// The one list of accounts: the cut of whose they are, and a line for each.
const view = (p, name) => p.getByRole("group", {name:"Quais clientes"}).or(p.getByRole("radiogroup", {name:"Quais clientes"})).getByText(name, {exact:true});
const search = p => p.getByRole("searchbox", {name:"Buscar cliente ou pessoa"});
const rows = p => p.getByRole("list", {name:"Clientes", exact:true}).getByRole("listitem");
const names = async p => (await rows(p).locator("a:first-child b").allInnerTexts()).sort();
const count = (p, n) => p.waitForFunction(n => document.querySelectorAll('ol[aria-label="Clientes"] > li').length === n, n);

const web = await startOnboarding(bundle, {host, admin:true});
const adminKey = web.adminKey;assert.match(adminKey, /^[a-f0-9]{64}$/);
try {
  // The door: its own page, the refusals in words, and the lock after the tries.
  {const t = await page(web), {p} = t;await p.goto(web.origin + "/dashboard");await p.getByRole("heading", {name:"Equipe"}).waitFor();
    assert.equal(await p.getByText("Criar conta").count(), 0, "a porta da equipe não oferece criar conta");
    await p.locator("#staff-email").fill("helena@equipe.test");await p.locator("#staff-password").fill("errada");await p.getByRole("button", {name:"Entrar"}).click();
    await p.getByText("E-mail ou senha inválidos.").waitFor();await t.clean("porta");
    // A code that was given: the person chooses a password of 12 characters or more, then signs in with it.
    const nina = web.adm.staff.find(x => x.email === "nina@equipe.test");
    await p.getByRole("button", {name:"Tenho um código"}).click();await p.locator("#staff-email").fill("nina@equipe.test");await p.locator("#staff-code").fill(nina.code);
    await p.locator("#staff-password").fill("curta");await p.getByRole("button", {name:"Ativar acesso"}).click();
    assert.equal(await p.getByRole("heading", {name:"Ativar o seu acesso"}).count(), 1, "senha curta não ativa");
    await p.locator("#staff-password").fill("uma-senha-comprida-1");await p.getByRole("button", {name:"Ativar acesso"}).click();await p.getByText("Senha criada. Entre com o seu e-mail e a nova senha.").waitFor();
    await p.locator("#staff-email").fill("nina@equipe.test");await p.locator("#staff-password").fill("uma-senha-comprida-1");await p.getByRole("button", {name:"Entrar"}).click();
    // The first time: the QR, drawn here, the key by extension, the code, and then the ten reserve codes, once.
    await p.getByRole("heading", {name:"Cadastre o segundo fator"}).waitFor();assert.equal(await rail(p).count(), 0, "nada da Central abre antes do segundo fator");
    assert.equal(await p.getByRole("img", {name:"QR para o aplicativo de autenticação"}).count(), 1);assert.match(await p.getByLabel("Chave").innerText(), /^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/);
    await p.locator("#factor-code").fill("000000");await p.getByRole("button", {name:"Confirmar"}).click();await p.getByText("Código inválido. Confira e tente de novo.").waitFor();
    await p.locator("#factor-code").fill(web.adm.codeFor("nina@equipe.test"));await p.getByRole("button", {name:"Confirmar"}).click();
    await p.getByText("Guarde agora.").waitFor();assert.equal(await p.getByRole("list", {name:"Códigos de reserva"}).getByRole("listitem").count(), 10);assert.match(await p.locator("main").innerText(), /Eles não aparecem de novo\./);
    assert.equal(await p.getByRole("button", {name:"Continuar"}).isDisabled(), true, "só continua quem diz que guardou");await p.getByRole("checkbox").check();await p.getByRole("button", {name:"Continuar"}).click();
    await rail(p).waitFor();
    // Who only looks: the nav has no page of the owner, and those addresses are not found.
    assert.deepEqual((await rail(p).getByRole("link").allInnerTexts()).map(x => x.trim().split("\n")[0]), ["Hoje", "Lista de clientes", "Resultados", "Uso", "CRM", "Ajustes"]);
    await p.goto(web.origin + "/dashboard#nada");await p.getByRole("heading", {name:"Página não encontrada"}).waitFor();
    await p.goto(web.origin + "/dashboard#ajustes/equipe");await p.getByRole("heading", {name:"Sem permissão"}).waitFor();
    await p.goto(web.origin + "/dashboard#ajustes/auditoria");await p.getByRole("heading", {name:"Sem permissão"}).waitFor();
    await p.goto(web.origin + "/dashboard#contas?vista=todas");await rows(p).getByRole("link", {name:/^Brisa Decor/}).waitFor();
    await signOut(p);await p.getByRole("heading", {name:"Equipe"}).waitFor();
    // Five wrong tries lock the e-mail.
    for (let i = 0; i < 5; i++) {await p.locator("#staff-email").fill("bloqueio@equipe.test");await p.locator("#staff-password").fill("nao-" + i);await p.getByRole("button", {name:"Entrar"}).click();await p.getByText(/E-mail ou senha inválidos|Muitas tentativas/).first().waitFor();}
    await p.locator("#staff-email").fill("bloqueio@equipe.test");await p.locator("#staff-password").fill("senha-da-equipe-3");await p.getByRole("button", {name:"Entrar"}).click();
    await p.getByText("Muitas tentativas. Tente de novo em 10 min.").waitFor();await t.close();}

  // "Hoje": one line per client that needs a person, its worst problem first; open beside it, every problem with what settles it; nothing technical.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");
    const work = p.getByRole("region", {name:"O que resolver"}), queue = p.getByRole("list", {name:"Fila"}).getByRole("button");await queue.first().waitFor();
    await p.getByRole("group", {name:"O que mostrar"}).getByRole("button", {name:/^Clientes/}).click();
    const pending = await p.evaluate(async () => (await (await fetch("/api/admin/desk/pendencias?estado=todas&scope=equipe")).json()).items.filter(i => i.state !== "adiada")), clients = [...new Set(pending.map(i => i.company))];
    assert.equal(await queue.count(), clients.length, "uma linha por cliente");for (const name of clients) assert.equal(await queue.filter({hasText:name}).count(), 1, name);
    await queue.filter({hasText:"Brisa Decor"}).click();await work.getByRole("heading", {name:"Brisa Decor", level:2}).waitFor();
    assert.equal(await work.getByRole("article").count(), pending.filter(i => i.company === "Brisa Decor").length, "todos os problemas do cliente, sem esconder");
    for (const item of pending.filter(i => i.company === "Brisa Decor")) await work.getByRole("heading", {name:item.title, level:3}).waitFor();
    assert.equal(/\bhistory\b|\breading\b|\bradar\b/.test(await work.innerText()), false, "nada técnico na tela");
    assert.ok(await ratioOf(work.getByRole("article").first().getByRole("heading", {level:3})) >= 4.5, "o motivo é legível");
    await t.close();}

  // The accounts: one list for every company, with whose they are, the search of companies and people in one place, and each thing of a line leading to its page.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas?vista=todas");
    await rows(p).first().waitFor();await count(p, 9);
    const api = await p.evaluate(async () => (await (await fetch("/api/admin/desk?scope=equipe")).json()).items.map(x => [x.account.name, x.tier])), byTier = ["agir", "acompanhar", "em_dia"].flatMap(tier => api.filter(x => x[1] === tier).map(x => x[0]));
    assert.deepEqual(await rows(p).locator("a:first-child b").allInnerTexts(), byTier, "quem pede ação vem primeiro");
    const row = name => rows(p).filter({hasText:name});
    assert.match(await row("Decor Sul").innerText(), /Plano vence/);assert.match(await row("Casa Verde Móveis").innerText(), /Sem responsável/);
    for (const [name, tab] of [["Pessoas de Aurora Casa", "/pessoas"], [/^WhatsApps de Aurora Casa/, "/whatsapps"], [/^Conversas de Aurora Casa/, "/conversas"], [/^Plano de Aurora Casa/, "/plano"]])
      assert.equal(await row("Aurora Casa").getByRole("link", {name}).getAttribute("href"), "#contas/" + company(web, "Aurora Casa").id + tab);
    for (const name of ["Brisa Decor", "Casa Verde Móveis"]) assert.ok(await ratioOf(row(name).locator("[data-col=saude]")) >= 4.5, name + ": o aviso é legível");
    await view(p, "Minha carteira").click();await p.getByText("Nenhum cliente neste recorte").waitFor();
    await view(p, "Operação").click();await count(p, 4);assert.deepEqual(await names(p), ["Ateliê Prado", "Aurora Casa", "Casa Verde Móveis", "Decor Sul"], "só as em operação");
    await view(p, "Todos").click();await count(p, 9);
    await search(p).fill("urgente");await count(p, 1);await p.waitForURL(/q=urgente/);assert.equal(await p.getByRole("region", {name:"Onde agir"}).count(), 1, "buscando, a faixa fica no lugar e a lista não pula");
    await p.reload();await row("Urgente Móveis").waitFor();assert.equal(await search(p).inputValue(), "urgente", "volta ao recarregar");
    // The same search finds a person, with the company and the way in as them.
    await search(p).fill("luísa");const people = p.getByRole("region", {name:"Pessoas encontradas"});await people.getByRole("button", {name:"Entrar como Luísa Lopes em Aurora Casa"}).waitFor();
    assert.match(await people.getByRole("link", {name:/Luísa Lopes/}).first().getAttribute("href"), /^#usuarios\/[0-9a-f-]{36}$/);
    await search(p).fill("zzzz");await p.getByText("Nenhum cliente com esse nome").waitFor();await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "manager");await p.goto(web.origin + "/dashboard#contas");await count(p, 8);
    assert.equal((await names(p)).includes("Casa Verde Móveis"), false, "responsável abre na carteira; a que ninguém cuida não é de ninguém");await t.close();}

  // The file of a company, and the invoiced flow: release closes the request, undo gives the company back, and two people at once: one wins.
  {const t = await page(web), {p} = t, brisa = company(web, "Brisa Decor");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas?vista=todas");await rows(p).getByRole("link", {name:/^Brisa Decor/}).click();
    await p.getByRole("heading", {name:"Brisa Decor", level:1}).waitFor();assert.match(await p.locator("body").innerText(), /Vencido · há 6 dias/);assert.match(p.url(), /#contas\/[0-9a-f-]{36}$/);
    assert.deepEqual((await p.getByRole("tab").allInnerTexts()).map(x => x.trim().replace(/\s+\d+$/, "")), ["Resumo", "Conversas", "Pessoas", "WhatsApps", "Plano", "Resultados", "Atendimento", "Histórico"], "tudo do cliente em oito abas");
    // What one does every day is in sight; the rare and the risky are in the "⋯", the risky one last.
    for (const name of ["Entrar como cliente", "Renovar", "Convidar"]) assert.ok(await p.getByRole("button", {name, exact:true}).count() >= 1, name);
    assert.deepEqual(await menuItems(p), ["Dados do cliente", "Responsável", "Isentar", "Suspender"]);
    const asks = p.getByRole("list", {name:"O que pede atenção"});assert.match(await asks.innerText(), /Pediu liberação\s*6 acessos, há 20 h\s*Recusar\s*Liberar/, "o pedido tem destaque, com Liberar à mão");
    await t.clean("ficha");
    // Someone else changes the company while this person fills the form: the refusal is in words and the next try goes through.
    await act(p, "Renovar");const dialog = p.getByRole("dialog");
    assert.equal(await dialog.getByLabel("Acessos").inputValue(), "6", "o pedido já vem preenchido");
    await dialog.getByLabel("Motivo").first().fill("Pagamento conferido no banco");brisa.version++;
    await dialog.getByRole("button", {name:"Renovar"}).click();await dialog.getByText("O cliente mudou enquanto você olhava.").waitFor();await p.waitForTimeout(500);
    await dialog.getByRole("button", {name:"Renovar"}).click();await dialog.waitFor({state:"detached"});
    await p.getByText("Faturado · 30 dias").first().waitFor();await asks.getByText(/Pediu liberação/).waitFor({state:"detached"});await asks.getByText("WhatsApp caiu").waitFor();
    await p.getByRole("tab", {name:"Plano"}).click();
    assert.match(await p.getByRole("list", {name:"Pagamentos"}).innerText(), /6 acessos[\s\S]*por Helena Prado[\s\S]*Pagamento conferido no banco/);
    // Undo: the last payment, and the company is as before.
    await act(p, "Desfazer último pagamento");await p.getByRole("dialog").getByLabel("Motivo").fill("Pagou em duplicidade");await p.getByRole("dialog").getByRole("button", {name:"Desfazer"}).click();
    await p.getByText(/Vencido · há 6 dias/).first().waitFor();assert.match(await p.getByRole("list", {name:"Pagamentos"}).innerText(), /Desfeito por Helena Prado[\s\S]*Pagou em duplicidade/);
    assert.equal((await menuItems(p)).includes("Desfazer último pagamento"), false, "o que foi desfeito não se desfaz de novo");
    // Decline the request of the other company that asked.
    await p.goto(web.origin + "/dashboard#contas/" + company(web, "Urgente Móveis").id);await p.getByRole("list", {name:"O que pede atenção"}).getByRole("button", {name:"Recusar"}).click();
    await p.getByRole("dialog").getByLabel("Motivo").fill("Sem pagamento");await p.getByRole("dialog").getByRole("button", {name:"Recusar pedido"}).click();await p.waitForFunction(() => !/Pediu liberação/.test(document.body.innerText));
    // Suspended companies: no support, and the status gives back.
    await p.goto(web.origin + "/dashboard#contas/" + company(web, "Sala & Cia").id);await p.getByText("Cliente suspenso: o suporte não entra.").waitFor();
    assert.equal(await enterButton(p).count(), 0);
    await act(p, "Reativar");await p.getByRole("dialog").getByLabel("Motivo").fill("Regularizou");await p.getByRole("dialog").getByRole("button", {name:"Reativar"}).click();await p.getByText(/Faturado/).first().waitFor();
    // Who may not exempt does not see it.
    await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "manager");await p.goto(web.origin + "/dashboard#contas/" + company(web, "Aurora Casa").id);await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    const actions = await menuItems(p);
    assert.equal(actions.includes("Isentar"), false, "isentar é só do dono");assert.equal(await p.getByRole("button", {name:"Renovar", exact:true}).count(), 1);
    assert.equal(actions.includes("Responsável"), false, "o vendedor não passa o cliente adiante");assert.equal(await p.getByRole("button", {name:/^(Responsável:|Escolher responsável)/}).count(), 0);await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + company(web, "Aurora Casa").id);await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    await act(p, "Responsável");await p.getByRole("dialog").getByRole("combobox").click();await p.getByRole("option", {name:"Helena Prado"}).click();await p.getByRole("dialog").getByRole("button", {name:"Salvar"}).click();
    await p.getByRole("button", {name:"Responsável: Helena Prado"}).waitFor();await t.close();}
  {const t = await page(web), {p} = t;await signIn(t, web, "viewer");await p.goto(web.origin + "/dashboard#contas/" + company(web, "Aurora Casa").id);await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    assert.equal(await more(p).count(), 0, "quem só vê não tem o menu");assert.equal(await enterButton(p).count(), 1, "quem só vê, só entra para olhar");
    await enterButton(p).click();assert.equal(await p.getByRole("dialog").getByRole("radio", {name:"Pode editar"}).isDisabled(), true);
    assert.equal(await p.getByRole("dialog").getByRole("radio", {name:"Só olhar"}).isChecked(), true);await t.close();}

  // The support session: the bar, the read-only look, the operation with its reason, and the way out.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);
    await enterButton(p).click();const dialog = p.getByRole("dialog");
    await dialog.getByRole("radio", {name:"Só olhar"}).check();
    assert.equal(await dialog.getByLabel("Motivo").inputValue(), "Ajudar o cliente no portal", "o lugar sugere o motivo, que a pessoa pode mudar");await dialog.getByLabel("Motivo").fill("");assert.equal(await dialog.getByRole("button", {name:"Entrar"}).isDisabled(), true, "o motivo é sempre pedido");await dialog.getByLabel("Motivo").fill("Cliente pediu ajuda no portal");await dialog.getByRole("button", {name:"Entrar"}).click();await p.getByRole("region", {name:"Modo suporte"}).waitFor();
    const bar = p.getByRole("region", {name:"Modo suporte"});assert.match(await bar.innerText(), /Suporte em Aurora Casa, vendo como Ana Prado\. Só olhando\./);assert.match(await bar.innerText(), /Faltam 1 h 5\d|Faltam 2 h|Faltam 1 h/);
    assert.equal(p.url(), web.origin + "/#dashboard");await t.clean("suporte");
    assert.ok(await ratioOf(bar.locator("span").first()) >= 4.5 && await ratioOf(bar.getByRole("button")) >= 4.5, "a faixa é legível");
    // Looking, nothing is changed: the API refuses and the page does not pretend.
    const refused = await p.evaluate(async () => {const s = await (await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}})).json();const id = "00000000-0000-4000-8000-000000000001";
      const r = await fetch("/api/v2/conversations/" + id + "/favorite", {method:"PUT", headers:{"Content-Type":"application/json", "X-V2-Support":"1", "X-V2-Context":s.user.id + "/" + s.workspace.id, "Idempotency-Key":"k1"}, body:JSON.stringify({favorite:true})});
      return [r.status, (await r.json()).error.code];});
    assert.deepEqual(refused, [403, "support_read_only"]);
    // The customers' own login is not touched: with no flag, the same request has no session.
    assert.equal(await p.evaluate(async () => (await fetch("/api/v2/session")).status), 401, "o suporte não é o login de ninguém");
    await bar.getByRole("button", {name:"Sair do suporte"}).click();await p.waitForURL(web.origin + "/dashboard#contas/" + aurora.id);await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    assert.equal(await p.evaluate(async () => (await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}})).status), 401, "encerrado, o bilhete não vale");
    // Operating asks for the reason; a short one is not accepted, and the bar says it.
    await enterButton(p).click();await p.getByRole("dialog").getByRole("radio", {name:"Pode editar"}).check();
    assert.equal(await p.getByRole("dialog").getByLabel("Motivo").inputValue(), "Cliente pediu ajuda no portal", "o motivo da entrada anterior vem lembrado");
    await p.getByRole("dialog").getByLabel("Motivo").fill("");assert.equal(await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).isDisabled(), true, "sem motivo não entra");
    await p.getByRole("dialog").getByLabel("Motivo").fill("rápido, cliente pediu ajuda");await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).click();
    const operating = p.getByRole("region", {name:"Modo suporte"});await operating.waitFor();assert.match(await operating.innerText(), /Gestão completa\./);assert.match(await operating.innerText(), /O suporte termina em [34] min\./);
    assert.deepEqual(await p.evaluate(async () => {const s = await (await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}})).json();
      const r = await fetch("/api/v2/conversations/00000000-0000-4000-8000-000000000001/favorite", {method:"PUT", headers:{"Content-Type":"application/json", "X-V2-Support":"1", "X-V2-Context":s.user.id + "/" + s.workspace.id, "Idempotency-Key":"k2"}, body:JSON.stringify({favorite:true})});
      return [r.status === 403];}), [false], "operando, o suporte pode mudar");
    // The tab holds the ticket only while the team's session lives: signing out of the team ends it.
    await p.evaluate(() => fetch("/api/admin/session", {method:"DELETE", headers:{Accept:"application/json"}}));
    await p.reload();await p.getByText("A sessão de suporte terminou.").first().waitFor();assert.equal(await p.getByText("Entrar no Sales Analyzer").count(), 0, "nunca a entrada dos clientes");
    await t.close();}
  // The bar in the dark: the same words, as readable.
  {const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    await p.addInitScript(() => localStorage.setItem("sales-v2-integrated-theme", "dark"));
    await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins.owner.email);await p.locator("#staff-password").fill(staffLogins.owner.password);await p.getByRole("button", {name:"Entrar"}).click();await pass(p, web, staffLogins.owner.email);
    await p.goto(web.origin + "/dashboard#contas/" + company(web, "Aurora Casa").id);await enterButton(p).click();await p.getByRole("dialog").getByLabel("Motivo").fill("Cliente pediu ajuda no portal");await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).click();
    const bar = p.getByRole("region", {name:"Modo suporte"});await bar.waitFor();assert.ok(await ratioOf(bar.locator("span").first()) >= 4.5 && await ratioOf(bar.getByRole("button")) >= 4.5, "a faixa é legível no escuro");await ctx.close();}
  // As a seller the look is only a look, and the manager reads what the support did.
  {const t = await page(web), {p} = t, aurora = company(web, "Aurora Casa");await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + aurora.id);
    await enterButton(p).click();await p.getByRole("dialog").getByRole("combobox", {name:"Entrar como"}).click();await p.getByRole("option", {name:/Luísa Lopes/}).click();
    assert.equal(await p.getByRole("dialog").getByRole("radio", {name:"Pode editar"}).isDisabled(), false);await p.getByRole("dialog").getByRole("radio", {name:"Só olhar"}).check();
    await p.getByRole("dialog").getByLabel("Motivo").fill("Ver o que a vendedora vê");await p.getByRole("dialog").getByRole("button", {name:"Entrar"}).click();assert.match(await p.getByRole("region", {name:"Modo suporte"}).innerText(), /vendo como Luísa Lopes\. Só olhando\./);await t.close();}

  // The invoiced flow seen by the customer: the button becomes a request, once, and the account comes back by itself when it is released.
  {const t = await page(web), {p, ctx} = t, brisa = web.open("pay-venceu", {company:"Brisa Pagamentos"});
    await ctx.addCookies([{name:"sa2_session", value:brisa.token, domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
    await p.goto(web.origin + "/#dashboard");const pay = p.getByRole("dialog");await pay.getByRole("button", {name:"Pedir liberação"}).waitFor();
    assert.equal(await pay.getByText("Quantos acessos a empresa precisa?").count(), 1);
    const asked = await pay.getByRole("spinbutton").inputValue();
    await pay.getByRole("button", {name:"Pedir liberação"}).click();await pay.getByText(new RegExp("Pedido enviado em \\d\\d/\\d\\d, para " + asked + " acessos?\\.")).waitFor();
    assert.equal(await pay.getByRole("button", {name:"Pedir liberação"}).count(), 0, "não duplica");
    await p.reload();await p.getByRole("dialog").getByText(/Pedido enviado em/).waitFor();
    assert.equal([...web.adm.companies.values()].filter(x => x.name === "Brisa Pagamentos" && x.request?.state === "open").length, 1);
    // The team releases it; the customer's screen asks again and enters without reloading.
    const td = await page(web);await signIn(td, web, "owner");
    const waiting = td.p.getByRole("region", {name:"O que resolver"}), asking = td.p.getByRole("list", {name:"Fila"}).getByRole("button").filter({hasText:"Brisa Pagamentos"});await asking.click();await waiting.getByRole("heading", {name:"Brisa Pagamentos", level:2}).waitFor();
    await waiting.getByRole("button", {name:"Liberar"}).click();await td.p.getByRole("dialog").getByLabel("Motivo").first().fill("Pagamento conferido");await td.p.getByRole("dialog").getByRole("button", {name:/^(Renovar|Liberar)$/}).click();await td.p.getByRole("dialog").waitFor({state:"detached"});
    await waiting.getByRole("button", {name:"Liberar"}).waitFor({state:"detached"});
    // The screen asks again now and then; here it is made to ask now. The account is no longer blocked and the page is the one it was on.
    await p.evaluate(() => window.dispatchEvent(new Event("sa2-account-changed")));await p.getByRole("dialog").waitFor({state:"detached"});await p.getByRole("heading", {name:"Visão geral"}).waitFor();
    await td.close();await t.close();}

  // The team: the owner adds a person and sees the code once; nobody changes themself; the audit tells what was done.
  {const t = await page(web), {p} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#ajustes/equipe");
    await p.getByRole("heading", {name:"Equipe interna", level:1}).waitFor();assert.deepEqual((await p.getByRole("list", {name:"Equipe"}).getByRole("listitem").allInnerTexts()).map(x => x.match(/^[^·\n\t]+/)[0].trim()).sort(), ["Helena Prado", "Nina Alves", "Rui Matos", "Vera Lima"]);
    const self = p.getByRole("listitem").filter({hasText:"você"});assert.equal(await self.getByRole("button").count(), 0, "ninguém mexe em si");
    const person = name => p.getByRole("list", {name:"Equipe"}).getByRole("listitem").filter({hasText:name});
    await p.getByRole("button", {name:"Adicionar pessoa"}).click();await p.getByRole("dialog").getByLabel("Nome").fill("Otávio Reis");await p.getByRole("dialog").getByLabel("E-mail").fill("otavio@equipe.test");await p.getByRole("dialog").getByRole("button", {name:"Criar acesso"}).click();
    const shown = p.getByRole("dialog");await shown.getByText("Copie agora.").waitFor();assert.match(await shown.innerText(), /Ele vale 24 horas e não aparece de novo\./);
    const code = await shown.getByLabel("Código").innerText();assert.match(code, /^[a-f0-9]{48}$/);await shown.getByRole("button", {name:"Pronto"}).click();
    await p.getByText("Aguardando o código").first().waitFor();assert.equal((await p.locator("body").innerText()).includes(code), false, "o código não aparece de novo");
    await person("Otávio Reis").getByRole("button", {name:"Mudar papel"}).click();await p.getByRole("dialog").getByRole("combobox").click();await p.getByRole("option", {name:"Vendedor interno"}).click();await p.getByRole("dialog").getByRole("button", {name:"Salvar"}).click();
    await person("Otávio Reis").getByText("Vendedor interno").waitFor();
    await person("Otávio Reis").getByRole("button", {name:/^Mais ações de/}).click();await p.getByRole("menuitem", {name:"Tirar"}).click();await p.getByRole("dialog").getByRole("button", {name:"Tirar da equipe"}).click();
    await person("Otávio Reis").getByText("Sem acesso").waitFor();await person("Otávio Reis").getByRole("button", {name:/^Mais ações de/}).click();await p.getByRole("menuitem", {name:"Devolver"}).waitFor();await p.keyboard.press("Escape");await p.getByRole("menu").waitFor({state:"detached"});
    // The audit of everything, for the owner.
    await p.getByRole("navigation", {name:"Seções de Ajustes"}).getByRole("link", {name:"Auditoria"}).click();await p.getByRole("list", {name:"Auditoria"}).waitFor();
    const audit = await p.getByRole("list", {name:"Auditoria"}).innerText();assert.match(audit, /Helena Prado criou uma pessoa da equipe/);assert.match(audit, /Helena Prado mudou uma pessoa da equipe/);
    // Pause the readings of every trial: with a reason, and it says so.
    await p.getByRole("navigation", {name:"Seções de Ajustes"}).getByRole("link", {name:"Leituras dos testes"}).click();await p.getByText("Rodando").waitFor();
    await p.getByRole("button", {name:"Pausar as leituras de todos os testes"}).click();assert.equal(await p.getByRole("dialog").getByRole("button", {name:"Pausar"}).isDisabled(), true);
    await p.getByRole("dialog").getByLabel("Motivo").fill("Fila do provedor cheia");await p.getByRole("dialog").getByRole("button", {name:"Pausar"}).click();await p.getByText("Pausadas").waitFor();
    await p.getByRole("button", {name:"Retomar as leituras de todos os testes"}).waitFor();await t.close();}

  // The key: it is a header the server adds. The browser never sends it, never receives it, and never has it in a page or in storage.
  {const t = await page(web), {p, ctx} = t;await signIn(t, web, "owner");await p.goto(web.origin + "/dashboard#contas/" + company(web, "Aurora Casa").id);await p.getByRole("heading", {name:"Aurora Casa", level:1}).waitFor();
    assert.equal(t.seen.some(x => "x-admin-key" in x.headers || x.url.includes(adminKey) || x.body.includes(adminKey)), false, "a chave não sai do navegador");
    const html = await (await ctx.request.get(web.origin + "/dashboard")).text();assert.equal(html.includes(adminKey), false);
    const stored = await p.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));assert.equal(stored.includes(adminKey), false);
    const cookies = await ctx.cookies();assert.ok(cookies.find(x => x.name === "sa2_staff" && x.httpOnly && x.path === "/api/admin"), "o login da equipe é um cookie só dele");
    assert.equal(await p.evaluate(async () => (await fetch("/api/admin/session")).status), 200);
    const direct = await ctx.request.get(web.origin + "/api/admin/companies", {headers:{"x-admin-key":"qualquer"}});assert.equal(direct.status(), 200, "o cabeçalho do navegador é ignorado: vale o do servidor");
    // Other doors: not routes of the contract.
    for (const [method, path] of [["GET", "/api/admin/nada"], ["POST", "/api/admin/team/not-an-id/code"], ["GET", "/api/admin/companies?x=1"]]) assert.ok([400, 404].includes((await ctx.request.fetch(web.origin + path, {method, headers:{Origin:web.origin}})).status()), method + " " + path);
    await t.close();}
  // 390, a tablet and 1024: the pages do not break, and one column shows at a time on the phone.
  for (const width of [390, 768, 1024]) {const t = await page(web, {width}), {p} = t;await signIn(t, web, "owner");await t.clean("visão geral " + width);
    await p.goto(web.origin + "/dashboard#contas?vista=todas");await rows(p).first().waitFor();await t.clean("lista " + width);
    await rows(p).getByRole("link", {name:/^Brisa Decor/}).click();await p.getByRole("heading", {name:"Brisa Decor", level:1}).waitFor();
    for (const tab of ["Pessoas", "WhatsApps", "Plano", "Resultados", "Atendimento", "Histórico", "Conversas", "Resumo"]) {await p.getByRole("tab", {name:new RegExp("^" + tab)}).click();await p.waitForTimeout(350);await t.clean("conta, " + tab + " " + width);}
    for (const hash of ["contas/pessoas", "usuarios", "zoe", "zoe/motor", "zoe/motor/logs", "resultados", "contas/carteiras", "ajustes/equipe"]) {await p.goto(web.origin + "/dashboard#" + hash);await p.getByRole("heading", {level:1}).first().waitFor();await p.waitForTimeout(400);await t.clean(hash + " " + width);}
    if (width === 390) {await p.getByRole("navigation", {name:"Navegação principal"}).getByRole("link", {name:"Clientes"}).click();await p.getByRole("navigation", {name:"Páginas de Clientes"}).getByRole("link", {name:"Uso"}).click();await p.getByRole("heading", {name:"Uso", level:1}).waitFor();}
    await t.close();}

  // The key off: the door does not exist, nothing of the team is asked, and the customer sees what he always saw.
  {const off = await startOnboarding(bundle, {host:"onboarding-sem.localhost"});
    try {
      const t = await page(off), {p, ctx} = t, calls = [];p.on("request", request => {const path = new URL(request.url()).pathname;if (path.startsWith("/api/")) calls.push(request.method() + " " + path);});
      assert.equal((await ctx.request.get(off.origin + "/dashboard")).status(), 404, "sem a chave, /dashboard não existe");
      assert.equal((await ctx.request.get(off.origin + "/api/admin/session")).status(), 404);
      await ctx.addCookies([{name:"sa2_session", value:off.open("pay-venceu").token, domain:"onboarding-sem.localhost", path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
      await p.goto(off.origin + "/#dashboard");const pay = p.getByRole("dialog");await pay.getByRole("button", {name:"Regularizar"}).waitFor();
      assert.equal(await pay.getByRole("button", {name:"Pedir liberação"}).count(), 0, "sem o campo da API, o botão é o de sempre");
      assert.equal(calls.some(call => /admin|payment-request|support-history/.test(call)), false, "nada da ADM é pedido: " + calls.join(" "));
      assert.equal(await p.evaluate(() => sessionStorage.getItem("sa2-support")), null);
      await t.close();
    } finally {await off.close();}}
  const wrong = contract.report();
  for (const line of wrong) console.log("CONTRATO  " + line);
  assert.deepEqual(wrong, [], "a prévia diverge do contrato do pacote da ADM");
  console.log(contract.seen.size + " respostas conferidas no contrato da ADM");
  console.log("v2-staff OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, 900));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 10000))]);
  process.exit();
}
