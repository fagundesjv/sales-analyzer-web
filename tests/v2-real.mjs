// The whole path of a new company on a compiled bundle: with the preview API or with a real one on this machine.
// node tests/v2-real.mjs BUNDLE              the preview API (what the path and the comparison are checked against)
// SA_E2E_...=... node --env-file=FILE tests/v2-real.mjs BUNDLE   the real one, see tests/fixtures/onboarding/real.mjs
// node tests/v2-real.mjs --compare real.json fixture.json
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {cadenceLabel, cadenceSaid, coverageLine, effectiveLine, windowSaid} from "../lib/reading-settings.mjs";
import {differences, fixtureDriver, merge, missing, realDriver, recordApi} from "./fixtures/onboarding/real.mjs";

if (process.argv[2] === "--compare") {
  const [real,fixture] = await Promise.all(process.argv.slice(3,5).map(async file => JSON.parse(await readFile(file,"utf8"))));
  let count = 0;
  for (const key of Object.keys(real).filter(key => key in fixture).sort()) for (const side of ["request","response"]) {
    const list = real[key][side] === undefined || fixture[key][side] === undefined ? [] : differences(real[key][side],fixture[key][side]);
    for (const line of list) {count++;console.log(key + "  " + (side === "request" ? "pedido" : "resposta") + "  " + line);}
  }
  const only = (a, b) => Object.keys(a).filter(key => !(key in b)).sort();
  for (const [name,list] of [["só vista na API real",only(real,fixture)],["só vista na API de teste",only(fixture,real)]]) if (list.length) console.log(name + ": " + list.join(", "));
  console.log(count + " diferenças de forma");
  process.exit(0);
}
const bundle = resolve(process.argv[2]), lack = missing(), wantsReal = !!process.env.SA_API_URL;
if (wantsReal && lack) {console.error("Falta a variável " + lack + ". Nada rodou.");process.exit(2);}
const driver = await (wantsReal ? realDriver : fixtureDriver)(bundle), out = resolve("logs/real"), analysisSeen = new Set(), pulsed = new Set(), dressed = new Set();
await mkdir(out,{recursive:true});
const browser = await chromium.launch({channel:"chrome"});
const looks = (process.env.LOOKS || "padrao,conversa,frase").split(","), widths = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const patience = Number(process.env.SA_E2E_READING_SECONDS || 180) * 1000;
const words = {
  padrao:{email:"Enviar código",account:"Criar conta",company:"Continuar",hours:"Confirmar horário"},
  conversa:{email:"Enviar",account:"Enviar",company:"Enviar",hours:null},
  frase:{email:"Enviar código",account:"Criar conta",company:"Continuar",hours:"Está certo"},
};
const shapes = {}, refusals = [], results = [], broken = [];
let where = "";
const join = (a, b) => a === undefined ? b : merge(a,b);
// Only these are part of the path. Any other refusal is a defect of one of the sides.
// After the password is recovered the old sessions are revoked: a tab still open says so with its next signal of use (401), and the page goes back to the login.
// "line_connected" is the API's answer when the scan finishes between two requests for a code: the page reads the state again and shows no failure.
const expected = new Set(["POST lines/{id}/code 409 line_connected", "POST usage/pulse 401 unauthorized", "POST auth/recovery/confirm 400 recovery_invalid_code","POST auth/session 401 unauthorized"]);
const contract = process.env.SA_OPENAPI ? watchContract(process.env.SA_OPENAPI) : null;
const record = recordApi(({key, status, code, request, response}) => {
  if (status >= 400) {refusals.push({where,key,status,code,request,response});return;}
  const old = shapes[key];
  shapes[key] = {status:[...new Set([...(old?.status ?? []),status])].sort(),request:join(old?.request,request),response:join(old?.response,response)};
},contract?.look);
const listen = page => page.on("pageerror",error => broken.push({where,message:error.message.split("\n")[0].slice(0,160)}));
async function path(look, width) {
  let chosen = null;
  const email = "e2e-" + randomBytes(6).toString("hex") + "@v2.example.test", secret = "Senha" + randomBytes(9).toString("hex") + "1", w = words[look];
  const context = () => browser.newContext({viewport:{width,height:width < 600 ? 844 : 900},locale:"pt-BR",reducedMotion:"reduce"});
  const label = look + " " + width, ctx = await context(), page = await ctx.newPage();
  let stopped = null;
  page.setDefaultTimeout(30000);listen(page);where = label;
  const api = async (target, route) => target.evaluate(async route => {const s = await (await fetch("/api/v2/session")).json();return route ? (await fetch("/api/v2/" + route,{headers:{"X-V2-Context":s.user.id + "/" + s.workspace.id}})).json() : s;},route);
  const at = (target, step) => target.locator(`[data-look="${look}"][data-step="${step}"]`).waitFor({state:"attached"});
  const press = (target, name) => target.getByRole("button",{name,exact:true}).filter({visible:true}).first().click();
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),"a tela estoura");
  async function step(name, work, needs) {
    if (stopped) {results.push([label,name,"não rodou","parou em " + stopped]);return;}
    if (needs === null) {results.push([label,name,"não rodou","falta o gancho do ambiente"]);return "skip";}
    const start = Date.now();
    try {await work();results.push([label,name,"OK",((Date.now() - start) / 1000).toFixed(1) + "s"]);}
    catch (error) {
      stopped = name;
      await page.screenshot({path:out + "/" + driver.name + "-" + look + "-" + width + "-" + name.replace(/\W+/g,"-") + ".png"}).catch(() => {});
      results.push([label,name,"FALHOU",error.message.split("\n").slice(0,3).join(" ").replaceAll(email,"(e-mail)").replaceAll(secret,"(senha)").slice(0,260)]);
    }
  }
  await step("criar conta: e-mail",async () => {
    await page.goto(driver.origin + "/criar-conta" + (look === "padrao" ? "" : "/" + look));
    if (await page.getByRole("heading",{name:"Cadastro fechado no momento."}).count()) throw Error("o cadastro está fechado");
    await at(page,"email");await page.locator("#nome").fill("Pessoa de Teste");await page.locator("#email").fill(email);// The box is there only where the API names a terms version: asked first, so the box is waited for when it must come and is known to be absent when it must not.
    {const {termsVersion} = await page.evaluate(async () => (await fetch("/api/v2/signup/status")).json());if (termsVersion) await page.locator("#aceite").check({force:true});else assert.equal(await page.locator("#aceite").count(),0,"sem versão de termos, sem a caixa de aceite");}await press(page,w.email);await at(page,"code");await fits();
  });
  await step("criar conta: código da caixa local",async () => {
    const code = await driver.code(email,Date.now() - 60000);
    await page.locator("[autocomplete=one-time-code]").first().focus();await page.keyboard.type(code);await at(page,"account");await fits();
  });
  await step("criar conta: empresa e senha",async () => {
    await page.locator("#empresa").fill("Loja de Teste");await page.locator("#senha").fill(secret);await press(page,w.account);await page.waitForURL(/#configurar/);await at(page,"company");await fits();
  });
  await step("empresa",async () => {
    await page.locator("#setup-presenca").fill("@loja.teste");
    await page.getByRole("combobox",{name:"Segmento"}).click();await page.getByRole("option",{name:/^moda e acessórios$/i}).first().click();await press(page,w.company);await at(page,"hours");
    const setup = await api(page,"onboarding");assert.equal(setup.segment?.id,"moda");assert.equal(setup.steps.find(item => item.id === "company").state,"done");
  });
  await step("horário",async () => {
    if (w.hours) await press(page,w.hours);else await page.getByRole("button",{name:/^Segunda a sexta/}).click();
    // The analysis step shows only where the API turns the configurable reading on (and only in the standard look): there it is answered with the defaults and recorded; where it is off, the path goes on.
    const place = name => page.locator(`[data-look="${look}"][data-step="${name}"]`);
    await place("whatsapp").or(place("analysis")).first().waitFor({state:"attached", timeout:30000});
    if (await place("analysis").count()) {
      // Not the defaults: thirty days and the first cadence the API allows other than the one chosen, so the answer is a real change of the company's reading.
      const before = await api(page,"reading-settings"), other = before.cadences.find(item => item.allowed && !item.selected);
      assert.ok(before.windows.some(item => item.selected) && before.cadences.some(item => item.selected), "a API traz o que está escolhido");assert.ok(other, "a API deixa escolher outra cadência");
      const hist = page.getByRole("radiogroup",{name:"Quanto do histórico"}), time = page.getByRole("radiogroup",{name:"De quanto em quanto tempo"});
      await hist.getByRole("radio",{name:"30 dias"}).click();await time.getByRole("radio",{name:cadenceLabel(other.minutes), exact:true}).click();await press(page,"Continuar");await at(page,"whatsapp");
      const after = await api(page,"reading-settings"), setup = await api(page,"onboarding");
      assert.equal(setup.steps.find(item => item.id === "analysis").state, "done", "o passo foi respondido");assert.equal(after.windowDays, 30, "o histórico escolhido ficou");assert.equal(after.cadenceMinutes, other.minutes, "a cadência escolhida ficou");assert.ok(after.version > before.version, "cada mudança é uma versão");
      if (width >= 900) assert.match(await page.getByRole("list",{name:"Etapas anteriores"}).innerText(), new RegExp("Análise\\s*" + windowSaid(30) + ", " + cadenceSaid(other.minutes)), "a resposta fica no resumo");
      analysisSeen.add(look + " " + width);chosen = {cadence:other.minutes};
    }
    assert.ok((await api(page,"company/profile")).hours,"o horário foi gravado");
  });
  async function qr(target) {
    const choice = target.getByRole("radio",{name:/Um número da empresa/}).or(target.getByRole("button",{name:"Um número da empresa"})).or(target.getByRole("combobox",{name:"Uso do WhatsApp"})), code = target.getByAltText("QR Code para conectar o WhatsApp"), copy = target.getByRole("button",{name:"Copiar link"});
    await choice.or(code).or(copy).first().waitFor();
    if (await choice.count()) {
      if (look === "padrao") {await target.getByRole("radio",{name:/Um número da empresa/}).check({force:true});await press(target,"Continuar");}
      else if (look === "conversa") await target.getByRole("button",{name:"Um número da empresa"}).click();
      else {await target.getByRole("combobox",{name:"Uso do WhatsApp"}).click();await target.getByRole("option",{name:/um número da empresa/}).click();await press(target,"Conectar o WhatsApp");}
    }
    await code.or(copy).first().waitFor({timeout:60000});
    if (await copy.count()) await target.getByRole("button",{name:/mostrar o código aqui/}).click();
    await code.waitFor({timeout:60000});
  }
  await step("WhatsApp: código na tela",async () => {await qr(page);await fits();
    // The real picture of the code is redrawn with the brand's colour and mark when its modules are read with certainty; if not, the picture that arrived stays and it is said below, not failed.
    if (await page.waitForFunction(() => document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src").startsWith("data:image/svg+xml"),null,{timeout:6000}).then(() => true,() => false)) dressed.add(look + " " + width);
    // What stays as it came is kept, to see why it was not redrawn (the pairing code of a test environment, in logs/, never in the repository).
    else await writeFile(out + "/qr-da-api-" + look + "-" + width + ".txt",await page.evaluate(() => document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src") ?? ""));});
  await step("continuar depois em outro aparelho",async () => {
    await press(page,"Continuar depois");await page.getByRole("heading",{name:"Termine a configuração"}).waitFor();
    const other = await context(), second = await other.newPage();second.setDefaultTimeout(30000);listen(second);
    await second.goto(driver.origin + "/");await second.locator("#login-email").fill(email);await second.locator("#login-senha").fill(secret);await press(second,"Entrar");
    await second.getByRole("link",{name:"Conectar WhatsApp"}).click();await at(second,"whatsapp");await qr(second);await other.close();
    await page.getByRole("link",{name:"Conectar WhatsApp"}).click();await at(page,"whatsapp");await qr(page);
  });
  const line = async () => {const session = await api(page);return session.capabilities?.lines ? (await api(page,"lines")).lines[0]?.connectionId : (await api(page,"connections")).items[0]?.id;};
  const scan = driver.scan({E2E_EMAIL:email,E2E_LINE:stopped ? "" : await line().catch(() => "")});
  await step("WhatsApp: conectado",async () => {await scan();await page.getByText("WhatsApp conectado",{exact:true}).first().waitFor({timeout:90000});
    // The scan can finish between two requests for a code, and the API then says the line is connected: that is no failure, and nothing of it stays on the screen.
    assert.equal(await page.getByText("A linha está conectada. Saia do WhatsApp antes.").count(),0,"a corrida do código não vira aviso de falha");},scan);
  await step("primeira leitura",async () => {
    await press(page,"Acompanhar a leitura");await page.getByText(/A leitura já vai começar|A Zoe está lendo suas conversas|Leitura concluída|Ainda não há conversas para ler/).first().waitFor();
    await page.getByText(/Leitura concluída/).first().waitFor({timeout:patience});await fits();
  },scan);
  await step("resultado",async () => {
    await press(page,"Ver o resultado");await page.waitForURL(/#configurar\/resultado/);await page.waitForFunction(() => /leu|mesa|risco|terminou/i.test(document.querySelector("h1")?.textContent || ""));await fits();
    const setup = await api(page,"onboarding");assert.equal(setup.required,false);
  },scan);
  // The signal of use: only where the session turns it on; the page opens and the API answers its first signal with the server's time.
  await step("sinal de uso",async () => {
    const session = await api(page);if (session.capabilities?.usage !== true) return;
    const [answer] = await Promise.all([page.waitForResponse(response => /\/api\/v2\/usage\/pulse$/.test(response.url()),{timeout:30000}),page.reload()]);
    assert.equal(answer.status(),200);assert.ok(Number.isFinite(Date.parse((await answer.json()).serverTime)),"o servidor responde a hora");pulsed.add(look + " " + width);
  });
  // Ajustes › Operação › Configuração da Zoe, with the real cadence: what the API says it reads like, the coverage it counts, and a change made there that the API keeps. The button saves and asks for the reading
  // of each connected line; here the request for the reading is answered as "already reading" at the browser, so that a real reading is not started by the test (the saving is the real one).
  if (chosen) await step("configuração da Zoe",async () => {
    await page.route("**/api/v2/diagnostics",route => route.request().method() === "POST" ? route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:{code:"diagnostic_already_active",message:"Já há uma leitura em andamento."}})}) : route.continue());
    await page.goto(driver.origin + "/#config-zoe");await page.getByRole("heading",{name:"Configuração da Zoe",level:1}).waitFor();const section = page.locator("main"), data = await api(page,"reading-settings");
    assert.equal(await section.getByRole("radiogroup",{name:"Quanto do histórico"}).getByRole("radio",{checked:true}).innerText(), "30");assert.equal(await section.getByRole("radiogroup",{name:"De quanto em quanto tempo"}).getByRole("radio",{checked:true}).innerText(), cadenceLabel(chosen.cadence));
    const text = await section.innerText(), line = effectiveLine(data);if (line) assert.ok(text.includes(line), "a leitura em vigor, nas palavras da tela: " + line);const cover = coverageLine(data.coverage);if (cover) assert.ok(text.includes(cover), "o que já foi lido: " + cover);
    const next = data.cadences.find(item => item.allowed && !item.selected && item.minutes !== chosen.cadence) ?? data.cadences.find(item => item.allowed && !item.selected);
    await section.getByRole("radiogroup",{name:"Quanto do histórico"}).getByRole("radio",{name:"15 dias"}).click();await section.getByRole("radiogroup",{name:"De quanto em quanto tempo"}).getByRole("radio",{name:cadenceLabel(next.minutes), exact:true}).click();
    const withLine = data.lines.length > 0, save = section.getByRole("button",{name:withLine ? "Salvar e analisar" : "Salvar análise"});await save.waitFor();await save.click();
    if (withLine) await page.getByText("A Zoe já está lendo as conversas.").waitFor();else await page.waitForFunction(() => [...document.querySelectorAll("button")].find(b => b.textContent === "Salvar análise")?.disabled === true);
    const saved = await api(page,"reading-settings");assert.equal(saved.windowDays, 15);assert.equal(saved.cadenceMinutes, next.minutes);assert.ok(saved.version > data.version);
    await page.unroute("**/api/v2/diagnostics");
  });
  const account = stopped ? null : await api(page).catch(() => null);
  const end = driver.endTrial({E2E_EMAIL:email,E2E_WORKSPACE:account?.workspace?.id ?? ""});
  await step("fim do teste",async () => {
    await end();await page.goto(driver.origin + "/#dashboard");await page.reload();await page.getByRole("heading",{name:"Continue de onde a Zoe parou"}).waitFor();await fits();assert.equal(await page.getByText(/R\$ ?\d+[,.]?\d* por|cartão|boleto/i).count(),0);
  },end);
  await step("recuperar senha",async () => {
    const other = await context(), second = await other.newPage(), changed = "Nova" + randomBytes(9).toString("hex") + "2";second.setDefaultTimeout(30000);listen(second);
    await second.goto(driver.origin + "/");await second.getByRole("link",{name:"Esqueci minha senha"}).click();await second.locator("#recuperar-email").fill(email);const since = Date.now();
    await press(second,"Solicitar código");await second.getByRole("heading",{name:"Crie outra senha"}).waitFor();const code = await driver.code(email,since);
    const type = async value => {await second.locator("[autocomplete=one-time-code]").first().focus();await second.keyboard.type(value);};
    await second.getByLabel("Nova senha",{exact:true}).fill(changed);await second.getByLabel("Confirmar nova senha",{exact:true}).fill(changed);
    await type(code === "000000" ? "000001" : "000000");await press(second,"Atualizar senha");await second.getByText(/inválido|expirou/i).first().waitFor();
    await type(code);await press(second,"Atualizar senha");await second.getByRole("heading",{name:"Senha atualizada"}).waitFor();
    await second.getByRole("link",{name:"Voltar ao login"}).click();await second.locator("#login-senha").fill(secret);await press(second,"Entrar");await second.getByRole("alert").filter({hasText:/\S/}).first().waitFor();
    await second.locator("#login-senha").fill(changed);await press(second,"Entrar");await second.getByRole("heading",{name:/Continue de onde a Zoe parou|Termine a configuração|Panorama comercial|A Zoe está lendo/}).first().waitFor();await other.close();
  });
  await ctx.close();
}
for (const look of looks) for (const width of widths) await path(look,width);
for (const row of results) console.log(row[2].padEnd(10),row[0].padEnd(16),row[1].padEnd(40),row[3]);
await record.settle();
await writeFile(out + "/formas-" + driver.name + ".json",JSON.stringify(shapes,null,1));
await writeFile(out + "/recusas-" + driver.name + ".json",JSON.stringify(refusals,null,1));
const count = kind => results.filter(row => row[2] === kind).length;
console.log("Sinal de uso respondido em: " + ([...pulsed].join(", ") || "nenhum (a sessão não o liga)"));
console.log("QR com a cor e a marca em: " + ([...dressed].join(", ") || "nenhum (ficou a imagem da API)"));
console.log("Passo Análise visto em: " + ([...analysisSeen].join(", ") || "nenhum (a API não o liga)"));
console.log("Caminho com " + (driver.name === "api" ? "a API real" : "a API de teste") + ": " + count("OK") + " OK, " + count("FALHOU") + " falharam, " + count("não rodou") + " não rodaram");
if (contract) {const lines = contract.report();for (const line of lines) console.log("CONTRATO  ",line);console.log(contract.seen.size + " respostas conferidas no contrato, " + lines.length + " divergências");}
const unexpected = refusals.filter(item => !expected.has(item.key + " " + item.status + " " + item.code));
for (const item of unexpected) console.log("RECUSA    ",item.where.padEnd(16),item.key,item.status,item.code);
for (const item of broken) console.log("ERRO      ",item.where.padEnd(16),item.message);
console.log(Object.keys(shapes).length + " rotas registradas, " + refusals.length + " recusas (" + unexpected.length + " não esperadas), " + broken.length + " erros de página");
await Promise.race([browser.close().catch(() => {}),new Promise(ok => setTimeout(ok,8000))]);
await driver.close().catch(() => {});
process.exit(count("FALHOU") || unexpected.length || broken.length ? 1 : 0);
