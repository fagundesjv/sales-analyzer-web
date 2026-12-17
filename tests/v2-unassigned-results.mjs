// The real BFF must send the same manager filter understood by the API.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const web=await startOnboarding(process.argv[2], {host:"onboarding-teste.localhost",admin:true,examples:false});
const browser=await chromium.launch({channel:"chrome"});
try {
  const {companies}=web.adm;
  for(const [id,c] of companies) if(!["Aurora Casa","Casa Verde Móveis"].includes(c.name)) companies.delete(id);
  assert.equal(companies.size,2);
  const free=[...companies.values()].find(c=>!c.manager);
  assert.ok(free);
  for (const width of [1440,390]) {
    const ctx=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
    const p=await ctx.newPage(), errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.setDefaultTimeout(9000);
    try {
      const user=staffLogins.owner, enter=p.getByRole("button",{name:"Entrar",exact:true});
      await p.goto(web.origin+"/dashboard");
      await p.locator("#staff-email").fill(user.email);
      await p.locator("#staff-password").fill(user.password);
      await enter.click();
      await p.locator("#factor-code").fill(web.adm.codeFor(user.email));
      await enter.click();
      await p.getByRole("heading",{name:"Visão geral",level:1}).waitFor();
      await p.goto(web.origin+"/dashboard#contas/resultados");
      const heading=n=>p.getByRole("heading",{name:"Empresas · "+n,exact:true});
      await heading(2).waitFor();
      const filter=p.getByRole("combobox",{name:"Responsável",exact:true});
      await filter.click();
      const answered=p.waitForResponse(res=>res.url().includes("/desk/results?") && new URL(res.url()).searchParams.get("manager")==="unassigned");
      await p.getByRole("option",{name:"Sem responsável",exact:true}).click();
      const result=await answered;
      assert.equal(result.status(),200);
      const data=await result.json();
      assert.deepEqual([data.total,data.summary.accounts,data.items.map(i=>i.id)],[1,1,[free.id]]);
      await heading(1).waitFor();
      const results=p.getByRole("region",{name:"Resultados por empresa"});
      await results.getByText(free.name,{exact:true}).first().waitFor();
      assert.equal(await results.getByText("Aurora Casa",{exact:true}).count(),0);
      await filter.click();
      await p.getByRole("option",{name:"Toda a equipe",exact:true}).click();
      await heading(2).waitFor();
      assert.deepEqual(errors,[]);
      console.log("OK",width,"Duas empresas, uma sem responsável, lista e total conferidos.");
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
