import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {chromium} from "playwright";
import {json,startFixtureWeb} from "./fixtures/web-bff.mjs";
const bundle=process.argv[2];assert.ok(bundle);
const browser=await chromium.launch({channel:"chrome"});
async function run(width,role){
  const user={id:randomUUID(),name:"Pessoa",email:"test@example.test"};
  const workspace={id:randomUUID(),role,name:"Empresa teste"};
  const make=(name,state,canAct)=>({connectionId:randomUUID(),name,state,canAct,members:[],conversations:0,
    actions:canAct?[{id:"code",available:true}]:[]});
  const own=make("Centro","disconnected",role==="manager"),other=make("Norte","disconnected",true);
  const visible=[own,make("Nova","needs_code",true),...(role==="manager"?[other]:[])];
  let revoked=false;
  const fixture=await startFixtureWeb(bundle,0,async(req,res,path)=>{
    if(path==="session")return json(res,200,{user,workspace,workspaces:[workspace],capabilities:{lines:true,teamAccess:true}});
    if(path==="lines")return revoked?json(res,403,{error:{message:"Sem acesso"}}):json(res,200,{lines:visible,create:{available:false}});
    if(path==="conversations"||path==="diagnostics")return json(res,200,{items:[],nextCursor:null});
    return json(res,404,{error:{message:"Indisponível"}});
  });
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.setDefaultTimeout(11000);page.on("pageerror",e=>errors.push(e.message));
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  try{
    const link=page.getByRole("link",{name:"Ver linha Centro",exact:true});
    for(const path of ["#empresa","#equipe","#whatsapps"]){
      await page.goto(fixture.origin+"/"+path);await link.waitFor();
      assert.equal(await page.getByText(/desconectou do WhatsApp/).count(),role==="manager"?2:1);
      assert.equal(await page.getByRole("link",{name:"Ver linha Norte"}).count(),role==="manager"?1:0);
      if(role==="seller")await page.getByText(/Peça a reconexão/).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
    await link.click();await page.waitForURL("**/#whatsapps/"+own.connectionId);
    await page.getByRole("heading",{name:"Centro",exact:true}).waitFor();
    own.state="connected";await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForFunction(()=>!document.body.innerText.includes("Centro desconectou"));
    assert.equal(await link.count(),0);
    revoked=true;await page.goto(fixture.origin+"/#empresa");await page.getByText(/desconectou do WhatsApp/).first().waitFor({state:"detached"});
    assert.deepEqual(errors,[]);console.log({width,role,scoped:true,deepLink:true,recovered:true});
  }catch(error){console.error(errors,(await page.locator("body").innerText()).slice(0,400));throw error;}
  finally{await page.close();await fixture.close();}
}
try{for(const width of [1440,390])for(const role of ["manager","seller"])await run(width,role);}finally{await browser.close();}
