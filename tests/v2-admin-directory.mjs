import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const bundle=resolve(process.argv[2]),browser=await chromium.launch({channel:"chrome"}),evidence=process.env.SA_EVIDENCE_DIR;
if(evidence) await mkdir(evidence,{recursive:true});
try {
  for(const width of [1440,390]) {
    const web=await startOnboarding(bundle,{host:"adm-busca.localhost",admin:true}),ctx=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"}),p=await ctx.newPage(),errors=[];
    if(process.env.SA_TEST_DARK==="1") await ctx.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
    p.setDefaultTimeout(12000);p.on("pageerror",error=>errors.push(error.message));
    try {
      await p.goto(web.origin+"/dashboard");await p.locator("#staff-email").fill(staffLogins.owner.email);await p.locator("#staff-password").fill(staffLogins.owner.password);await p.getByRole("button",{name:"Entrar",exact:true}).click();
      await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins.owner.email));await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.getByRole("heading",{name:"Visão geral",level:1}).waitFor();
      const first=[...web.adm.companies.values()].find(c=>c.name==="Aurora Casa"),other=[...web.adm.companies.values()].find(c=>c.name==="Ateliê Prado"),seller=first.crew.find(x=>x.role==="seller"),manager=first.crew.find(x=>x.role==="manager");
      if(width===1440) await p.keyboard.press("Meta+k");else await p.getByRole("button",{name:"Buscar contas dos clientes",exact:true}).click();
      const dialog=p.getByRole("dialog"), search=dialog.getByRole("searchbox",{name:"Buscar pessoa ou empresa"}), list=dialog.getByRole("list",{name:"Contas de clientes encontradas"});
      await list.getByRole("listitem").first().waitFor();
      const firstNames=await list.innerText();await dialog.getByRole("button",{name:"Próxima",exact:true}).click();await dialog.getByText(/Página 2 de/).waitFor();assert.notEqual(await list.innerText(),firstNames);
      // Staff accounts never appear in the customer membership directory.
      await search.fill(staffLogins.owner.email);await dialog.getByText("Nenhuma conta encontrada. Tente outro nome, e-mail ou empresa.").waitFor();
      await search.fill(seller.name);await list.getByRole("listitem").filter({hasText:"Aurora Casa"}).waitFor();
      assert.equal(await list.getByRole("listitem").count(),2,"one result per company for the same customer seller");
      assert.ok((await list.innerText()).includes("Ateliê Prado"));assert.ok((await list.innerText()).includes("Vendedor"));
      await dialog.getByRole("group",{name:"Papel na empresa cliente"}).getByRole("button",{name:"Donos / gestores",exact:true}).click();await dialog.getByText("Nenhuma conta encontrada. Tente outro nome, e-mail ou empresa.").waitFor();
      await dialog.getByRole("group",{name:"Papel na empresa cliente"}).getByRole("button",{name:"Vendedores",exact:true}).click();await list.getByRole("listitem").first().waitFor();
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"search fits mobile dialog");
      if(evidence) await p.screenshot({path:resolve(evidence,"busca-vendedor-cliente-"+width+".png")});
      await dialog.getByRole("button",{name:"Acessar "+seller.name+" em "+other.name,exact:true}).click();
      const support=p.getByRole("region",{name:"Modo suporte"});await support.waitFor();assert.equal(p.url(),web.origin+"/#dashboard");
      const session=await p.evaluate(async()=>(await fetch("/api/v2/session",{headers:{"X-V2-Support":"1"}})).json());
      assert.equal(session.user.id,seller.id);assert.equal(session.workspace.id,other.id);assert.equal(session.workspace.role,"manager");assert.equal(session.support.manage,true);assert.equal(session.support.viewedRole,"seller");
      assert.ok(!web.adm.staff.some(staff=>staff.id===session.user.id),"selected user belongs to a client, not internal staff");
      await support.getByRole("button",{name:"Sair do suporte"}).click();await p.waitForURL(/\/dashboard#/);
      // The same top search opens the customer's owner/manager dashboard.
      await p.getByRole("button",{name:"Buscar contas dos clientes",exact:true}).click();await search.fill(manager.name);
      await dialog.getByRole("button",{name:"Acessar "+manager.name+" em "+first.name,exact:true}).click();await support.waitFor();
      const ownerSession=await p.evaluate(async()=>(await fetch("/api/v2/session",{headers:{"X-V2-Support":"1"}})).json());assert.equal(ownerSession.user.id,manager.id);assert.equal(ownerSession.workspace.id,first.id);assert.equal(ownerSession.support.manage,true);
      assert.deepEqual(errors,[]);console.log("Busca ADM "+width+"px: vendedor de cliente, múltiplas empresas, dono, papéis e gestão completa conferidos.");
    } catch(error) {console.error("Runtime errors:",errors);console.error((await p.locator("body").innerText()).slice(-4000));if(evidence) await p.screenshot({path:resolve(evidence,"falha-busca-"+width+".png")});throw error;}
    finally {await ctx.close();await web.close();}
  }
} finally {await browser.close();}
