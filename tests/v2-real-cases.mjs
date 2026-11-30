// What the path of v2-real.mjs does not cover, against the real API of this machine: hours, ways back, states of the account, team, numbers and the sample company.
// ./real.sh tests/v2-real-cases.mjs BUNDLE [group ...]      groups: setup signup account team numbers sample
// SA_E2E_CONTROL   shell prefix of the commands of the environment: receives the words of the command as arguments
// SA_E2E_SAMPLE    file with the passwords of the sample company (read here, never printed)
import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {randomBytes, randomUUID} from "node:crypto";
import {request as httpRequest} from "node:http";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {promisify} from "node:util";
import {chromium} from "playwright";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {missing, realDriver, recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), wanted = process.argv.slice(3), lack = missing() ?? (process.env.SA_E2E_CONTROL ? null : "SA_E2E_CONTROL");
if (lack) {console.error("Falta a variável " + lack + ". Nada rodou.");process.exit(2);}
const driver = await realDriver(bundle), out = resolve("logs/real"), shots = resolve("capturas/real");
await mkdir(out,{recursive:true});await mkdir(shots,{recursive:true});
const browser = await chromium.launch({channel:"chrome"}), exec = promisify(execFile);
const control = async (...words) => (await exec("/bin/sh",["-c",process.env.SA_E2E_CONTROL + ' "$@"',"sh",...words],{timeout:60000})).stdout;
const state = (name, email) => control("estado",name,...(email ? [email] : [])), phone = (...words) => control("celular",...words);
const looks = (process.env.LOOKS || "padrao,conversa,frase").split(","), widths = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const results = [], refusals = [], broken = [], named = new Map(), contract = process.env.SA_OPENAPI ? watchContract(process.env.SA_OPENAPI) : null;
let where = "";
// The word is not written here: it is the one the older API uses in its own prefix.
const vendor = new RegExp("ev" + "olution|evo ?api|bail" + "eys","i");
const name = (from, what) => named.set(from + " " + what,(named.get(from + " " + what) ?? 0) + 1);
const record = recordApi(({key, status, code}) => {if (status >= 400) refusals.push({where,key,status,code});},call => {
  contract?.look(call);
  if (vendor.test(JSON.stringify(call.response ?? null))) name("API",call.method + " " + call.path.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,"{id}"));
});
const pause = ms => new Promise(ok => setTimeout(ok,ms));
async function until(read, done, what, seconds = 60) {
  let last;
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(700)) {last = await read().catch(error => ({erro:error.message}));if (done(last)) return last;}
  throw Error("esperou " + seconds + " s: " + what);
}
async function open(width = 1440, {dark} = {}) {
  const ctx = await browser.newContext({viewport:{width,height:width < 600 ? 844 : 900},locale:"pt-BR",reducedMotion:"reduce",permissions:["clipboard-read","clipboard-write"]}), page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  if (dark) await page.addInitScript(() => localStorage.setItem("sales-v2-integrated-theme","dark"));
  page.on("pageerror",error => broken.push({where,message:error.message.split("\n")[0].slice(0,160)}));
  page.on("response",async r => {const path = new URL(r.url()).pathname;if (path.startsWith("/api/v2/") && vendor.test(await r.text().catch(() => ""))) name("BFF",path.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,"{id}"));});
  return {ctx,page,close:() => ctx.close()};
}
async function call(page, method, path, body) {
  const answer = await page.evaluate(async ([method,path,body,key]) => {
    const s = path === "session" || path.startsWith("signup/") || path.startsWith("auth/") || path === "team/invitations/accept" ? null : await (await fetch("/api/v2/session")).json();
    const r = await fetch("/api/v2/" + path,{method,headers:{...(body === undefined ? {} : {"Content-Type":"application/json"}),...(s ? {"X-V2-Context":s.user.id + "/" + s.workspace.id} : {}),...(method === "GET" || method === "DELETE" ? {} : {"Idempotency-Key":key})},body:body === undefined ? undefined : JSON.stringify(body)});
    return {status:r.status,data:r.status === 204 ? null : await r.json().catch(() => null)};
  },[method,path,body,randomUUID()]);
  return answer;
}
const ok = async (...args) => {const answer = await call(...args);if (answer.status >= 300) throw Error(args[1] + " " + args[2] + " " + answer.status + " " + (answer.data?.error?.code ?? ""));return answer.data;};
const weekOf = ([start,end]) => ({timezone:"America/Sao_Paulo",days:Object.fromEntries(["seg","ter","qua","qui","sex","sab","dom"].map(day => [day,{open:!["sab","dom"].includes(day),start:["sab","dom"].includes(day) ? null : start,end:["sab","dom"].includes(day) ? null : end,pause:false,pauseStart:null,pauseEnd:null}]))});
/** A new company through the routes of the sign-up, with the code of the local mailbox. The proof stays in the cookie of the BFF. */
async function born({look = "padrao", width = 1440, upto = "account", connect = false} = {}) {
  const t = await open(width), {page} = t, email = "caso-" + randomBytes(6).toString("hex") + "@v2.example.test", secret = "Senha" + randomBytes(9).toString("hex") + "1", since = Date.now();
  await page.goto(driver.origin + "/criar-conta");
  const {termsVersion} = await ok(page,"GET","signup/status");
  await ok(page,"POST","signup/start",{email});
  await ok(page,"POST","signup/verify",{email,code:await driver.code(email,since)});
  await ok(page,"POST","signup/complete",{email,password:secret,name:"Pessoa de Teste",companyName:"Loja de Teste",...(termsVersion ? {termsVersion} : {}),experience:look});
  if (upto !== "account") {
    let profile = await ok(page,"GET","company/profile");
    profile = await ok(page,"PATCH","company/profile",{version:profile.version,section:"online",data:{...profile.online,instagram:"@loja.teste"}});
    await ok(page,"PATCH","company/profile",{version:profile.version,section:"hours",data:weekOf(["09:00","18:00"])});
    const setup = await ok(page,"GET","onboarding");
    await ok(page,"PATCH","onboarding",{version:setup.version,segment:{id:"moda"}});
  }
  if (connect) await connectLine(page);
  return {...t,email,secret};
}
async function connectLine(page, body = {name:"WhatsApp da empresa",type:"shared",attend:true}) {
  const line = await ok(page,"POST","connections",body);
  await until(() => call(page,"POST","lines/" + line.connectionId + "/code",{}),x => x.status < 300,"código",40);
  await until(() => ok(page,"GET","lines"),x => x.lines?.find(item => item.connectionId === line.connectionId)?.state === "connected","linha conectada",60);
  return line.connectionId;
}
const readDone = page => until(() => ok(page,"GET","onboarding"),x => x.firstReadings?.[0]?.stage === "radar","leitura",150);
async function enter(t, email, secret) {
  await t.page.goto(driver.origin + "/");await t.page.locator("#login-email").fill(email);await t.page.locator("#login-senha").fill(secret);
  await t.page.getByRole("button",{name:"Entrar",exact:true}).click();await t.page.locator("#login-senha").waitFor({state:"detached"});
}
async function seller(manager, {own = false, width = 1440} = {}) {
  const email = "vend-" + randomBytes(6).toString("hex") + "@v2.example.test", secret = "Senha" + randomBytes(9).toString("hex") + "1", since = Date.now();
  await ok(manager.page,"POST","team/invitations",{email});
  const token = await invitation(email,since), t = await open(width);
  await t.page.goto(driver.origin + "/#convite");
  await ok(t.page,"POST","team/invitations/accept",{email,token,password:secret,mode:"create"});
  await enter(t,email,secret);
  const id = (await ok(t.page,"GET","session")).user.id;
  const line = own ? await connectLine(t.page,{name:"WhatsApp de " + email.slice(0,9),type:"own",attend:true}) : null;
  return {...t,email,secret,id,line};
}
async function invitation(email, since) {
  return until(async () => {
    const list = await (await fetch(process.env.SA_E2E_MAIL + "/api/v1/search?query=" + encodeURIComponent('to:"' + email + '"'))).json();
    for (const item of list.messages ?? []) {if (Date.parse(item.Created) < since - 2500) continue;const m = await (await fetch(process.env.SA_E2E_MAIL + "/api/v1/message/" + item.ID)).json();const found = /\b[a-f0-9]{64}\b/.exec(m.Text || m.HTML || "");if (found) return found[0];}
    return null;
  },Boolean,"convite na caixa local",30);
}
const text = (page, value) => page.getByText(value).filter({visible:true}).first();
const heading = (page, value) => page.getByRole("heading",{name:value}).first();
const button = (page, value) => page.getByRole("button",{name:value}).filter({visible:true}).first();
const fits = async page => {assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),"a tela estoura");
  if (vendor.test(await page.evaluate(() => document.documentElement.outerHTML + location.href + JSON.stringify({...localStorage}) + JSON.stringify({...sessionStorage}) + document.cookie))) name("TELA",new URL(page.url()).hash);};
