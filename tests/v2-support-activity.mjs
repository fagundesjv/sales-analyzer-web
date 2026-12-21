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
      await page.getByRole("region", {name:"O que resolver"}).waitFor();
      await page.goto(web.origin+"/dashboard#usuarios/uso");
      const panel=page.getByRole("region",{name:"Atividade interna da SA"});
      if(role==="owner") {
        const clients=page.getByRole("region",{name:"Uso em números"});await clients.waitFor();
        const before=await clients.innerText(),response=page.waitForResponse(r=>r.url().includes("usage/support?days=30"));
        await page.getByText("Nossa equipe",{exact:true}).first().click();
        assert.equal((await response).status(),200);
        const mine=panel.locator("li").filter({hasText:staffLogins.manager.name});await mine.waitFor();
        assert.match(await mine.innerText(),/20 min/);
        assert.equal(await clients.innerText(),before,"o tempo da equipe não entra no uso do cliente");
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      } else {await page.getByRole("heading",{name:"Sem permissão",level:1}).waitFor();assert.equal(await panel.count(),0);}
      assert.deepEqual(errors,[]);
      console.log("OK",role,width);
    } finally {await context.close();}
  }
} finally {await browser.close();await web.close();}
