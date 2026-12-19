import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {startOnboarding} from './fixtures/onboarding/server.mjs';
import {staffLogins} from './fixtures/onboarding/admin.mjs';
const bundle=resolve(process.argv[2]),evidence='/tmp/zoe-result-visual-evidence';await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const width of [1440,390])for(const dark of [false,true]){
  const web=await startOnboarding(bundle,{host:'resultados-visuais.localhost',admin:true}),context=await browser.newContext({viewport:{width,height:1000},locale:'pt-BR',reducedMotion:'reduce'}),p=await context.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(dark=>localStorage.setItem('sales-v2-integrated-theme',dark?'dark':'light'),dark);
  try{
   const login=staffLogins.owner;await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(login.email);await p.locator('#staff-password').fill(login.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(login.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('region', {name:'O que resolver'}).waitFor();
   const company=await p.evaluate(async()=>{
    const data=await (await fetch('/api/admin/desk/results?filter=won')).json(),c=data.items[0],day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
    for(const kind of ['adhesion','monthly']){
     const r=await fetch('/api/admin/finance/targets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId:c.id,kind,label:kind==='adhesion'?'Adesão de exemplo':'Mensalidade de exemplo',investmentCents:Math.max(1,Math.round(Number(c.wonCents)/(kind==='adhesion'?4:2))),fromDay:day,toDay:kind==='monthly'?day:null,reference:'Exemplo local',invoiceUrl:''})});if(!r.ok)throw new Error('fixture target '+r.status);
    }return c;
   });
   await p.goto(web.origin+'/dashboard#resultados');const table=p.getByRole('table',{name:'Resultados por cliente',exact:true});await table.waitFor();
   assert.equal(await table.getByRole('switch').count(),0);if(width===1440)for(const name of [/^Adesão/,/^Mensalidade/])assert.equal(await table.getByRole('columnheader',{name}).count(),1);
   const row=table.locator('tbody tr').filter({has:p.getByRole('link',{name:company.name,exact:true})});await row.getByRole('button',{name:'Ver meta de adesão de '+company.name,exact:true}).waitFor();
   const images=await row.getByRole('img').all();assert.equal(images.length,2);assert.match(await images[0].getAttribute('aria-label'),/133/);assert.match(await images[1].getAttribute('aria-label'),/66/);
   const chartBox=await row.getByRole('button',{name:'Ver meta de adesão de '+company.name,exact:true}).locator('svg').boundingBox();assert.ok(chartBox.width>=29,'meter was resized as a button icon');
   const cards=p.locator('[aria-label="Panorama dos resultados"] article');for(const i of [0,1]){const bounds=await cards.nth(i).boundingBox();if(i===0){const value=await cards.nth(i).locator('strong').first().boundingBox();assert.ok(value.x+value.width<=bounds.x+bounds.width,'financial total overflows its card');}const drawing=await cards.nth(i).locator(':scope > div').boundingBox();assert.ok(drawing.x+drawing.width<=bounds.x+bounds.width,'financial drawing overflows its card');}
   const box=await row.boundingBox();if(width===1440)assert.ok(box.height<=140,'row too tall: '+box.height);else assert.ok(box.x>=0&&box.x+box.width<=width,'on the phone each company is a card inside the screen');
   if(width===1440)assert.ok(await table.evaluate(el=>el.scrollWidth<=el.parentElement.clientWidth+1),'desktop table should fit');
   await p.screenshot({path:evidence+'/results-'+width+'-'+(dark?'dark':'light')+'.png',fullPage:true});
   await p.goto(web.origin+'/dashboard#zoe/motor/logs?fonte=leituras');const readings=p.getByRole('list',{name:'Logs do motor da Zoe'});await readings.waitFor();
   assert.equal((await readings.innerText()).includes('0 de 0 conversas'),false);await readings.getByText(/sem conversas contabilizadas/).first().waitFor();await p.screenshot({path:evidence+'/runs-'+width+'-'+(dark?'dark':'light')+'.png'});
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'page overflow');console.log('OK visual',width,dark?'dark':'light');
  }catch(e){await p.screenshot({path:evidence+'/failure.png',fullPage:true});console.log(await p.locator('body').innerText());console.log(errors);throw e;}finally{await context.close();await web.close();}
 }
}finally{await browser.close();}