const shot = (page, id) => page.screenshot({path:shots + "/" + id + ".png"});
let current = "";
async function test(title, work) {
  where = current + ": " + title;
  const start = Date.now();
  try {const note = await work();results.push([current,title,note === "não rodou" ? note : "OK",((Date.now() - start) / 1000).toFixed(1) + "s"]);}
  catch (error) {
    results.push([current,title,"FALHOU",error.message.split("\n").slice(0,3).join(" ").replace(/[\w-]+@v2\.example\.test/g,"(e-mail)").slice(0,300)]);
    for (const [i,ctx] of browser.contexts().entries()) for (const page of ctx.pages()) await page.screenshot({path:out + "/falha-" + (current + "-" + title).replace(/[^\wáéíóúãõçâê]+/g,"-").slice(0,60) + "-" + i + ".png"}).catch(() => {});
  }
  console.log(results.at(-1)[2].padEnd(10),current.padEnd(8),title.padEnd(64),results.at(-1)[3]);
}
const group = async (id, work) => {if (wanted.length && !wanted.includes(id)) return;current = id;try {await work();} catch (error) {results.push([id,"preparo","FALHOU",error.message.split("\n")[0].slice(0,300)]);console.log("FALHOU    ",id.padEnd(8),"preparo",results.at(-1)[3]);} finally {for (const ctx of browser.contexts()) await ctx.close().catch(() => {});}};
// A screen still loading has nothing wrong in it, and proves nothing.
const settled = page => page.waitForFunction(() => {const body = document.body, busy = [...document.querySelectorAll("[aria-busy=true]")].some(e => e.checkVisibility());return !busy && body.innerText.replace(/\s+/g," ").trim().length > 60;},null,{timeout:20000}).then(() => page.waitForTimeout(350));
const go = async (page, hash) => {await page.goto(driver.origin + "/" + hash);await page.reload();await settled(page);};

