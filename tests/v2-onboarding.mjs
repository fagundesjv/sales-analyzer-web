// Sign-up, guided WhatsApp and pending steps on the compiled bundle. Synthetic people, no provider, no e-mail.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {scenarios,startOnboarding} from "./fixtures/onboarding/server.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {measure} from "./fixtures/onboarding/hint.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
const bundle=resolve(process.argv[2]),host="onboarding-teste.localhost";
const browser=await chromium.launch({channel:"chrome"});
const forbidden=/evolution|baileys|api oficial|número de telefone|código de pareamento|Versão do painel|\bV[12]\b|\bUTC\b|US\$|provedor|fornecedor|implantação|assento|R\$ ?2\.000|token/i;
// Who is behind WhatsApp is said nowhere: not on the screen, in an attribute, in an address, in what the browser keeps or in what the BFF answers.
const vendor=new RegExp(forbidden.source.split("|").slice(0,2).join("|"),"i"),named=new Set();
const contract=process.env.SA_OPENAPI?watchContract(process.env.SA_OPENAPI):null;
recordApi(()=>{},call=>{if(vendor.test(JSON.stringify(call.response??null)+JSON.stringify([...call.answered])))named.add("API "+call.method+" "+call.path.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,"{id}"));contract?.look(call);});
async function open(web,{width=1440,height,dark=false,as,experience,touch=false}={}){
  const ctx=await browser.newContext({viewport:{width,height:height ?? (width<600?844:900)},locale:"pt-BR",reducedMotion:"reduce",permissions:["clipboard-read","clipboard-write"],...(touch?{hasTouch:true,isMobile:true}:{})});
  const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
  // What the API has turned off is not asked: the console stays clean.
  page.on("response",r=>{if(r.status()===404)errors.push("404 "+new URL(r.url()).pathname);});
  page.on("response",async r=>{const path=new URL(r.url()).pathname;if(path.startsWith("/api/v2/") && vendor.test(await r.text().catch(()=>"")+JSON.stringify(r.headers())))named.add("BFF "+path);});
  if(dark)await page.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
  let acct=null;if(as){acct=web.open(as,{experience});const {token}=acct;await ctx.addCookies([{name:"sa2_session",value:token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);}
  const t={page,ctx,errors,acct,btn:n=>page.getByRole("button",{name:n,exact:true}),head:n=>page.getByRole("heading",{name:n,exact:true}),
    async clean(name){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" ultrapassa "+width);
      assert.doesNotMatch(await page.locator("body").innerText(),forbidden,name);
      assert.doesNotMatch(await page.locator("body").innerText(),/@(?:lid|s\.whatsapp\.net|c\.us|g\.us)\b/,name+": identificador cru");
      assert.doesNotMatch(await page.evaluate(()=>document.documentElement.outerHTML+location.href+JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage})+document.cookie),vendor,name+": nome de quem está por trás do WhatsApp");},
    async close(){assert.deepEqual(errors,[]);await ctx.close();}};
  return t;
}
// The same person on the computer: same session, wide screen.
async function ctx2(t,target){const page=await t.ctx.newPage();await page.setViewportSize({width:1280,height:800});await page.goto(target);return page;}
const looks=(process.env.LOOKS || "padrao,conversa,frase").split(",");
// Every look asks for the same things in the same fields. Only the words of the buttons that move on are its own.
const words={
  padrao:{email:"Enviar código",account:"Criar conta",company:"Continuar",hours:"Confirmar horário",skip:"Pular",choice:"Continuar",later:"Continuar depois",back:"Voltar"},
  conversa:{email:"Enviar",account:"Enviar",company:"Enviar",hours:"Enviar",skip:"Pular",choice:"Enviar",later:"Continuar depois",back:"Trocar"},
  frase:{email:"Enviar código",account:"Criar conta",company:"Continuar",hours:"Está certo",skip:"Pular",choice:"Conectar o WhatsApp",later:"Continuar depois",back:"Voltar"},
};
const codeField=page=>page.locator("[autocomplete=one-time-code]").first();
async function code(page,value){await codeField(page).focus();await page.keyboard.type(value);}
// The wrong code was answered and the boxes are empty and open again: only then there is something to type in.
const open_=page=>page.waitForFunction(()=>{const e=document.querySelector("[autocomplete=one-time-code]");return e && !e.disabled && !e.readOnly && !e.value;});
async function wrongCode(page,value){const answer=page.waitForResponse(r=>r.url().endsWith("/signup/verify"));await code(page,value);await answer;}
// What takes the time the machine has: asked again until it is true, and never a fixed pause.
async function until(test,text){for(let i=0;i<150;i++){if(await test())return;await new Promise(ok=>setTimeout(ok,100));}assert.ok(await test(),text);}
const link=look=>"/criar-conta"+(look==="padrao"?"":"/"+look);
async function pick(page,label,option){await page.getByRole("combobox",{name:label}).click();await page.getByRole("option",typeof option==="string"?{name:option,exact:true}:{name:option}).first().click();}
// How each look opens what the test needs to touch. The rules behind are the same.
const openHours={
  padrao:async page=>{await page.getByRole("group",{name:"Dias de atendimento"}).waitFor();},
  conversa:async page=>{await page.getByRole("button",{name:"Escrever o horário"}).click();await page.getByRole("group",{name:"Dias de atendimento"}).waitFor();},
  frase:async page=>{await pick(page,"Dias de atendimento","escolher os dias");await page.getByRole("group",{name:"Dias de atendimento"}).waitFor();},
};
const typeEnd=async (page,value)=>{await page.getByLabel("Fecha").fill(value);await page.getByLabel("Fecha").press("Tab");};
const setEnd={padrao:typeEnd,conversa:typeEnd,frase:async (page,value)=>{await pick(page,"Fecha",Number(value.slice(0,2))+"h");}};
const radios={
  ready:async (page,t)=>{await t.page.getByRole("radio",{name:/Um número da empresa/}).waitFor();assert.ok(await t.btn("Continuar").isDisabled());},
  shared:async (page,t)=>{await page.getByRole("radio",{name:/Um número da empresa/}).check({force:true});await t.btn("Continuar").click();},
  kept:async (page,t)=>{assert.ok(await page.getByRole("radio",{name:/Um número da empresa/}).isChecked(),"Voltar não perde a escolha");},
};
const choose={padrao:radios,
  conversa:{ready:async page=>{await page.getByRole("button",{name:"Um número da empresa"}).waitFor();},shared:async page=>{await page.getByRole("button",{name:"Um número da empresa"}).click();},
    kept:async page=>{assert.equal(await page.getByRole("button",{name:"Um número da empresa"}).getAttribute("aria-pressed"),"true");}},
  frase:{ready:async (page,t)=>{assert.ok(await t.btn("Conectar o WhatsApp").isDisabled());},shared:async (page,t)=>{await pick(page,"Uso do WhatsApp",/um número da empresa/);await t.btn("Conectar o WhatsApp").click();},
    kept:async page=>{assert.match(await page.getByRole("combobox",{name:"Uso do WhatsApp"}).innerText(),/um número da empresa/);}}};
