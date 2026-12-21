// What each role of the team sees in the Central, in the compiled package: the owner sees everything, the ADM everything but the Zoe inside and the costs, the seller only their own accounts, sales and
// invoices; and "Ver como", with which the owner looks at the Central as each of them. The addresses of what is closed say so, and no answer of the page reaches someone else's account.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"}), web = await startOnboarding(bundle, {host, admin:true, examples:false});
async function enter(role, {width = 1440, height = 1000} = {}) {
  const ctx = await browser.newContext({viewport:{width, height}, locale:"pt-BR", timezoneId:"UTC", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [], seen = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));p.on("request", request => seen.push(request.method() + " " + decodeURIComponent(request.url())));
  await ctx.addCookies([{name:"sa2_staff", value:web.adm.enter(role), domain:host, path:"/api/admin", httpOnly:true, sameSite:"Strict"}]);
  await p.goto(web.origin + "/dashboard#geral");await p.getByRole("heading", {level:1}).first().waitFor();
  return {p, ctx, seen, async clean(name) {assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " ultrapassa " + width);}, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
const settle = async (p, check, what) => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error("a página não chegou lá: " + what);};
const go = (p, hash) => p.goto(web.origin + "/dashboard#" + hash);
const menu = async p => (await p.getByRole("navigation", {name:"Menu da Central ADM"}).getByRole("link").allInnerTexts()).map(x => x.replace(/\s+/g, " ").replace(/ \d+$/, "").trim()).filter(Boolean);
const refused = async (p, hash) => {await go(p, hash);await p.getByRole("heading", {name:"Sem permissão", level:1}).waitFor();};
const company = name => [...web.adm.companies.values()].find(x => x.name === name), accounts = p => p.getByRole("list", {name:"Clientes", exact:true}).getByRole("listitem");
const rui = web.adm.staff.find(x => x.role === "account_manager"), mine = [...web.adm.companies.values()].filter(x => x.manager?.id === rui.id).map(x => x.name), theirs = [...web.adm.companies.values()].filter(x => x.manager?.id !== rui.id);
assert.ok(mine.length && theirs.length, "o exemplo precisa de conta dentro e fora da carteira");
const secrets = ["zoe", "zoe/motor", "zoe/motor/logs", "zoe/motor/volume", "financeiro"];
const invoice = (companyId, label) => ({companyId, kind:"monthly", label, referenceMonth:new Date().toLocaleDateString("sv-SE", {timeZone:"America/Sao_Paulo"}).slice(0, 7), investmentCents:40000, reference:"Teste", invoiceUrl:"", fromDay:new Date().toISOString().slice(0, 8) + "01", toDay:null});