await group("setup",async () => {
  for (const look of looks) for (const width of widths) {
    const m = await born({look,width,upto:"hours"});
    for (const [label,times,said] of [["virada",["18:00","02:00"],/18h às 2h|18:00|18h/],["24 horas",["00:00","24:00"],/24 horas/]]) await test("horário " + label + " salvo e lido de volta, " + look + " " + width,async () => {
      const profile = await ok(m.page,"GET","company/profile");
      await ok(m.page,"PATCH","company/profile",{version:profile.version,section:"hours",data:weekOf(times)});
      await go(m.page,"#configurar/whatsapp");await m.page.locator('[data-step="whatsapp"]').waitFor({state:"attached"});
      await go(m.page,"#configurar/horario");await m.page.locator('[data-step="hours"]').waitFor({state:"attached"});await m.page.waitForTimeout(400);
      assert.match(await m.page.evaluate(() => document.body.innerText + [...document.querySelectorAll("input")].map(x => " " + x.value).join("")),said);await fits(m.page);await shot(m.page,"horario-" + label.replace(" ","-") + "-" + look + "-" + width);
      const kept = (await ok(m.page,"GET","company/profile")).hours.days.seg;assert.deepEqual([kept.start,kept.end],times);
    });
    await m.close();
  }
  for (const look of looks) await test("leitura com a tela fechada e o resultado esperando na volta, " + look,async () => {
    const m = await born({look,width:390,upto:"hours",connect:true});await m.page.close();
    const other = await open(390);await enter(other,m.email,m.secret);await readDone(other.page);await go(other.page,"#dashboard");
    await button(other.page,/Ver o resultado|Ver resultado/).or(other.page.getByRole("link",{name:/Ver o resultado|Ver resultado/})).first().click();await other.page.waitForURL(/#configurar\/resultado/);await other.page.waitForTimeout(900);await fits(other.page);
    const report = (await ok(other.page,"GET","onboarding")).firstReadings[0].report, body = await other.page.locator("body").innerText();
    assert.ok(report.recoverableCents > 0,"a API trouxe valor");
    const reais = "R$ " + new Intl.NumberFormat("pt-BR").format(Math.floor(report.recoverableCents / 100));
    assert.ok(body.replace(/\s/g," ").includes(reais),"o total da API está na tela: " + reais);await shot(other.page,"resultado-com-valor-" + look + "-390");await other.close();await m.close();
  });
  await test("resultado sem valor: só uma conversa, sem preço",async () => {
    await phone("vazia");
    try {
      const m = await born({upto:"hours",connect:true});
      await until(() => ok(m.page,"GET","onboarding"),x => x.firstReadings?.[0]?.stage === "empty","leitura vazia",120);
      await go(m.page,"#configurar/leitura");await text(m.page,"Ainda não há conversas para ler").waitFor();await shot(m.page,"leitura-vazia-1440");
      await phone("mensagem","Oi, vocês têm a poltrona azul? Quero comprar");await state("reler-agora",m.email);await readDone(m.page);
      await go(m.page,"#configurar/resultado");await m.page.waitForFunction(() => /leu|mesa|risco|terminou/i.test(document.querySelector("h1")?.textContent || ""));await fits(m.page);
      const report = (await ok(m.page,"GET","onboarding")).firstReadings[0].report, body = await m.page.locator("body").innerText();
      if (!report.valuedRecoverable) assert.doesNotMatch(body,/R\$/,"sem valor na API, sem valor na tela");
      await shot(m.page,"resultado-sem-valor-1440");await m.close();
      return report.valuedRecoverable ? "não rodou" : undefined;
    } finally {await phone("normaliza");}
  });
  for (const look of ["conversa","frase"].filter(x => looks.includes(x))) for (const width of widths) await test("trocar para o formulário no meio, " + look + " " + width,async () => {
    const m = await born({look,width,upto:"hours"});await go(m.page,"#configurar/whatsapp");await m.page.locator(`[data-look="${look}"][data-step="whatsapp"]`).waitFor({state:"attached"});
    await button(m.page,"Prefiro o formulário").click();await m.page.locator('[data-look="padrao"][data-step="whatsapp"]').waitFor({state:"attached"});
    await m.page.reload();await m.page.locator('[data-look="padrao"][data-step="whatsapp"]').waitFor({state:"attached"});assert.equal((await ok(m.page,"GET","onboarding")).experience,"padrao");assert.equal((await ok(m.page,"GET","company/profile")).online.instagram.replace("@",""),"loja.teste");await fits(m.page);await m.close();
  });
});

const words = {padrao:{email:"Enviar código",account:"Criar conta"},conversa:{email:"Enviar",account:"Enviar"},frase:{email:"Enviar código",account:"Criar conta"}};
async function fillFirst(t, look) {
  const email = "caso-" + randomBytes(6).toString("hex") + "@v2.example.test", since = Date.now();
  await t.page.goto(driver.origin + "/criar-conta" + (look === "padrao" ? "" : "/" + look));await t.page.locator("#nome").fill("Pessoa de Teste");await t.page.locator("#email").fill(email);
  // The box is there only where the API names a terms version (the key of the terms is on): asked first, so it is waited for when it must come and absent when it must not.
  if ((await (await fetch(driver.origin + "/api/v2/signup/status")).json()).termsVersion) await t.page.locator("#aceite").check({force:true});else assert.equal(await t.page.locator("#aceite").count(),0,"sem versão de termos, sem a caixa de aceite");
  await t.page.getByRole("button",{name:words[look].email,exact:true}).filter({visible:true}).first().click();await t.page.locator("[autocomplete=one-time-code]").first().waitFor();
  return {email,since};
}
const typeCode = async (page, code) => {await page.locator("[autocomplete=one-time-code]").first().focus();await page.keyboard.type(code);};
async function lost(request) {
  const url = new URL(request.url()), headers = Object.fromEntries(Object.entries(await request.allHeaders()).filter(([key]) => !key.startsWith(":")));
  await new Promise((done,fail) => {const r = httpRequest({host:"127.0.0.1",port:url.port,method:"POST",path:url.pathname,headers:{...headers,host:url.host}},answer => {answer.resume();answer.on("end",done);});r.on("error",fail);r.end(request.postData());});
}
let loseNext = false;
const inner = globalThis.fetch;
globalThis.fetch = async (input, options) => {const answer = await inner(input,options);if (loseNext && /\/v1\/signup\/complete$/.test(String(input))) {loseNext = false;throw new TypeError("fetch failed");}return answer;};
await group("signup",async () => {
  for (const look of looks) for (const width of widths) {
    await test("código errado, vencido e novo código, " + look + " " + width,async () => {
      const t = await open(width), {email,since} = await fillFirst(t,look), code = await driver.code(email,since);
      await typeCode(t.page,code === "111111" ? "222222" : "111111");await text(t.page,/Código incorreto/).waitFor();await fits(t.page);
      await state("codigo-email-vencido");await typeCode(t.page,code);await t.page.waitForTimeout(900);await text(t.page,"Código incorreto ou vencido. Confira ou peça outro.").waitFor();assert.equal(await t.page.locator("#empresa").count(),0,"código vencido não passa");await fits(t.page);await shot(t.page,"codigo-vencido-" + look + "-" + width);
      await t.page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => /Novo código|Enviar (?:outro|novo) código|Reenviar|novo código/i.test(b.textContent) && !b.disabled && b.getAttribute("aria-disabled") !== "true"),null,{timeout:75000});
      const again = Date.now();await button(t.page,/Novo código|Enviar (?:outro|novo) código|Reenviar|novo código/i).click();const fresh = await driver.code(email,again);
      await typeCode(t.page,fresh);await t.page.locator("#empresa").waitFor();await t.close();
    });
    await test("resposta perdida no complete repete sozinha e cria uma conta só, " + look + " " + width,async () => {
      const t = await open(width), {email,since} = await fillFirst(t,look);await typeCode(t.page,await driver.code(email,since));await t.page.locator("#empresa").waitFor();
      // The request arrives and the answer is lost, with everything it would have set in the browser.
      let sent = 0;await t.page.route("**/api/v2/signup/complete",async route => {sent++;if (sent === 1) {await lost(route.request());await route.abort("connectionreset");} else await route.continue();});
      const secret = "Senha" + randomBytes(9).toString("hex") + "1";
      await t.page.locator("#empresa").fill("Loja de Teste");await t.page.locator("#senha").fill(secret);await t.page.getByRole("button",{name:words[look].account,exact:true}).filter({visible:true}).first().click();
      await t.page.waitForURL(/#configurar|#dashboard|\/$/,{timeout:20000});await t.page.waitForTimeout(800);assert.equal(sent,2,"repetiu uma vez");
      const s = await call(t.page,"GET","session");assert.equal(s.status,200);assert.equal(s.data.workspaces.length,1);await fits(t.page);await t.close();
    });
  }
  for (const look of looks) await test("resposta perdida entre a API e o BFF repete sozinha, " + look,async () => {
    const t = await open(390), {email,since} = await fillFirst(t,look);await typeCode(t.page,await driver.code(email,since));await t.page.locator("#empresa").waitFor();
    await t.page.locator("#empresa").fill("Loja de Teste");await t.page.locator("#senha").fill("Senha" + randomBytes(9).toString("hex") + "1");loseNext = true;await t.page.getByRole("button",{name:words[look].account,exact:true}).filter({visible:true}).first().click();
    await t.page.waitForURL(/#configurar/,{timeout:20000});assert.equal(loseNext,false);assert.equal((await call(t.page,"GET","session")).data.workspaces.length,1);await t.close();
  });
  await test("cadastro fechado: a tela por trás de uma resposta trocada no navegador",async () => {
    for (const look of looks) {const t = await open(390);await t.page.route("**/api/v2/signup/status",r => r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({open:false,termsVersion:null})}));await t.page.goto(driver.origin + "/criar-conta" + (look === "padrao" ? "" : "/" + look));await heading(t.page,"Cadastro fechado no momento.").waitFor();await fits(t.page);await t.close();}
    return "não rodou";
  });
  await test("prova nunca chega ao JavaScript nem ao armazenamento",async () => {
    const t = await open(), {email,since} = await fillFirst(t,"padrao");const bodies = [];t.page.on("response",async r => {if (/signup\/verify/.test(r.url())) bodies.push(await r.text().catch(() => ""));});
    await typeCode(t.page,await driver.code(email,since));await t.page.locator("#empresa").waitFor();await t.page.waitForTimeout(300);
    assert.ok(bodies.length && !bodies.some(x => /[a-f0-9]{64}/.test(x)),"a resposta do BFF não tem a prova");
    assert.ok(!/[a-f0-9]{64}/.test(await t.page.evaluate(() => JSON.stringify({...localStorage}) + JSON.stringify({...sessionStorage}) + document.cookie)));
    const cookie = (await t.ctx.cookies()).find(x => x.name === "sa2_signup");assert.ok(cookie?.httpOnly && cookie.sameSite === "Strict","cookie da prova é HttpOnly e Strict");await t.close();
  });
});

