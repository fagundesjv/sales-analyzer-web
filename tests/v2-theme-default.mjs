import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const host="tema.localhost";
const bundle=resolve(process.argv[2]),browser=await chromium.launch({channel:"chrome"});
async function scenario(width,admin){
  const web=await startOnboarding(bundle,{host,admin:true});
  const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:"light",reducedMotion:"reduce",locale:"pt-BR"});
  const page=await ctx.newPage(),errors=[];
  page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
  await ctx.route(/^https?:/,r=>new URL(r.request().url()).origin===web.origin?r.continue():r.abort());
  const check=async theme=>{
    await page.waitForFunction(expected=>document.querySelector(".sales-surface")?.dataset.colorScheme===expected,theme);
    assert.equal(await page.locator("body > [data-color-scheme]").first().getAttribute("data-color-scheme"),theme);
  };
  const url=web.origin+(admin?"/dashboard":"/#performance");
  const login=async()=>{
    await page.locator("#staff-email").fill(staffLogins.owner.email);
    await page.locator("#staff-password").fill(staffLogins.owner.password);
    await page.getByRole("button",{name:"Entrar",exact:true}).click();
    await page.locator("#factor-code").fill(web.adm.codeFor(staffLogins.owner.email));
    await page.getByRole("button",{name:"Entrar",exact:true}).click();
    await page.getByRole("region", {name:"O que resolver"}).waitFor();
  };
  try{
    if(!admin)await ctx.addCookies([{name:"sa2_session",value:web.open("leitura-completa").token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
    await page.goto(url);await check("dark");
    assert.equal(await page.evaluate(()=>localStorage.getItem("sales-v2-integrated-theme")),null);
    if(admin)await login();
    await check("dark");
    if(width>600&&admin){
      await page.getByRole("button",{name:/^Conta de /}).last().click();
      await page.getByText("Usar tema claro",{exact:true}).last().click();
    }else if(width>600)await page.getByRole("switch",{name:"Tema escuro"}).click();
    else if(admin){
      await page.getByRole("button",{name:"Abrir o menu",exact:true}).click();
      await page.getByRole("button",{name:/^Conta de /}).first().click();
      await page.getByText("Usar tema claro",{exact:true}).last().click();
    }else{
      await page.getByRole("button",{name:"Mais",exact:true}).click();
      await page.getByText("Tema escuro",{exact:true}).last().click();
    }
    await check("light");
    await page.reload();await check("light");
    await ctx.clearCookies();await page.goto(url);await check("light");
    if(admin)await page.locator("#staff-email").waitFor();
    else {
      await ctx.addCookies([{name:"sa2_session",value:web.open("leitura-completa").token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
      await page.reload();await check("light");
    }
    assert.deepEqual(errors,[]);console.log({width,admin,darkByDefault:true,savedLight:true});
  }catch(error){console.error(errors,(await page.locator("body").innerText()).slice(0,315));throw error;}
  finally{await ctx.close();await web.close();}
}
try{for(const width of [1440,390])for(const admin of [false,true])await scenario(width,admin);}
finally{await browser.close();}
