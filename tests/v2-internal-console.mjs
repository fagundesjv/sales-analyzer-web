import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {startOnboarding} from './fixtures/onboarding/server.mjs';
import {watchContract} from './fixtures/onboarding/contract.mjs';
import {recordApi} from './fixtures/onboarding/real.mjs';
import {staffLogins} from './fixtures/onboarding/admin.mjs';
const bundle=resolve(process.argv[2]),evidence='/tmp/zoe-internal-evidence';await mkdir(evidence,{recursive:true});
const contract=watchContract(resolve('tests/fixtures/onboarding/openapi-adm7.json'));recordApi(()=>{},call=>contract.look(call));
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const width of [1440,390])for(const role of ['owner','manager']){
  const web=await startOnboarding(bundle,{host:'console-equipe.localhost',admin:true}),ctx=await browser.newContext({viewport:{width,height:1000},locale:'pt-BR',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
  if(width===390)await ctx.addInitScript(()=>localStorage.setItem('sales-v2-integrated-theme','dark'));
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
  try{
   const login=staffLogins[role];await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(login.email);await p.locator('#staff-password').fill(login.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(login.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('heading',{name:'Visão geral',level:1}).waitFor();
   await p.getByRole('heading',{name:'Funil comercial',exact:true}).waitFor();
   if(role==='owner')await p.getByRole('heading',{name:'Caixa registrado',exact:true}).waitFor();
   else{
    assert.equal(await p.getByRole('heading',{name:'Caixa registrado',exact:true}).count(),0);
    assert.equal(await p.locator('a[href="#financeiro"]').count(),0);
    for(const path of ['finance','engine','motor','overview'])assert.equal(await p.evaluate(async path=>(await fetch('/api/admin/'+path)).status,path),403);
    await p.goto(web.origin+'/dashboard#financeiro');await p.getByRole('heading',{name:'Sem permissão',level:1}).waitFor();
   }
   await p.goto(web.origin+'/dashboard#crm');await p.getByRole('heading',{name:'CRM comercial',level:1}).waitFor();
   await p.getByRole('button',{name:'Novo lead',exact:true}).click();let dialog=p.getByRole('dialog');await dialog.locator('#crm-title').fill('Lead compartilhado '+width+' '+role);await dialog.locator('#crm-contact').fill('Pessoa de teste');await dialog.locator('#crm-amount').fill('1500,50');await dialog.locator('#crm-action').fill('Ligar para agendar demonstração');await dialog.getByRole('button',{name:'Salvar negociação',exact:true}).click();await dialog.waitFor({state:'hidden'});
   await p.getByText('Lead compartilhado '+width+' '+role,{exact:true}).click();dialog=p.getByRole('dialog');await dialog.getByRole('tab',{name:'Atividades',exact:true}).click();await dialog.locator('#crm-note').fill('Atividade registrada pelo comercial interno.');await dialog.getByRole('button',{name:'Registrar atividade',exact:true}).click();await dialog.getByText('Atividade registrada pelo comercial interno.',{exact:true}).waitFor();
   await dialog.getByRole('button',{name:'Concluir próxima ação',exact:true}).click();await dialog.getByText('Concluiu: Ligar para agendar demonstração',{exact:true}).waitFor();
   await dialog.getByRole('tab',{name:'Resumo',exact:true}).click();await dialog.getByRole('button',{name:'Editar negociação',exact:true}).click();await dialog.getByRole('checkbox',{name:'Arquivar negociação',exact:true}).check();await dialog.getByRole('button',{name:'Salvar negociação',exact:true}).click();await dialog.getByRole('button',{name:'Editar negociação',exact:true}).waitFor();await dialog.getByRole('button',{name:'Fechar painel',exact:true}).click();await dialog.waitFor({state:'hidden'});
   await p.getByRole('checkbox',{name:'Ver negociações arquivadas',exact:true}).focus();await p.getByRole('checkbox',{name:'Ver negociações arquivadas',exact:true}).press('Space');assert.equal(await p.getByRole('checkbox',{name:'Ver negociações arquivadas',exact:true}).isChecked(),true);await p.getByText('Lead compartilhado '+width+' '+role,{exact:true}).click();dialog=p.getByRole('dialog');await dialog.getByRole('button',{name:'Editar negociação',exact:true}).click();await dialog.getByRole('checkbox',{name:'Arquivar negociação',exact:true}).uncheck();await dialog.getByRole('button',{name:'Salvar negociação',exact:true}).click();await dialog.getByRole('button',{name:'Editar negociação',exact:true}).waitFor();await dialog.getByRole('button',{name:'Fechar painel',exact:true}).click();await dialog.waitFor({state:'hidden'});await p.getByRole('checkbox',{name:'Ver negociações arquivadas',exact:true}).uncheck();await p.getByText('Lead compartilhado '+width+' '+role,{exact:true}).waitFor();
   await p.screenshot({path:evidence+'/crm-'+role+'-'+width+'.png',fullPage:false});
   if(role==='owner'){
    await p.goto(web.origin+'/dashboard#financeiro');await p.getByRole('heading',{name:'Financeiro',level:1}).waitFor();await p.getByRole('button',{name:'Novo lançamento',exact:true}).click();dialog=p.getByRole('dialog');await dialog.locator('#fin-description').fill('Mensalidade sintética');await dialog.locator('#fin-amount').fill('150,50');await dialog.getByRole('combobox',{name:'Situação do lançamento'}).click();await p.getByRole('option',{name:'Confirmado',exact:true}).click();await dialog.getByRole('button',{name:'Salvar',exact:true}).click();await dialog.waitFor({state:'hidden'});await p.getByText('Mensalidade sintética',{exact:true}).waitFor();
    await p.getByRole('button',{name:'Câmbio e orçamento',exact:true}).click();dialog=p.getByRole('dialog');await dialog.locator('#fin-usdBrl').fill('5,25');await dialog.locator('#fin-budget').fill('1500');await dialog.locator('#fin-cardFee').fill('4');await dialog.getByRole('button',{name:'Salvar',exact:true}).click();await dialog.waitFor({state:'hidden'});
    await p.getByLabel('Mês de referência').fill('2024-10');
    const copy=p.getByRole('button',{name:'Importar CSV da V1'});
    await copy.waitFor();
    await p.getByRole('button',{name:'Consultar PTAX'}).click();
    await p.getByText('Média mensal · 01/10/2024 · USD/BRL 5,1234').waitFor();
    await p.getByText('USD/BRL aplicado · 5,1234 (PTAX)').waitFor();
    const file={name:'exemplo.csv',mimeType:'text/csv',buffer:Buffer.from('Mês;Provedor;Valor original;Moeda;Valor BRL;Base;Fonte;Escopo;Dados até;Atualização;Referência;USD/BRL\n2024-10;servico-teste;-5;BRL;-5;actual;manual;;;;;')};
    for(const existing of [false,true]){
     await copy.click();const box=p.getByRole('dialog',{name:'Conferir custos'});
     await box.locator('input[type=file]').setInputFiles(file);
     await box.getByText('Crédito',{exact:true}).waitFor();
     if(existing)await box.getByText('Arquivo idêntico à cópia salva.').waitFor();
     await box.getByRole('button',{name:'Salvar cópia'}).click();await box.waitFor({state:'hidden'});
     await p.getByText(existing?'A mesma cópia já estava salva.':'Cópia conferida e salva.').waitFor();
     await p.getByRole('table',{name:'Custos da cópia'}).waitFor();
    }
    await p.getByRole('table',{name:'Custos dos conectores'}).waitFor();
    await p.getByText('Os valores e as fontes conferem com o CSV da V1.').waitFor();
    await p.getByRole('button',{name:'Conferir agora'}).click();
    await p.getByText('Conferência concluída sem novas alterações.').waitFor();
    assert.equal(await p.getByRole('table',{name:'Custos dos conectores'}).locator('tbody tr').count(),1);
    const choose=async(label,option)=>{
     await p.getByRole('combobox',{name:label,exact:true}).click();
     await p.getByRole('option',{name:option,exact:true}).click();
    };
    await choose('Origem do CSV','Histórico da V1');
    await choose('Filtro do CSV','Créditos');
    const button=p.getByRole('button',{name:'Baixar CSV',exact:true});
    const input=p.getByLabel('Buscar no CSV');
    await input.fill('sem resultados');assert.equal(await button.isDisabled(),true);
    await input.fill('servico');
    const [download]=await Promise.all([p.waitForEvent('download'),button.click()]);
    assert.equal(download.suggestedFilename(),'financeiro-copy-2024-10.csv');
    const chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
    const exported=Buffer.concat(chunks).toString('utf8').split('\r\n');
    assert.equal(exported.length,2);assert.ok(exported[1].includes('servico-teste')&&exported[1].includes(';-5,00;'));
    await download.delete();
    await p.screenshot({path:evidence+'/financeiro-'+width+'.png',fullPage:false});
   }
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'page overflow '+role+' '+width);
   console.log('OK',role,width);
  }catch(e){console.log('PAGE',await p.locator('body').innerText());console.log('ERRORS',errors);await p.screenshot({path:evidence+'/failure.png'});throw e;}finally{await ctx.close();await web.close();}
 }
 assert.deepEqual(contract.report(),[]);console.log('Contratos HTTP conferidos.');
}finally{await browser.close();}