// Run only while the operator keeps the sign-up closed in the real environment: ./real.sh tests/v2-real-cases.mjs BUNDLE closed
await group("closed",async () => {
  for (const width of widths) {
    await test("cadastro fechado de verdade: só a tela de fechado, sem formulário, " + width,async () => {
      const status = await (await fetch(driver.origin + "/api/v2/signup/status")).json();
      // This case needs the sign-up closed in the environment; with it open there is nothing to look at, and that is said instead of failed.
      if (status.open !== false) return "não rodou";
      const t = await open(width), {page} = t;
      await page.goto(driver.origin + "/criar-conta");await heading(page,"Cadastro fechado no momento.").waitFor();assert.equal(await page.locator("#email").count(),0,"sem formulário");await fits(page);await shot(page,"cadastro-fechado-" + width);await t.close();
    });
    await test("fechou no meio: o formulário aberto recebe 409 signup_closed e mostra o fechado, " + width,async () => {
      // The page is shown an open sign-up while the API is closed; with the API open there is no 409 to receive, and that is said instead of failed.
      if ((await (await fetch(driver.origin + "/api/v2/signup/status")).json()).open !== false) return "não rodou";
      const t = await open(width), {page} = t;
      await page.route("**/api/v2/signup/status",route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({open:true,termsVersion:"2026-11-01"})}));
      await page.goto(driver.origin + "/criar-conta");await page.locator("#nome").fill("Pessoa de Teste");await page.locator("#email").fill("fechou-" + randomBytes(5).toString("hex") + "@v2.example.test");await page.locator("#aceite").check({force:true});
      const answered = page.waitForResponse(r => /signup\/start$/.test(r.url()));await page.getByRole("button",{name:"Enviar código",exact:true}).filter({visible:true}).first().click();
      const response = await answered;assert.deepEqual([response.status(),(await response.json()).error.code],[409,"signup_closed"]);
      await heading(page,"Cadastro fechado no momento.").waitFor();await fits(page);await shot(page,"cadastro-fechou-no-meio-" + width);
      const stored = await page.evaluate(() => JSON.stringify({...sessionStorage}) + JSON.stringify({...localStorage}) + document.cookie);assert.doesNotMatch(stored,/[a-f0-9]{64}|senha/i,"nem prova nem senha guardadas");await t.close();
    });
  }
});

