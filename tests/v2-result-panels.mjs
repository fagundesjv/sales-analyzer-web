import {typed} from "./fixtures/days.mjs";
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {startOnboarding} from './fixtures/onboarding/server.mjs';
import {staffLogins} from './fixtures/onboarding/admin.mjs';
const bundle=resolve(process.argv[2]),evidence='/tmp/zoe-result-panel-evidence';await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const choose=async(p,label,name)=>{await p.getByRole('combobox',{name:label,exact:true}).click();await p.getByRole('option',{name,exact:true}).click();};
async function snapshot(p,table){
 await table.evaluate(table=>{
  window.resultTable=table;
  window.resultScrolls=[...document.querySelectorAll('*')].filter(el=>el.scrollTop||el.scrollLeft).map(el=>({el,top:el.scrollTop,left:el.scrollLeft}));
  window.resultPosition={x:scrollX,y:scrollY};
 });
 return {url:p.url(),rows:await table.locator('tbody tr').count(),search:await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).inputValue(),filters:await p.getByRole('combobox').allTextContents()};
}
async function retained(p,table,before){
 assert.equal(p.url(),before.url,'opening a panel must not change the route');
 assert.equal(await table.locator('tbody tr').count(),before.rows,'loaded pages must remain');
 assert.equal(await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).inputValue(),before.search);
 assert.deepEqual(await p.getByRole('combobox').allTextContents(),before.filters);
 assert.deepEqual(await table.evaluate(table=>({same:table===window.resultTable,connected:window.resultTable.isConnected,
  moved:window.resultScrolls.filter(s=>Math.abs(s.el.scrollTop-s.top)>2||Math.abs(s.el.scrollLeft-s.left)>2).map(s=>({tag:s.el.tagName,top:s.top,now:s.el.scrollTop,left:s.left,next:s.el.scrollLeft})),windowMoved:Math.abs(scrollY-window.resultPosition.y)>2||Math.abs(scrollX-window.resultPosition.x)>2})),{same:true,connected:true,moved:[],windowMoved:false});
}
try{
 for(const width of [1440,390])for(const role of ['owner','manager','viewer']){
  const web=await startOnboarding(bundle,{host:'paineis.localhost',admin:true}),ctx=await browser.newContext({viewport:{width,height:900},locale:'pt-BR',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('sales-v2-integrated-theme','dark'));
  try{
   // Small API pages exercise preservation beyond the first page without changing production pagination.
   await p.route('**/api/admin/desk/results?**',async route=>{const u=new URL(route.request().url());u.searchParams.set('limit','2');const r=await route.fetch({url:u.href});await route.fulfill({response:r});});
   const login=staffLogins[role];await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(login.email);await p.locator('#staff-password').fill(login.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(login.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('region', {name:'O que resolver'}).waitFor();
   await p.goto(web.origin+'/dashboard#resultados');
   // The results of every company are not of a seller: the page says so and asks nothing.
   if(role==='manager'){await p.getByRole('heading',{name:'Sem permissão',level:1}).waitFor();assert.deepEqual(errors,[]);console.log('OK seller does not open the results',width);continue;}
   const table=p.getByRole('table',{name:'Resultados por cliente',exact:true});await table.waitFor();
   await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).fill('a');await choose(p,'Ordenar por','Nome da empresa');await choose(p,'Responsável','Rui Matos');await choose(p,'Mostrar','Com vendas confirmadas');
   await Promise.all([p.waitForResponse(r=>r.url().includes('/desk/results?')&&r.url().includes('days=90')&&r.status()===200),p.getByRole('button',{name:'90 dias',exact:true}).click()]);await p.getByRole('button',{name:'Ver mais',exact:true}).click();await table.locator('tbody tr').nth(2).waitFor();
   const row=table.locator('tbody tr').last(),link=row.getByRole('link').first(),company={id:(await link.getAttribute('href')).split('/')[1],name:await link.innerText()};
   async function open(label,title){const trigger=row.getByRole('button',{name:label,exact:true});await trigger.scrollIntoViewIfNeeded();await trigger.focus();const before=await snapshot(p,table);await trigger.click();const panel=p.getByRole('dialog',{name:title,exact:true});await panel.waitFor();assert.equal(p.url(),before.url);return {panel,before};}
   async function close(panel,before,escape=false){if(escape)await p.keyboard.press('Escape');else await panel.getByRole('button',{name:'Fechar painel',exact:true}).click();await panel.waitFor({state:'hidden'});await p.waitForFunction(el=>!el.disabled,await p.getByRole('button',{name:'Atualizar resultados',exact:true}).elementHandle());await retained(p,table,before);}
   let opened=await open('Ver ganhos de '+company.name,'Ganhos de '+company.name);await opened.panel.getByRole('list',{name:'Vendas confirmadas',exact:true}).waitFor();await p.screenshot({path:evidence+'/gains-'+role+'-'+width+'.png'});await close(opened.panel,opened.before,true);
   opened=await open('Gerenciar usuários de '+company.name,'Usuários de '+company.name);let {panel,before}=opened;await panel.getByRole('list',{name:'Pessoas do cliente',exact:true}).waitFor();
   const people=panel.getByRole('list',{name:'Pessoas do cliente',exact:true}),personRow=people.getByRole('listitem').filter({hasText:/Vendedor/}).first(),personName=await personRow.locator('b').first().innerText();
   await panel.getByRole('searchbox',{name:'Buscar pessoa neste cliente',exact:true}).fill(personName);assert.equal(await people.getByRole('listitem').count(),1);
   if(role!=='viewer'){
    await people.getByRole('button',{name:'Mais ações de '+personName,exact:true}).click();await p.getByRole('menuitem',{name:'Editar nome',exact:true}).click();let modal=p.getByRole('dialog',{name:'Nome de '+personName,exact:true});const renamed=personName+' Revisado';await modal.locator('#person-name').fill(renamed);await modal.getByRole('button',{name:'Salvar o nome',exact:true}).click();await modal.waitFor({state:'hidden'});await people.getByText(renamed,{exact:true}).waitFor();
    await people.getByRole('button',{name:'Mais ações de '+renamed,exact:true}).click();await p.getByRole('menuitem',{name:'Mudar papel',exact:true}).click();modal=p.getByRole('dialog',{name:'Papel de '+renamed,exact:true});await modal.getByRole('textbox',{name:'Motivo',exact:true}).fill('Revisão de cadastro local');await modal.getByRole('button',{name:'Mudar papel',exact:true}).click();await modal.waitFor({state:'hidden'});
   }else{assert.equal(await panel.getByRole('button',{name:/Editar nome|Mais ações de/}).count(),0);assert.equal(await panel.getByRole('button',{name:'Convidar',exact:true}).count(),0);}
   await p.screenshot({path:evidence+'/users-'+role+'-'+width+'.png'});await close(panel,before);await retained(p,table,before);
   if(role==='owner'){
    opened=await open('Ver meta de mensalidade de '+company.name,'Meta e cobrança de '+company.name);({panel,before}=opened);assert.equal(await panel.getByRole('tab',{name:'Mensalidade',exact:true}).getAttribute('aria-selected'),'true');
    await panel.getByRole('button',{name:'Nova cobrança',exact:true}).click();let modal=p.getByRole('dialog',{name:'Nova cobrança',exact:true});assert.match(await modal.getByRole('combobox',{name:'O que cobrar',exact:true}).innerText(),/Mensalidade/);assert.equal(await modal.getByRole('combobox',{name:'Cliente',exact:true}).count(),0);await modal.getByRole('button',{name:'Mais detalhes',exact:true}).click();
    await modal.locator('#target-label').fill('Mensalidade local');await modal.getByRole('button',{name:'Cancelar',exact:true}).click();let discard=p.getByRole('dialog',{name:'Descartar alterações?',exact:true});await discard.getByRole('button',{name:'Continuar editando',exact:true}).click();assert.equal(await modal.locator('#target-label').inputValue(),'Mensalidade local');
    await modal.locator('#target-investment').fill('1');await modal.locator('#target-to').fill(typed(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})));await modal.getByRole('button',{name:'Salvar cobrança',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Mensalidade local',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Editar',exact:true}).click();modal=p.getByRole('dialog',{name:'Editar cobrança',exact:true});await modal.getByRole('button',{name:'Mais detalhes',exact:true}).click();await modal.locator('#target-reference').fill('Contrato local revisado');await modal.getByRole('button',{name:'Salvar cobrança',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Contrato local revisado',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Cobrar',exact:true}).click();modal=p.getByRole('dialog',{name:'Cobrar',exact:true});await modal.getByRole('button',{name:'Já cobrei',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByRole('button',{name:'Recebi',exact:true}).click();modal=p.getByRole('dialog',{name:'Recebi',exact:true});await modal.getByRole('button',{name:'Salvar recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Recebido',{exact:true}).last().waitFor();
    await p.screenshot({path:evidence+'/goals-'+width+'.png'});await close(panel,before);await row.getByRole('button',{name:'Ver meta de mensalidade de '+company.name,exact:true}).getByText('Recebido',{exact:true}).waitFor();await retained(p,table,before);
    opened=await open('Ver meta de adesão de '+company.name,'Meta e cobrança de '+company.name);assert.equal(await opened.panel.getByRole('tab',{name:'Adesão',exact:true}).getAttribute('aria-selected'),'true');await close(opened.panel,opened.before,true);
   }else assert.equal(await table.getByRole('button',{name:/Ver meta de/}).count(),0);
   assert.equal(await p.getByRole('button',{name:'90 dias',exact:true}).getAttribute('aria-pressed'),'true');
   await p.goto(web.origin+'/dashboard#contas/resultados');await table.waitFor();await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).fill(company.name);await p.waitForResponse(r=>r.url().includes('/desk/results?')&&decodeURIComponent(r.url()).includes('q='+company.name)&&r.status()===200);opened=await open('Gerenciar usuários de '+company.name,'Usuários de '+company.name);await opened.panel.getByRole('list',{name:'Pessoas do cliente',exact:true}).waitFor();assert.equal(await opened.panel.getByRole('button',{name:/Mais ações de/}).count()>0,role!=='viewer');await close(opened.panel,opened.before);
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);console.log('OK panels, preserved search, filters, pages and scroll',role,width);
  }catch(e){await p.screenshot({path:evidence+'/failure.png',fullPage:true});console.log(await p.locator('body').innerText());throw e;}finally{await p.unrouteAll({behavior:'wait'});await ctx.close();await web.close();}
 }
}finally{await browser.close();}
