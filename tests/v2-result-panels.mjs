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
 return {url:p.url(),rows:await table.locator('tbody tr').count(),search:await p.getByRole('searchbox',{name:'Buscar empresa',exact:true}).inputValue(),filters:await p.getByRole('combobox').allTextContents()};
}
async function retained(p,table,before){
 assert.equal(p.url(),before.url,'opening a panel must not change the route');
 assert.equal(await table.locator('tbody tr').count(),before.rows,'loaded pages must remain');
 assert.equal(await p.getByRole('searchbox',{name:'Buscar empresa',exact:true}).inputValue(),before.search);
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
   const login=staffLogins[role];await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(login.email);await p.locator('#staff-password').fill(login.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(login.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('heading',{name:'Visão geral',level:1}).waitFor();
   await p.goto(web.origin+'/dashboard#resultados');const table=p.getByRole('table',{name:'Resultados por empresa',exact:true});await table.waitFor();
   await p.getByRole('searchbox',{name:'Buscar empresa',exact:true}).fill('a');await choose(p,'Ordenar por','Nome da empresa');await choose(p,'Responsável','Rui Matos');await choose(p,'Mostrar','Com vendas confirmadas');
   await Promise.all([p.waitForResponse(r=>r.url().includes('/desk/results?')&&r.url().includes('days=90')&&r.status()===200),p.getByRole('button',{name:'90 dias',exact:true}).click()]);await p.getByRole('button',{name:'Ver mais',exact:true}).click();await table.locator('tbody tr').nth(2).waitFor();
   const row=table.locator('tbody tr').last(),link=row.getByRole('link').first(),company={id:(await link.getAttribute('href')).split('/')[1],name:await link.innerText()};
   async function open(label,title){const trigger=row.getByRole('button',{name:label,exact:true});await trigger.scrollIntoViewIfNeeded();await trigger.focus();const before=await snapshot(p,table);await trigger.click();const panel=p.getByRole('dialog',{name:title,exact:true});await panel.waitFor();assert.equal(p.url(),before.url);return {panel,before};}
   async function close(panel,before,escape=false){if(escape)await p.keyboard.press('Escape');else await panel.getByRole('button',{name:'Fechar painel',exact:true}).click();await panel.waitFor({state:'hidden'});await p.waitForFunction(el=>!el.disabled,await p.getByRole('button',{name:'Atualizar resultados',exact:true}).elementHandle());await retained(p,table,before);}
   let opened=await open('Ver ganhos de '+company.name,'Ganhos de '+company.name);await opened.panel.getByRole('list',{name:'Vendas confirmadas',exact:true}).waitFor();await p.screenshot({path:evidence+'/gains-'+role+'-'+width+'.png'});await close(opened.panel,opened.before,true);
   opened=await open('Gerenciar usuários de '+company.name,'Usuários de '+company.name);let {panel,before}=opened;await panel.getByRole('list',{name:'Pessoas da conta',exact:true}).waitFor();
   const people=panel.getByRole('list',{name:'Pessoas da conta',exact:true}),personRow=people.getByRole('listitem').filter({hasText:'· vendedor ·'}).first(),personName=await personRow.locator('b').first().innerText();
   await panel.getByRole('searchbox',{name:'Buscar pessoa nesta empresa',exact:true}).fill(personName);assert.equal(await people.getByRole('listitem').count(),1);
   if(role!=='viewer'){
    await panel.getByRole('button',{name:'Editar nome de '+personName,exact:true}).click();let modal=p.getByRole('dialog',{name:'Nome de '+personName,exact:true});const renamed=personName+' Revisado';await modal.locator('#person-name').fill(renamed);await modal.getByRole('button',{name:'Salvar o nome',exact:true}).click();await modal.waitFor({state:'hidden'});await people.getByText(renamed,{exact:true}).waitFor();
    await people.getByRole('button',{name:'Mais ações de '+renamed,exact:true}).click();await p.getByRole('menuitem',{name:'Mudar papel',exact:true}).click();modal=p.getByRole('dialog',{name:'Papel de '+renamed,exact:true});await modal.getByRole('textbox',{name:'Motivo',exact:true}).fill('Revisão de cadastro local');await modal.getByRole('button',{name:'Mudar papel',exact:true}).click();await modal.waitFor({state:'hidden'});
   }else{assert.equal(await panel.getByRole('button',{name:/Editar nome|Mais ações de/}).count(),0);assert.equal(await panel.getByRole('button',{name:'Convidar',exact:true}).count(),0);}
   await p.screenshot({path:evidence+'/users-'+role+'-'+width+'.png'});await close(panel,before);await retained(p,table,before);
   if(role==='owner'){
    opened=await open('Ver meta de mensalidade de '+company.name,'Metas de '+company.name);({panel,before}=opened);assert.equal(await panel.getByRole('tab',{name:'Mensalidade',exact:true}).getAttribute('aria-selected'),'true');
    await panel.getByRole('button',{name:'Nova meta',exact:true}).click();let modal=p.getByRole('dialog',{name:'Nova meta de retorno',exact:true});assert.match(await modal.getByRole('combobox',{name:'Tipo de investimento',exact:true}).innerText(),/Mensalidade/);assert.equal(await modal.getByRole('combobox',{name:'Empresa da meta'}).count(),0);
    await modal.locator('#target-label').fill('Mensalidade local');await modal.getByRole('button',{name:'Cancelar',exact:true}).click();let discard=p.getByRole('dialog',{name:'Descartar alterações?',exact:true});await discard.getByRole('button',{name:'Continuar editando',exact:true}).click();assert.equal(await modal.locator('#target-label').inputValue(),'Mensalidade local');
    await modal.locator('#target-investment').fill('1');await modal.locator('#target-to').fill(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}));await modal.getByRole('button',{name:'Salvar meta',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Mensalidade local',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Editar meta',exact:true}).click();modal=p.getByRole('dialog',{name:'Editar meta',exact:true});await modal.locator('#target-reference').fill('Contrato local revisado');await modal.getByRole('button',{name:'Salvar meta',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Contrato local revisado',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Registrar cobrança',exact:true}).click();modal=p.getByRole('dialog',{name:'Registrar cobrança',exact:true});await modal.getByRole('button',{name:'Registrar cobrança',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByRole('button',{name:'Confirmar recebimento',exact:true}).click();modal=p.getByRole('dialog',{name:'Confirmar recebimento',exact:true});await modal.getByRole('button',{name:'Confirmar recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Recebido',{exact:true}).last().waitFor();
    await p.screenshot({path:evidence+'/goals-'+width+'.png'});await close(panel,before);await row.getByRole('button',{name:'Ver meta de mensalidade de '+company.name,exact:true}).getByText('Recebido',{exact:true}).waitFor();await retained(p,table,before);
    opened=await open('Ver meta de adesão de '+company.name,'Metas de '+company.name);assert.equal(await opened.panel.getByRole('tab',{name:'Adesão',exact:true}).getAttribute('aria-selected'),'true');await close(opened.panel,opened.before,true);
   }else assert.equal(await table.getByRole('button',{name:/Ver meta de/}).count(),0);
   assert.equal(await p.getByRole('button',{name:'90 dias',exact:true}).getAttribute('aria-pressed'),'true');
   await p.goto(web.origin+'/dashboard#contas/resultados');await table.waitFor();await p.getByRole('searchbox',{name:'Buscar empresa',exact:true}).fill(company.name);await p.waitForResponse(r=>r.url().includes('/desk/results?')&&decodeURIComponent(r.url()).includes('q='+company.name)&&r.status()===200);opened=await open('Gerenciar usuários de '+company.name,'Usuários de '+company.name);await opened.panel.getByRole('list',{name:'Pessoas da conta',exact:true}).waitFor();assert.equal(await opened.panel.getByRole('button',{name:/Editar nome de/}).count()>0,role!=='viewer');await close(opened.panel,opened.before);
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);console.log('OK panels, preserved search, filters, pages and scroll',role,width);
  }catch(e){await p.screenshot({path:evidence+'/failure.png',fullPage:true});console.log(await p.locator('body').innerText());throw e;}finally{await p.unrouteAll({behavior:'wait'});await ctx.close();await web.close();}
 }
}finally{await browser.close();}