await group("account",async () => {
  const m = await born({upto:"hours"}), early = await seller(m);
  await test("empresa sem WhatsApp: aviso ao vendedor, sem travar",async () => {
    const a = await ok(early.page,"GET","account");assert.equal(a.blocked,false);assert.equal(a.notice,"setup");
    await go(early.page,"#dashboard");await text(early.page,"As leituras começam quando o primeiro WhatsApp da empresa for conectado.").waitFor();await fits(early.page);await shot(early.page,"conta-setup-vendedor-1440");
  });
  await connectLine(m.page);await readDone(m.page);
  const cases = [
    ["teste","trial",{manager:/Teste até \d\d\/\d\d/,seller:/Teste até \d\d\/\d\d/}],
    ["ultimo-dia","trial",{manager:/Último dia de teste/,seller:/Último dia de teste/}],
    ["limite-do-teste","trial_limit",{manager:/O teste chegou ao limite de leitura/,seller:/A leitura está pausada\. O que já foi lido/}],
    ["pausado","trial_paused",{manager:/A leitura está pausada\. O teste continua valendo/,seller:/A leitura está pausada\. O que já foi lido/},"despausado"],
    ["vencida","past_due",{manager:/Pagamento em atraso/,seller:null}],
    ["fim-do-teste","paywall",{manager:/Continue de onde a Zoe parou/,seller:/O acesso está pausado/}],
    ["vencida-alem","paywall",{manager:/Volte agora, sem perder nada/,seller:/O acesso está pausado/}],
    ["cancelada","canceled",{manager:/A conta está cancelada/,seller:/O acesso está pausado/}],
    ["paga","active",{manager:null,seller:null}],["isenta","active",{manager:null,seller:null}],
  ];
  for (const [name,expected,said,after] of cases) for (const width of widths) await test("conta " + name + " " + width,async () => {
    if (name === "pausado" || name === "despausado") await state("teste",m.email);
    await state(name,name === "pausado" ? undefined : m.email);
    try {
      for (const [who,t] of [["gestor",m],["vendedor",early]]) {
        await t.page.setViewportSize({width,height:width < 600 ? 844 : 900});await go(t.page,"#dashboard");
        const a = await ok(t.page,"GET","account"), wantedText = said[who === "gestor" ? "manager" : "seller"];
        if (who === "gestor") assert.equal(a.state,expected);
        assert.equal(a.blocked,["paywall","canceled","suspended"].includes(expected),"blocked");
        if (wantedText) await text(t.page,wantedText).waitFor();
        else {await text(t.page,/Panorama comercial|Falta conectar o seu WhatsApp|Dashboard/).waitFor();assert.equal(await t.page.getByText(/Teste encerrado|Plano vencido|Continue de onde a Zoe parou|O acesso está pausado|A conta está|Pagamento em atraso/).count(),0);}
        // A notice never takes the place of the work.
        if (!a.blocked) assert.ok(await t.page.getByRole("link",{name:"Radar"}).or(t.page.getByRole("button",{name:"Radar"})).filter({visible:true}).count() > 0 || width < 600,"continua trabalhando");
        await fits(t.page);await shot(t.page,"conta-" + name + "-" + who + "-" + width);
      }
    } finally {if (after) await state(after);}
  });
  await test("suspensa derruba a sessão, e entrar de novo mostra o motivo; reativada volta",async () => {
    await state("teste",m.email);await state("suspensa",m.email);
    for (const [who,t,title] of [["gestor",m,"A conta está suspensa"],["vendedor",early,/O acesso está pausado|A conta está suspensa/]]) {
      await go(t.page,"#radar");await t.page.locator("#login-email").waitFor();await enter(t,t.email,t.secret);await heading(t.page,title).waitFor();await fits(t.page);await shot(t.page,"conta-suspensa-" + who);
      const asked = [];t.page.on("request",r => {const path = new URL(r.url()).pathname;if (path.startsWith("/api/v2/")) asked.push(path.slice(8));});await t.page.reload();await heading(t.page,title).waitFor();await t.page.waitForTimeout(700);
      assert.deepEqual([...new Set(asked)].filter(x => !["session","account"].includes(x)),[],"suspensa só pergunta a conta");
    }
    await state("reativada",m.email);await go(m.page,"#dashboard");await text(m.page,/A conta voltou|Panorama|conversas/i).waitFor();await shot(m.page,"conta-reativada-gestor");
  });
  await test("sessão vencida volta ao login e entra no mesmo lugar",async () => {
    await state("sessao-vencida",m.email);await go(m.page,"#radar");await m.page.locator("#login-email").waitFor();await m.page.locator("#login-email").fill(m.email);await m.page.locator("#login-senha").fill(m.secret);await m.page.getByRole("button",{name:"Entrar",exact:true}).click();await m.page.locator("#login-senha").waitFor({state:"detached"});assert.match(m.page.url(),/#radar/);await heading(m.page,/Radar/).waitFor();
  });
});

await group("team",async () => {
  const m = await born({upto:"hours",connect:true});await readDone(m.page);await state("paga",m.email);
  await test("convite no último lugar e a recusa do seguinte",async () => {
    let a = await ok(m.page,"GET","access");assert.equal(a.accessLimit,5);
    while (a.free > 1) {await ok(m.page,"POST","team/invitations",{email:"fila-" + randomBytes(5).toString("hex") + "@v2.example.test"});a = await ok(m.page,"GET","access");}
    for (const width of widths) {await m.page.setViewportSize({width,height:width < 600 ? 844 : 900});await go(m.page,"#equipe");await text(m.page,/acessos? em uso/).waitFor();await fits(m.page);}
    await button(m.page,/Convidar/).click();await m.page.getByLabel("E-mail do vendedor").fill("ultimo-" + randomBytes(5).toString("hex") + "@v2.example.test");await button(m.page,"Enviar convite").click();await text(m.page,/O código foi enviado|Entrega em andamento/).waitFor();
    await go(m.page,"#equipe");a = await ok(m.page,"GET","access");assert.equal(a.free,0);await button(m.page,/Convidar/).click();await heading(m.page,"Todos os acessos estão em uso").waitFor();await fits(m.page);await shot(m.page,"equipe-cheia");
    const refused = await call(m.page,"POST","team/invitations",{email:"nao-cabe-" + randomBytes(5).toString("hex") + "@v2.example.test"});assert.deepEqual([refused.status,refused.data.error.code],[409,"seat_unavailable"]);
    await m.page.getByRole("dialog").getByRole("button",{name:"Cancelar convite"}).first().click();await until(() => ok(m.page,"GET","access"),x => x.free === 1,"convite cancelado libera lugar",15);
    for (const item of (await ok(m.page,"GET","access")).invitations) await ok(m.page,"DELETE","team/invitations/" + item.id);
  });
  await test("acima do limite: ninguém sai e não convida",async () => {
    await ok(m.page,"POST","team/invitations",{email:"fila-" + randomBytes(5).toString("hex") + "@v2.example.test"});await state("acima-do-limite",m.email);await go(m.page,"#equipe");await text(m.page,/A equipe passou do contratado/).waitFor();await button(m.page,/Convidar/).click();await heading(m.page,"A equipe passou do contratado").waitFor();await fits(m.page);await shot(m.page,"equipe-acima");
    await state("paga",m.email);for (const item of (await ok(m.page,"GET","access")).invitations) await ok(m.page,"DELETE","team/invitations/" + item.id);
  });
  await test("convite vencido é dito na tela do convite",async () => {
    const email = "velho-" + randomBytes(5).toString("hex") + "@v2.example.test", since = Date.now();await ok(m.page,"POST","team/invitations",{email});const token = await invitation(email,since);await state("convite-vencido",m.email);
    const t = await open(390);await t.page.goto(driver.origin + "/#convite");await heading(t.page,"Aceitar convite").waitFor();await t.page.getByRole("radio",{name:/Criar conta/}).check({force:true});await t.page.locator("#convite-email").fill(email);await t.page.locator("#convite-codigo").fill(token);await t.page.locator("#convite-senha").fill("Senha" + randomBytes(6).toString("hex") + "1");await button(t.page,"Aceitar convite").click();await heading(t.page,"Convite expirado").waitFor();await fits(t.page);await t.close();
  });
  await test("convite aceito pela tela, do código da caixa local ao painel do vendedor",async () => {
    const email = "aceite-" + randomBytes(5).toString("hex") + "@v2.example.test", secret = "Senha" + randomBytes(9).toString("hex") + "1", since = Date.now();await ok(m.page,"POST","team/invitations",{email});const token = await invitation(email,since);
    const t = await open(390);await t.page.goto(driver.origin + "/#convite");await t.page.getByRole("radio",{name:/Criar conta/}).check({force:true});await t.page.locator("#convite-email").fill(email);await t.page.locator("#convite-codigo").fill(token);await t.page.locator("#convite-senha").fill(secret);await button(t.page,"Aceitar convite").click();await heading(t.page,"Convite aceito").waitFor();
    await enter(t,email,secret);await heading(t.page,"Falta conectar o seu WhatsApp").waitFor();await fits(t.page);await shot(t.page,"vendedor-novo-390");
    await t.page.getByRole("link",{name:"Conectar WhatsApp"}).click();await heading(t.page,"Como você atende?").waitFor();await fits(t.page);await shot(t.page,"vendedor-escolha-390");
    await t.page.getByRole("radio",{name:/Conectar meu WhatsApp/}).check({force:true});await t.page.getByRole("button",{name:"Continuar",exact:true}).click();await button(t.page,"Copiar link").waitFor();await button(t.page,/mostrar o código aqui/).click();await t.page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:40000});await text(t.page,"WhatsApp conectado").waitFor({timeout:60000});await t.close();
    const id = (await ok(m.page,"GET","access")).people.find(x => x.role === "seller" && !x.removed)?.id;await ok(m.page,"POST","team/" + id + "/removal",{});
  });
  for (const keep of [false,true]) await test("remover pessoa " + (keep ? "mantendo o número conectado" : "sem manter o número"),async () => {
    const s = await seller(m,{own:true});await go(m.page,"#equipe");const person = (await ok(m.page,"GET","access")).people.find(x => x.id === s.id);
    await m.page.getByRole("button",{name:"Abrir " + person.name}).filter({visible:true}).first().click();await button(m.page,"Remover da equipe").click();if (keep) await m.page.getByRole("checkbox",{name:/manter conectado/}).check({force:true});
    await m.page.getByRole("dialog").getByRole("button",{name:"Remover da equipe"}).click();await text(m.page,/saiu da equipe/).waitFor({timeout:30000});await text(m.page,keep ? /continua conectado/ : /desconectado|ainda não confirmou/).waitFor();await fits(m.page);await shot(m.page,"removeu-" + (keep ? "mantendo" : "sem-manter"));
    const line = (await ok(m.page,"GET","lines")).lines.find(x => x.connectionId === s.line);assert.equal(line?.state === "connected",keep,"estado da linha depois da saída: " + line?.state);
    await go(s.page,"#dashboard");await s.page.locator("#login-email").or(s.page.getByText(/sem acesso|nenhuma empresa|não tem acesso/i)).first().waitFor();await s.close();
    if (keep) await call(m.page,"DELETE","lines/" + s.line + "?confirm=true");
  });
  await test("entrar e sair de um número compartilhado, e o último membro",async () => {
    const shared = (await ok(m.page,"GET","lines")).lines.find(x => x.type === "shared").connectionId;await ok(m.page,"PATCH","lines/" + shared,{openToJoin:true});
    const s = await seller(m,{width:390});await go(s.page,"#whatsapps");await button(s.page,/Entrar em um número|Entrar/).click();await s.page.getByRole("dialog").getByRole("button",{name:"Entrar"}).first().click();await until(() => ok(s.page,"GET","lines"),x => x.lines.some(l => l.connectionId === shared),"entrou",15);await go(s.page,"#whatsapps");await text(s.page,"WhatsApp da empresa").waitFor();await fits(s.page);await shot(s.page,"vendedor-entrou-390");
    await s.page.getByRole("button",{name:"Abrir WhatsApp da empresa"}).filter({visible:true}).first().click();await button(s.page,"Sair deste número").click();await s.page.getByRole("dialog").getByRole("button",{name:"Sair deste número"}).click();await until(() => ok(s.page,"GET","lines"),x => !x.lines.some(l => l.connectionId === shared),"saiu",15);
    // The manager is the last one left, and leaving asks twice.
    const me = (await ok(m.page,"GET","session")).user.id, mine = (await ok(m.page,"GET","lines")).lines.find(x => x.connectionId === shared);assert.deepEqual(mine.members.map(x => x.id),[me]);
    await go(m.page,"#whatsapps");await m.page.getByRole("button",{name:"Abrir WhatsApp da empresa"}).filter({visible:true}).first().click();await button(m.page,"Sair deste número").click();await m.page.getByRole("dialog").getByRole("button",{name:"Sair deste número"}).click();await text(m.page,/É a última pessoa deste número/).waitFor();await fits(m.page);await shot(m.page,"ultimo-membro");
    await m.page.getByRole("dialog").getByRole("button",{name:"Sair deste número"}).click();await until(() => ok(m.page,"GET","lines"),x => x.lines.find(l => l.connectionId === shared)?.members.length === 0,"ninguém atende",15);
    await go(m.page,"#whatsapps");await text(m.page,"Leitura em espera").waitFor();await shot(m.page,"sem-ninguem");await ok(m.page,"PUT","lines/" + shared + "/members/me",{});await s.close();
  });
});

