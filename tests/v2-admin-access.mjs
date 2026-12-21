import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const bundle=resolve(process.argv[2]), browser=await chromium.launch({channel:"chrome"});
const evidence=process.env.SA_EVIDENCE_DIR;
const theme=process.env.SA_TEST_DARK === "1" ? "dark" : "light";
if(evidence) await mkdir(evidence,{recursive:true});
try {
  for(const width of [1440,390]) {
    const web=await startOnboarding(bundle,{host:"adm-acessos.localhost",admin:true});
    const context=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
    if(theme === "dark") await context.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
    const page=await context.newPage(), errors=[];
    page.setDefaultTimeout(12000);page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/api/admin/desk/conversations/*/messages*",async route=>{
      const response=await route.fetch(),data=await response.json();
      if(data.items?.length) data.items[data.items.length-1]={...data.items.at(-1),text:"[Imagem]",format:"image",media:{kind:"image",state:"completed",text:"Imagem de teste da coleção",seconds:null}};
      await route.fulfill({response,json:data});
    });
    try {
      await page.goto(web.origin+"/dashboard");
      await page.locator("#staff-email").fill(staffLogins.owner.email);
      await page.locator("#staff-password").fill(staffLogins.owner.password);
      await page.getByRole("button",{name:"Entrar",exact:true}).click();
      await page.locator("#factor-code").fill(web.adm.codeFor(staffLogins.owner.email));
      await page.getByRole("button",{name:"Entrar",exact:true}).click();
      await page.getByRole("region", {name:"O que resolver"}).waitFor();
      const company=[...web.adm.companies.values()].find(x=>x.name==="Aurora Casa");
      if(width<600) await page.getByRole("button",{name:"Abrir o menu",exact:true}).click();
      await page.getByRole("button",{name:/^Central ADM/}).click();
      await page.getByRole("menuitem",{name:"Aurora Casa",exact:true}).click();
      const dialog=page.getByRole("dialog");
      await dialog.getByRole("heading",{name:"Entrar em Aurora Casa"}).waitFor();
      assert.equal(await dialog.getByRole("radio",{name:"Pode editar"}).isChecked(),true);
      const seller=company.crew.find(x=>x.role==="seller");
      assert.equal(await dialog.locator("p").count(),0,"o pop-up não explica: só pergunta");
      await dialog.getByRole("combobox",{name:"Entrar como"}).click();await page.getByRole("option",{name:seller.name+" · Vendedor"}).click();
      if(evidence) await page.screenshot({path:resolve(evidence,"acessos-"+width+".png")});
      await dialog.getByRole("button",{name:"Entrar",exact:true}).click();
      const support=page.getByRole("region",{name:"Modo suporte"});await support.waitFor();
      assert.equal(page.url(),web.origin+"/#dashboard");
      assert.match(await support.innerText(),new RegExp(seller.name+" · Vendedor\\. Gestão completa\\."));
      const session=await page.evaluate(async()=>await (await fetch("/api/v2/session",{headers:{"X-V2-Support":"1"}})).json());
      assert.equal(session.user.id,seller.id);assert.equal(session.workspace.role,"manager");
      assert.equal(session.support.manage,true);assert.equal(session.support.viewedRole,"seller");
      if(evidence) await page.screenshot({path:resolve(evidence,"dashboard-vendedor-"+width+".png")});
      await support.getByRole("button",{name:"Sair do suporte"}).click();
      await page.waitForURL(/\/dashboard#/);
      await page.goto(web.origin+"/dashboard#contas/"+company.id+"/conversas");
      await page.getByRole("heading",{name:"Aurora Casa",level:1}).waitFor();
      const list=page.getByRole("region",{name:"Conversas",exact:true});
      if(width<600) await page.getByRole("button").filter({has:page.locator('[class*="convFace"]')}).first().click();
      const log=page.getByRole("region",{name:"Mensagens da conversa"});await log.waitFor();
      await page.locator("[data-conversation-chat]").waitFor();
      await page.waitForFunction(()=>{
        const log=document.querySelector('[aria-label="Mensagens da conversa"]');
        return log&&log.querySelector('[data-out]');
      });
      assert.ok(await log.locator('[data-out="false"]').count()>0);
      assert.ok(await log.locator('[data-out="true"]').count()>0);
      assert.equal(await log.locator('[class*="mesa_bubble"]').count(),0);
      await log.getByText("O que a Zoe leu: Imagem de teste da coleção",{exact:true}).waitFor();
      assert.equal(await log.getByRole("textbox").count(),0,"a leitura da ADM não envia sem ativar atendimento");
      assert.ok(await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<5),"abre no final do histórico");
      if(evidence) await log.screenshot({path:resolve(evidence,"chat-adm-"+width+".png")});
      assert.deepEqual(errors,[]);
      console.log("ADM "+width+"px: seletor, dashboard real do vendedor com gestão e chat compartilhado conferidos.");
    } catch(error) {
      if(evidence) await page.screenshot({path:resolve(evidence,"falha-"+width+".png")});
      console.error("Página:",page.url(),"\n",(await page.locator("body").innerText()).slice(-5000));
      throw error;
    } finally {await context.close();await web.close();}
  }
} finally {await browser.close();}
