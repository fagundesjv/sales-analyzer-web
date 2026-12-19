import {usageText} from "../lib/users-rules.mjs";
import {deskPeriod} from "../lib/desk-period.mjs";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

assert.equal(deskPeriod("2024-02","2024-02-11").query,"from=2024-02-01&to=2024-02-11");
assert.throws(()=>deskPeriod("2025-01","2024-12-31"));
const web=await startOnboarding(process.argv[2], {host:"onboarding-teste.localhost",admin:true,examples:false});
const browser=await chromium.launch({channel:"chrome"});
try {
  const {companies}=web.adm;
  for(const [id,c] of companies) if(!["Aurora Casa","Casa Verde Móveis"].includes(c.name)) companies.delete(id);
  assert.equal(companies.size,2);
  const free=[...companies.values()].find(c=>!c.manager);
  assert.ok(free);
  for (const width of [1440,390]) for(const view of ["contas/resultados","resultados"]) {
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
      await p.getByRole("region", {name:"O que resolver"}).waitFor();
      await p.goto(web.origin+"/dashboard#"+view);
      const heading=n=>p.getByRole("heading",{name:"Clientes · "+n,exact:true});
      await heading(2).waitFor();
      const table=p.getByRole("table",{name:"Resultados por cliente",exact:true});
      const response=(key,value)=>p.waitForResponse(r=>r.url().includes("/desk/results?")&&new URL(r.url()).searchParams.get(key)===value);
      const sorted=response("sort","usage");
      await p.getByRole("combobox",{name:"Ordenar por",exact:true}).click();
      await p.getByRole("option",{name:"Maior uso",exact:true}).click();
      const result=await (await sorted).json();
      assert.ok(result.items[0].usageMs >= result.items[1].usageMs);
      assert.equal(result.summary.usageMs,result.items.reduce((n,c)=>n+c.usageMs,0));
      const top=result.items[0], company=await p.evaluate(async id=>(await (await fetch("/api/admin/usage/companies?days=30&companyId="+id)).json()).items[0],top.id);
      assert.deepEqual([top.usageMs,top.activeUsers],[company.usageMs,company.activeUsers]);
      await table.getByText(usageText(top.usageMs),{exact:true}).first().waitFor();
      // Choosing a month moves nothing: the pill says the month and the grid opens under it.
      const pills=p.getByRole("group",{name:"Período das vendas e do uso",exact:true});await pills.scrollIntoViewIfNeeded();const before=await pills.boundingBox(),grid=p.getByRole("dialog",{name:"Mês da carteira",exact:true});
      await p.getByRole("button",{name:"Mês",exact:true}).click();await grid.waitFor();
      assert.equal(await p.locator('input[type="month"]').count(),0,"sem o calendário do navegador");
      assert.equal(await grid.getByRole("button",{name:"Próximo ano"}).isDisabled(),true,"mês que não chegou não se escolhe");
      await p.waitForFunction(()=>document.activeElement?.matches('[aria-pressed="true"]'));const years=Number((await grid.locator("b").textContent()))-2024;assert.ok(years>0);
      await p.keyboard.press("Escape");await grid.waitFor({state:"hidden"});await p.getByRole("button",{name:/^Mês da carteira: /}).click();await grid.waitFor();
      for(let n=0;n<years;n++) await grid.getByRole("button",{name:"Ano anterior"}).click();
      const civil=response("from","2024-02-01");
      await grid.getByRole("button",{name:"Fevereiro de 2024",exact:true}).click();await grid.waitFor({state:"hidden"});
      const after=await pills.boundingBox();assert.deepEqual([after.y,after.height],[before.y,before.height],"o cabeçalho não pula");
      assert.equal((await p.getByRole("button",{name:"Mês da carteira: Fevereiro de 2024",exact:true}).innerText()).trim(),"Fev 2024");
      const month=await civil;
      assert.equal(new URL(month.url()).searchParams.get("to"),"2024-02-29");
      assert.equal((await month.json()).summary.usageMs,null);
      await table.getByTitle("Sem medição",{exact:true}).first().waitFor();
      const details=p.waitForResponse(r=>r.url().includes("/sales?")&&r.status()===200);
      await table.getByRole("button",{name:"Ver ganhos de "+top.name,exact:true}).click();
      const q=new URL((await details).url()).searchParams;
      assert.deepEqual([q.get("from"),q.get("to")],["2024-02-01","2024-02-29"]);
      await p.keyboard.press("Escape");
      const historic=response("all","true");
      await p.getByRole("button",{name:"Todo o período",exact:true}).click();
      const history=await (await historic).json(), first=history.items[0];
      assert.equal(history.days,null);
      assert.ok(Number.isInteger(first.activeUsers));
      const active=first.activeUsers===1?"1 pessoa ativa":first.activeUsers+" pessoas ativas";
      await table.getByTitle(active,{exact:true}).first().waitFor();
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      assert.deepEqual(errors,[]);
      console.log("OK",width,"Uso conciliado, mês civil, detalhe e histórico.");
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