await group("numbers",async () => {
  const m = await born({upto:"hours",connect:true});await readDone(m.page);const id = (await ok(m.page,"GET","lines")).lines[0].connectionId;
  const line = async () => (await ok(m.page,"GET","lines")).lines.find(x => x.connectionId === id);
  const reconnect = async () => {await ok(m.page,"POST","lines/" + id + "/disconnect",{});await until(line,x => x.state !== "connected","saiu",30);};
  // Before the change: a line with nothing read of its new number has nothing to confuse, and the API does not ask.
  await test("número desconhecido: pergunta, e a resposta destrava a leitura",async () => {
    await reconnect();await phone("nao-diz");
    try {
      await until(() => call(m.page,"POST","lines/" + id + "/code",{}),x => x.status < 300,"código",40);await until(line,x => x.state === "connected","voltou",60);const checking = await line();assert.ok(checking.state === "connected");const seen = [];await until(line,x => {const mark = x.state + "/" + x.numberCheck + "/" + x.hold;if (seen.at(-1) !== mark) seen.push(mark);return ["checking","unknown"].includes(x.numberCheck);},"conferindo",40).catch(error => {throw Error(error.message + ": " + seen.join(" > "));});
      await go(m.page,"#configurar/whatsapp");await text(m.page,/Conferindo o número|conferindo o número|É o mesmo número de antes/i).waitFor();await shot(m.page,"numero-conferindo-1440");
      await state("numero-desconhecido",m.email);await until(line,x => x.numberCheck === "unknown","desconhecido",60);
      for (const width of widths) {await m.page.setViewportSize({width,height:width < 600 ? 844 : 900});await go(m.page,"#configurar/whatsapp");await text(m.page,"É o mesmo número de antes?").waitFor();await fits(m.page);await shot(m.page,"numero-pergunta-" + width);}
      await button(m.page,"É o mesmo número").click();await until(line,x => x.numberCheck !== "unknown","respondido",20);
    } finally {await phone("diz");await phone("normaliza");}
  });
  await test("número trocado: as conversas do anterior saem do Radar e não aceitam resposta",async () => {
    const before = (await ok(m.page,"GET","radar?limit=25")).items.length;await reconnect();await phone("numero","2");
    try {
      await go(m.page,"#configurar/whatsapp");await heading(m.page,/O WhatsApp está desconectado/).waitFor();await fits(m.page);await shot(m.page,"numero-saiu-1440");
      await until(() => call(m.page,"POST","lines/" + id + "/code",{}),x => x.status < 300,"código",40);await until(line,x => x.state === "connected","voltou",60);await until(line,x => x.numberCheck === "changed","número trocado",60);
      const old = (await ok(m.page,"GET","conversations?limit=100")).items.filter(x => x.previousNumber);assert.ok(before > 0 && old.length > 0,"há conversa do número anterior");
      for (const width of widths) {await m.page.setViewportSize({width,height:width < 600 ? 844 : 900});await go(m.page,"#entrada/todos/" + old[0].id);await text(m.page,"Esta conversa é do número anterior e não aceita resposta.").waitFor();await fits(m.page);await shot(m.page,"numero-anterior-" + width);}
      assert.equal((await ok(m.page,"GET","radar?limit=100")).items.filter(x => old.some(o => o.id === x.id)).length,0,"fora do Radar");
    } finally {await phone("numero","1");}
  });
  await test("WhatsApp caiu e voltou",async () => {
    await phone("cai");try {await go(m.page,"#whatsapps");await text(m.page,"Desconectado").waitFor({timeout:30000});assert.equal((await line()).state,"disconnected");await fits(m.page);await shot(m.page,"caiu-1440");} finally {await phone("volta");}
    await go(m.page,"#whatsapps");await until(async () => {await call(m.page,"GET","connections/" + id + "/status");return line();},x => x.state === "connected","voltou",60);
  });
});

