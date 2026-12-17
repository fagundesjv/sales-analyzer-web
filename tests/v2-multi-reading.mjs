import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {chromium} from "playwright";
import {json,startFixtureWeb} from "./fixtures/web-bff.mjs";
const bundle=process.argv[2];assert.ok(bundle);
const browser=await chromium.launch({channel:"chrome"});
async function run(width){
  const user={id:randomUUID(),name:"Gestora",email:"gestora@example.test"};
  const workspace={id:randomUUID(),role:"manager",name:"Exemplo"};
  const complete={connectionId:randomUUID(),lineName:"Centro",stage:"radar",report:{conversations:2}};
  const active={connectionId:randomUUID(),lineName:"Norte",stage:"reading",read:1,total:5};
  const failed={connectionId:randomUUID(),lineName:"Sul",stage:"failed",actions:[{id:"retry",available:true}]};
  const fixture=await startFixtureWeb(bundle,0,async(req,res,path)=>{
    if(path==="session")return json(res,200,{user,workspace,workspaces:[workspace],capabilities:{onboarding:true}});
    if(path==="onboarding")return json(res,200,{required:true,role:"manager",version:1,experience:"padrao",currentStep:"first_reading",
      tours:[],extras:[],steps:["company","hours","whatsapp","first_reading"].map(id=>({id,state:id==="first_reading"?"current":"done"})),
      firstReadings:[complete,active,failed]});
    if(path==="connections"||path==="conversations"||path==="radar")return json(res,200,{items:[],nextCursor:null});
    return json(res,404,{error:{message:"Indisponível"}});
  });
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.setDefaultTimeout(14000);page.on("pageerror",e=>errors.push(e.message));
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  try{
    await page.goto(fixture.origin+"/#whatsapps");
    const panel=page.getByRole("group",{name:"Análise por WhatsApp"});
    await panel.getByText("Concluída",{exact:true}).waitFor();await panel.getByText(/Em análise · 1 de 5/).waitFor();
    await panel.getByText("Erro na análise").waitFor();
    assert.equal(await page.getByText("Leitura concluída.",{exact:true}).count(),0);
    await page.getByRole("link",{name:"Ver análise por linha"}).click();
    await page.waitForURL("**/#configurar/leitura");await panel.getByText("2. Norte").waitFor();
    active.stage="radar";active.report={conversations:5};
    await page.getByText("A leitura foi interrompida",{exact:true}).first().waitFor();
    assert.equal(await panel.getByText("Concluída",{exact:true}).count(),2);
    assert.equal(await page.getByRole("button",{name:"Ver o resultado"}).count(),0);
    failed.stage="radar";failed.report={conversations:1};await page.reload();
    await page.getByText("Leitura concluída",{exact:true}).first().waitFor();
    assert.equal(await panel.getByText("Concluída",{exact:true}).count(),3);
    assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log({width,partial:true,error:true,allDone:true});
  }catch(error){console.error(errors,(await page.locator("body").innerText()).slice(0,400));throw error;}
  finally{await page.close();await fixture.close();}
}
try{for(const width of [1440,390])await run(width);}finally{await browser.close();}
