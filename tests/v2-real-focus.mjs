// A rodada de foco do vendedor contra a API real do ambiente integrado desta máquina, ponta a ponta, com a conta de exemplo (a vendedora, que já tem conversas) e o dono FICTÍCIO da Central ADM:
//   ./real.sh tests/v2-real-focus.mjs BUNDLE
// A vendedora abre Conversas, inicia o Foco da Zoe pela tela, o sinal de uso da aba leva o id da rodada, ela encerra pela tela, e o painel "Uso e foco" do gestor da plataforma mostra o foco e a rodada.
// Tudo é do ambiente local e de teste. O e-mail e a senha das duas pessoas vêm de arquivos 0600 fora do repositório, lidos pelo node, e nunca são impressos.
import assert from "node:assert/strict";
import {chmod, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startFixtureWeb} from "./fixtures/web-bff.mjs";
import {totp} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const dir = process.env.SA_INTEGRADO_DIR, bundle = resolve(process.argv[2] ?? ".artifacts/previa");
if (!dir || !process.env.SA_API_URL || !process.env.SA_SERVICE_KEY || !process.env.SA_ADMIN_KEY || !process.env.SA_E2E_SAMPLE) {console.error("Rode por ./real.sh (SA_INTEGRADO_DIR, SA_API_URL, SA_SERVICE_KEY, SA_ADMIN_KEY e SA_E2E_SAMPLE). Nada rodou.");process.exit(2);}
const owner = JSON.parse(await readFile(dir + "/central-adm-dono.json", "utf8")), factorFile = dir + "/central-adm-fator.json", factor = JSON.parse(await readFile(factorFile, "utf8")), people = JSON.parse(await readFile(process.env.SA_E2E_SAMPLE, "utf8"));
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-integrado.json"));
recordApi(() => {}, call => contract.look(call));
const web = await startFixtureWeb(bundle, 0, null, {reviewHost:"real-foco.localhost", upstream:{origin:process.env.SA_API_URL, serviceKey:process.env.SA_SERVICE_KEY, adminKey:process.env.SA_ADMIN_KEY}});
const browser = await chromium.launch({channel:"chrome"}), results = [], errors = [], note = (ok, name, detail = "") => {results.push({ok, name, detail});console.log((ok ? "OK        " : "FALHOU    ") + name + (detail ? "  " + detail : ""));};
const open = async () => {const ctx = await browser.newContext({viewport:{width:1440, height:1000}, locale:"pt-BR", timezoneId:"America/Sao_Paulo", reducedMotion:"reduce"}), page = await ctx.newPage();page.setDefaultTimeout(30000);page.on("pageerror", error => errors.push(error.message.split("\n")[0].slice(0, 160)));return {ctx, page};};
const staff = await open(), shop = await open(), sp = staff.page, cp = shop.page;
const adm = path => sp.evaluate(async path => {const r = await fetch("/api/admin/" + path);return {status:r.status, data:await r.json().catch(() => null)};}, path);
const v2 = (path, method = "GET", body) => cp.evaluate(async ([path, method, body, key]) => {
  const s = await (await fetch("/api/v2/session")).json();
  const r = await fetch("/api/v2/" + path, {method, headers:{...(body === undefined ? {} : {"Content-Type":"application/json"}), "X-V2-Context":s.user.id + "/" + s.workspace.id, ...(method === "GET" ? {} : {"Idempotency-Key":key})}, body:body === undefined ? undefined : JSON.stringify(body)});
  return {status:r.status, data:r.status === 204 ? null : await r.json().catch(() => null)};
}, [path, method, body, crypto.randomUUID()]);
const step = async (name, run) => {try {note(true, name, (await run()) ?? "");} catch (error) {note(false, name, String(error.message).split("\n")[0].slice(0, 220));await cp.screenshot({path:"logs/real/foco-" + name.replace(/\W+/g, "-").slice(0, 50) + ".png"}).catch(() => {});}};
const wire = [];cp.on("request", request => {if (request.method() === "POST" && /\/api\/v2\/usage\/pulse$/.test(request.url())) wire.push(JSON.parse(request.postData()));});
const answered = [];cp.on("response", response => {if (response.request().method() === "POST" && /\/api\/v2\/usage\/pulse$/.test(response.url())) answered.push(response.status());});
// A signal is forced like the page does when it comes back to the front, and waited until the API has answered it: the minutes are counted when it arrives.
const pulse = async (after = wire.length) => {await cp.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));for (let i = 0; i < 40 && (wire.length <= after || answered.length < wire.length); i++) await cp.waitForTimeout(250);assert.ok(wire.length > after, "o sinal não saiu");assert.equal(answered.at(-1), 200, "a API responde o sinal");return wire.at(-1);};
const pause = ms => new Promise(done => setTimeout(done, ms));
let personId = null, baseline = null, round = null;
const focusOf = async () => {const answer = await adm("usage?days=1&sort=focus&personId=" + personId);assert.equal(answer.status, 200, "usage " + answer.status);return answer.data;};

