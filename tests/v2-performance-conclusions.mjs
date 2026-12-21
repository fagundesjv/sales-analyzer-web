// Compiled portal with a local account, one person and three conversations.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const host="onboarding-teste.localhost";
const web=await startOnboarding(process.argv[2],{host});
const browser=await chromium.launch({channel:"chrome"});
try {
  for (const width of [1440,390]) {
    const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
    try {
      const account=web.open("lin-gestor");
      await ctx.addCookies([{name:"sa2_session",value:account.token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
      const page=await ctx.newPage(), errors=[];
      page.setDefaultTimeout(8000);
      page.on("pageerror", error=>errors.push(error.message));
      const member={id:"80000000-0000-4000-8750-000000000012",name:"Pessoa de teste",role:"seller",lines:[]};
      const line="80000000-0000-4000-8750-000000000013";
      await page.route("**/api/v2/performance?*",route=>{
        const previous=new URL(route.request().url()).searchParams.get("days")==="15";
        const day={day:"2026-12-01",activeMs:3600000,focusMs:1200000,handled:2,wins:0,winsCents:0};
        if (!previous) Object.assign(day,{opened:2,concluded:1,wins:1,winsCents:12000,confirmedWins:0,confirmedWinsCents:0});
        const people=[{userId:member.id,name:member.name,days:[day]}];
        if (!previous) people.push({userId:"80000000-0000-4000-8750-000000000014",name:"Gestor de teste",
          days:[{day:"2026-12-02",activeMs:0,focusMs:0,opened:0,concluded:0,wins:0,winsCents:0,confirmedWins:1,confirmedWinsCents:12000}]});
        return route.fulfill({json:{since:day.day,people}});
      });
      await page.route("**/api/v2/team/"+member.id,route=>route.fulfill({json:member}));
      await page.route("**/api/v2/lines",route=>route.fulfill({json:{lines:[{connectionId:line,name:"Linha teste",state:"connected",members:[member]}]}}));
      await page.goto(web.origin+"/#performance");
      const cards=page.getByRole("region",{name:"Números do período"});
      const number=async name=>cards.locator("article").filter({hasText:name}).locator("strong").innerText();
      assert.equal(await number("Abertas no Foco"),"2");
      assert.equal(await number("Conversas concluídas"),"1");
      {const who=page.getByRole("region",{name:member.name,exact:true});await who.waitFor();assert.match(await who.locator("dl").innerText(),/Abertas no Foco\s*2\s*Concluídas\s*1/);}
      const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
      assert.ok(await fits());
      assert.match(await number("Vendas confirmadas"), /120$/);
      await cards.getByText(/Registradas · R\$\s*120 /).waitFor();
      for (const [person,date,label] of [[member.name,"01/12/2026","Registradas"],["Gestor de teste","02/12/2026","Confirmadas"]]) {
        await page.getByRole("button",{name:"Vendas por dia de "+person}).click();
        const dialog=page.getByRole("dialog",{name:"Vendas de "+person});
        const row=dialog.locator("tbody tr").filter({hasText:date.slice(0,5)});
        await row.waitFor();
        assert.match(await row.locator("td").nth(label==="Registradas"?0:1).innerText(),/120\s+1 venda/);
        assert.ok(await fits());
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"detached"});
      }
      await page.getByRole("button",{name:"15 dias",exact:true}).click();
      await cards.getByText("sem dados de conclusão").waitFor();
      assert.equal(await number("Conversas concluídas"),"—");
      assert.equal(await number("Vendas confirmadas"),"—");
      assert.equal(await number("Abertas no Foco"),"2");
      await page.goto(web.origin+"/#equipe/"+member.id);
      await page.getByText("2 abertas no Foco",{exact:true}).waitFor();
      assert.equal(await page.locator("article").filter({hasText:"Conversas concluídas"}).locator("strong").innerText(),"1");
      assert.ok(await fits());
      await page.goto(web.origin+"/#whatsapps/"+line);
      await page.getByText("2 abertas no Foco · 1 concluída",{exact:true}).waitFor();
      assert.ok(await fits());
      assert.deepEqual(errors,[]);
      console.log("OK",width,"Performance, membro e WhatsApp. Duas aberturas e uma conclusão.");
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
