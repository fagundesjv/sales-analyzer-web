// "Hoje" with more than one page of everything: the client and the late sale that are only on the second page count and appear, and a failure of the queue is said, never "Tudo em dia".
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
    p.setDefaultTimeout(12000);
    try {
      const user=staffLogins.owner, enter=p.getByRole("button",{name:"Entrar",exact:true}), seen=new Set();
      let broken=width===390, rows=null, deals=null;
      const pageOf=(all,url)=>{const page=Number(url.searchParams.get("page")??1);return all.slice((page-1)*100,page*100);};
      await p.route(/\/api\/admin\/(desk|crm)\?/,async route=>{
        const url=new URL(route.request().url()), kind=url.pathname.split("/").at(-1);
        if(kind==="crm"&&url.searchParams.get("focus")!=="overdue") return route.continue();
        const plain=new URL(url);plain.searchParams.delete("page");if(kind==="crm") plain.searchParams.delete("focus");
        const real=await (await route.fetch({url:plain.href})).json();seen.add(kind+":"+(url.searchParams.get("page")??1));
        if(kind==="desk") {
          rows??=Array.from({length:101},(_,i)=>({...real.items[0],tier:i===100?"agir":"em_dia",account:{...real.items[0].account,id:randomUUID(),name:"Empresa fictícia "+(i+1),situation:"active"}}));
          return route.fulfill({json:{...real,items:pageOf(rows,url),total:rows.length,limit:100}});
        }
        deals??=Array.from({length:101},(_,i)=>({...real.items[0],id:randomUUID(),title:"Venda fictícia "+(i+1),stage:"lead",archived:false,nextTask:null,nextAction:"Ligar",dueDay:"2026-01-02"}));
        return route.fulfill({json:{...real,items:pageOf(deals,url),total:deals.length}});
      });
      await p.route(/\/api\/admin\/desk\/pendencias\?/,route=>broken?route.fulfill({status:503,json:{error:{code:"unavailable",message:"Não foi possível carregar agora."}}}):route.continue());
      await p.goto(web.origin+"/dashboard");
      await p.locator("#staff-email").fill(user.email);
      await p.locator("#staff-password").fill(user.password);
      await enter.click();
      await p.locator("#factor-code").fill(web.adm.codeFor(user.email));
      await enter.click();
      const work=p.getByRole("region",{name:"O que resolver"});await work.waitFor();
      if(broken) {
        const again=work.getByRole("button",{name:"Tentar de novo"});await again.waitFor();
        await p.getByRole("heading",{name:"A fila não carregou.",level:1}).waitFor();assert.equal(await p.getByText("Tudo em dia").count(),0,"falha não é dia em dia");
        broken=false;await again.click();
      }
      await p.getByRole("group",{name:"O que mostrar"}).getByRole("button",{name:/^Vendas/}).click();
      const queue=p.getByRole("list",{name:"Fila"}).getByRole("button");
      await queue.filter({hasText:/Venda fictícia 101(?!\d)/}).waitFor();
      const wallet=p.getByRole("region",{name:"O dia em números"}).getByRole("article").filter({has:p.getByRole("heading",{name:/Carteira/})});
      await wallet.filter({hasText:"101"}).waitFor();
      for(const page of ["desk:1","desk:2","crm:1","crm:2"]) assert.ok(seen.has(page),page+" foi lida");
      assert.deepEqual(errors,[]);
      console.log("OK",width,"101 empresas e 101 vendas atrasadas, as da segunda página contadas e na fila.");
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
