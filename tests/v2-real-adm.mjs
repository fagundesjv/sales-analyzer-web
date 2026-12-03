// A Central ADM construída, contra a API real do ambiente integrado desta máquina, com o dono FICTÍCIO que o backend ativou.
//   ./real.sh tests/v2-real-adm.mjs BUNDLE      (real.sh põe SA_INTEGRADO_DIR, bff.env e o contrato; a chave da ADM vem de admin.env, lida pelo node)
// O e-mail e a senha ficam em central-adm-dono.json, 0600, fora do repositório: este arquivo só os lê e os digita no formulário local; nada é impresso nem copiado.
// O segundo fator é cadastrado na primeira vez (segredo e códigos de reserva num arquivo 0600 ao lado, fora do repositório) e nas outras vezes entra com um código novo.
// Só leitura, com duas escritas que se desfazem: a estrela de uma conversa e os valores da proposta.
import assert from "node:assert/strict";
import {chmod, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startFixtureWeb} from "./fixtures/web-bff.mjs";
import {totp} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const dir = process.env.SA_INTEGRADO_DIR, bundle = resolve(process.argv[2] ?? ".artifacts/previa");
if (!dir || !process.env.SA_API_URL || !process.env.SA_SERVICE_KEY) {console.error("Rode por ./real.sh: faltam SA_INTEGRADO_DIR, SA_API_URL ou SA_SERVICE_KEY. Nada rodou.");process.exit(2);}
if (!process.env.SA_ADMIN_KEY) {console.error("Falta SA_ADMIN_KEY (admin.env da pasta de estado, com --env-file). Nada rodou.");process.exit(2);}
const owner = JSON.parse(await readFile(dir + "/central-adm-dono.json", "utf8")), factorFile = dir + "/central-adm-fator.json";
const factor = await readFile(factorFile, "utf8").then(JSON.parse, () => null);
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-integrado.json"));
const seen = [];
recordApi(() => {}, call => {contract.look(call);if (call.path.startsWith("/v1/admin/")) seen.push(call.method + " " + call.path.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "{id}") + " " + call.status);});
const web = await startFixtureWeb(bundle, 0, null, {reviewHost:"real-adm.localhost", upstream:{origin:process.env.SA_API_URL, serviceKey:process.env.SA_SERVICE_KEY, adminKey:process.env.SA_ADMIN_KEY}});
const browser = await chromium.launch({channel:"chrome"}), results = [], note = (ok, name, detail = "") => {results.push({ok, name, detail});console.log((ok ? "OK        " : "FALHOU    ") + name + (detail ? "  " + detail : ""));};
const ctx = await browser.newContext({viewport:{width:1440, height:1100}, locale:"pt-BR", timezoneId:"America/Sao_Paulo", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
p.setDefaultTimeout(30000);p.on("pageerror", error => errors.push(error.message));
const bad = [];p.on("response", response => {const url = new URL(response.url());if (url.pathname.startsWith("/api/admin/") && response.status() >= 400 && !/\/preview\/desk$/.test(url.pathname) && !/\/auth\/session$|\/factor$|\/factor\/secret$|\/admin\/session$/.test(url.pathname) && !(response.status() === 409 && /proposal-terms$/.test(url.pathname))) bad.push(response.status() + " " + url.pathname.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "{id}"));});
const api = (path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {const r = await fetch("/api/admin/" + path, {method, headers:body ? {"Content-Type":"application/json"} : {}, body:body ? JSON.stringify(body) : undefined});return {status:r.status, data:r.status === 204 ? null : await r.json().catch(() => null)};}, [path, method, body]);
const step = async (name, run) => {try {const detail = await run();note(true, name, detail ?? "");} catch (error) {note(false, name, String(error.message).split("\n")[0].slice(0, 160));await p.screenshot({path:"logs/real/adm-" + name.replace(/\W+/g, "-") + ".png"}).catch(() => {});}};
const settleRows = async (table, count) => {for (let i = 0; i < 80; i++) {if ((await table.locator("tbody tr").count()) === count) return;await p.waitForTimeout(250);}throw new Error("a lista não chegou a " + count + " linhas");};
const settle = async check => {for (let i = 0; i < 80; i++) {if (await check()) return;await p.waitForTimeout(250);}throw new Error("a página não chegou lá");};

try {
  await step("entrar: e-mail e senha", async () => {
    await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(owner.email);await p.locator("#staff-password").fill(owner.password);await p.getByRole("button", {name:"Entrar"}).click();
    await p.getByRole("heading", {name:"Cadastre o segundo fator"}).or(p.locator("#factor-code")).first().waitFor();
  });
  await step("segundo fator", async () => {
    if (await p.getByRole("heading", {name:"Cadastre o segundo fator"}).count()) {
      const secret = (await p.getByLabel("Chave").innerText()).replace(/\s+/g, "");assert.match(secret, /^[A-Z2-7]{32}$/);
      await p.locator("#factor-code").fill(totp(secret));await p.getByRole("button", {name:"Confirmar"}).click();await p.getByText("Guarde agora.").waitFor();
      const reserve = await p.getByRole("list", {name:"Códigos de reserva"}).getByRole("listitem").allInnerTexts();assert.equal(reserve.length, 10);
      await writeFile(factorFile, JSON.stringify({secret, reserve:reserve.map(x => x.trim()), lastStep:Math.floor(Date.now() / 30000)}), {mode:0o600});await chmod(factorFile, 0o600);
      await p.getByRole("checkbox").check();await p.getByRole("button", {name:"Continuar"}).click();
      return "cadastrado agora; segredo e reservas num arquivo 0600 fora do repositório";
    }
    assert.ok(factor?.secret, "o segundo fator já existe e o segredo não está no arquivo local");
    let at = Math.max(Math.floor(Date.now() / 30000), (factor.lastStep ?? 0) + 1);while (at > Math.floor(Date.now() / 30000) + 1) await p.waitForTimeout(2000);
    await p.locator("#factor-code").fill(totp(factor.secret, 0, at));await p.getByRole("button", {name:"Entrar"}).click();await writeFile(factorFile, JSON.stringify({...factor, lastStep:at}), {mode:0o600});
    return "com um código novo do mesmo segredo";
  });
  await step("sessão aberta", async () => {await p.getByRole("heading", {name:"Visão geral", level:1}).waitFor();const session = await api("session");assert.equal(session.status, 200);assert.equal(session.data.secondFactor.state, "verified");return "papel " + session.data.staff.role;});

  const pages = [
    ["visão geral", "geral", {name:"Visão geral", level:1}, "Saúde agora"], ["mesa de contas", "contas", null, null], ["resultados", "contas/resultados", null, null], ["carteiras", "contas/carteiras", null, null], ["cadastro", "contas/cadastro", null, null],
    ["usuários: panorama", "usuarios", {name:"Usuários", level:1}, "Funil de ativação"], ["usuários: empresas", "usuarios/empresas", {name:"Usuários", level:1}, "Do risco ao ganho"], ["usuários: lista", "usuarios/lista", {name:"Usuários", level:1}, "Usuários dos clientes"],
    ["usuários: uso e foco", "usuarios/uso", {name:"Usuários", level:1}, "Uso por pessoa"], ["usuários: acessos", "usuarios/acessos", {name:"Usuários", level:1}, "Online agora"],
    ["zoe", "zoe", {name:"Zoe", level:1}, "Clientes da Zoe"], ["processamentos", "zoe/processamentos", {name:"Processamentos", level:1}, "Processamentos"], ["erros e alertas", "erros", {name:"Erros e alertas", level:1}, "Erros e alertas"],
    ["propostas", "propostas", {name:"Propostas", level:1}, "Gerador de propostas"], ["playbook", "playbook", {name:"Playbook", level:1}, null], ["auditoria", "ajustes/auditoria", {name:"Auditoria", level:1}, null],
  ];
  for (const [name, hash, heading, region] of pages) await step("tela: " + name, async () => {
    const before = errors.length;await p.goto(web.origin + "/dashboard#" + hash);
    if (heading) await p.getByRole("heading", heading).waitFor();else await p.getByRole("navigation", {name:/^(Clientes|Contas)$/}).or(p.getByRole("region", {name:/Resultados|Carteiras|Cadastro|Contas|Atenção em/})).first().waitFor();
    if (region) await p.getByRole("region", {name:region}).first().waitFor();
    await p.waitForTimeout(1200);assert.equal(await p.getByRole("alert").filter({hasText:/Não foi possível|indisponível|erro/i}).count(), 0, "a tela mostra um erro");assert.equal(errors.length, before, "erro de página");
  });

  // The people and the companies the real API holds, read through the screens' own routes.
  let companyId = null, conversation = null;
  await step("dados reais: empresas, pessoas e execuções", async () => {
    const users = await api("users?days=30"), companies = await api("companies"), runs = await api("runs?days=30&limit=5"), zoe = await api("zoe"), overview = await api("overview?days=30"), usage = await api("usage?days=30"), usageCompanies = await api("usage/companies?days=30"), presence = await api("presence");
    for (const r of [users, companies, runs, zoe, overview, usage, usageCompanies, presence]) assert.equal(r.status, 200);
    const measured = usage.data.summary.usageMs !== null;
    companyId = companies.data.items[0]?.id ?? null;
    return companies.data.items.length + " empresas, " + users.data.insights.total + " pessoas, " + runs.data.total + " execuções, Zoe ligada em " + zoe.data.totals.on + "; uso " + (measured ? "medido (" + usage.data.summary.users + " pessoas, " + presence.data.online.length + " online agora)" : "ainda sem sinal");
  });
  await step("mesa: conversas lidas por dentro, com o registro de quem viu", async () => {
    const desk = await api("desk?scope=equipe&limit=50");assert.equal(desk.status, 200);
    for (const row of desk.data.items) {
      const list = await api("companies/" + row.account.id + "/conversations?filter=todas&limit=10");assert.equal(list.status, 200);
      if (list.data.total > 0) {conversation = {company:row.account.id, name:row.account.name, id:list.data.items[0].id};break;}
    }
    if (!conversation) return "nenhuma empresa com conversa lida ainda: nada a abrir";
    await p.goto(web.origin + "/dashboard#contas/" + conversation.company);await p.getByRole("region", {name:"Mensagens da conversa"}).waitFor();await p.getByText("Você está vendo sem entrar. Fica registrado quem viu.").waitFor();
    assert.equal(await p.getByLabel("Motivo").count(), 0);
    const reads = await api("audit?companyId=" + conversation.company + "&reads=true");assert.equal(reads.status, 200);assert.ok(reads.data.items.length > 0 && reads.data.items.every(x => x.action === "desk_read"));
    return conversation.name + ": " + reads.data.items.length + " registros de quem viu";
  });
  await step("mesa: estrela da equipe, ligada e desligada", async () => {
    if (!conversation) return "sem conversa: não rodou";
    const on = await api("desk/conversations/" + conversation.id + "/favorite", "PUT"), after = await api("companies/" + conversation.company + "/conversations?favorites=true");assert.equal(on.status, 204);assert.ok(after.data.items.some(x => x.id === conversation.id));
    const off = await api("desk/conversations/" + conversation.id + "/favorite", "DELETE");assert.equal(off.status, 204);return "ida e volta";
  });
  await step("propostas: valores da equipe, guardar e desfazer", async () => {
    const first = await api("proposal-terms");assert.equal(first.status, 200);
    const set = await api("proposal-terms", "PUT", {adesaoCents:123450, mensalidadeCents:9900, mesesMensalidade:12, metaAdesaoCents:null, metaMensalidadeCents:null, version:first.data.version});assert.equal(set.status, 200);assert.equal(set.data.version, first.data.version + 1);
    const stale = await api("proposal-terms", "PUT", {adesaoCents:1, mensalidadeCents:null, mesesMensalidade:null, metaAdesaoCents:null, metaMensalidadeCents:null, version:first.data.version});assert.equal(stale.status, 409);assert.equal(stale.data.error.code, "stale_proposal_terms");
    const back = await api("proposal-terms", "PUT", {adesaoCents:first.data.adesaoCents, mensalidadeCents:first.data.mensalidadeCents, mesesMensalidade:first.data.mesesMensalidade, metaAdesaoCents:first.data.metaAdesaoCents, metaMensalidadeCents:first.data.metaMensalidadeCents, version:set.data.version});assert.equal(back.status, 200);
    const audit = await api("audit");assert.ok(audit.data.items.some(x => x.action === "proposal_terms") && !JSON.stringify(audit.data.items).includes("123450"), "a auditoria diz a versão e nunca os valores");
    await p.goto(web.origin + "/dashboard#propostas");await p.getByRole("region", {name:"Gerador de propostas"}).waitFor();
    return "versão " + first.data.version + " → " + back.data.version + ", 409 na versão velha";
  });
  await step("processamentos: abrir uma execução e ler o registro", async () => {
    await p.goto(web.origin + "/dashboard#zoe/processamentos");const list = p.getByRole("region", {name:"Processamentos"}).getByRole("table");await list.waitFor();
    const runs = await api("runs?days=30&limit=20");assert.equal(runs.status, 200);await settleRows(list, runs.data.items.length);
    const run = runs.data.items[0], detail = await api("runs/" + run.id);assert.equal(detail.status, 200);
    await p.getByRole("button", {name:"Abrir o processamento de " + run.company + ", " + run.line}).first().click();const dialog = p.getByRole("dialog", {name:"Processamento de " + run.company});await dialog.waitFor();
    assert.equal((await dialog.getByRole("region", {name:"Registro do processamento"}).locator("pre").innerText()).trim(), detail.data.log.trim());await p.keyboard.press("Escape");
    return runs.data.total + " execuções, a primeira " + run.status;
  });
  await step("erros e alertas: só o que precisa de uma pessoa", async () => {
    const attention = await api("runs?status=attention&days=30&limit=20");assert.equal(attention.status, 200);await p.goto(web.origin + "/dashboard#erros");const list = p.getByRole("region", {name:"Erros e alertas"}).getByRole("table").or(p.getByText("Nada precisa de atenção")).first();await list.waitFor();
    if (attention.data.total) {await settleRows(p.getByRole("region", {name:"Erros e alertas"}).getByRole("table"), attention.data.items.length);for (const text of await p.getByRole("region", {name:"Erros e alertas"}).getByRole("table").locator("tbody tr").allInnerTexts()) assert.match(text, /Parada|Com falha/);}
    return attention.data.total + " precisam de atenção";
  });
  await step("clientes da Zoe: cada linha é a da API, e o corte por atenção", async () => {
    await p.goto(web.origin + "/dashboard#zoe");const region = p.getByRole("region", {name:"Clientes da Zoe"});await region.getByRole("table").waitFor();const zoe = await api("zoe");assert.equal(zoe.status, 200);await settleRows(region.getByRole("table"), zoe.data.items.length);
    const names = await region.getByRole("table").locator("tbody th a").allInnerTexts();assert.deepEqual(names, zoe.data.items.map(x => x.name));
    return zoe.data.totals.companies + " empresas, " + zoe.data.totals.attention + " pedem atenção, Zoe ligada em " + zoe.data.totals.on;
  });
  await step("sem erro de rede das rotas da ADM", async () => {assert.deepEqual(bad, [], "respostas de erro: " + bad.join(", "));return seen.length + " respostas da ADM";});
} finally {
  await ctx.close();await browser.close();await web.close();
}
const wrong = contract.report();
console.log(wrong.length ? "CONTRATO: " + wrong.length + " divergências\n" + wrong.join("\n") : "Contrato: " + contract.seen.size + " respostas conferidas, 0 divergências");
const failed = results.filter(x => !x.ok).length;
console.log("Central ADM com a API real: " + results.filter(x => x.ok).length + " OK, " + failed + " falharam");
process.exit(failed || wrong.length ? 1 : 0);
