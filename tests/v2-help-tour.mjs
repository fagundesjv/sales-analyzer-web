import {chromium} from "playwright";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {startFixtureWeb,json} from "./fixtures/web-bff.mjs";
const browser=await chromium.launch({channel:"chrome"});
async function exercise(width,role){
  const user={id:randomUUID(),name:"Pessoa de teste",email:"teste@example.test"};
  const workspace={id:randomUUID(),name:"Exemplo",role},writes=[],errors=[];
  const web=await startFixtureWeb(process.argv[2],0,async(req,res,path)=>{
    if(req.method!=="GET"){
      writes.push(path);return res.writeHead(204).end();
    }
    if(path==="session")return json(res,200,{user,workspace,workspaces:[workspace],capabilities:{onboarding:true}});
    if(path==="onboarding")return json(res,200,{completed:true,tours:["resultado"]});
    if(path==="performance")return json(res,200,{people:[],since:null});
    if(path==="focus")return json(res,200,{round:null});
    if(path==="summary")return json(res,200,{conversations:0});
    return json(res,200,{items:[],nextCursor:null});
  },{reviewHost:"ajuda.localhost"});
  const page=await browser.newPage({viewport:{width,height:850}});
  page.setDefaultTimeout(7000);page.on("pageerror",e=>errors.push(e.message));
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===web.origin?r.continue():r.abort());
  const btn=name=>page.getByRole("button",{name,exact:true});
  try{
    await page.goto(web.origin+"/#performance");
    if(width===390)await btn("Mais").click();
    else await page.getByRole("button",{name:/^Conta de /}).filter({visible:true}).first().click();
    await page.getByText("Ajuda e tour",{exact:true}).filter({visible:true}).first().click();
    const manager=role==="manager";
    const area=page.getByRole("region",{name:manager?"Dúvidas da gestão":"Dúvidas do vendedor"});
    await area.locator("summary").first().click();
    await area.getByRole("link",{name:manager?"Ver performance":"Ver minhas linhas"}).waitFor();
    assert.equal(await page.getByText("Onde consulto a franquia?",{exact:true}).count(),manager?1:0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const tour=page.getByRole("complementary",{name:"Primeiros passos"});
    const next=()=>tour.getByRole("button",{name:"Próximo"}).click();
    await btn("Reabrir tour").click();
    await tour.getByRole("heading",{name:"Conheça as conversas"}).waitFor();
    await next();await tour.getByText("Leia o que travou a venda").waitFor();
    await next();await tour.getByText("Registre o ganho").waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await tour.getByRole("button",{name:"Ver Ganhos"}).click();
    await page.waitForURL("**/#resultados");
    await page.goto(web.origin+"/#ajuda");await btn("Reabrir tour").click();
    await tour.getByRole("button",{name:"Pular"}).click();await tour.waitFor({state:"detached"});
    await page.reload();await page.getByText("Conversas",{exact:true}).first().waitFor({state:"attached"});
    assert.equal(await tour.count(),0);assert.deepEqual(writes,Array(2).fill("onboarding/tours/resultado"));
    assert.deepEqual(errors,[]);console.log({role,width,help:true,replay:true,skip:true});
  }catch(e){console.error(errors,writes,(await page.locator("body").innerText()).slice(0,400));throw e;}
  finally{await page.close();await web.close();}
}
try{for(const width of [1440,390])for(const role of ["seller","manager"])await exercise(width,role);}finally{await browser.close();}
