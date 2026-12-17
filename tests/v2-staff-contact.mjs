import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const browser=await chromium.launch({channel:"chrome"});
async function check(width,who){
  const web=await startOnboarding(process.argv[2],{host:"contato.localhost",admin:true});
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[],requests=[];
  page.setDefaultTimeout(8500);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().endsWith("/contact"))requests.push(r.method());});
  await page.route(/^https?:/,route=>new URL(route.request().url()).origin===web.origin?route.continue():route.abort());
  const login=staffLogins[who],button=name=>page.getByRole("button",{name,exact:true});
  try{
    await page.goto(web.origin+"/dashboard");await page.locator("#staff-email").fill(login.email);
    await page.locator("#staff-password").fill(login.password);await button("Entrar").click();
    await page.locator("#factor-code").fill(web.adm.codeFor(login.email));await button("Entrar").click();
    const customer=[...web.adm.companies.values()].flatMap(c=>c.crew).find(p=>p.name==="Davi Souza");
    await page.getByRole("heading",{name:"Visão geral",level:1}).waitFor();
    await page.goto(web.origin+"/dashboard#usuarios/"+customer.id+"/seguranca");
    const security=page.getByRole("region",{name:"Segurança da conta"});await security.waitFor();
    await security.getByText("Desvincular de uma empresa",{exact:true}).waitFor();
    await security.getByText("Excluir a identidade",{exact:true}).waitFor();
    assert.equal(await security.getByRole("button",{name:/Excluir/}).count(),0);
    if(who!=="viewer"){
      await security.getByRole("button",{name:"Suspender",exact:true}).click();
      const confirm=page.getByRole("dialog");
      await confirm.getByText(/sessões encerradas em todas as empresas/).waitFor();
      assert.equal(await confirm.getByRole("button",{name:"Suspender",exact:true}).isDisabled(),true);
      await page.keyboard.press("Escape");await confirm.waitFor({state:"detached"});
    }
    const action=security.getByRole("button",{name:"Corrigir cadastro"});
    if(who==="owner"){
      await action.click();
      const modal=page.getByRole("dialog");
      await modal.getByLabel("Telefone pessoal").fill("11912345678");
      await modal.getByLabel("Motivo").fill("Solicitação de teste");
      const confirm=modal.getByRole("checkbox",{name:/Conferi a pessoa/});
      await confirm.check();
      await modal.getByLabel("E-mail de acesso").fill("novo@example.test");
      assert.equal(await button("Solicitar confirmação").isDisabled(),true);
      await confirm.check();
      assert.ok(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      await button("Solicitar confirmação").click();
      await security.getByText(/O titular deve confirmar/).waitFor();
      assert.deepEqual(requests,["GET","PATCH"]);assert.equal(customer.phone,"11912345678");
      assert.notEqual(customer.email,"novo@example.test");
    }else{assert.equal(await action.count(),0);assert.deepEqual(requests,[]);}
    assert.deepEqual(errors,[]);console.log({width,who,scoped:true});
  }catch(e){console.error(errors,requests,(await page.locator("body").innerText()).slice(-425));throw e;}
  finally{await page.close();await web.close();}
}
try{for(const width of [1440,390])for(const who of ["owner","manager","viewer"])await check(width,who);}finally{await browser.close();}
