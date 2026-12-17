import {chromium} from "playwright";
import assert from "node:assert/strict";
import {startSettingsReview} from "./fixtures/settings-review/server.mjs";
const browser=await chromium.launch({channel:"chrome"});
async function exercise(role,width){
  const mobile=width<600;
  const web=await startSettingsReview(process.argv[2],{role,reviewHost:"menu.localhost"});
  const page=await browser.newPage({viewport:{width,height:860}}),errors=[],privateReads=[];
  page.setDefaultTimeout(7000);page.on("pageerror",err=>errors.push(err.message));
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===web.origin?r.continue():r.abort());
  page.on("request",req=>{if(/\/api\/v2\/(budget\/usage|team\b|credits\b)/.test(req.url()))privateReads.push(new URL(req.url()).pathname);});
  const link=(node,name)=>node.getByRole("link",{name,exact:true});
  const open=async()=>{
    if(mobile)await page.getByRole("button",{name:"Mais",exact:true}).click();
    return mobile?page.getByRole("dialog",{name:"Mais"}):page.getByRole("navigation",{name:"Áreas"});
  };
  try{
    await page.goto(web.origin+"/#whatsapps");
    await page.getByText(role==="seller"?"Comercial 02":"Comercial 01",{exact:true}).first().waitFor();
    const nav=await open();
    if(role==="seller"){
      const groups=mobile?nav:page.getByRole("navigation",{name:"Seções de Ajustes"});
      await groups.getByText("Só para gestores",{exact:true}).waitFor();
      for(const name of ["Equipe","Uso de análises","Plano e créditos"])await link(groups,name).waitFor();
      await link(groups,"Uso de análises").click();
      await page.getByText("Uso disponível para gestores",{exact:true}).waitFor();
      await link(await open(),"Minha performance").click();
      await page.getByRole("heading",{name:"Meus ganhos registrados"}).waitFor();
      await link(await open(),"Meus WhatsApps").click();
      await page.getByText("Comercial 02",{exact:true}).first().waitFor();
      assert.equal(await page.getByText("Comercial 01",{exact:true}).count(),0);
      await page.goto(web.origin+"/#uso/ajustes");
      await page.getByRole("heading",{name:"Meus ganhos registrados"}).waitFor();
      assert.deepEqual(privateReads,[]);
    }else{
      assert.equal(await link(nav,"Minha performance").count(),0);
      assert.equal(await nav.getByText("Só para gestores").count(),0);
      const groups=mobile?nav:page.getByRole("navigation",{name:"Seções de Ajustes"});
      await link(groups,"Uso de análises").click();
      await page.getByText("2.950",{exact:true}).first().waitFor();
      assert.ok(privateReads.includes("/api/v2/budget/usage"));
    }
    assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log({role,width,personalShortcuts:role==="seller",managementScoped:true});
  }catch(err){console.error(errors,privateReads,(await page.locator("body").innerText()).slice(0,425));throw err;}
  finally{await page.close();await web.close();}
}
try{for(const width of [1440,390])for(const role of ["seller","manager"])await exercise(role,width);}finally{await browser.close();}