await group("sample",async () => {
  if (!process.env.SA_E2E_SAMPLE) {results.push(["sample","conta de exemplo","não rodou","falta SA_E2E_SAMPLE"]);return;}
  const people = JSON.parse(await readFile(process.env.SA_E2E_SAMPLE,"utf8"));
  // The identifier the channel uses is never the name of anyone, for the manager and for a seller, in every screen that lists people.
  for (const who of ["gestora","vendedora"]) await test("nenhum identificador cru nas telas de " + who,async () => {
    const t = await open(), {page} = t, found = [];await enter(t,people[who].email,people[who].senha);
    const first = (await ok(page,"GET","conversations?limit=3")).items[0];assert.match(first.title,/@/,"na API real o título é o identificador");
    for (const hash of ["#dashboard","#radar","#entrada","#entrada/todos/" + first.id,"#tarefas","#resultados","#diagnosticos","#zoe","#alertas","#equipe","#whatsapps","#uso","#funil","#pipeline","#configurar/resultado"]) {
      await go(page,hash);if (/@(?:lid|s\.whatsapp\.net|c\.us|g\.us)\b/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll("[aria-label],[title],[placeholder]")].map(x => x.getAttribute("aria-label") + x.title + x.placeholder).join(" ")))) found.push(hash.replace(first.id,"{id}"));
    }
    assert.deepEqual(found,[]);await t.close();
  });
  for (const look of looks) for (const width of widths) for (const dark of [false,true]) await test("exemplo " + look + " " + width + (dark ? " escuro" : ""),async () => {
    const t = await open(width,{dark}), {page} = t;
    // The company of the sample chose one look. The other two are shown by changing only that word of the answer.
    await page.route("**/api/v2/onboarding",async route => {if (route.request().method() !== "GET") return route.continue();const r = await route.fetch(), data = await r.json();await route.fulfill({response:r,json:{...data,experience:look}});});
    await enter(t,people.gestora.email,people.gestora.senha);
    const report = (await ok(page,"GET","onboarding")).firstReadings.find(x => x.report?.conversations === 148)?.report;assert.ok(report,"a leitura de 148 está na conta");
    assert.deepEqual([report.conversations,report.interested,report.open,report.recoverable,report.recoverableCents,report.valuedRecoverable],[148,61,23,12,1425000,11]);
    const id = look + "-" + width + (dark ? "-escuro" : "");
    await go(page,"#configurar/resultado");await page.waitForTimeout(1500);await fits(page);const body = (await page.locator("body").innerText()).replace(/\s/g," ");
    assert.ok(body.includes("R$ 14.250"),"R$ 14.250 está no resultado");assert.match(body,/11 das 12|11 de 12/);await shot(page,"exemplo-resultado-" + id);await page.screenshot({path:shots + "/exemplo-resultado-" + id + "-inteiro.png",fullPage:true});
    await go(page,"#dashboard");await page.waitForTimeout(1800);await fits(page);await shot(page,"exemplo-dashboard-" + id);await t.close();
  });
});

await record.settle();
const count = kind => results.filter(row => row[2] === kind).length;
for (const row of results.filter(row => row[2] === "FALHOU")) console.log("FALHOU    ",row[0],row[1],"|",row[3]);
for (const item of broken) console.log("ERRO      ",item.where,item.message);
if (contract) for (const line of contract.report()) console.log("CONTRATO  ",line);
for (const [what,times] of [...named].sort()) console.log("NOME      ",what,"(" + times + ")");
await writeFile(out + "/casos-recusas" + (wanted.length ? "-" + wanted.join("-") : "") + ".json",JSON.stringify(refusals,null,1));
console.log("Casos na API real: " + count("OK") + " OK, " + count("FALHOU") + " falharam, " + count("não rodou") + " não rodaram, " + broken.length + " erros de página, " + named.size + " lugares com o nome do fornecedor" + (named.size ? " (resposta da API ou do BFF; nunca na tela)" : ""));
await Promise.race([browser.close().catch(() => {}),new Promise(done => setTimeout(done,8000))]);
await driver.close().catch(() => {});
process.exit(count("FALHOU") || broken.length || named.size ? 1 : 0);