try {
  // The ADM: every page of the business, the invoices made by them, and none of the Zoe inside nor of the costs, in the menu, in the search or by the address.
  {const t = await enter("admin"), {p} = t;await p.getByRole("region", {name:"O que resolver"}).waitFor();const shown = await menu(p);
    for (const page of ["Hoje", "Lista de clientes", "Resultados", "Uso", "CRM", "Cobranças"]) assert.ok(shown.includes(page), page + " em " + shown);for (const page of ["Motor", "Logs", "Custos e caixa", "Zoe"]) assert.ok(!shown.includes(page), page + " em " + shown);
    assert.equal(await p.getByText("Ver como", {exact:true}).count(), 0, "só o dono troca de papel");
    for (const hash of secrets) await refused(p, hash);assert.equal(t.seen.some(x => /\/api\/admin\/(?:motor|runs|zoe|engine|finance(?!\/targets))/.test(x)), false, "nada do motor nem dos custos é pedido");
    await go(p, "resultados/cobrancas");await p.getByRole("heading", {level:1}).first().waitFor();assert.equal(await p.getByRole("heading", {name:"Sem permissão", level:1}).count(), 0);
    await go(p, "faturas");await p.getByRole("button", {name:"Nova cobrança"}).waitFor();await go(p, "contas");await accounts(p).first().waitFor();assert.equal(await accounts(p).count(), web.adm.companies.size, "todos os clientes");
    // The team: an ADM changes sellers and who only looks; the owner and the other ADMs are not theirs to touch, nor roles they may give.
    await go(p, "ajustes/equipe");const line = name => p.getByRole("listitem").filter({hasText:name}).last();await line("Rui Matos").getByRole("button", {name:"Mudar papel"}).waitFor();assert.equal(await line("Helena Prado").getByRole("button", {name:"Mudar papel"}).count(), 0);
    await line("Rui Matos").getByRole("button", {name:"Mudar papel"}).click();await p.getByRole("dialog").getByRole("combobox").first().click();await p.getByRole("option").first().waitFor();assert.deepEqual((await p.getByRole("option").allTextContents()).map(x => x.trim()), ["Vendedor interno", "Só ver"]);await t.close();}

  // The seller: their accounts, their negotiations and the invoices of their accounts. Someone else's account is closed by the address too.
  for (const target of mine.slice(0, 1).map(company).concat(theirs[0])) {const t = await enter("owner");const made = await t.p.evaluate(async body => {const r = await fetch("/api/admin/finance/targets", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});return r.status;}, invoice(target.id, "Mensalidade " + target.name));assert.equal(made, 201);await t.close();}
  const sellerSees = async (t, name) => {const {p} = t;await p.getByRole("region", {name:"O que resolver"}).waitFor();const shown = await menu(p);
    for (const page of ["Hoje", "Lista de clientes", "CRM", "Cobranças"]) assert.ok(shown.includes(page), name + ": " + page + " em " + shown);for (const page of ["Resultados", "Uso", "Custos e caixa", "Motor", "Logs"]) assert.ok(!shown.includes(page), name + ": " + page + " em " + shown);
    const queue = await p.getByRole("region", {name:"O que resolver"}).innerText();for (const c of theirs) assert.ok(!queue.includes(c.name), name + ": " + c.name + " na fila");assert.equal(await p.getByText("Minhas", {exact:true}).count(), 0, "não há outra fila para escolher");
    for (const hash of [...secrets, "resultados", "usuarios", "usuarios/acessos", "contas/pessoas", "contas/carteiras"]) await refused(p, hash);
    await go(p, "contas");await accounts(p).first().waitFor();await settle(p, async () => (await accounts(p).count()) === mine.length, name + ": os clientes da carteira");const list = (await accounts(p).allInnerTexts()).join("\n");for (const x of mine) assert.ok(list.includes(x), x);
    assert.equal(await p.getByText("Operação", {exact:true}).count(), 0, "uma visão só");await go(p, "contas?vista=todas");await p.waitForTimeout(400);assert.equal(await accounts(p).count(), mine.length, "o endereço não abre a visão de todos");
    await go(p, "contas/" + theirs[0].id);await p.getByRole("heading", {name:"Sem permissão", level:1}).waitFor();assert.equal(await p.getByText(theirs[0].name).count(), 0);await go(p, "usuarios/" + theirs[0].crew[0].id);await p.getByRole("heading", {name:"Sem permissão", level:1}).waitFor();
    await go(p, "contas/" + company(mine[0]).id);await p.getByRole("heading", {name:mine[0], level:1}).waitFor();assert.equal(await p.getByRole("button", {name:/^(Responsável|Escolher responsável)/}).count(), 0, "responsável não é escolha do vendedor");await go(p, "usuarios/" + company(mine[0]).crew[0].id);await p.getByRole("heading", {name:company(mine[0]).crew[0].name, level:1}).waitFor();
    await go(p, "faturas");const bills = p.getByRole("table");await bills.waitFor();const rows = await bills.locator("tbody").innerText();assert.ok(rows.includes(mine[0]) && !rows.includes(theirs[0].name), name + ": " + rows);
    await go(p, "crm");await p.getByRole("heading", {name:"CRM", level:1}).waitFor();await settle(p, async () => t.seen.some(x => x.includes("/api/admin/crm?") && x.includes("responsibleId=" + rui.id)), name + ": o funil dele");assert.equal(await p.getByRole("combobox", {name:"Responsável", exact:true}).count(), 0);
    // The search: one of theirs is found, one of another wallet is not, nor its people.
    const find = async text => {await p.getByRole("button", {name:/^Buscar/}).first().click();const box = p.getByRole("dialog");await box.getByRole("searchbox").or(box.getByRole("textbox")).first().fill(text);await p.waitForTimeout(900);const out = (await box.innerText()).replace(/\s+/g, " ");await p.keyboard.press("Escape");await box.waitFor({state:"detached"});return out;};
    assert.ok((await find(mine[0])).includes(mine[0]));const other = await find(theirs[0].name);assert.ok(!other.includes(theirs[0].crew[0].name), name + ": " + other);};
  {const t = await enter("account_manager");await sellerSees(t, "vendedor");assert.equal(await t.p.getByText("Ver como", {exact:true}).count(), 0);await t.close();}

  // "Ver como": the owner sees what each one sees, in the same tab, always told so and one click from being the owner again. What they do is still theirs.
  {const t = await enter("owner"), {p} = t, pick = role => p.getByLabel("Ver como").first().getByText(role, {exact:true}).click(), strip = p.getByRole("status").filter({hasText:"Você está vendo como"});await p.getByRole("region", {name:"O que resolver"}).waitFor();const whole = await menu(p);
    for (const page of ["Motor", "Logs", "Custos e caixa"]) assert.ok(whole.includes(page), page);assert.equal(await strip.count(), 0);
    await go(p, "zoe/motor/volume");await p.getByRole("heading", {name:"Motor da Zoe", level:1}).waitFor();await pick("ADM");await strip.waitFor();await settle(p, async () => /#geral$/.test(p.url()), "a página fechada leva ao Hoje");assert.ok(!(await menu(p)).includes("Motor"));await refused(p, "financeiro");
    await go(p, "geral");await pick("Vendedor");await settle(p, async () => (await strip.innerText()).includes(rui.name), "o vendedor escolhido");await sellerSees(t, "dono vendo como vendedor");
    await p.reload();await strip.waitFor();assert.match(await strip.innerText(), /Vendedor/);await strip.getByRole("button", {name:"Voltar para Dono"}).click();await strip.waitFor({state:"detached"});assert.deepEqual((await menu(p)).filter(x => !/^\d+$/.test(x)), whole, "o menu volta inteiro");
    const other = await t.ctx.newPage();await pick("ADM");await strip.waitFor();await other.goto(web.origin + "/dashboard#zoe/motor/volume");await other.getByRole("heading", {name:"Motor da Zoe", level:1}).waitFor();assert.equal(await other.getByText("Você está vendo como").count(), 0, "outra aba abre como dono");await other.close();await t.close();}

  // 390 and a tablet: the choice is in the menu of the person, and the strip does not break the page.
  for (const width of [390, 768]) {const t = await enter("owner", {width, height:844}), {p} = t;await p.evaluate(() => sessionStorage.setItem("sa-central-view-as", JSON.stringify({role:"account_manager", person:null})));await p.reload();await p.getByText("Você está vendo como").waitFor();await settle(p, async () => (await p.getByRole("status").filter({hasText:"Você está vendo como"}).innerText()).includes(rui.name), "o vendedor");
    for (const hash of ["geral", "contas", "crm", "faturas"]) {await go(p, hash);await p.waitForTimeout(500);await t.clean(hash + " " + width);}await t.close();}
  console.log("OK papéis: dono, ADM, vendedor e ver como");
} finally {await browser.close();await web.close();}
