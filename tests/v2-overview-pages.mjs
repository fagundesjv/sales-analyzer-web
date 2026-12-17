// Only account 51 requires action. Both paginated reads must finish before the overview appears.
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const web=await startOnboarding(process.argv[2], {host:"onboarding-teste.localhost",admin:true,examples:false});
const browser=await chromium.launch({channel:"chrome"});
try {
  for (const width of [1440,390]) {
    const ctx=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
    const p=await ctx.newPage(), errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.setDefaultTimeout(9000);
    try {
      const user=staffLogins.owner, enter=p.getByRole("button",{name:"Entrar",exact:true});
      const companies=Array.from({length:51},(_,i)=>({
        id:randomUUID(), name:"Empresa fictícia "+(i+1), situation:"invoiced",
        lines:{total:1, connected:i===50 ? 0 : 1}, ai:{spentMicros:"10000",limitMicros:"1000000"}
      }));
      const last=companies.at(-1), pageTwo=new Set();
      let repeat=width===390;
      await p.route(/\/api\/admin\/(companies|attention)(\?.*)?$/,async route=>{
        const url=new URL(route.request().url()), key=url.pathname.split("/").at(-1), second=url.searchParams.has("cursor");
        if(second) pageTwo.add(key);
        const items=key==="companies" ? (second ? companies.slice(50) : companies.slice(0,50))
          : second ? [{id:randomUUID(),active:true,companyId:last.id,company:last.name}]
          : companies.slice(0,50).map(c=>({id:randomUUID(),active:true,companyId:c.id,company:c.name}));
        return route.fulfill({json:{items,nextCursor:second&&!(repeat&&key==="attention")?null:"next"}});
      });
      await p.goto(web.origin+"/dashboard");
      await p.locator("#staff-email").fill(user.email);
      await p.locator("#staff-password").fill(user.password);
      await enter.click();
      await p.locator("#factor-code").fill(web.adm.codeFor(user.email));
      await enter.click();
      await p.getByRole("heading",{name:"Visão geral",level:1}).waitFor();
      if(repeat) {
        const failure=p.getByRole("alert").filter({hasText:"carregar a carteira completa"});
        await failure.waitFor();
        assert.equal(await p.getByText("Nada pedindo você agora.",{exact:false}).count(),0);
        repeat=false;
        await failure.getByText("Tentar de novo").click();
      }
      const list=p.getByRole("list",{name:"Contas que precisam de você"});
      await list.getByRole("link",{name:last.name,exact:true}).waitFor();
      assert.equal(await list.getByRole("listitem").count(),1);
      assert.match(await list.innerText(),/1 WhatsApp desconectado/);
      assert.equal(await list.getByRole("link",{name:last.name,exact:true}).getAttribute("href"),"#contas/"+last.id);
      for(const [name,n] of [["Empresas na carteira",51],["Pedidos e problemas",1]]) {
        const metric=p.locator("dl > div").filter({has:p.getByText(name,{exact:true})});
        assert.equal((await metric.innerText()).replace(/\D/g,""),String(n));
      }
      assert.deepEqual([...pageTwo].sort(),["attention","companies"]);
      assert.deepEqual(errors,[]);
      console.log("OK",width,"51 empresas, 1 pendência na última, totais e link conferidos.");
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