try{
  for(const look of looks)for(const [width,dark] of [[1440,false],[1024,true],[768,false],[390,true],[360,false]]){
    const web=await startOnboarding(bundle,{host}),w=words[look];
    const t=await open(web,{width,dark}),{page,btn}=t;
    const step=name=>page.locator(`[data-look="${look}"][data-step="${name}"]`).waitFor({state:"attached"});
    const send=name=>btn(name).filter({visible:true}).first();
    await page.goto(web.origin+"/");await t.head("Entrar no Sales Analyzer").waitFor();await t.clean("entrar");
    if(look==="padrao"){await page.getByRole("link",{name:"Criar conta",exact:true}).filter({visible:true}).click();assert.match(page.url(),/\/criar-conta$/);}
    else await page.goto(web.origin+link(look));
    await step("email");await t.clean("dados");
    assert.equal(await page.getByText(/sem cartão/i).count(),0);
    // Nothing leaves with a missing field, and every one of them is named.
    await send(w.email).click();for(const text of ["Informe seu nome.","Confira o e-mail.","Aceite os termos para continuar."])await page.getByText(text).first().waitFor();
    await t.clean("dados com erro");
    await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana@example");
    await page.getByRole("link",{name:"Termos de uso"}).first().click();await page.getByRole("dialog",{name:"Termos de uso"}).waitFor();await page.keyboard.press("Escape");
    await page.locator("#aceite").check({force:true});
    await send(w.email).click();assert.equal(await page.evaluate(()=>document.activeElement.id),"email","Um erro só leva ao campo");
    await page.locator("#email").fill("semrede@example.test");await page.locator("#email").press("Enter");await page.getByText(/O serviço está indisponível/).waitFor();
    await page.locator("#email").fill("limite@example.test");await page.locator("#email").press("Enter");await page.getByText("Muitos pedidos. Tente de novo em 4 minutos.").waitFor();await t.clean("muitos pedidos");
    await page.locator("#email").fill("Ana@Example.test");await page.locator("#email").press("Enter");
    await step("code");await page.getByText("Este código vale por 10 minutos.").waitFor();await page.getByText("ana@example.test").first().waitFor();await t.clean("codigo");
    assert.ok(await page.evaluate(()=>document.activeElement.autocomplete==="one-time-code"),"O foco começa no código");
    // The wait is a disabled button, and plain words where the ground is green.
    const waiting=/^Novo código em (0:\d\d|1:00)$/;
    if(look==="frase"){await page.getByText(waiting).first().waitFor();assert.equal(await page.getByRole("button",{name:waiting}).count(),0);}
    else assert.ok(await page.getByRole("button",{name:waiting}).first().isDisabled());
    await page.reload();await step("code");
    await code(page,"111111");await page.getByText("Código incorreto ou vencido. Confira ou peça outro.").waitFor();
    // The same first digit again is not lost.
    await code(page,"111112");await page.getByText("Código incorreto ou vencido. Confira ou peça outro.").waitFor();
    await code(page,"999999");await page.getByText(/Sem conexão/).waitFor();
    // Pasting fills the whole code.
    await page.evaluate(()=>navigator.clipboard.writeText("123 456"));
    await codeField(page).focus();await page.keyboard.press("ControlOrMeta+V");
    await step("account");
    // The proof of the e-mail is out of reach of any script, and only goes to the routes of the sign-up.
    const kept=(await t.ctx.cookies(web.origin+"/api/v2/signup/complete")).find(x=>x.name==="sa2_signup");
    assert.ok(kept.httpOnly && kept.sameSite==="Strict" && kept.path==="/api/v2/signup");assert.equal((await t.ctx.cookies(web.origin+"/api/v2/session")).filter(x=>x.name==="sa2_signup").length,0);
    assert.ok(!(await page.evaluate(()=>JSON.stringify([document.cookie,{...sessionStorage},{...localStorage}]))).includes(kept.value),"A prova não fica ao alcance da página");
    await send(w.account).click();for(const text of ["Informe o nome da empresa.","A senha precisa atender aos dois itens."])await page.getByText(text).first().waitFor();await t.clean("acesso");
    await page.locator("#empresa").fill("Sem resposta");await page.locator("#senha").fill("demonstracao1");await page.locator("#senha").press("Enter");
    await page.getByText(/^Não recebemos a confirmação\. Se a conta já foi criada/).waitFor();await page.getByRole("link",{name:"Entrar",exact:true}).filter({visible:true}).first().waitFor();assert.equal(await page.getByText(/já (está|foi) (em uso|usado|cadastrad)/i).count(),0);await t.clean("sem resposta");
    // A long name is said while it is typed and never cut.
    const long="Aurora Casa Móveis Planejados e Decoração de Interiores ".repeat(2).trim();await page.locator("#empresa").fill(long);await page.getByText("Use até 100 caracteres. Este tem "+long.length+".").waitFor();
    assert.equal(await page.locator("#empresa").inputValue(),long);await t.clean("nome longo");
    await page.locator("#empresa").fill(long.slice(0,97).trim());await page.getByText(long.slice(0,97).trim().length+" de 100").waitFor();await t.clean("perto do limite");
    await page.locator("#empresa").fill("Aurora Casa");
    // Reloading here keeps the step and the company. The password is never kept.
    await page.reload();await step("account");assert.equal(await page.locator("#empresa").inputValue(),"Aurora Casa");assert.equal(await page.locator("#senha").inputValue(),"");
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify({...sessionStorage,...localStorage})),/demonstracao1/);
    await page.locator("#senha").fill("demonstracao1");
    assert.equal(await page.getByText("demonstracao1").count(),0,"A senha não aparece na tela");
    await page.locator("#senha").press("Enter");await page.waitForURL(/#configurar/);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("sa2/criar-conta")),null);
    assert.deepEqual(Object.keys(web.control.last).sort(),["companyName","email","experience","name","password","proof","termsVersion","visitor"]);assert.equal(web.control.last.experience,look);assert.equal(web.control.last.termsVersion,web.control.termsVersion);
    assert.equal((await t.ctx.cookies(web.origin+"/api/v2/signup/complete")).filter(x=>x.name==="sa2_signup").length,0,"A prova usada sai");
    // Company: the name is already there. What is typed stays in this tab, and goes to the profile on the button.
    await step("company");assert.equal(await page.locator("#setup-nome").inputValue(),"Aurora Casa");await t.clean("empresa");
    assert.equal(await page.getByText("Conta criada, Ana.",{exact:true}).count(),look==="conversa"?1:0);
    // Nothing is said to be done with it while the API does not do it.
    assert.equal(await page.getByText(/entender as conversas|produto de vocês/).count(),0);if(look!=="conversa")await page.getByText(/Fica no perfil da empresa\. Você muda quando quiser\./).waitFor();
    await page.locator("#setup-presenca").fill("@aurora.casa");await pick(page,"Segmento",/^móveis e decoração$/i);
    assert.equal(await page.getByText(/^Salvo/).count(),0,"Só diz salvo o que foi para o servidor");
    await page.reload();await step("company");assert.equal(await page.locator("#setup-presenca").inputValue(),"@aurora.casa");
    await page.locator("#setup-cnpj").fill("11222333000100");await send(w.company).click();await page.getByText("Confira o CNPJ e seus dígitos verificadores.").first().waitFor();
    await page.locator("#setup-cnpj").fill("11222333000181");
    // A lost connection says so and loses nothing.
    const patch="**/api/v2/company/profile";
    await page.route(patch,r=>r.request().method()==="PATCH"?r.abort("failed"):r.continue());
    await send(w.company).click();await page.getByText(/Não foi possível conectar/).first().waitFor();await t.clean("empresa sem rede");assert.equal(await page.locator("#setup-presenca").inputValue(),"@aurora.casa");await page.unroute(patch);
    // Another tab saved first: this one starts again from the new version, without asking the person.
    const call=(path,options)=>page.evaluate(async([path,options])=>{const s=await (await fetch("/api/v2/session")).json(),r=await fetch("/api/v2/"+path,{...options,headers:{"X-V2-Context":s.user.id+"/"+s.workspace.id,"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()}});return r.json();},[path,options]);
    await call("company/profile",{method:"PATCH",body:JSON.stringify({version:(await call("company/profile")).version,section:"about",data:{about:"Outra aba"}})});
    await call("onboarding",{method:"PATCH",body:JSON.stringify({version:(await call("onboarding")).version,skip:"products"})});
    await send(w.company).click();
    await step("hours");await t.clean("horario");
    const saved=await call("company/profile"),setup=await call("onboarding");
    assert.deepEqual([saved.contact.name,saved.contact.cnpj,saved.online.instagram,saved.about.about,setup.segment,setup.steps[0].state],["Aurora Casa","11222333000181","@aurora.casa","Outra aba",{id:"varejo",text:"Móveis e decoração"},"done"]);
    assert.equal(await page.getByText(/não conta|não conto|demora/).count(),0);await page.getByText(/Fica no perfil da empresa\. Você muda quando quiser\./).first().waitFor();
    // The browser goes back and nothing is lost.
    await page.goBack();await step("company");assert.equal(await page.locator("#setup-cnpj").inputValue(),"11.222.333/0001-81");assert.equal(await page.locator("#setup-presenca").inputValue(),"@aurora.casa");
    await send(w.company).click();await step("hours");
    await openHours[look](page,t);
    await page.getByRole("button",{name:"sáb",exact:true}).click();assert.equal(await page.getByRole("button",{name:"sáb",exact:true}).getAttribute("aria-pressed"),"true");await t.clean("horario com sábado");
    // Closing before opening is the next day. The same time is refused at once, beside the field.
    await setEnd[look](page,"02:00");await page.getByText("Fecha às 02:00 do dia seguinte.").waitFor();await t.clean("horario que vira");
    await setEnd[look](page,"08:00");await page.getByText(/A abertura e o fechamento não podem ser iguais/).first().waitFor();await t.clean("horario igual");await send(w.hours).click();await step("hours");
    await setEnd[look](page,"18:00");await page.getByText(/não podem ser iguais/).first().waitFor({state:"detached"});
    const whole=look==="frase"?btn("24 horas"):page.getByRole("checkbox",{name:"24 horas"});await whole.click();if(look!=="frase")await page.getByLabel("Fecha").waitFor({state:"detached"});await t.clean("24 horas");
    await (look==="frase"?btn("Escolher o horário"):whole).click();await page.getByLabel("Fecha").waitFor();
    await page.reload();await step("hours");await openHours[look](page,t);assert.equal(await page.getByRole("button",{name:"sáb",exact:true}).getAttribute("aria-pressed"),"true","O horário fica guardado nesta aba");
    await page.getByRole("button",{name:/^Horários diferentes/}).click();await page.getByRole("group",{name:"Sábado",exact:true}).waitFor();await t.clean("semana");
    await page.getByRole("button",{name:"Mesmo horário todos os dias"}).click();
    await send(w.hours).click();
    await step("whatsapp");assert.deepEqual([(await call("company/profile")).hours.days.sab,(await call("onboarding")).steps[1].state],[{open:true,start:"08:00",end:"18:00",pause:false,pauseStart:null,pauseEnd:null},"done"]);await choose[look].ready(page,t);await t.clean("escolha");
    if(look==="padrao")await page.getByText("Número a conectar").waitFor();
    await choose[look].shared(page,t);
    if(width<=700){
      // A phone cannot scan its own screen: the computer, on this same step, or another phone.
      await btn("Copiar link").waitFor();await t.clean("computador");
      await btn("Copiar link").click();await btn("Link copiado").waitFor();const target=await page.evaluate(()=>navigator.clipboard.readText());assert.match(target,/#configurar\/whatsapp$/);
      const computer=await ctx2(t,target);await computer.getByAltText("QR Code para conectar o WhatsApp").waitFor();await computer.close();
      assert.equal(await page.locator("input[type=tel]").count(),0,"Nenhum número é pedido");
      await page.getByRole("button",{name:/mostrar o código aqui/}).click();
    }
    const qr=page.getByAltText("QR Code para conectar o WhatsApp");await qr.waitFor();
    // The code comes in the brand's colour with its mark: the picture that arrived is replaced by the redrawn one (which reads the same, see v2-brand-qr).
    await page.waitForFunction(()=>document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src").startsWith("data:image/svg+xml"),null,{timeout:8000});await t.clean("qr");
    await page.getByRole("button",{name:/Não é possível conectar novos dispositivos/}).click();await btn("Gerar outro código").click();await qr.waitFor();
    await btn("Trocar a forma de uso").or(btn("Abrir no computador")).first().click();if(width<=700)await btn("Trocar a forma de uso").click();
    await choose[look].kept(page,t);
    await send(w.later).click();await t.head("Termine a configuração").waitFor();await page.getByText("O teste ainda não começou. Os 7 dias contam de quando o WhatsApp conectar.").waitFor();await t.clean("pendências");
    await page.getByRole("link",{name:"Conectar WhatsApp"}).click();await step("whatsapp");await (width<=700?btn("Copiar link"):qr).waitFor();
    // A signed-in person does not create another account over the session, and the account keeps its look on any link.
    await page.goto(web.origin+link(look==="padrao"?"frase":"padrao"));await t.head("Você já entrou").waitFor();
    await page.goto(web.origin+"/#configurar/empresa");await step("company");
    // What was measured says nothing about the person.
    const measured=()=>new Set(web.events.flatMap(x=>x.events).map(x=>x.kind+(x.step?" "+x.step:"")));await until(()=>measured().has("left whatsapp"),"Falta o evento left whatsapp");await page.waitForTimeout(600);
    const kinds=measured();
    assert.ok(web.events.length && web.events.every(x=>!x.bad && x.experience===look),"Eventos no contrato "+JSON.stringify(web.events.find(x=>x.bad || x.experience!==look)));
    // The computer opened from the phone is measured as a computer.
    assert.deepEqual([...new Set(web.events.map(x=>x.device))].sort(),width<=700?["desktop","mobile"]:["desktop"]);
    for(const kind of ["signup_started","step_viewed email","step_error email","step_completed email","step_viewed code","step_error code","resumed code","step_completed code","step_viewed account","step_error account","resumed account","step_completed account",
      "step_viewed company","step_error company","step_completed company","step_viewed hours","step_completed hours","step_viewed whatsapp","left whatsapp"])assert.ok(kinds.has(kind),"Falta o evento "+kind);
    {const said=JSON.stringify(web.events.map(({at,...x})=>x)), found=said.match(/.{0,40}(?:ana|prado|example|aurora|123456|demonstracao).{0,20}/i)?.[0];assert.equal(found,undefined,"Nada da pessoa nos eventos: "+found);}
    assert.equal(new Set(web.events.map(x=>x.visitor)).size,1);
    await t.close();await web.close();
  }
  // Every answer of the sign-up, and where each one leaves the person.
  for(const look of looks){
    const web=await startOnboarding(bundle,{host}),w=words[look],t=await open(web,{width:look==="frase"?1440:390}),{page,btn}=t;
    const step=name=>page.locator(`[data-look="${look}"][data-step="${name}"]`).waitFor({state:"attached"}),send=name=>btn(name).filter({visible:true}).first(),entry=()=>page.getByRole("link",{name:"Entrar",exact:true}).filter({visible:true}).first();
    const identity=async email=>{await step("email");await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill(email);if(!await page.locator("#aceite").isChecked())await page.locator("#aceite").check({force:true});await send(w.email).click();await step("code");};
    const fresh=async email=>{await page.evaluate(()=>sessionStorage.removeItem("sa2/criar-conta"));await page.goto("about:blank");await page.goto(web.origin+link(look));await identity(email);};
    const account=async(company,password="demonstracao1")=>{await page.locator("#empresa").fill(company);await page.locator("#senha").fill(password);await send(w.account).click();};
    web.control.open=false;await page.goto(web.origin+link(look));await t.head("Cadastro fechado no momento.").waitFor();await entry().waitFor();assert.equal(await page.locator("input").count(),0);await t.clean(look+" fechado");
    web.control.open=true;await page.reload();
    // The code runs out on its own, and a new one opens the boxes again.
    await identity("curto@example.test");await page.getByText("Este código expirou.").waitFor();await t.clean(look+" expirado");await btn("Enviar novo código").click();await page.getByText("Este código expirou.").waitFor({state:"detached"});
    for(let i=0;i<5;i++){await wrongCode(page,"11111"+i);if(i<4)await open_(page);}
    await page.getByText("Muitas tentativas com este código.").waitFor();await t.clean(look+" tentativas");await btn("Enviar novo código").click();await page.getByText("Muitas tentativas com este código.").waitFor({state:"detached"});
    await code(page,"123456");await step("account");
    // Refused password: the field says so, and says nothing about a different one.
    await account("Aurora Casa","recusada12");await page.getByText("Esta senha não foi aceita. Escolha outra.").first().waitFor();await t.clean(look+" senha recusada");await page.locator("#senha").fill("demonstracao1");await page.getByText("Esta senha não foi aceita. Escolha outra.").waitFor({state:"detached"});
    // The terms changed: asked again here, and the new version is the one that goes.
    await account("Termos novos");await page.getByText("Os termos mudaram. Leia e aceite de novo para criar a conta.").waitFor();await t.clean(look+" termos novos");
    await send(w.account).click();await page.getByText("Aceite os termos para continuar.").first().waitFor();await page.locator("#aceite").check({force:true});await page.locator("#empresa").fill("Ja tenho conta");await send(w.account).click();
    await page.getByText("Você já tem conta.").waitFor();await entry().waitFor();await t.clean(look+" já tem conta");assert.equal(web.control.last.termsVersion,web.control.termsVersion);
    // The account was made: the way in, with the e-mail already there and out of the address.
    await fresh("criada@example.test");await code(page,"123456");await step("account");await account("Ja criada");await page.getByText(/^Sua conta já foi criada\. Entre com o e.mail e a senha que você escolheu\.$/).waitFor();await t.clean(look+" já criada");
    await entry().click();await t.head("Entrar no Sales Analyzer").waitFor();assert.equal(await page.locator("#login-email").inputValue(),"criada@example.test");assert.doesNotMatch(page.url(),/example/);await page.reload();assert.equal(await page.locator("#login-email").inputValue(),"","Só uma vez");
    // A proof that ran out goes back to the e-mail and keeps what was written.
    await fresh("prova@example.test");await code(page,"123456");await step("account");await account("Prova vencida");await step("email");await page.getByText(/A confirmação do e.mail venceu/).waitFor();await t.clean(look+" prova vencida");
    assert.equal(await page.locator("#nome").inputValue(),"Ana Prado");assert.equal(await page.locator("#email").inputValue(),"prova@example.test");await send(w.email).click();await step("code");await code(page,"123456");await step("account");assert.equal(await page.locator("#empresa").inputValue(),"Prova vencida");
    // Turned off in the API, the routes do not exist: the same as closed.
    web.control.off=true;await page.evaluate(()=>sessionStorage.removeItem("sa2/criar-conta"));await page.goto("about:blank");await page.goto(web.origin+link(look));await t.head("Cadastro fechado no momento.").waitFor();assert.equal(await page.locator("input").count(),0);
    web.control.off=false;await fresh("meio@example.test");await code(page,"123456");await step("account");
    // Closed in the middle.
    await account("Fechado agora");await t.head("Cadastro fechado no momento.").waitFor();await entry().waitFor();
    // One lost answer and one busy service are repeated alone, with the same body, and give one account.
    for(const company of ["Perdida uma vez","Ocupado"]){
      const bodies=[],note=r=>{if(r.url().endsWith("/signup/complete"))bodies.push(r.postData());};
      await fresh(company.toLowerCase().replaceAll(" ","")+"@example.test");await code(page,"123456");await step("account");page.on("request",note);await account(company);await page.waitForURL(/#configurar/);page.off("request",note);
      assert.equal(bodies.length,2,company);assert.equal(bodies[0],bodies[1]);assert.doesNotMatch(bodies[0],/proof/);await t.ctx.clearCookies();
    }
    t.errors.splice(0);await t.close();await web.close();
  }
  // A slow machine and a quick hand: what is typed at the moment the error shows goes to the right place, whole.
  for(const look of looks){
    const web=await startOnboarding(bundle,{host}),t=await open(web),{page}=t;await page.goto(web.origin+link(look));await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("rapida@example.test");await page.locator("#aceite").check({force:true});await page.locator("#email").press("Enter");
    await codeField(page).waitFor();const cdp=await t.ctx.newCDPSession(page);await cdp.send("Emulation.setCPUThrottlingRate",{rate:6});
    for(let i=0;i<4;i++){
      const shown=page.evaluate(()=>new Promise((ok,no)=>{const has=()=>document.body.innerText.includes("Código incorreto ou vencido. Confira ou peça outro.");const w=new MutationObserver(()=>{if(has()){w.disconnect();ok();}});w.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});setTimeout(()=>no(Error("sem mensagem")),14000);}));
      const answer=page.waitForRequest(r=>r.url().endsWith("/signup/verify"));if(i===0)await codeField(page).focus();await page.keyboard.type("12345"+i);assert.equal((await answer).postDataJSON().code,"12345"+i,look);await shown;
    }
    // The same on the next step: who is already in the field keeps it, and not a letter goes away to the title.
    const there=page.evaluate(()=>new Promise((ok,no)=>{const take=()=>{const e=document.getElementById("empresa");if(!e)return false;e.focus();return true;};const w=new MutationObserver(()=>{if(take()){w.disconnect();ok();}});w.observe(document.body,{subtree:true,childList:true});setTimeout(()=>no(Error("sem o campo")),14000);}));
    const good=page.waitForRequest(r=>r.url().endsWith("/signup/verify"));await page.keyboard.type("123456");assert.equal((await good).postDataJSON().code,"123456",look);
    await there;await page.keyboard.type("Aurora Casa");assert.equal(await page.locator("#empresa").inputValue(),"Aurora Casa",look+": o que foi digitado fica no campo");
    await t.close();await web.close();
  }
  // The plain form is one click away in the other two looks, on the same step and without losing a letter. It is still counted where it started.
  for(const look of looks.filter(x=>x!=="padrao")){
    const web=await startOnboarding(bundle,{host}),t=await open(web,{width:390}),{page,btn}=t;
    const at=(name,step)=>page.locator(`[data-look="${name}"][data-step="${step}"]`).waitFor({state:"attached"});
    await page.goto(web.origin+link(look));await at(look,"email");await page.locator("#nome").fill("Ana Prado");await page.locator("#email").fill("ana@example.test");await page.locator("#aceite").check({force:true});
    await btn("Prefiro o formulário").click();await at("padrao","email");assert.equal(await page.locator("#nome").inputValue(),"Ana Prado");assert.equal(await page.locator("#email").inputValue(),"ana@example.test");assert.ok(await page.locator("#aceite").isChecked());
    await btn("Enviar código").click();await at("padrao","code");await page.reload();await at("padrao","code");await code(page,"123456");await at("padrao","account");
    await page.locator("#empresa").fill("Aurora Casa");await page.locator("#senha").fill("demonstracao1");await btn("Criar conta").click();await at("padrao","company");
    const state=()=>page.evaluate(async()=>{const s=await (await fetch("/api/v2/session")).json();return (await (await fetch("/api/v2/onboarding",{headers:{"X-V2-Context":s.user.id+"/"+s.workspace.id}})).json()).experience;});
    await until(async()=>await state()==="padrao","A conta guarda a troca");
    await until(()=>web.events.some(x=>x.events.some(y=>y.kind==="switched_to_form")),"Falta o evento da troca");await page.waitForTimeout(600);const kinds=web.events.flatMap(x=>x.events.map(y=>y.kind));
    assert.equal(kinds.filter(x=>x==="switched_to_form").length,1);const before=web.events.length;assert.ok(web.events.every(x=>!x.bad && x.experience===look),"A troca não muda o modelo contado");await t.close();
    // In the middle of the setup, with a word that was not even saved yet, and again on another device.
    const a=web.open("emp",{experience:look}),cookie=[{name:"sa2_session",value:a.token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}];
    const u=await open(web);await u.ctx.addCookies(cookie);await u.page.goto(web.origin+"/#configurar");await u.page.locator(`[data-look="${look}"]`).waitFor({state:"attached"});
    await u.page.locator("#setup-presenca").fill("@aurora");await u.btn("Prefiro o formulário").click();await u.page.locator("[data-look=padrao][data-step=company]").waitFor({state:"attached"});assert.equal(await u.page.locator("#setup-presenca").inputValue(),"@aurora");
    await u.page.waitForTimeout(500);await u.close();
    const v=await open(web,{width:390});await v.ctx.addCookies(cookie);await v.page.goto(web.origin+"/#configurar");await v.page.locator("[data-look=padrao][data-step=company]").waitFor({state:"attached"});assert.equal(await v.page.locator("#setup-presenca").inputValue(),"","O que não foi salvo fica só na aba");await v.page.waitForTimeout(2800);await v.close();
    assert.equal(web.events.slice(before).flatMap(x=>x.events).filter(x=>x.kind==="switched_to_form").length,0,"Com sessão, quem registra a troca é a API");
    await web.close();
  }
  // Only the keyboard, from the first field to the code on the screen. And only the finger.
  for(const look of looks)for(const touch of [false,true]){
    const web=await startOnboarding(bundle,{host}),ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1280,height:800},locale:"pt-BR",hasTouch:touch,isMobile:touch}),page=await ctx.newPage();page.setDefaultTimeout(15000);
    const step=name=>page.locator(`[data-look="${look}"][data-step="${name}"]`).waitFor({state:"attached"}),w=words[look];
    const tabTo=async(test,arg)=>{for(let i=0;i<60;i++){await page.keyboard.press("Tab");if(await page.evaluate(([f,a])=>new Function("e","a","return "+f)(document.activeElement,a),[test,arg]))return;}throw Error(look+": o Tab não chega em "+(arg || test));};
    const byId="e.id===a",byName="(e.getAttribute('aria-label') || e.innerText || '').trim().startsWith(a)";
    const press=async name=>{if(touch)await page.getByRole("button",{name,exact:true}).filter({visible:true}).first().tap();else{await tabTo(byName,name);await page.keyboard.press("Enter");}};
    const write=async(id,text)=>{if(touch)await page.locator("#"+id).tap();else await tabTo(byId,id);assert.equal(await page.evaluate(()=>document.activeElement.id),id);await page.keyboard.type(text);};
    await page.goto(web.origin+link(look));await step("email");
    if(!touch){await page.evaluate(()=>document.activeElement.blur());}
    await write("nome","Ana Prado");await write("email","ana@example.test");
    if(touch)await page.locator("label",{has:page.locator("#aceite")}).or(page.locator("#aceite")).first().tap({position:{x:8,y:8}});else{await tabTo(byId,"aceite");await page.keyboard.press("Space");}
    assert.ok(await page.locator("#aceite").isChecked(),look+" aceite");
    if(!touch){const ring=await page.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return s.outlineStyle!=="none" || s.boxShadow!=="none" || [...(e.parentElement?.children || [])].some(x=>getComputedStyle(x).boxShadow!=="none" || getComputedStyle(x).outlineStyle!=="none");});assert.ok(ring,look+" mostra onde está o foco");}
    await press(w.email);await step("code");await codeField(page).waitFor();if(touch)await codeField(page).tap();await page.keyboard.type("123456");await step("account");
    await write("empresa","Aurora Casa");await write("senha","demonstracao1");await press(w.account);await step("company");
    if(touch){await page.locator("#setup-segmento").tap();await page.getByRole("option",{name:"Moda e acessórios"}).tap();}else{await tabTo(byId,"setup-segmento");await page.keyboard.press("Enter");await page.keyboard.type("moda");await page.keyboard.press("Enter");}
    await page.waitForFunction(()=>/moda e acessórios/i.test(document.querySelector("#setup-segmento").innerText));
    await press(w.company);await step("hours");
    await press(look==="conversa"?"Segunda a sexta, 8h às 18h":w.hours);await step("whatsapp");
    if(look==="conversa")await press("Um número da empresa");
    else if(look==="padrao"){if(touch)await page.getByRole("radio",{name:/Um número da empresa/}).tap();else{await tabTo("e.type==='radio'");await page.keyboard.press("Space");}await press("Continuar");}
    else{if(touch){await page.locator("#setup-uso").tap();await page.getByRole("option",{name:/um número da empresa/}).tap();}else{await tabTo(byId,"setup-uso");await page.keyboard.press("Enter");await page.keyboard.press("Enter");}await press("Conectar o WhatsApp");}
    if(touch){await page.getByRole("button",{name:"Copiar link"}).waitFor();await page.getByRole("button",{name:/mostrar o código aqui/}).tap();}
    await page.getByAltText("QR Code para conectar o WhatsApp").waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await ctx.close();await web.close();
  }
  const web=await startOnboarding(bundle,{host});
  for(const look of looks){
    const as=id=>({as:id,experience:look});
    // Every stop of the connection, with its own way out and no word of error when nothing went wrong.
    for(const [id,title,action,after] of [["wa-conectado","WhatsApp conectado"],["wa-falha","Não foi possível conectar","Tentar de novo",/Preparando o código|Esperando a leitura/i],["wa-pausado","O código expirou","Gerar outro código",/Esperando a leitura/i],["wa-saiu","O WhatsApp está desconectado","Gerar código",/Esperando a leitura/i],["wa-conferindo","WhatsApp conectado"],
      ["wa-reconectando","Reconectando"],["wa-desligado","WhatsApp ainda não disponível"]]){
      const t=await open(web,as(id));await t.page.goto(web.origin+scenarios[id].go);await t.page.getByText(title,{exact:true}).first().waitFor({timeout:25000});await t.clean(look+" "+id);
      if(id==="wa-pausado" || id==="wa-reconectando")assert.equal(await t.page.getByText(/erro|falh|não foi possível/i).count(),0,"Não é erro");
      if(!["wa-falha","wa-pausado","wa-saiu"].includes(id))assert.equal(await t.page.getByAltText("QR Code para conectar o WhatsApp").count(),0);
      if(id==="wa-conferindo")await t.page.getByText(/onferindo o número/).first().waitFor();
      if(id==="wa-desligado")assert.equal(await t.page.getByRole("button",{name:/Conectar|Tentar|Gerar/}).count(),0);
      if(action){await t.btn(action).click();await t.page.getByText(after).first().waitFor();}
      await t.close();
    }
    {const t=await open(web,as("wa-conecta"));await t.page.goto(web.origin+"/#configurar/whatsapp");await t.page.getByAltText("QR Code para conectar o WhatsApp").waitFor();
      await t.page.getByText("WhatsApp conectado",{exact:true}).first().waitFor({timeout:30000});await t.btn("Acompanhar a leitura").click();await t.page.getByText("A Zoe está lendo suas conversas").first().waitFor({timeout:25000});
      await t.btn("Ir para o Dashboard").first().click();await t.page.getByText(/^Teste até \d\d\/\d\d$/).waitFor();assert.equal(await t.page.getByRole("link",{name:"Conectar WhatsApp"}).count(),0);await t.close();}
    // Where the API has no accesses, nobody is asked how the team uses WhatsApp: the step goes straight to the code, with lines and without them.
    for(const id of ["wa-direto","wa-antigo"]){const t=await open(web,as(id)),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:25000});
      assert.equal(await page.getByText(/Cada vendedor usa|cada vendedor usa|Trocar a forma de uso|número por vendedor/).count(),0,look+" "+id);
      assert.equal(await page.getByText("Um número da empresa").count(),0,look+" "+id+": ninguém respondeu o que não foi perguntado");await t.clean(look+" "+id);await t.close();}
    // The step is done since the first connection. A line that left is not told as connected beside the words that it left.
    for(const [id,title] of [["wa-saiu","O WhatsApp está desconectado"],["lei-caiu","O WhatsApp desconectou"]]){const t=await open(web,as(id)),{page}=t;await page.goto(web.origin+scenarios[id].go);await page.getByText(title).first().waitFor();await page.waitForTimeout(300);
      assert.equal(await page.getByText("Conectado",{exact:true}).filter({visible:true}).count(),0,look+" "+id+": não diz conectado");assert.equal(await page.getByText("conecta no próximo passo").count(),0,look+" "+id);await t.close();}
    // The way the team uses it is kept in the line.
    {const t=await open(web,as("wa-escolha")),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await choose[look].ready(page,t);await choose[look].shared(page,t);await page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:25000});
      const kept=await page.evaluate(async()=>{const s=await (await fetch("/api/v2/session")).json();return (await (await fetch("/api/v2/lines",{headers:{"X-V2-Context":s.user.id+"/"+s.workspace.id}})).json()).lines;});assert.deepEqual(kept.map(x=>[x.type,x.members.length]),[["shared",1]]);await t.close();}
    // No seat left for who connects: said with the number, and the way to more.
    {const t=await open(web,as("wa-lotado")),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await choose[look].ready(page,t);await choose[look].shared(page,t);await page.getByText("Todos os acessos estão em uso. São 0 nesta empresa.").waitFor();await page.getByRole("link",{name:"Contratar"}).waitFor();await t.clean(look+" lotado");await t.close();}
    // The same number or another one: nothing is read before the answer.
    for(const same of [true,false]){const t=await open(web,{...as("wa-numero"),width:390}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.getByText("É o mesmo número de antes?").first().waitFor();await t.clean(look+" número");
      await t.btn(same?"É o mesmo número":"É outro número").click();await page.getByText("WhatsApp conectado",{exact:true}).first().waitFor();await t.close();}
    // Nothing of the setup asks for a phone number to connect: the connection is only by QR Code.
    for(const id of ["wa-qr","wa-preparando","wa-conecta","wa-pausado"])for(const width of [390,1440]){const t=await open(web,{...as(id),width});await t.page.goto(web.origin+"/#configurar/whatsapp");await t.page.locator("[data-step=whatsapp]").waitFor({state:"attached"});
      await t.page.waitForTimeout(400);assert.equal(await t.page.locator("input[type=tel]").count(),0);await t.clean(look+" "+id+" "+width);await t.close();}
    // Reading: real progress, every stop with its own way out.
    {const t=await open(web,{...as("lei-andamento"),width:390}),{page}=t;await page.goto(web.origin+"/#configurar");await page.getByText("A Zoe está lendo suas conversas").first().waitFor();
      await page.getByText("Pode fechar esta página. A leitura continua.").first().waitFor();assert.equal(await page.getByText(/Avisamos|avisa por e.mail/).count(),0,"A API não manda esse e-mail");await page.getByText("Pediu o orçamento e ficou sem resposta").first().waitFor();
      const read=async()=>Number((await page.getByText(/\d+ de 148/).first().innerText()).match(/(\d+) de 148/)[1]);
      const before=await read();await until(async()=>await read()>before,"O progresso vem da API");
      await t.btn(look==="conversa"?"Informar números internos":"informar números internos").click();await page.getByLabel("Número 1").fill("119");await t.btn("Salvar números").click();await page.getByText("Inclua o DDD.").waitFor();
      await page.getByLabel("Número 1").fill("11977776666");await t.btn("Salvar números").click();await page.getByRole("dialog").waitFor({state:"detached"});await page.getByText(/1 número fora da leitura/).waitFor();
      await t.clean(look+" leitura");await t.btn("Ir para o Dashboard").first().click();await t.head("A Zoe está lendo suas conversas").waitFor();await page.getByRole("link",{name:"Acompanhar a leitura"}).waitFor();await t.close();}
    for(const [id,title,action,after] of [["lei-fila","A leitura já vai começar",null,null],["lei-historico","A Zoe está lendo suas conversas",null,null],["lei-sem-total","A Zoe está lendo suas conversas",null,null],
      ["lei-falhou","A leitura foi interrompida","Tentar de novo","A leitura já vai começar"],["lei-demais","A leitura foi interrompida","Tentar de novo","A leitura já vai começar"],["lei-caiu","O WhatsApp desconectou","Reconectar WhatsApp",null],["lei-duas","A Zoe está lendo suas conversas",null,null],
      ["lei-hold-setup","Falta conectar o WhatsApp","Conectar WhatsApp",null],["lei-sem-ninguem","Ninguém atende por este número","Abrir WhatsApps",null],["lei-numero","Falta confirmar o número","Abrir o WhatsApp","É o mesmo número de antes?"],["lei-hold-pausa","A leitura está pausada","Ir para o Dashboard",null],["lei-hold-limite","O teste chegou ao limite de leitura","Ir para o Dashboard",null],["lei-hold-teste","O teste terminou","Ir para o Dashboard",null],
      ["lei-hold-cancelada","A conta está cancelada","Ir para o Dashboard",null],["lei-hold-suspensa","A conta está suspensa",null,null],["lei-concluida","Leitura concluída","Ver o resultado",null]]){
      const t=await open(web,{...as(id),width:390,dark:true});await t.page.goto(web.origin+scenarios[id].go);await t.page.getByText(title,{exact:true}).first().waitFor();await t.clean(look+" "+id);
      if(id==="lei-demais")await t.page.getByText("Há mensagens demais para ler de uma vez. Tente de novo em alguns minutos.").waitFor();
      if(id==="lei-hold-pausa")await t.page.getByText("O teste continua valendo.").waitFor();
      if(id==="lei-sem-total"){assert.equal(await t.page.getByText(/de \d+ conversas|%|Montar o Radar|Buscar o histórico|e.mail/).count(),0,"Sem contagem, etapa ou e-mail na API, nada disso na tela");
        await t.page.getByText("Pode fechar esta página. A leitura continua.").first().waitFor();}
      assert.equal(await t.page.getByText(/R\$/).count(),0);
      if(action){await t.btn(action).filter({visible:true}).last().click();if(after)await t.page.getByText(after).first().waitFor();}
      await t.close();
    }
    {const t=await open(web,as("lei-vazia"));await t.page.goto(web.origin+"/#configurar/leitura");await t.page.getByText("Ainda não há conversas para ler").first().waitFor();await t.page.getByText(/A leitura tenta de novo às \d{2}:\d{2}\./).first().waitFor();
      assert.equal(await t.page.getByText(/período maior/).count(),0,"A API só lê 7 dias");await t.clean(look+" vazia");
      await t.page.getByRole("button",{name:/Conectar outro número/}).click();await t.page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:25000});await t.page.goto(web.origin+"/#configurar/leitura");
      await t.page.getByRole("button",{name:/Tentar agora/}).click();await t.page.getByText("A leitura já vai começar").first().waitFor();await t.close();}
    {const t=await open(web,as("lei-vazia"));await t.page.goto(web.origin+"/#configurar/leitura");await t.page.getByRole("button",{name:/Esperar novas conversas/}).click();await t.head("Termine a configuração").waitFor();await t.close();}
    {const t=await open(web,as("lei-vazia-fim"));await t.page.goto(web.origin+"/#configurar/leitura");await t.page.getByRole("button",{name:/Tentar agora/}).waitFor();assert.equal(await t.page.getByRole("button",{name:/Esperar novas|Conectar outro/}).count(),0,"Só o que a API deixa");await t.close();}
    // Result: the sum says when it is partial, the count takes its place without it, and today only what was read. Nothing is said twice or made up.
    const whole="A soma dos preços que a sua equipe passou e ficaram sem desfecho.",part="Com preço em 9 das 12 conversas.",read="A Zoe leu 148 conversas.";
    for(const width of [1440,360])for(const [id,title,big,under,action,bubble] of [["res",read,null,null,"Abrir as conversas","vcs parcelam em quantas vezes?"],["res-mudo",read,null,null,"Abrir as conversas",null],["res-vazio",read,null,null,"Abrir conversas",null],
      ["res-contagem","Doze vendas ainda estão na mesa.","12",null,"Responder a Marina","vcs parcelam em quantas vezes?"],["res-valor","Doze vendas ainda estão na mesa.",/^R\$\s18\.420$/,part,"Responder a Marina","vcs parcelam em quantas vezes?"],
      ["res-total","Doze vendas ainda estão na mesa.",/^R\$\s18\.420$/,whole,"Responder a Marina","vcs parcelam em quantas vezes?"],["res-sem-valor","Doze vendas ainda estão na mesa.","12",null,"Responder a Marina","vcs parcelam em quantas vezes?"],["res-sem-prova","Doze vendas ainda estão na mesa.","12",null,"Responder a Marina","vcs parcelam em quantas vezes?"],
      ["res-grande","48 vendas ainda estão na mesa.",/^R\$\s1\.842\.000,50$/,whole,"Responder a Marina","vcs parcelam em quantas vezes?"],["res-uma","Uma venda ainda está na mesa.",/^R\$\s3\.890$/,whole,"Responder a Marina","vcs parcelam em quantas vezes?"],
      ["res-sem-nome","Doze vendas ainda estão na mesa.","12",null,"Abrir a primeira conversa","+55 11 9000-0000"],["res-resposta","Doze vendas ainda estão na mesa.",/^R\$\s18\.420$/,whole,"Responder a Marina","pronta para enviar"]]){
      const t=await open(web,{...as(id),width}),{page}=t;await page.goto(web.origin+"/#configurar/resultado");await page.getByRole("button",{name:action,exact:true}).waitFor();
      await page.waitForFunction(title=>document.querySelector("h1")?.textContent===title,title);
      if(big)await page.getByText(big,{exact:true}).filter({visible:true}).first().waitFor();if(bubble)await page.getByText(bubble).first().waitFor();
      await t.clean(look+" "+id);
      for(const text of [whole,part])assert.equal(await page.getByText(text).count(),text===under?1:0,look+" "+id+" "+text);
      if(!under)assert.equal(await page.getByText(/R\$\s?\d{2}\.\d{3}/).count(),0,"Sem cobertura na API, sem soma na tela");
      assert.equal(await page.getByText(/Alta prioridade|recuperad[oa]s?\b|@lid/).count(),0,look+" "+id);
      if(id!=="res-resposta")assert.equal(await page.getByText(/pronta para enviar|Deixei/).count(),0,"Sem resposta pronta na API, nada dela na tela");
      if(look==="padrao" && id==="res"){
        const thread=page.locator("[data-thread] p").filter({visible:true});assert.equal(await thread.count(),width<700?3:5,"As últimas mensagens de verdade");
        assert.deepEqual(await thread.locator("mark").allInnerTexts(),["vcs parcelam em quantas vezes?"]);for(const line of await thread.allInnerTexts())assert.match(line,/\d{1,2}:\d{2}|\d{2}\/\d{2}/);
        assert.equal(await page.getByText("à vista fica 3.890").filter({visible:true}).count(),1,"O que saiu daqui conta uma vez");assert.equal(await page.getByText("oi, vi a poltrona no instagram").count(),0);
      }
      if(look==="padrao" && id==="res-mudo")assert.equal(await page.locator("[data-thread]").count(),0,"Sem mensagem na API, sem janela vazia");
      if(id==="res-contagem")await page.getByText("Comece por quem está esperando resposta.").waitFor().catch(()=>{if(look==="padrao")throw Error("Sem a vez na tela");});
      assert.equal(await page.getByText(/resposta de fechar/).count(),0);
      if(id==="res-valor" && width===1440){assert.equal(await page.getByText(/^R\$\s0$|^-$|^—$/).count(),0);if(look==="padrao")assert.equal(await page.getByText("R$ 2.745").count(),0);}
      if(look==="padrao" && width===1440 && big && under){
        const boxes=await page.evaluate(()=>{const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};const big=document.querySelector("[style*='--len']"),range=document.createRange();range.selectNodeContents(big);
          return {big:box(range),size:parseFloat(getComputedStyle(big).fontSize),zoe:box([...document.querySelectorAll("aside img")].find(x=>x.width>90)),width:innerWidth};});
        assert.ok(boxes.big.right<=boxes.width,"O valor cabe na janela");
        // The digits start about a quarter of the font below the line box.
        assert.ok(boxes.big.right<=boxes.zoe.left || boxes.big.top+boxes.size*.24>=boxes.zoe.bottom-1,"O valor não encosta na Zoe "+id+JSON.stringify(boxes));
      }
      if(look==="padrao" && id==="res-contagem")assert.equal(await page.getByText("12",{exact:true}).count(),1,"O mesmo número não aparece duas vezes");
      await t.close();
    }
    for(const width of [1440,390]){const t=await open(web,{...as("res-zero"),width}),{page}=t;await page.goto(web.origin+"/#configurar/resultado");await page.getByText("Nenhuma venda em risco agora").first().waitFor();await page.getByText("Para ler as próximas, peça uma nova leitura quando quiser.").waitFor();await t.clean(look+" res-zero");
      if(look==="padrao")assert.ok(await page.locator("aside img").last().isVisible(),"A Zoe também está no celular");
      await t.btn("Abrir conversas").click();await page.waitForURL(/#entrada/);await t.close();}
  }
  {const t=await open(web,{as:"res-zero-agenda"}),{page}=t;await page.goto(web.origin+"/#configurar/resultado");await page.getByText("As próximas conversas entram na leitura sozinhas.").waitFor();await t.close();}
  for(const [id,text] of [["res-espera","Comece por quem está esperando resposta."],["res-sem-espera","Comece por estas conversas."]]){const t=await open(web,{as:id}),{page}=t;await page.goto(web.origin+"/#configurar/resultado");await page.getByText(text).waitFor();await t.close();}
  // Result: one visit, the first conversation and the win beside the real screens, and it does not come back.
  {const t=await open(web,{as:"res-dash"}),{page}=t;await page.goto(web.origin+"/#dashboard");await page.getByText("12 vendas para recuperar").waitFor();await t.clean("resultado no dashboard");
    await page.getByRole("link",{name:"Ver o resultado"}).click();await t.head("Doze vendas ainda estão na mesa.").waitFor();
    await t.btn("Responder a Marina").click();await page.getByRole("article",{name:/^Atendimento de /}).waitFor();const tour=page.getByRole("complementary",{name:"Primeiros passos"});
    await tour.getByText("Leia o que travou a venda").waitFor();await t.clean("tour");await tour.getByRole("button",{name:"Próximo"}).click();
    await tour.getByText("Registre o ganho").waitFor();await tour.getByRole("button",{name:"Ver Ganhos"}).click();await t.head("Ganhos").waitFor();assert.equal(await tour.count(),0);
    await page.goto(web.origin+"/#dashboard");await t.head("Visão geral").waitFor();await page.waitForTimeout(400);assert.equal(await page.getByText("A primeira leitura terminou").count(),0,"Só uma vez por pessoa");await t.close();}
  // An invited seller always has the plain look: the own number, or one that was released.
  {const t=await open(web,{as:"ven-escolha",experience:"conversa",width:390}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.locator("[data-look=padrao]").waitFor({state:"attached"});await t.head("Como você atende?").waitFor();
    await page.getByRole("radio",{name:/Usar um número da empresa/}).check({force:true});await page.getByText("Você passa a ver todas as conversas do número escolhido.").waitFor();
    assert.ok(await t.btn("Usar este número").isDisabled());await page.getByRole("radio",{name:/Comercial/}).check({force:true});await t.clean("liberados");
    await t.btn("Usar este número").click();await t.head("Tudo certo").waitFor();await page.getByText("Você atende pelo número Comercial.").waitFor();await t.close();}
  {const t=await open(web,{as:"ven-nenhum"}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await t.head("Como você atende?").waitFor();
    assert.ok(await page.getByRole("radio",{name:/Usar um número da empresa/}).isDisabled());await page.getByRole("radio",{name:/Conectar meu WhatsApp/}).check({force:true});
    await t.btn("Continuar").click();await t.head("Conecte o seu WhatsApp").waitFor();await page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:25000});assert.deepEqual(await page.locator("main").getByText(/\bteste\b|\bplano\b/i).allInnerTexts(),[]);await t.close();}
  {const t=await open(web,{as:"ven-cheio"}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.getByText("O limite de números da empresa foi atingido.").waitFor();assert.ok(await page.getByRole("radio",{name:/Conectar meu WhatsApp/}).isDisabled());await t.close();}
  {const t=await open(web,{as:"ven-saiu"}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await t.head("O WhatsApp está desconectado").waitFor();await t.btn("Gerar código").click();await page.getByAltText("QR Code para conectar o WhatsApp").waitFor({timeout:25000});await t.close();}
  {const t=await open(web,{as:"ven-dash",width:390}),{page}=t;await page.goto(web.origin+"/#dashboard");await t.head("Falta conectar o seu WhatsApp").waitFor();await t.clean("vendedor sem número");await page.getByRole("link",{name:"Conectar WhatsApp"}).click();await t.head("Como você atende?").waitFor();await t.close();}
  for(const [id,text,trial] of [["pend-dados","Faltam 3 itens",/^Teste até \d\d\/\d\d$/],["pend-2dias","Faltam 3 itens",/^Teste até \d\d\/\d\d$/],["pend-ultimo",null,"Último dia de teste"],["pend-completo",null,null],["pend-antiga",null,null]]){
    const t=await open(web,{as:id,width:390});await t.page.goto(web.origin+"/#dashboard");await t.head("Visão geral").waitFor();
    assert.equal(await t.page.getByText(/^Faltam? \d/).count(),text?1:0,id);assert.equal(await t.page.getByText(/Teste até|Último dia/).count(),trial?1:0,id);assert.equal(await t.page.getByText(/dias? de teste/).count(),trial==="Último dia de teste"?1:0,"Nada é contado na tela");
    if(trial)await t.page.getByText(trial,{exact:true}).waitFor();await t.clean(id);
    if(text){await t.page.getByRole("button",{name:/Faltam 3 itens/}).click();await t.page.getByText("Deixado para depois").waitFor();await t.clean(id+" aberto");}
    await t.close();
  }
  // The day shown is the last whole one, as the API wrote it, and the seller sees it and nothing else of the plan.
  {const t=await open(web,{as:"pend-vendedor"});await t.page.goto(web.origin+"/#dashboard");const day=(await t.page.evaluate(async()=>{const s=await (await fetch("/api/v2/session")).json();return (await (await fetch("/api/v2/account",{headers:{"X-V2-Context":s.user.id+"/"+s.workspace.id}})).json()).trialLastDay;}));
    await t.page.getByText("Teste até "+day.slice(8)+"/"+day.slice(5,7),{exact:true}).waitFor();assert.equal(await t.page.getByText(/plano|Continuar com/).count(),0,"Vendedor não vê plano");assert.equal(await t.page.getByText(/^Faltam? \d/).count(),0);
    await t.page.goto(web.origin+"/#configurar");await t.page.waitForURL(/#dashboard$/);await t.close();}
  // The week and the tree follow what is filled, and the example never contradicts it.
  {const t=await open(web,{as:"hor"}),{page}=t;await page.goto(web.origin+"/#configurar");await page.getByRole("group",{name:"Dias de atendimento"}).waitFor();assert.equal(await page.getByText(/demora|a espera começa/).count(),0,"Sem conta na API, sem o exemplo");await t.close();}
  {const t=await open(web,{as:"emp-zoe"}),{page}=t;await page.goto(web.origin+"/#configurar");await page.getByText("A Zoe usa isso para entender as conversas.").waitFor();await page.getByText("Com o ramo eu sei o que é produto de vocês quando aparecer na conversa.").waitFor();assert.equal(await page.getByText(/ramo e o Instagram/).count(),0);await t.close();}
  {const t=await open(web,{as:"hor-noite"}),{page}=t;await page.goto(web.origin+"/#configurar/horario");await page.getByText("Fecha às 02:00 do dia seguinte.").waitFor();assert.equal(await page.getByText(/Precisa ser depois/).count(),0);assert.ok(await page.locator("aside i b").count()>20,"A virada é pintada");await t.clean("virada");await t.close();}
  {const t=await open(web,{as:"hor-24"}),{page}=t;await page.goto(web.origin+"/#configurar/horario");assert.ok(await page.getByRole("checkbox",{name:"24 horas"}).isChecked());assert.equal(await page.getByLabel("Fecha").count(),0);await t.clean("24 horas");
    await page.getByRole("button",{name:/^Horários diferentes/}).click();assert.equal(await page.getByRole("group",{name:"Sábado",exact:true}).getByText("Dia todo").count(),1);await t.close();}
  {const t=await open(web,{as:"hor-conta"}),{page}=t;await page.goto(web.origin+"/#configurar");await page.getByText("Não conta como demora:").waitFor();await page.getByText(/a espera começa segunda, às 8h/).waitFor();
    await page.getByRole("button",{name:"dom",exact:true}).click();await page.getByText(/a espera começa domingo, às 8h/).waitFor();
    await page.getByRole("button",{name:"sáb",exact:true}).click();await page.getByLabel("Fecha").fill("22:00");await page.getByLabel("Fecha").press("Tab");await page.getByText("Não conta como demora:").waitFor({state:"detached"});await t.close();}
  {const t=await open(web,{as:"wa-muitos"}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.getByRole("radio",{name:/Cada vendedor usa o seu/}).check({force:true});await page.getByText("mais 9").waitFor();
    assert.equal(await page.getByText("convide depois").count(),2);await page.getByRole("radio",{name:/Um número da empresa/}).check({force:true});await page.getByText("conecta no próximo passo").waitFor();await t.close();}
  {const t=await open(web,{as:"wa-sem-total"}),{page}=t;await page.goto(web.origin+"/#configurar/whatsapp");await page.getByRole("radio",{name:/Um número da empresa/}).check({force:true});await page.getByText("conecta no próximo passo").waitFor();
    assert.equal(await page.getByText("convide depois").count(),0,"Sem total na API, só aparece quem existe");await t.close();}
  // Links: an unknown one is the plain look, and none of them is indexed.
  {const t=await open(web),{page}=t;for(const path of ["/criar-conta","/criar-conta/","/criar-conta/inexistente"]){await page.goto(web.origin+path);await page.locator("[data-look=padrao][data-step=email]").waitFor({state:"attached"});
    assert.match(await page.locator("meta[name=robots]").getAttribute("content"),/noindex/);}await t.close();}
  // Measuring never gets in the way: off, down or limited, the screen does not wait, show or repeat anything.
  for(const mode of ["off","down","limit"]){const quiet=await startOnboarding(bundle,{host});quiet.events.mode=mode;
    const t=await open(quiet),{page}=t;await page.goto(quiet.origin+"/criar-conta");await page.locator("#nome").fill("Ana Prado");await until(()=>quiet.events.length>=1,"O envio foi tentado");
    await page.locator("#email").fill("ana@example.test");await page.locator("#aceite").check({force:true});await page.locator("#email").press("Enter");await codeField(page).waitFor();
    await until(()=>quiet.events.length>=1,"O envio foi tentado");await page.waitForTimeout(3200);if(mode==="limit")assert.equal(quiet.events.length,1,"O limite cala o envio");assert.equal(await page.getByRole("alert").filter({hasText:/\S/}).count(),0);await t.close();await quiet.close();}
  // Account: nothing is said when the API has it off, the manager acts, the seller only waits, and no value appears.
  {const t=await open(web,{as:"pend-completo"}),{page}=t;await page.goto(web.origin+"/#dashboard");await t.head("Visão geral").waitFor();
    // The hidden mobile menu always contains “Plano e créditos”. Only visible notices count.
    assert.equal(await page.getByText(/teste|plano|pagamento/i).filter({visible:true}).count(),0);await t.close();}
  // A block is a pop-up in front of the page the person was on, over the real shell with only the drawing of a page. It does not close, and nothing behind it can be reached or read.
  const pop=(page,title)=>page.getByRole("dialog",{name:title});
  async function behind(t,id){const {page}=t;
    // The first thing read is the title, and the ring of focus only shows to who uses the keyboard.
    assert.ok(await page.evaluate(()=>(()=>{const e=document.activeElement,s=e && getComputedStyle(e);return !!e && e.hasAttribute("data-autofocus") && s.outlineStyle==="none" && s.boxShadow==="none";})()),id+": o foco inicial é o título e nenhum anel é desenhado");
    assert.ok(await page.evaluate(()=>{const shell=document.querySelector("[inert]");return !!shell && shell.getAttribute("aria-hidden")==="true" && getComputedStyle(shell).filter.includes("blur") && getComputedStyle(shell).pointerEvents==="none";}),id+": o fundo é inerte, fora do leitor e desfocado");
    assert.doesNotMatch(await page.locator("[inert]").first().innerText(),/R\$|Marina|Rafael|Bianca|Paulo|[0-9]{3}/,id+": nenhum dado atrás do desfoque");
    await page.keyboard.press("Escape");await page.waitForTimeout(200);assert.ok(await page.getByRole("dialog").isVisible(),id+": Esc não fecha");
    await page.mouse.click(4,4);await page.waitForTimeout(200);assert.ok(await page.getByRole("dialog").isVisible(),id+": clique fora não fecha");
    assert.equal(await page.getByRole("dialog").getByRole("button",{name:/fechar/i}).count(),0,id+": sem X");
    for(let n=0;n<8;n++){await page.keyboard.press("Tab");assert.ok(await page.evaluate(()=>!!document.activeElement?.closest("dialog,[role=dialog]")),id+": o foco fica no pop-up");}}
  const asLink=(page,name)=>page.getByRole("button",{name,exact:true}).or(page.getByRole("link",{name,exact:true})).filter({visible:true}).first();
  for(const width of [390,1440])for(const [id,title,action,over,big] of [["pay-gestor","Continue de onde a Zoe parou",/^Continuar com \d+ acessos$/,"Para recuperar agora","R$ 14.250"],["pay-cancelada","A conta está cancelada","Reativar a conta","Para recuperar agora","R$ 14.250"],
      ["pay-venceu","Volte agora, sem perder nada","Regularizar","Para recuperar agora","R$ 14.250"],["pay-negado","O acesso está pausado","Continuar com um plano","Vendas confirmadas","R$ 1.875"]]){
    const t=await open(web,{as:id,width}),{page}=t;web.calls.length=0;await page.goto(web.origin+"/#radar");await pop(page,title).waitFor();await t.clean(id+" "+width);
    const box=pop(page,title),main=page.getByRole("button",{name:action});await box.getByText(over,{exact:true}).first().waitFor();await box.getByText(big,{exact:true}).first().waitFor();assert.equal(await page.getByText(/recuperad[oa]s?\b/).count(),0);
    assert.equal(await page.getByText(/cartão|Pix|boleto|Asaas|por mês|\/ ?mês|R\$ ?250|R\$ ?750/i).count(),0,id+" não mostra preço nem marca");
    assert.ok(web.calls.every(call=>["GET account","GET summary","GET onboarding","GET access"].includes(call)),id+": só o que a conta bloqueada entrega: "+web.calls.join(","));
    {const pw=await page.locator("[data-pw]").boundingBox(),end=await main.boundingBox(),more=await asLink(page,"Dados da empresa").boundingBox(),out=await asLink(page,"Sair").boundingBox();
      if(width===1440){assert.ok(pw.width>=1000 && pw.width<=1020 && pw.height<=600,id+": o pop-up tem 1016 por 592: "+pw.width+"x"+pw.height);assert.ok(await box.getByText(id==="pay-negado" ? "Conversas lidas" : "Lidas",{exact:true}).isVisible(),id+": o contador de lidas");}
      else assert.ok(pw.width<=390 && pw.width>=330,id+": a gaveta ocupa a largura do celular: "+pw.width);
      assert.ok(end.width>=280,id+": o botão principal ocupa a largura da coluna");assert.ok(Math.abs(more.y-out.y)<6 && more.y>end.y,id+": Dados da empresa e Sair na mesma linha, embaixo");
      const zoe=await page.locator("[data-pw] > span").first().boundingBox(),head=await page.locator("[data-pw] h2").first().boundingBox();assert.ok(zoe.y+zoe.height<=pw.y+190 && (zoe.x+zoe.width<=head.x || zoe.y+zoe.height<=head.y+4 || zoe.y+zoe.height<=pw.y+170),id+": Zoe não cobre o título");}
    await behind(t,id+" "+width);
    if(id==="pay-gestor"){
      // The stepper starts at what is in use, never goes under it, and the number goes to the screen of contracting.
      const field=box.locator("input").first(),start=Number(await field.inputValue());assert.ok(start>=1,"o passador começa nos acessos em uso");
      await box.getByRole("button",{name:/diminuir|menos|−|-/i}).first().click({trial:true}).catch(()=>{});await field.fill(String(start-1));await field.press("Tab");assert.equal(Number(await field.inputValue()),start,"nunca abaixo do que está em uso");
      await field.fill(String(start+2));await field.press("Tab");await page.getByRole("button",{name:"Continuar com "+(start+2)+" acessos"}).waitFor();
      await page.getByRole("button",{name:"Continuar com "+(start+2)+" acessos"}).click();await t.head("Quantos acessos?").waitFor();assert.equal(Number(await page.locator("#contract-seats").inputValue()),start+2,"o número vai para a tela de contratar");
      await t.btn("Voltar").click();await pop(page,title).waitFor();}
    else{await asLink(page,"Dados da empresa").click();await page.getByRole("heading",{name:"Empresa",exact:true}).waitFor();await page.goBack();await pop(page,title).waitFor();
      await main.click();await t.head("Quantos acessos?").waitFor();assert.ok(await t.btn("Ir para o pagamento").isDisabled());await t.clean("contratar");
      assert.equal(await page.getByText(/R\$|cartão|Pix|boleto|Asaas/i).count(),0);await t.btn("Voltar").click();await pop(page,title).waitFor();}
    // Released or paid somewhere else: the pop-up goes and the person stays where they were, without loading the page again.
    const before={...t.acct.account};await page.evaluate(()=>{window.__fica=1;});t.acct.account={state:"active"};await page.evaluate(()=>window.dispatchEvent(new Event("sa2-account-changed")));await pop(page,title).waitFor({state:"detached"});
    assert.equal(await page.evaluate(()=>window.__fica),1,id+": sem recarregar");assert.match(page.url(),/#entrada/);await t.clean(id+" liberada");
    t.acct.account=before;await page.evaluate(()=>window.dispatchEvent(new Event("sa2-account-changed")));await pop(page,title).waitFor();
    await asLink(page,"Sair").click();await t.head("Entrar no Sales Analyzer").waitFor();await t.close();
  }
  // The hint of the stepper ("Diminuir", "Aumentar") is whole, inside what is visible, and over no text and no number: with the mouse and with the keyboard, in the pop-up and in the screen of contracting, and not at all by touch.
  async function hints(page,root,label){for(const name of ["Aumentar","Diminuir"])for(const how of ["mouse","teclado"]){
      const button=root.getByRole("button",{name,exact:true}).first();await button.scrollIntoViewIfNeeded();
      if(how==="mouse")await button.hover({force:true});else{if(!await button.isEnabled())continue;await button.focus();}
      await page.waitForTimeout(450);const found=await button.evaluate(measure);
      assert.ok(found.shown,label+" "+name+" "+how+": a dica aparece");assert.deepEqual(found.outside,[],label+" "+name+" "+how+": a dica sai da área visível "+JSON.stringify(found));assert.deepEqual(found.covers,[],label+" "+name+" "+how+": a dica cobre texto ou número");
      await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement?.blur());}}
  for(const [width,height] of [[1440,900],[390,844],[320,700],[1280,640]]){const t=await open(web,{as:"pay-gestor",width,height}),{page}=t;await page.goto(web.origin+"/#radar");await pop(page,"Continue de onde a Zoe parou").waitFor();await hints(page,page.getByRole("dialog"),"pop-up "+width+"x"+height);await t.close();}
  for(const [width,height] of [[1440,900],[390,844]]){const t=await open(web,{as:"pay-contratar",width,height}),{page}=t;await page.goto(web.origin+"/#acesso");await t.head("Quantos acessos?").waitFor();await hints(page,page.locator("main"),"contratar "+width);await t.close();}
  {const t=await open(web,{as:"pay-gestor",width:390,touch:true}),{page}=t;await page.goto(web.origin+"/#radar");await pop(page,"Continue de onde a Zoe parou").waitFor();const plus=page.getByRole("dialog").getByRole("button",{name:"Aumentar",exact:true}).first();await plus.tap();await page.waitForTimeout(400);
    assert.equal((await plus.evaluate(measure)).shown,false,"no toque a dica não aparece");await t.close();}
  // Nothing recovered and nothing confirmed: what was read, and no money.
  {const t=await open(web,{as:"pay-sem-ganho",width:320}),{page}=t;await page.goto(web.origin+"/#dashboard");await pop(page,"Continue de onde a Zoe parou").waitFor();
    assert.equal(await page.getByText(/R\$ ?\d|recuperad[oa]s?\b/).count(),0);await pop(page,"Continue de onde a Zoe parou").getByText("A Zoe leu").waitFor();await t.clean("sem ganho");await t.close();}
  {const t=await open(web,{as:"pay-vendedor"}),{page}=t;await page.goto(web.origin+"/#entrada");await pop(page,"O acesso está pausado").waitFor();await t.clean("vendedor pausado");
    assert.equal(await page.getByText(/plano|acesso[s]? contratad|R\$/i).filter({visible:true}).count(),0,"Vendedor não vê plano nem valor");await behind(t,"vendedor");await page.goto(web.origin+"/#acesso");await pop(page,"O acesso está pausado").waitFor();await t.close();}
  for(const place of ["dashboard","radar","entrada","equipe","configurar"]){const t=await open(web,{as:"pay-suspensa"}),{page}=t;web.calls.length=0;await page.goto(web.origin+"/#"+place);await pop(page,"A conta está suspensa").waitFor();await page.waitForTimeout(700);
    assert.deepEqual(web.calls,["GET account"],place+": depois do primeiro motivo, nada mais é pedido");await t.btn("Verificar de novo").click();await until(()=>web.calls.length===2,"Pergunta de novo");await page.waitForTimeout(500);assert.deepEqual(web.calls,["GET account","GET account"]);await t.close();}
  {const t=await open(web,{as:"pay-suspensa"}),{page}=t;await page.goto(web.origin+"/#dashboard");await pop(page,"A conta está suspensa").waitFor();await t.clean("suspensa");
    assert.equal(await page.getByRole("button",{name:"Tentar novamente"}).count(),0);await pop(page,"A conta está suspensa").getByText("Canal de atendimento").waitFor();await behind(t,"suspensa");await t.close();}
  {const t=await open(web,{as:"conta-pausa",width:390}),{page}=t;await page.goto(web.origin+"/#dashboard");await page.getByText("A leitura está pausada. O teste continua valendo.").waitFor();await t.clean("pausa");assert.equal(await page.getByText(/plano|limite/).count(),0,"Sem culpar a pessoa");await t.close();}
  for(const [id,text,action] of [["conta-limite","O teste chegou ao limite de leitura. O que já foi lido continua disponível.","Continuar com um plano"],["conta-atraso",/^Pagamento em atraso\. Regularize até /,"Regularizar"]]){
    const t=await open(web,{as:id,width:390}),{page}=t;await page.goto(web.origin+"/#dashboard");await page.getByText(text).waitFor();await t.clean(id);
    await t.btn(action).click();await t.head("Quantos acessos?").waitFor();await t.btn("Voltar").click();await t.head("Visão geral").waitFor();await t.close();}
  {const t=await open(web,{as:"conta-ultimo"}),{page}=t;await page.goto(web.origin+"/#dashboard");await page.getByText("Último dia de teste").waitFor();
    await page.getByRole("link",{name:"Continuar com um plano"}).click();await t.head("Quantos acessos?").waitFor();await t.close();}
  {const t=await open(web,{as:"conta-voltou"}),{page}=t;await page.goto(web.origin+"/#dashboard");await page.getByText("A conta voltou. As leituras continuam de onde pararam.").waitFor();
    await t.btn("Dispensar aviso").click();await page.getByText("A conta voltou.",{exact:false}).waitFor({state:"detached"});await page.reload();await t.head("Visão geral").waitFor();
    assert.equal(await page.getByText("A conta voltou.",{exact:false}).count(),0);await t.close();}
  // Invitation of a seller: the same rules in the language of the sign-up, and nothing of the plan or the trial.
  for(const [width,dark] of [[1440,false],[390,true],[320,false]]){
    const t=await open(web,{width,dark}),{page,btn}=t;await page.goto(web.origin+"/#convite");await t.head("Aceitar convite").waitFor();await t.clean("convite "+width);
    assert.equal(await page.locator("main").getByText(/teste|plano|R\$/i).count(),0);
    await page.getByLabel("E-mail do convite").fill("caio@example.test");await page.getByLabel("Código do convite").fill("abc");await page.getByLabel("Senha atual").fill("demonstracao1");
    await btn("Aceitar convite").click();assert.ok(await page.getByLabel("Código do convite").evaluate(e=>!e.validity.valid),"O código tem 64 caracteres");
    await page.getByRole("radio",{name:"Criar conta"}).check({force:true});await page.getByLabel("Criar senha").waitFor();await page.getByText("Use pelo menos 8 caracteres.").waitFor();
    const answers=[[410,{error:{code:"invitation_canceled",message:"x"}},()=>t.head("Convite cancelado")],[404,{error:{code:"invitation_invalid",message:"Convite não encontrado."}},()=>page.getByText("Convite não encontrado.")],[410,{error:{code:"invitation_expired",message:"x"}},()=>t.head("Convite expirado")],[200,{userId:"u",workspaceId:"w"},()=>t.head("Convite aceito")]];
    for(const [status,body,place] of answers){
      if(await btn("Usar outro código").count())await btn("Usar outro código").click();
      await page.route("**/api/v2/team/invitations/accept",r=>r.fulfill({status,contentType:"application/json",body:JSON.stringify(body)}));
      await page.getByLabel("E-mail do convite").fill("caio@example.test");await page.getByLabel("Código do convite").fill("a".repeat(64));
      if(await page.getByRole("radio",{name:"Criar conta"}).count())await page.getByRole("radio",{name:"Criar conta"}).check({force:true});
      await page.getByLabel("Criar senha").fill("demonstracao1");await btn("Aceitar convite").click();await place().waitFor();await t.clean("convite "+status);await page.unroute("**/api/v2/team/invitations/accept");
    }
    await page.getByRole("link",{name:"Entrar com minha conta"}).waitFor();t.errors.splice(0,t.errors.length,...t.errors.filter(x=>!x.startsWith("404 /api/v2/team/invitations/accept")));await t.close();
  }
  // Password recovery: the same rules in the door of the sign-up.
  for(const [width,dark] of [[1440,false],[390,true],[320,false]]){
    const t=await open(web,{width,dark}),{page,btn}=t,sent=[];let confirm=[400,{error:{code:"recovery_invalid_code",message:"O código é inválido ou expirou."}}],ask=[503,{error:{code:"recovery_unavailable",message:"O serviço está indisponível. Tente novamente."}}];
    await page.route("**/api/v2/auth/recovery",r=>{sent.push(r.request().postDataJSON());return r.fulfill({status:ask[0],contentType:"application/json",body:JSON.stringify(ask[1])});});
    await page.route("**/api/v2/auth/recovery/confirm",r=>{sent.push(r.request().postDataJSON());return r.fulfill({status:confirm[0],contentType:"application/json",body:confirm[1]?JSON.stringify(confirm[1]):""});});
    await page.goto(web.origin+"/");await page.getByRole("link",{name:"Esqueci minha senha"}).click();await t.head("Recuperar senha").waitFor();await t.clean("recuperar "+width);
    await page.getByLabel("E-mail").fill("ana@example.test");await btn("Solicitar código").click();await page.getByText("O serviço está indisponível. Tente novamente.").waitFor();ask=[202,{status:"accepted"}];
    await btn("Solicitar código").click();await t.head("Crie outra senha").waitFor();await page.getByText(/estiver cadastrado, você recebe um código válido por dez minutos/).waitFor();await t.clean("código "+width);
    const count=sent.length;await btn("Atualizar senha").click();await page.getByText("Digite os 6 números do código.").waitFor();await page.getByText("Use pelo menos 8 caracteres.").first().waitFor();
    await code(page,"111111");await page.getByLabel("Nova senha",{exact:true}).fill("demonstracao1");await page.getByLabel("Confirmar nova senha",{exact:true}).fill("demonstracao2");await btn("Atualizar senha").click();await page.getByText("As senhas precisam ser iguais.").waitFor();
    await page.getByLabel("Nova senha",{exact:true}).fill("ã".repeat(40));await page.getByLabel("Confirmar nova senha",{exact:true}).fill("ã".repeat(40));await btn("Atualizar senha").click();await page.getByText("Use uma senha mais curta.").waitFor();assert.equal(sent.length,count,"Nada errado sai daqui");
    await page.getByLabel("Nova senha",{exact:true}).fill("demonstracao1");await page.getByLabel("Confirmar nova senha",{exact:true}).fill("demonstracao1");await btn("Atualizar senha").click();await page.getByText("O código é inválido ou expirou.").waitFor();await t.clean("código errado "+width);
    confirm=[204,null];await code(page,"111112");await btn("Atualizar senha").click();await t.head("Senha atualizada").waitFor();assert.deepEqual(sent.at(-1),{email:"ana@example.test",code:"111112",password:"demonstracao1"});await t.clean("senha nova "+width);
    await page.getByRole("link",{name:"Voltar ao login"}).click();await t.head("Entrar no Sales Analyzer").waitFor();assert.equal(await page.locator("#login-email").inputValue(),"ana@example.test");assert.doesNotMatch(page.url(),/example/);await t.close();
  }
  // Accesses: what is used, what an invitation takes, what joining a shared number opens, and what happens when someone leaves.
  const abrir=(page,name)=>page.getByRole("button",{name:"Abrir "+name}).filter({visible:true}).first().click();
  for(const width of [1440,390]){
    const t=await open(web,{as:"eq-livre",width,dark:width===390}),{page,btn}=t;await page.goto(web.origin+"/#equipe");await page.getByText("4 de 5 acessos em uso").waitFor();
    await page.getByText("1 convite pendente reserva um acesso.").waitFor();await t.clean("equipe");
    await abrir(page,"Caio Santos");const dialog=page.getByRole("dialog",{name:"Caio Santos"});await dialog.waitFor();assert.ok(await dialog.getByRole("button",{name:"Salvar números"}).isDisabled());
    await dialog.getByRole("switch",{name:"Comercial"}).click();await dialog.getByText("Caio passa a ver todas as conversas de Comercial.").waitFor();await t.clean("números");
    await dialog.getByRole("button",{name:"Salvar números"}).click();await dialog.waitFor({state:"detached"});
    await abrir(page,"Caio Santos");await dialog.getByRole("switch",{name:"Comercial"}).click();await dialog.getByText("Caio deixa de ver as conversas de Comercial.").waitFor();await dialog.getByRole("button",{name:"Salvar números"}).click();await dialog.waitFor({state:"detached"});
    // The last person of a number is told twice.
    await abrir(page,"Davi Souza");const davi=page.getByRole("dialog",{name:"Davi Souza"});await davi.getByRole("switch",{name:"Comercial"}).click();await davi.getByRole("button",{name:"Salvar números"}).click();
    await davi.getByText("Davi é a última pessoa deste número. A leitura para até alguém atender por ele.").waitFor();await t.clean("última pessoa");await davi.getByRole("button",{name:"Tirar mesmo assim"}).click();await davi.waitFor({state:"detached"});
    // Leaving: the number of the company stays only when someone says so.
    await abrir(page,"Caio Santos");await dialog.getByRole("button",{name:"Remover da equipe"}).click();const out=page.getByRole("dialog",{name:"Remover Caio Santos"});await out.getByText("Sem marcar, o WhatsApp é desconectado.").waitFor();
    assert.ok(!await out.getByRole("checkbox").isChecked(),"Por padrão desconecta");await t.clean("remover");if(width===390)await out.getByRole("checkbox",{name:"Este WhatsApp é da empresa: manter conectado"}).check();
    await out.getByRole("button",{name:"Remover da equipe"}).click();await t.head("Caio saiu da equipe").waitFor();await page.getByText("WhatsApp de Caio Santos: "+(width===390?"continua conectado":"desconectado")+".").waitFor();await btn("Concluir").click();
    await page.getByText("3 de 5 acessos em uso").waitFor();await btn("Cancelar convite").filter({visible:true}).first().click();await page.getByText("1 convite pendente reserva um acesso.").waitFor({state:"detached"});
    await page.getByRole("button",{name:"Convidar vendedor"}).filter({visible:true}).click();await page.getByLabel("E-mail do vendedor").waitFor();await t.close();
  }
  {const t=await open(web,{as:"eq-livre"}),{page}=t;await page.goto(web.origin+"/#equipe");await abrir(page,"Ana Prado");await page.getByRole("dialog",{name:"Ana Prado"}).waitFor();assert.equal(await page.getByRole("button",{name:"Remover da equipe"}).count(),0,"Ninguém se remove");await t.close();}
  {const t=await open(web,{as:"eq-pendente"}),{page}=t;await page.goto(web.origin+"/#equipe");await abrir(page,"Caio Santos");await t.btn("Remover da equipe").click();await page.getByRole("dialog",{name:"Remover Caio Santos"}).getByRole("button",{name:"Remover da equipe"}).click();
    await page.getByText("WhatsApp de Caio Santos: o WhatsApp ainda não confirmou a saída. Continuamos tentando.").waitFor();await t.close();}
  // The last place: the answer of the invitation stays on the screen, and only the next one is told that nobody else fits.
  for(const width of [1440,390]){const t=await open(web,{as:"eq-ultimo",width}),{page}=t;await page.goto(web.origin+"/#equipe");await page.getByText("4 de 5 acessos em uso").waitFor();await page.getByRole("button",{name:"Convidar vendedor"}).filter({visible:true}).click();
    await page.getByLabel("E-mail do vendedor").fill("ultima@example.test");await t.btn("Enviar convite").click();await page.getByText(/O código foi enviado|Entrega em andamento/).waitFor();await page.getByText("1 convite pendente reserva um acesso.").waitFor({state:"attached"});await page.waitForTimeout(600);
    assert.equal(await page.getByText(/O código foi enviado|Entrega em andamento/).count(),1,"a confirmação continua na tela");await t.clean("último lugar");
    const invitation=page.getByRole("dialog",{name:/^(Convite enviado|Convidar vendedor)$/});
    await invitation.waitFor();await page.keyboard.press("Escape");await invitation.waitFor({state:"detached"});
    await page.getByRole("button",{name:"Convidar vendedor"}).filter({visible:true}).click();await page.getByRole("dialog",{name:"Todos os acessos estão em uso"}).waitFor();await t.close();}
  {const t=await open(web,{as:"lin-caiu"}),{page}=t;await page.goto(web.origin+"/#whatsapps");await page.getByRole("table",{name:"Números de WhatsApp"}).waitFor();await page.getByRole("row",{name:/Comercial/}).getByText("Desconectado").waitFor();assert.equal(await page.getByRole("row",{name:/Pós-venda/}).getByText("Conectado",{exact:true}).count(),1);await t.close();}
  // The identifier of a conversation is never the name of a person, in any screen that lists them.
  {const t=await open(web,{as:"con-anterior"}),{page}=t;for(const hash of ["#entrada","#radar","#dashboard"]){await page.goto(web.origin+"/"+hash);await page.reload();await page.getByText("Marina Costa").first().waitFor();await t.clean(hash);}await t.close();}
  {const t=await open(web,{as:"eq-isenta"}),{page}=t;await page.goto(web.origin+"/#equipe");await page.getByText("4 acessos em uso").waitFor();assert.equal(await page.getByText(/ de \d+ acess|Contratar/).count(),0,"Conta isenta não tem limite");await t.close();}
  {const t=await open(web,{as:"eq-passou",width:390}),{page}=t;await page.goto(web.origin+"/#equipe");await page.getByText("A equipe passou do contratado. Ninguém sai, mas não dá para convidar até caber.").waitFor();await t.clean("passou");
    await page.getByRole("button",{name:"Convidar vendedor"}).filter({visible:true}).click();await page.getByRole("dialog",{name:"A equipe passou do contratado"}).waitFor();await t.close();}
  {const t=await open(web,{as:"eq-cheia"}),{page}=t;await page.goto(web.origin+"/#equipe");await page.getByText("4 de 4 acessos em uso").waitFor();await t.btn("Convidar vendedor").click();await page.getByRole("dialog").waitFor();await t.clean("sem acesso");
    await page.getByRole("link",{name:"Contratar mais acessos"}).click();await t.head("Quantos acessos?").waitFor();await page.getByText("5 em uso agora").waitFor();await t.close();}
  {const t=await open(web,{as:"eq-grande"}),{page}=t;await page.goto(web.origin+"/#equipe");const rows=page.getByRole("table",{name:"Equipe comercial"}).locator("tbody tr");
    await rows.first().waitFor();assert.equal(await rows.count(),25);await page.getByRole("navigation",{name:"Paginação de pessoas"}).getByRole("button",{name:"Próxima"}).click();
    await page.waitForFunction(()=>document.querySelectorAll("tbody tr").length===21);await t.close();}
  // The numbers: what each one is, who attends, and nothing that leaves other people without one is done at the first press.
  for(const width of [1440,390]){const t=await open(web,{as:"lin-gestor",width,dark:width===390}),{page,btn}=t;await page.goto(web.origin+"/#whatsapps");await page.getByRole("table",{name:"Números de WhatsApp"}).waitFor();await t.clean("linhas");
    await abrir(page,"Comercial");await t.head("Comercial").waitFor();await t.clean("linha");await page.getByRole("switch",{name:"Vendedores podem entrar sozinhos"}).click();await until(async()=>await page.getByRole("switch",{name:"Vendedores podem entrar sozinhos"}).getAttribute("aria-checked")==="false","A linha deixa de ser liberada");
    await btn("Desconectar").click();await page.getByRole("dialog",{name:"Desconectar Comercial"}).getByRole("button",{name:"Desconectar"}).click();await page.getByText("1 pessoa fica sem este número.").waitFor();await t.clean("desconectar");await page.getByRole("dialog").getByRole("button",{name:"Desconectar"}).click();await t.head("Comercial").waitFor();await btn("Gerar QR Code").waitFor();
    await btn("Arquivar").click();await page.getByText("Arquivar desconecta este WhatsApp. Para usar de novo, será preciso ler um código novo. As conversas já lidas continuam guardadas.").waitFor();await page.getByRole("dialog").getByRole("button",{name:"Arquivar"}).click();await page.getByText("1 pessoa fica sem este número.").waitFor();await page.getByRole("dialog").getByRole("button",{name:"Arquivar"}).click();
    await page.getByRole("button",{name:"Abrir Comercial"}).first().waitFor({state:"detached"});await t.close();}
  {const t=await open(web,{as:"lin-sem-ninguem"}),{page}=t;await page.goto(web.origin+"/#whatsapps");await page.getByText("Leitura em espera").waitFor();await abrir(page,"Pós-venda");await page.getByText("Ninguém atende por este número. A leitura espera.").waitFor();await t.btn("Atender por este número").click();await page.getByText("Ninguém atende por este número. A leitura espera.").waitFor({state:"detached"});await t.close();}
  {const t=await open(web,{as:"lin-vendedor",width:390}),{page}=t;await page.goto(web.origin+"/#whatsapps");await page.getByRole("button",{name:"Entrar em um número"}).filter({visible:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Entrar"}).click();await page.getByRole("button",{name:"Abrir Pós-venda"}).filter({visible:true}).waitFor();
    await abrir(page,"Comercial");assert.equal(await page.getByRole("button",{name:/Desconectar|Arquivar|Tirar/}).count(),0,"Vendedor não mexe na linha dos outros");await t.btn("Sair deste número").click();await page.getByRole("dialog",{name:"Sair de Comercial"}).getByRole("button",{name:"Sair deste número"}).click();
    await page.getByRole("button",{name:"Abrir Comercial"}).first().waitFor({state:"detached"});await t.close();}
  // A number that changed: the conversation stays and takes no answer.
  {const t=await open(web,{as:"con-anterior"}),{page}=t;await page.goto(web.origin+"/#entrada");await page.getByText("Número anterior · Pediu o orçamento e ficou sem resposta").waitFor();await page.getByText("Marina Costa").first().click();await page.getByText("Esta conversa é do número anterior e não aceita resposta.").waitFor();assert.equal(await page.getByRole("button",{name:/Responder|Enviar/}).count(),0);await t.close();}
  await web.close();
  if(contract){
    // What this preview does on purpose and the contract does not have: a ready answer that the API may bring one day, the capability of the profile text, and a short countdown to test the clock.
    const wanted=/suggestedReply|capabilities: sobra profileContext|signup\/start .*(expiresInSeconds|resendAfterSeconds)/,lines=contract.report();
    for(const line of lines)console.log((wanted.test(line)?"CONTRATO (de propósito) ":"CONTRATO  ")+line);
    console.log(contract.seen.size+" respostas conferidas no contrato");
    assert.deepEqual(lines.filter(line=>!wanted.test(line)),[],"a prévia diverge do contrato publicado");
  }
  assert.deepEqual([...named],[],"o nome de quem está por trás do WhatsApp saiu");
  console.log("v2-onboarding OK");
}catch(error){
  console.error(error);process.exitCode=1;
  // What was on every open page when it failed, so a rare failure leaves its own evidence.
  for(const ctx of browser.contexts())for(const [i,page] of ctx.pages().entries()){
    console.error("--- "+page.url()+" foco "+await page.evaluate(()=>document.activeElement?.id || document.activeElement?.tagName).catch(()=>"?")+"\n"+await page.evaluate(()=>[...document.querySelectorAll("input,textarea")].map(e=>e.id+"="+(e.type==="password"?e.value.length+" letras":e.value)).join(" | ")+"\n"+document.body.innerText.slice(0,900)).catch(e=>e.message));
    if(process.env.FALHAS)await page.screenshot({path:process.env.FALHAS+"-"+process.pid+"-"+i+".png"}).catch(()=>{});
  }
}finally{
  // A browser that does not finish closing does not hold the result.
  await Promise.race([browser.close().catch(()=>{}),new Promise(ok=>setTimeout(ok,10000))]);
  process.exit();
}
