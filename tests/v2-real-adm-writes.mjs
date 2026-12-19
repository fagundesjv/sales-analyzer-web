// As ações da Central ADM que escrevem, contra a API real do ambiente integrado desta máquina, com o dono FICTÍCIO que o backend ativou.
//   ./real.sh tests/v2-real-adm-writes.mjs BUNDLE
// Pela tela, em duas empresas: uma NOVA, aberta aqui (cliente novo, convite, reenvio, cancelamento, liberar, renovar, desfazer, suspender, reativar) e uma que já existe com gestor e WhatsApp
// (entrar como cliente só olhando e operando, papel, linhas). Tudo é do ambiente local e de teste; o que muda volta ao que era quando dá (reativar, devolver à linha) e o resto fica registrado na auditoria.
// O e-mail, a senha e o segredo do segundo fator vêm de arquivos 0600 fora do repositório, lidos pelo node, e nunca são impressos.
import {typed} from "./fixtures/days.mjs";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {chmod, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startFixtureWeb} from "./fixtures/web-bff.mjs";
import {totp} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const dir = process.env.SA_INTEGRADO_DIR, bundle = resolve(process.argv[2] ?? ".artifacts/previa");
if (!dir || !process.env.SA_API_URL || !process.env.SA_SERVICE_KEY || !process.env.SA_ADMIN_KEY) {console.error("Rode por ./real.sh (SA_INTEGRADO_DIR, SA_API_URL, SA_SERVICE_KEY e SA_ADMIN_KEY). Nada rodou.");process.exit(2);}
const owner = JSON.parse(await readFile(dir + "/central-adm-dono.json", "utf8")), factorFile = dir + "/central-adm-fator.json", factor = JSON.parse(await readFile(factorFile, "utf8"));
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-integrado.json"));
recordApi(() => {}, call => contract.look(call));
const web = await startFixtureWeb(bundle, 0, null, {reviewHost:"real-adm.localhost", upstream:{origin:process.env.SA_API_URL, serviceKey:process.env.SA_SERVICE_KEY, adminKey:process.env.SA_ADMIN_KEY}});
const browser = await chromium.launch({channel:"chrome"}), results = [], note = (ok, name, detail = "") => {results.push({ok, name, detail});console.log((ok ? "OK        " : "FALHOU    ") + name + (detail ? "  " + detail : ""));};
const ctx = await browser.newContext({viewport:{width:1440, height:1100}, locale:"pt-BR", timezoneId:"America/Sao_Paulo", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
p.setDefaultTimeout(30000);p.on("pageerror", error => errors.push(error.message));
const api = (path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {const r = await fetch("/api/admin/" + path, {method, headers:body ? {"Content-Type":"application/json"} : {}, body:body ? JSON.stringify(body) : undefined});return {status:r.status, data:r.status === 204 ? null : await r.json().catch(() => null)};}, [path, method, body]);
const step = async (name, run) => {try {const detail = await run();note(true, name, detail ?? "");} catch (error) {note(false, name, String(error.message).split("\n")[0].slice(0, 200));await p.screenshot({path:"logs/real/adm-escreve-" + name.replace(/\W+/g, "-").slice(0, 60) + ".png"}).catch(() => {});}};
const act = async name => {const b = p.getByRole("button", {name, exact:true});if (await b.count()) return b.first().click();await p.getByRole("button", {name:/^Mais de /}).click();await p.getByRole("menuitem", {name}).click();};
const tag = randomBytes(3).toString("hex"), companyName = "Teste ADM " + tag, managerEmail = "gestor-" + tag + "@central-teste.example.test", sellerEmail = "vendedor-" + tag + "@central-teste.example.test";
let mine = null, existing = null;

try {
  await step("entrar com o dono fictício", async () => {
    await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(owner.email);await p.locator("#staff-password").fill(owner.password);await p.getByRole("button", {name:"Entrar"}).click();
    await p.locator("#factor-code").waitFor();let at = Math.max(Math.floor(Date.now() / 30000), (factor.lastStep ?? 0) + 1);while (at > Math.floor(Date.now() / 30000) + 1) await p.waitForTimeout(2000);
    await p.locator("#factor-code").fill(totp(factor.secret, 0, at));await p.getByRole("button", {name:"Entrar"}).click();await writeFile(factorFile, JSON.stringify({...factor, lastStep:at}), {mode:0o600});await chmod(factorFile, 0o600);
    await p.getByRole("region", {name:"O que resolver"}).waitFor();
  });

  // A new client: the company opened by the team, the first manager invited by e-mail.
  await step("cliente novo: abrir o cliente e convidar o primeiro gestor", async () => {
    await p.goto(web.origin + "/dashboard#contas");await p.getByRole("button", {name:"Novo cliente"}).click();
    await p.getByLabel("Nome da empresa").fill(companyName);await p.getByLabel("WhatsApp com DDD").fill("87 99999-0000");await p.getByLabel("E-mail de quem vai usar primeiro").fill(managerEmail);await p.getByRole("button", {name:"Criar cliente"}).click();
    await p.waitForURL(/#contas\/[0-9a-f-]{36}/);mine = p.url().match(/contas\/([0-9a-f-]{36})/)[1];
    const file = await api("companies/" + mine), invites = await api("companies/" + mine + "/invitations");assert.equal(file.status, 200);assert.equal(file.data.company.name, companyName);assert.equal(invites.data.items.length, 1);assert.equal(invites.data.items[0].email, managerEmail);
    return "situação " + file.data.company.situation;
  });
  await step("convidar um vendedor, reenviar e cancelar", async () => {
    await p.getByRole("tab", {name:/^Pessoas/}).click();await p.getByRole("button", {name:"Convidar", exact:true}).click();await p.getByRole("dialog").getByLabel("E-mail").fill(sellerEmail);await p.getByRole("dialog").getByRole("button", {name:"Enviar convite"}).click();
    await p.getByText("Convite enviado.").waitFor();let list = (await api("companies/" + mine + "/invitations")).data.items;assert.ok(list.some(x => x.email === sellerEmail && x.role === "seller"));
    const row = p.getByRole("list", {name:"Convites abertos"}).getByRole("listitem").filter({hasText:sellerEmail});await row.getByRole("button", {name:"Reenviar"}).click();await p.getByText("Convite reenviado a " + sellerEmail).waitFor();
    await row.getByRole("button", {name:"Cancelar"}).click();await p.getByText("Convite de " + sellerEmail + " cancelado.").waitFor();list = (await api("companies/" + mine + "/invitations")).data.items;assert.equal(list.some(x => x.email === sellerEmail), false);
  });
  await step("liberar um período", async () => {
    await p.getByRole("tab", {name:"Resumo"}).click();await act("Liberar");const dialog = p.getByRole("dialog");await dialog.getByLabel("Motivo").first().fill("Teste da ADM na API local");await dialog.getByRole("button", {name:"Liberar"}).click();
    await dialog.waitFor({state:"detached"});const file = await api("companies/" + mine);assert.equal(file.data.company.situation, "invoiced");assert.equal(file.data.payments.length, 1);return "faturada, " + file.data.company.access + " acessos";
  });
  await step("renovar com outro último dia", async () => {
    await act("Renovar");const dialog = p.getByRole("dialog"), later = new Date(Date.now() + 75 * 86400000).toISOString().slice(0, 10);await dialog.getByLabel("Último dia").fill(typed(later));await dialog.getByLabel("Motivo").first().fill("Renovação de teste");await dialog.getByRole("button", {name:"Renovar"}).click();
    await dialog.waitFor({state:"detached"});const file = await api("companies/" + mine);assert.equal(file.data.payments.length, 2);assert.equal(file.data.company.paidDay, later);
  });
  await step("desfazer o último pagamento", async () => {
    await act("Desfazer último pagamento");const dialog = p.getByRole("dialog");await dialog.getByLabel("Motivo").fill("Desfeito no teste");await dialog.getByRole("button", {name:"Desfazer"}).click();await dialog.waitFor({state:"detached"});
    const file = await api("companies/" + mine);const last = file.data.payments.reduce((a, b) => b.id > a.id ? b : a);assert.ok(last.undoneAt, "o último ficou desfeito");assert.equal(file.data.payments.filter(x => !x.undoneAt).length, 1);
  });
  await step("suspender e reativar", async () => {
    await act("Suspender");let dialog = p.getByRole("dialog");await dialog.getByLabel("Motivo").fill("Suspensão de teste");await dialog.getByRole("button", {name:"Suspender"}).click();await dialog.waitFor({state:"detached"});
    assert.equal((await api("companies/" + mine)).data.company.situation, "suspended");await p.getByText("Cliente suspenso: o suporte não entra.").waitFor();
    await act("Reativar");dialog = p.getByRole("dialog");await dialog.getByLabel("Motivo").fill("Reativada no teste");await dialog.getByRole("button", {name:"Reativar"}).click();await dialog.waitFor({state:"detached"});
    assert.equal((await api("companies/" + mine)).data.company.situation, "invoiced");
  });
  await step("tudo ficou na auditoria do cliente, sem valores", async () => {
    // The real API records its own codes: "company_created", "payment" (release and renewal), "payment_undone", "account_suspend" and "account_unsuspend". Since adm8 the invitations have theirs too
    // ("invitation_created", "invitation_resent", "invitation_canceled"); before it they were "support_change" with the request they were, and an environment still on that is told apart below.
    const rows = (await api("audit?companyId=" + mine)).data.items, seenCodes = new Set(rows.map(x => x.action));
    for (const code of ["company_created", "payment_undone", "account_suspend", "account_unsuspend"]) assert.ok(seenCodes.has(code), "falta " + code + " (veio " + [...seenCodes].join(", ") + ")");const paid = rows.filter(x => x.action === "payment").length;assert.equal(paid, 2, "liberar e renovar ficam na auditoria");const undoNote = "desfazer e suspender com código próprio";
    for (const code of ["invitation_created", "invitation_resent", "invitation_canceled"]) assert.ok(seenCodes.has(code), "falta " + code + " (veio " + [...seenCodes].join(", ") + (seenCodes.has("support_change") ? "; o ambiente ainda grava convite como support_change: sem a migração 059 do adm8" : "") + ")");
    assert.equal(JSON.stringify(rows).includes(sellerEmail), false, "a auditoria não guarda o e-mail do convite");return rows.length + " registros; " + undoNote;
  });

  // A company that already has a manager and a line (made by the real path of the new company): the support, the role and the lines.
  await step("achar um cliente com gestor e WhatsApp", async () => {
    const list = (await api("companies")).data.items.filter(x => x.id !== mine && x.people >= 1 && x.lines.total >= 1 && !["suspended", "exempt"].includes(x.situation));assert.ok(list.length, "nenhum cliente com gestor e WhatsApp");
    existing = list[0];return existing.name + " (" + existing.situation + ")";
  });
  await step("entrar como cliente, só olhando", async () => {
    await p.goto(web.origin + "/dashboard#contas/" + existing.id);await p.getByRole("button", {name:"Entrar como cliente"}).click();const dialog = p.getByRole("dialog");
    await dialog.getByLabel("Motivo").fill("Conferir o cliente na API local");await dialog.getByRole("button", {name:"Entrar"}).click();const bar = p.getByRole("region", {name:"Modo suporte"});await bar.waitFor();assert.match(await bar.innerText(), /Só olhando\./);
    const session = await p.evaluate(async () => {const r = await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}});return {status:r.status, data:await r.json().catch(() => null)};});assert.equal(session.status, 200);assert.equal(session.data.support.mode, "inspect");
    assert.equal(await p.evaluate(async () => (await fetch("/api/v2/session")).status), 401, "o suporte não é o login de ninguém");
    await bar.getByRole("button", {name:"Sair do suporte"}).click();await p.waitForURL(/\/dashboard#contas\//);
    assert.equal(await p.evaluate(async () => (await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}})).status), 401, "encerrado, o bilhete não vale");
  });
  await step("entrar como cliente, operando, com o motivo pedido", async () => {
    await p.getByRole("button", {name:"Entrar como cliente"}).click();const dialog = p.getByRole("dialog");await dialog.getByRole("radio", {name:"Pode editar"}).check();
    await dialog.getByLabel("Motivo").fill("");assert.equal(await dialog.getByRole("button", {name:"Entrar"}).isDisabled(), true, "sem motivo não entra");await dialog.getByLabel("Motivo").fill("Operar na API local, teste");await dialog.getByRole("button", {name:"Entrar"}).click();
    const bar = p.getByRole("region", {name:"Modo suporte"});await bar.waitFor();assert.match(await bar.innerText(), /Operando\./);
    const session = await p.evaluate(async () => (await (await fetch("/api/v2/session", {headers:{"X-V2-Support":"1"}})).json()));assert.equal(session.support.mode, "operate");
    await bar.getByRole("button", {name:"Sair do suporte"}).click();await p.waitForURL(/\/dashboard#contas\//);
    const kinds = (await api("audit?companyId=" + existing.id)).data.items.map(x => x.action);assert.ok(kinds.includes("support_inspect") && kinds.includes("support_operate") && kinds.includes("support_ended"), "olhando, operando e encerrando ficam registrados (veio " + [...new Set(kinds)].join(", ") + ")");
  });
  // The role, by what the company has now: with two managers the change is made and undone (the one left alone is refused, and the other goes back where it was); with one, only the refusal is tried.
  const managersOf = async () => (await api("companies/" + existing.id)).data.people.filter(x => x.role === "manager");
  const changeRole = async (person, expectation) => {
    await p.goto(web.origin + "/dashboard#usuarios/" + person.id + "/empresas");const list = p.getByRole("list", {name:"Clientes da pessoa"});await list.waitFor();
    await list.getByRole("button", {name:/^Mais ações de .* em /}).click();await p.getByRole("menuitem", {name:"Mudar papel"}).click();const dialog = p.getByRole("dialog");
    await dialog.getByLabel("Motivo").fill("Teste de papel, volta ao que era");await dialog.getByRole("combobox").waitFor();await dialog.getByRole("button", {name:"Mudar papel"}).click();
    if (expectation === "refused") {await dialog.getByText("É o único gestor do cliente que pode entrar. Convide outro antes.").waitFor();await p.keyboard.press("Escape");await dialog.waitFor({state:"detached"});}
    else await p.getByText("Papel mudado.").waitFor();
  };
  await step("papel: mudar com sucesso, recusar o único gestor e devolver", async () => {
    const managers = await managersOf();assert.ok(managers.length >= 1, "o cliente não tem gestor");
    if (managers.length === 1) {await changeRole(managers[0], "refused");assert.equal((await managersOf()).length, 1, "recusado, nada mudou");return "só um gestor: a recusa foi provada; mudar com sucesso não rodou (falta um segundo gestor)";}
    const [stay, go] = managers;
    await changeRole(go, "done");let now = (await api("companies/" + existing.id)).data.people;assert.equal(now.find(x => x.id === go.id).role, "seller", "a API mudou o papel para vendedor");
    await changeRole(stay, "refused");now = (await api("companies/" + existing.id)).data.people;assert.equal(now.find(x => x.id === stay.id).role, "manager", "o único gestor seguiu gestor");
    await changeRole(go, "done");now = (await api("companies/" + existing.id)).data.people;assert.equal(now.find(x => x.id === go.id).role, "manager", "devolvido ao que era");
    return "dois gestores: mudou, o que sobrou foi recusado, e voltou";
  });
  await step("linhas: tirar a pessoa de um número e devolver", async () => {
    const file = (await api("companies/" + existing.id)).data, line = file.lines.find(x => x.members.length > 0);assert.ok(line, "nenhuma linha com pessoa");const person = line.members[0];
    await p.goto(web.origin + "/dashboard#usuarios/" + person.id + "/empresas");await p.getByRole("list", {name:"Clientes da pessoa"}).waitFor();
    await p.getByRole("list", {name:"Clientes da pessoa"}).getByRole("button", {name:/^Mais ações de .* em /}).click();await p.getByRole("menuitem", {name:"Linhas"}).click();const dialog = p.getByRole("dialog");
    await dialog.getByRole("checkbox").first().waitFor();const box = dialog.getByLabel(new RegExp(line.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));await box.uncheck();await dialog.getByRole("button", {name:"Salvar"}).click();await dialog.waitFor({state:"detached"});
    assert.equal((await api("companies/" + existing.id)).data.lines.find(x => x.id === line.id).members.some(m => m.id === person.id), false, "saiu da linha");
    await p.getByRole("list", {name:"Clientes da pessoa"}).getByRole("button", {name:/^Mais ações de .* em /}).click();await p.getByRole("menuitem", {name:"Linhas"}).click();const again = p.getByRole("dialog");await again.getByRole("checkbox").first().waitFor();
    await again.getByLabel(new RegExp(line.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).check();await again.getByRole("button", {name:"Salvar"}).click();await again.waitFor({state:"detached"});
    assert.equal((await api("companies/" + existing.id)).data.lines.find(x => x.id === line.id).members.some(m => m.id === person.id), true, "voltou à linha");
  });
  await step("sem erro de página", async () => {assert.deepEqual(errors, []);});
} finally {
  await ctx.close();await browser.close();await web.close();
}
const wrong = contract.report();
console.log(wrong.length ? "CONTRATO: " + wrong.length + " divergências\n" + wrong.join("\n") : "Contrato: " + contract.seen.size + " respostas conferidas, 0 divergências");
const failed = results.filter(x => !x.ok).length;
console.log("Ações da Central ADM na API real: " + results.filter(x => x.ok).length + " OK, " + failed + " falharam");
process.exit(failed || wrong.length ? 1 : 0);
