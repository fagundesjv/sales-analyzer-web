import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startSettingsReview} from "./fixtures/settings-review/server.mjs";

const browser=await chromium.launch({channel:"chrome"});
async function scenario(width,role){
  const fixture=await startSettingsReview(process.argv[2],{role,reviewHost:"uso-teste.localhost"});
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
  let reads=0;
  page.on("request",r=>{if(r.url().includes("/budget/usage"))reads++;});
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  await page.route("**/api/v2/performance?*",route=>{
    const days=[{day:"2026-12-15",activeMs:3600000,focusMs:900000,opened:2,concluded:1}];
    const people=[{userId:"a",name:"Vendedor",days}];
    if(role==="manager")people.push({userId:"b",name:"Gestora",days});
    return route.fulfill({json:{since:"2026-12-01",people}});
  });
  try{
    await page.goto(fixture.origin+"/#performance");
    const daily=page.getByRole("article",{name:role==="manager"?"Dia a dia da equipe":"Seu dia a dia"});
    await daily.getByRole("button",{name:/^15\/12\/2026/}).click();
    await daily.getByText("15/12/2026").waitFor();
    assert.match(await daily.locator("dl").innerText(),role==="manager"?/Uso\s*2 h\s*No Foco\s*30 min/:/Uso\s*1 h\s*No Foco\s*15 min/);
    const wins=page.getByRole("heading",{name:role==="manager"?"Ganhos registrados pela equipe":"Meus ganhos registrados",exact:true});
    await wins.waitFor();assert.equal(reads,0);
    if(role==="manager"){
      await page.locator('a[href="#uso"]').filter({hasText:"Uso de análises"}).click();
      await page.getByText("2.950",{exact:true}).first().waitFor();
      await page.locator("dd").filter({hasText:/^8\.630$/}).waitFor();await page.getByText("420",{exact:true}).waitFor();
      assert.equal(await wins.count(),0);assert.equal(reads,1);
      await page.getByRole("button",{name:"Mês anterior"}).click();
      await page.getByText("Sem uso registrado neste mês").waitFor();
    }else{
      await page.goto(fixture.origin+"/#uso/ajustes");await wins.waitFor();assert.equal(reads,0);
    }
    assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    console.log({width,role,daily:true,quotaIsolated:true});
  }catch(error){console.error(errors,(await page.locator("body").innerText()).slice(0,440));throw error;}
  finally{await page.close();await fixture.close();}
}
try{for(const width of [1440,390])for(const role of ["manager","seller"])await scenario(width,role);}finally{await browser.close();}
