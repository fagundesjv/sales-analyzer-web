import {typed} from "./fixtures/days.mjs";
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {startOnboarding} from './fixtures/onboarding/server.mjs';
import {staffLogins} from './fixtures/onboarding/admin.mjs';
import {invoiceMonths,invoiceMonthLabel} from '../lib/client-invoice-rules.mjs';
import {watchContract} from './fixtures/onboarding/contract.mjs';
import {recordApi} from './fixtures/onboarding/real.mjs';
const bundle=resolve(process.argv[2]),evidence='/tmp/zoe-client-invoice-evidence';await mkdir(evidence,{recursive:true});
const contract=watchContract(resolve('tests/fixtures/onboarding/openapi-adm7.json')),recording=recordApi(()=>{},call=>contract.look(call));
const browser=await chromium.launch({channel:'chrome'});
async function login(p,web,role){const l=staffLogins[role];await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(l.email);await p.locator('#staff-password').fill(l.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(l.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('region', {name:'O que resolver'}).waitFor();}
async function assertMonth(scope,value){
 await scope.getByRole('combobox',{name:'Mês de referência',exact:true}).getByText(invoiceMonths[Number(value.slice(5))-1].label,{exact:true}).waitFor();
 await scope.getByRole('combobox',{name:'Ano da fatura',exact:true}).getByText(value.slice(0,4),{exact:true}).waitFor();
}
async function chooseMonth(p,scope,value){
 await scope.getByRole('combobox',{name:'Ano da fatura',exact:true}).click();await p.getByRole('option',{name:value.slice(0,4),exact:true}).click();
 await scope.getByRole('combobox',{name:'Mês de referência',exact:true}).click();await p.getByRole('option',{name:invoiceMonths[Number(value.slice(5))-1].label,exact:true}).click();await assertMonth(scope,value);
}
try{
 for(const width of [1440,390])for(const role of ['owner','manager','viewer']){
  const web=await startOnboarding(bundle,{host:'faturas.localhost',admin:true}),ctx=await browser.newContext({viewport:{width,height:1000},locale:'pt-BR',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));if(width===390)await p.addInitScript(()=>localStorage.setItem('sales-v2-integrated-theme','dark'));
  try{
   await login(p,web,'owner');const fixture=await p.evaluate(async()=>{
    const c=(await(await fetch('/api/admin/desk/results?filter=won')).json()).items[0],day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}),month=day.slice(0,7),d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);const prior=d.toISOString().slice(0,7);
    for(const m of [prior,month]){const end=new Date(m+'-01T12:00:00Z');end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);const r=await fetch('/api/admin/finance/targets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId:c.id,kind:'monthly',label:'Mensalidade de exemplo '+m,referenceMonth:m,investmentCents:1000,fromDay:m+'-01',toDay:end.toISOString().slice(0,10),reference:'Contrato de exemplo',invoiceUrl:''})});if(!r.ok)throw Error('Seed '+r.status);}
    return {company:c,day,month,prior};
   });
   if(role!=='owner'){await p.evaluate(async()=>{await fetch('/api/admin/session',{method:'DELETE'});});await login(p,web,role);}
   const {company,prior,day}=fixture;await p.goto(web.origin+'/dashboard#faturas?ver=mes');
   if(role==='viewer'){assert.equal(await p.getByRole('link',{name:'Cobranças',exact:true}).count(),0);assert.equal(await p.evaluate(async()=>(await fetch('/api/admin/client-invoices')).status),403);assert.equal(await p.getByRole('table',{name:'Cobranças dos clientes',exact:true}).count(),0);continue;}
   const table=p.getByRole('table',{name:'Cobranças dos clientes',exact:true});await table.waitFor();assert.equal(await table.getAttribute('data-density'),'comfortable');
   await assertMonth(p,fixture.month);
   const rowButton=m=>table.getByRole('button',{name:'Ver cobrança de '+company.name+' referente a '+m+' · Mensalidade',exact:true});await rowButton(fixture.month).waitFor();assert.equal(await rowButton(prior).count(),0);
   await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).fill(company.name);await p.getByRole('combobox',{name:'Situação da cobrança',exact:true}).click();await p.getByRole('option',{name:'Falta cobrar',exact:true}).click();
   await p.getByRole('button',{name:'Mês anterior',exact:true}).click();await rowButton(prior).waitFor();await assertMonth(p,prior);assert.equal(await rowButton(fixture.month).count(),0);assert.equal(await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).inputValue(),company.name);assert.match(await p.getByRole('combobox',{name:'Situação da cobrança',exact:true}).innerText(),/Falta cobrar/);
   await p.getByRole('button',{name:'Próximo mês',exact:true}).click();await rowButton(fixture.month).waitFor();await assertMonth(p,fixture.month);
   await chooseMonth(p,p,fixture.month.slice(0,4)+'-01');await p.getByRole('button',{name:'Mês anterior',exact:true}).click();await assertMonth(p,String(Number(fixture.month.slice(0,4))-1)+'-12');
   await p.getByRole('button',{name:'Mês atual',exact:true}).click();await rowButton(fixture.month).waitFor();await assertMonth(p,fixture.month);assert.equal(await p.getByRole('button',{name:'Mês atual',exact:true}).count(),0);
   await p.getByRole('button',{name:'Mês anterior',exact:true}).click();await rowButton(prior).waitFor();await p.getByRole('combobox',{name:'Situação da cobrança',exact:true}).click();await p.getByRole('option',{name:'Todas as situações',exact:true}).click();await rowButton(prior).waitFor();
   const stats=p.locator('[aria-label="Resumo das cobranças do mês"] article');assert.equal(await stats.count(),2);for(const stat of await stats.all())assert.equal(await stat.evaluate(el=>el.scrollWidth>el.clientWidth+1),false,'summary overflow');if(width===1440){assert.ok(await table.evaluate(el=>el.parentElement.scrollWidth<=el.parentElement.clientWidth+1),'invoice table must fit desktop');await p.setViewportSize({width:1280,height:1000});assert.ok(await table.evaluate(el=>el.parentElement.scrollWidth<=el.parentElement.clientWidth+1),'invoice table must fit 1280px');await p.setViewportSize({width,height:1000});}await table.evaluate(t=>{window.invoiceTable=t;});await table.getByRole('button',{name:company.name,exact:true}).first().click();const panel=p.getByRole('dialog',{name:'Cobranças de '+company.name,exact:true});await panel.getByRole('table',{name:'Cobranças por mês',exact:true}).waitFor();await assertMonth(panel,prior);
   if(role==='owner'){await panel.getByRole('button',{name:'Nova cobrança',exact:true}).click();const form=p.getByRole('dialog',{name:'Nova cobrança',exact:true});assert.equal((await form.locator('#target-month').innerText()).trim(),invoiceMonthLabel(prior));await form.getByRole('button',{name:'Mais detalhes',exact:true}).click();assert.equal(await form.locator('#target-from').inputValue(),typed(prior+'-01'));await form.getByRole('button',{name:'Cancelar',exact:true}).click();await form.waitFor({state:'hidden'});}
   await panel.getByRole('button',{name:'Ver cobrança de '+company.name+' referente a '+prior+' · Mensalidade',exact:true}).click();await panel.getByRole('button',{name:'Próximo mês',exact:true}).click();await panel.getByRole('button',{name:'Ver cobrança de '+company.name+' referente a '+fixture.month+' · Mensalidade',exact:true}).waitFor();await assertMonth(panel,fixture.month);
   await panel.getByRole('button',{name:'Mês anterior',exact:true}).click();await panel.getByRole('button',{name:'Ver cobrança de '+company.name+' referente a '+prior+' · Mensalidade',exact:true}).click();await panel.getByRole('button',{name:role==='owner'?'Já recebi':'Recebi',exact:true}).click();let modal=p.getByRole('dialog',{name:'Recebi',exact:true});
   assert.equal(await modal.locator('#charge-day').inputValue(),typed(day));
   await modal.locator('#charge-amount').fill('4');await modal.locator('#charge-reference').fill('PIX de exemplo');await modal.getByRole('button',{name:'Salvar recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Recebido em parte',{exact:true}).filter({visible:true}).waitFor();await panel.getByText('PIX de exemplo',{exact:true}).waitFor();
   let invoice=await p.evaluate(async({id,prior})=>(await(await fetch('/api/admin/client-invoices?companyId='+id)).json()).items.find(v=>v.referenceMonth===prior),{id:company.id,prior});assert.equal(invoice.receivedCents,'400');assert.equal(invoice.balanceCents,'600');assert.equal(invoice.receipts.length,1);assert.ok(invoice.receipts[0].recordedBy);
   await p.screenshot({path:evidence+'/partial-'+role+'-'+width+'.png'});
   await panel.getByRole('button',{name:'Cobranças do mês',exact:true}).click();await panel.getByRole('progressbar',{name:'Percentual recebido de '+company.name+' referente a '+prior+' · Mensalidade',exact:true}).waitFor();assert.equal(await panel.getByRole('progressbar',{name:'Percentual recebido de '+company.name+' referente a '+prior+' · Mensalidade',exact:true}).getAttribute('aria-valuenow'),'40');await panel.getByRole('button',{name:'Ver cobrança de '+company.name+' referente a '+prior+' · Mensalidade',exact:true}).click();await panel.getByRole('button',{name:'Recebi',exact:true}).click();modal=p.getByRole('dialog',{name:'Recebi',exact:true});assert.equal(await modal.locator('#charge-amount').inputValue(),'6');await modal.getByRole('button',{name:'Salvar recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Recebida',{exact:true}).filter({visible:true}).waitFor();assert.equal(await panel.getByRole('button',{name:'Recebi',exact:true}).count(),0);
   const paidBadge=panel.getByText('Recebida',{exact:true}).filter({visible:true}).locator('..');assert.equal(await paidBadge.locator(':scope > svg').count(),1,'paid icon belongs to the Badge icon slot');assert.equal(await paidBadge.locator('span svg').count(),0,'paid label must not contain the icon');
   if(role==='owner'){await panel.getByRole('button',{name:'Desfazer recebimento',exact:true}).first().click();modal=p.getByRole('dialog',{name:'Desfazer recebimento',exact:true});await modal.locator('#receipt-void-reason').fill('Registro de exemplo feito duas vezes');await modal.getByRole('button',{name:'Desfazer recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Desfeito',{exact:true}).filter({visible:true}).waitFor();await panel.getByText('Recebido em parte',{exact:true}).filter({visible:true}).waitFor();}else{
    assert.equal(await panel.getByRole('button',{name:'Desfazer recebimento',exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:'Financeiro',exact:true}).count(),0);assert.equal(await p.evaluate(async()=>(await fetch('/api/admin/finance')).status),403);
   }
   await panel.getByRole('button',{name:'Cobranças do mês',exact:true}).click();await panel.getByRole('table',{name:'Cobranças por mês',exact:true}).waitFor();await p.screenshot({path:evidence+'/history-'+role+'-'+width+'.png'});await panel.getByRole('button',{name:'Fechar painel',exact:true}).click();await panel.waitFor({state:'hidden'});assert.equal(p.url(),web.origin+'/dashboard#faturas?ver=mes');assert.equal(await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).inputValue(),company.name);assert.equal(await table.evaluate(t=>t===window.invoiceTable),true);await assertMonth(p,prior);
   // "Para fazer": the charges of every month in one list, each with one button; the day it opens is this one.
   await p.goto(web.origin+'/dashboard#faturas');await p.getByRole('searchbox',{name:'Buscar cliente',exact:true}).waitFor({state:'detached'});
   const todo=p.getByRole('table',{name:'Cobranças dos clientes',exact:true}),step=(name,m)=>todo.getByRole('button',{name:name+' '+company.name+' referente a '+m+' · Mensalidade',exact:true});
   await step(role==='owner'?'Cobrar':'Recebi',fixture.month).waitFor();assert.equal(await step('Recebi',prior).count(),role==='owner'?1:0,'o que falta receber de outro mês está na mesma lista');
   if(role==='owner'){
    await step('Cobrar',fixture.month).click();const charge=p.getByRole('dialog',{name:'Cobrar',exact:true});await charge.getByText('Mande a cobrança para o cliente').waitFor();await charge.getByRole('button',{name:'Já cobrei',exact:true}).click();await charge.waitFor({state:'hidden'});
    await step('Recebi',fixture.month).waitFor();assert.equal(await step('Cobrar',fixture.month).count(),0);
   }
   await p.goto(web.origin+'/dashboard#resultados');if(role!=='owner')await p.getByRole('heading',{name:'Sem permissão',level:1}).waitFor();else{await p.getByRole('button',{name:'Ver cobranças de '+company.name,exact:true}).click();await p.getByRole('dialog',{name:'Cobranças de '+company.name,exact:true}).getByRole('table',{name:'Cobranças por mês',exact:true}).waitFor();assert.equal(p.url(),web.origin+'/dashboard#resultados');}
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);console.log('OK monthly navigation, retained filters, receipts and permissions',role,width);
  }catch(e){await p.screenshot({path:evidence+'/failure.png',fullPage:true});console.log(await p.locator('body').innerText());console.log(errors);throw e;}finally{await ctx.close();await web.close();}
 }
 await recording.settle();assert.deepEqual(contract.report(),[]);console.log('Invoice API contracts verified.');
}finally{recording.stop();await browser.close();}
