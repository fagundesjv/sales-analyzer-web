// Compiled customer app, isolated fixture. No real accounts or WhatsApp connections.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const host = "visao-teste.localhost";
const web = await startOnboarding(resolve(process.argv[2]),{host});
const browser = await chromium.launch({channel:"chrome"});
const evidence = process.env.SA_EVIDENCE_DIR;

async function run(width,exercise) {
  const ctx = await browser.newContext({viewport:{width,height:880},isMobile:width<600,hasTouch:width<600,locale:"pt-BR"});
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
  try {
    await exercise(page,ctx,width);
    assert.deepEqual(errors,[]);
    console.log(exercise.name,width,"OK");
  } catch (error) {
    console.error(width,page.url(),await page.title(),errors,(await page.locator("body").innerText()).slice(0,400));
    throw error;
  } finally {await ctx.close();}
}

async function login(page,ctx,width) {
  await page.goto(web.origin+(width===390?"/#dashboard":"/"));
  await page.locator("#login-email").fill("entrada@example.test");
  await page.locator("#login-senha").fill("demonstracao1");
  await page.getByRole("button",{name:"Entrar",exact:true}).click();
  await page.waitForURL(/#visao$/);
  await page.getByRole("heading",{name:"Termine a configuração"}).waitFor();
  assert.match(await page.title(),/^Visão geral/);
  await page.goto(web.origin+"/#dashboard");
  await page.waitForFunction(()=>document.title.startsWith("Resultados"));
}

async function belt(page,ctx,width) {
  const account = web.open("zoe-visao"), total = width === 390 ? 26 : 107;
  const ids = [randomUUID(),randomUUID()];
  const items = Array.from({length:total},(_,i)=>({
    id:randomUUID(),title:"Teste "+i,summary:"Uma conversa de teste",connectionId:ids[width===390?0:i%2],
    waitingSince:i<12 ? new Date(Date.now()-(i+1)*60000).toISOString() : null,
    outcome:i===15 ? {status:"won"} : null,analysis:{temperature:i===0?"quente":"morno"},
  }));
  const cursors = [];
  await ctx.addCookies([{name:"sa2_session",value:account.token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
  await page.route("**/api/v2/overview?*",route=>route.fulfill({json:{cards:{},zoe:{waiting:12,hotWaiting:1,
    queue:items.slice(0,8).map((x,i)=>({...x,waitMinutes:i+1}))}}}));
  await page.route("**/api/v2/conversations?*",route=>{
    const url = new URL(route.request().url()), cursor = url.searchParams.get("cursor");
    cursors.push(cursor);
    const index = cursor ? items.findIndex(x=>x.id===cursor)+1 : 0;
    const batch = items.slice(index,index + Number(url.searchParams.get("limit")));
    return route.fulfill({json:{items:batch,nextCursor:index+batch.length<total ? batch.at(-1).id : null}});
  });
  await page.route("**/api/v2/conversations/*",route=>route.fulfill({json:{evidence:[]}}));
  await page.addInitScript(fast=>{
    // Accelerate only the long desktop run. Observe every actual crossing, including recycled elements.
    if (fast) {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => frame(now=>callback(now*10));
    }
    window.crossings = [];
    new MutationObserver(changes=>{
      for (const change of changes) {
        if (change.oldValue==="false" && change.target.dataset.read==="true")
          window.crossings.push(change.target.querySelector("strong").textContent);
      }
    }).observe(document,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:["data-read"]});
  },width>600);
  await page.goto(web.origin+"/");
  const stage = page.locator('section[aria-label="Zoe"]');
  await page.locator('section[aria-label="Zoe"][data-state="playing"]').waitFor();
  assert.match(await page.title(),/^Visão geral/);
  assert.deepEqual(cursors,total>100?[null,items[99].id]:[null]);
  assert.equal(await stage.locator("[data-lanes]").getAttribute("data-lanes"),width===390?"1":"2");
  const lane = page.getByRole("listbox",{name:"Clientes esperando resposta"});
  assert.equal(await lane.getByRole("option").first().getAttribute("aria-setsize"),"12");
  await page.waitForFunction(()=>window.crossings.length>=3);
  if(evidence)await page.screenshot({path:resolve(evidence,"visao-"+width+".png")});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('section[aria-label="Zoe"][data-state="rest"]').waitFor({timeout:42000});
  const names = await page.evaluate(()=>window.crossings);
  assert.deepEqual(names.sort(),items.map(x=>x.title).sort());
  assert.match(await stage.textContent(),new RegExp("leu "+total+" conversas"));
  await lane.locator('[aria-selected="true"]').press("End");
  await lane.locator('[aria-selected="true"][aria-posinset="12"]').waitFor();
  if (width>600) {
    await stage.getByRole("button",{name:"Rever a leitura"}).click();
    await page.waitForFunction(n=>window.crossings.length>n,total);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.locator('section[aria-label="Zoe"][data-state="rest"]').waitFor();
  }
  await page.goto(web.origin+"/#dashboard");
  await page.waitForFunction(()=>document.title.startsWith("Resultados"));
}

try {
  for (const width of [1440,390]) await run(width,login);
  await Promise.all([run(1440,belt),run(390,belt)]);
} finally {await browser.close();await web.close();}
