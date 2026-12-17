import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
const web=await startOnboarding(process.argv[2],{host:"onboarding-teste.localhost",admin:true,examples:false});
const browser=await chromium.launch({channel:"chrome"});
try {
  for(const [role,width] of [["owner",1440],["owner",390],["manager",390]]) {
    const context=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
    try {
      const page=await context.newPage(),user=staffLogins[role], errors=[];
      page.setDefaultTimeout(9000);
      page.on("pageerror",e=>errors.push(e.message));
      const enter=page.getByRole("button",{name:"Entrar",exact:true});
      await page.goto(web.origin+"/dashboard");
      await page.locator("#staff-email").fill(user.email);
      await page.locator("#staff-password").fill(user.password);
      await enter.click();
      await page.locator("#factor-code").fill(web.adm.codeFor(user.email));
      await enter.click();
      await page.getByRole("heading",{name:"Visão geral",level:1}).waitFor();
      await page.goto(web.origin+"/dashboard#usuarios/uso");
      await page.getByRole("heading",{name:"Uso e foco",level:2}).waitFor();
      const panel=page.getByRole("region",{name:"Atividade interna da SA"});
      if(role==="owner") {
        const clients=page.getByRole("list",{name:"Uso e foco em números"});
        const before=await clients.innerText();
        const response=page.waitForResponse(r=>r.url().includes("usage/support?days=30"));
        await panel.getByRole("button",{name:"Ver suporte"}).click();
        assert.equal((await response).status(),200);
        await panel.getByRole("combobox",{name:"Pessoa da SA"}).click();
        await page.getByRole("option",{name:staffLogins.manager.name}).click();
        await panel.getByText("20 min",{exact:true}).waitFor();
        assert.equal(await panel.getByRole("heading",{name:staffLogins.owner.name}).count(),0);
        assert.equal(await clients.innerText(),before);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      } else assert.equal(await panel.count(),0);
      assert.deepEqual(errors,[]);
      console.log("OK",role,width);
    } finally {await context.close();}
  }
} finally {await browser.close();await web.close();}