try {
  await step("entrar: o dono fictício na Central ADM e a vendedora de exemplo na V2", async () => {
    await sp.goto(web.origin + "/equipe");await sp.locator("#staff-email").fill(owner.email);await sp.locator("#staff-password").fill(owner.password);await sp.getByRole("button", {name:"Entrar"}).click();
    await sp.locator("#factor-code").waitFor();let at = Math.max(Math.floor(Date.now() / 30000), (factor.lastStep ?? 0) + 1);while (at > Math.floor(Date.now() / 30000) + 1) await sp.waitForTimeout(2000);
    await sp.locator("#factor-code").fill(totp(factor.secret, 0, at));await sp.getByRole("button", {name:"Entrar"}).click();await writeFile(factorFile, JSON.stringify({...factor, lastStep:at}), {mode:0o600});await chmod(factorFile, 0o600);await sp.getByRole("heading", {name:"Visão geral", level:1}).waitFor();
    await cp.goto(web.origin + "/");await cp.locator("#login-email").fill(people.vendedora.email);await cp.locator("#login-senha").fill(people.vendedora.senha);await cp.getByRole("button", {name:"Entrar", exact:true}).click();await cp.locator("#login-senha").waitFor({state:"detached"});
    const session = (await cp.evaluate(async () => (await fetch("/api/v2/session")).json()));personId = session.user.id;assert.equal(session.capabilities?.usage, true, "o sinal de uso precisa estar ligado na sessão");assert.ok(!session.support, "é a sessão da própria pessoa");
  });
  await step("o que já havia: uma rodada que sobrou é encerrada, e o foco do dia é lido", async () => {
    const left = (await v2("focus")).data?.round;if (left && left.status !== "finished") assert.equal((await v2("focus/" + left.id, "PATCH", {action:"finish", version:left.version})).status, 200);
    baseline = await focusOf();return "foco do dia antes: " + (baseline.summary.focusMs ?? "não medido") + " ms, " + baseline.summary.rounds + " rodadas";
  });
  await step("o sinal sem rodada na tela vai sem rodada", async () => {
    await cp.goto(web.origin + "/#entrada");await cp.getByRole("button", {name:"Iniciar Foco da Zoe"}).waitFor();const sent = await pulse();assert.equal(sent.roundId, null);assert.equal(sent.active, true);
  });
  await step("iniciar o Foco da Zoe pela tela", async () => {
    const start = cp.getByRole("button", {name:"Iniciar Foco da Zoe"});
    if (!(await start.isEnabled())) {const first = (await v2("conversations?limit=3")).data.items[0];await cp.goto(web.origin + "/#entrada/todos/" + first.id);}
    await cp.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.getAttribute("aria-label") === "Iniciar Foco da Zoe" && !b.disabled), null, {timeout:15000}).catch(() => {});
    await start.click();await cp.getByRole("region", {name:"Rodada de foco"}).waitFor();
    round = (await v2("focus")).data.round;assert.equal(round.status, "running");assert.match(round.id, /^[0-9a-f-]{36}$/);return "rodada " + round.id.slice(0, 8) + ", versão " + round.version;
  });
  await step("o sinal leva a rodada da tela e a API conta o foco", async () => {
    const a = await pulse();assert.equal(a.roundId, round.id, "o primeiro sinal com a rodada");await cp.waitForTimeout(7000);const b = await pulse();assert.equal(b.roundId, round.id);
    const now = await focusOf(), gained = (now.summary.focusMs ?? 0) - (baseline.summary.focusMs ?? 0);assert.ok(gained >= 4000 && gained <= 20000, "foco ganho em ms: " + gained);return "foco ganho em 7 s de rodada: " + gained + " ms";
  });
  await step("pausar e retomar pela tela, com a versão da API", async () => {
    await cp.getByRole("button", {name:"Pausar rodada"}).click();await cp.getByText("Pausado", {exact:true}).waitFor();let r = (await v2("focus")).data.round;assert.equal(r.status, "paused");
    const paused = await pulse();assert.equal(paused.roundId, round.id, "pausada, ainda está na tela");const before = (await focusOf()).summary.focusMs;await cp.waitForTimeout(4000);await pulse();
    assert.equal((await focusOf()).summary.focusMs, before, "pausada, a API não conta foco");
    await cp.getByRole("button", {name:"Retomar rodada"}).click();await cp.getByText("Em andamento", {exact:true}).waitFor();r = (await v2("focus")).data.round;assert.equal(r.status, "running");assert.ok(r.version > round.version);
  });
  await step("encerrar pela tela: o sinal volta sem rodada", async () => {
    await cp.getByRole("button", {name:"Encerrar rodada"}).click();await cp.getByRole("button", {name:"Confirmar encerramento"}).click();await cp.getByRole("button", {name:"Iniciar Foco da Zoe"}).waitFor();
    const r = (await v2("focus")).data.round;assert.equal(r.status, "finished");assert.ok(r.finishedAt);const sent = await pulse();assert.equal(sent.roundId, null);return "tempo ativo da rodada: " + r.activeMs + " ms";
  });
  await step("o painel Uso e foco do gestor da plataforma mostra o foco e a rodada", async () => {
    const data = await focusOf(), row = data.items.find(x => x.id === personId);assert.ok(row, "a pessoa está na lista");assert.ok((row.focusMs ?? 0) > (baseline.items.find(x => x.id === personId)?.focusMs ?? 0), "o foco dela subiu");
    assert.ok(data.rounds.some(x => x.id === round.id || (Math.abs(Date.parse(x.startedAt) - Date.parse(round.startedAt)) < 5000 && x.activeMs > 0)), "a rodada aparece em 'Rodadas de foco' (veio " + data.rounds.length + ")");
    await sp.goto(web.origin + "/equipe#usuarios/uso");await sp.getByRole("heading", {name:"Uso e foco", level:2}).waitFor();await sp.getByRole("button", {name:/^Ver as rodadas de /}).first().waitFor();
    return "rodadas na lista da pessoa: " + data.rounds.length + "; foco do dia agora " + data.summary.focusMs + " ms";
  });
  await step("sem erro de página", async () => {assert.deepEqual(errors, []);});
} finally {
  const wrong = contract.report();
  console.log("Contrato: " + contract.seen.size + " respostas conferidas, " + wrong.length + " divergências");for (const line of wrong) console.log("DIVERGE   " + line);
  const failed = results.filter(x => !x.ok).length;console.log("Rodada de foco na API real: " + results.filter(x => x.ok).length + " OK, " + failed + " falharam");
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 8000))]);await web.close().catch(() => {});
  process.exit(failed || wrong.length ? 1 : 0);
}
