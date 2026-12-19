import {typed} from "./fixtures/days.mjs";
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {startOnboarding} from './fixtures/onboarding/server.mjs';
import {watchContract} from './fixtures/onboarding/contract.mjs';
import {recordApi} from './fixtures/onboarding/real.mjs';
import {staffLogins} from './fixtures/onboarding/admin.mjs';
const bundle=resolve(process.argv[2]),evidence='/tmp/zoe-crm-operation-evidence';await mkdir(evidence,{recursive:true});
const contract=watchContract(resolve('tests/fixtures/onboarding/openapi-adm7.json'));recordApi(()=>{},call=>contract.look(call));
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const width of [1440,390])for(const role of ['owner','manager','viewer']){
  const web=await startOnboarding(bundle,{host:'comercial.localhost',admin:true}),ctx=await browser.newContext({viewport:{width,height:1000},locale:'pt-BR',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));if(width===390)await p.addInitScript(()=>localStorage.setItem('sales-v2-integrated-theme','dark'));
  try{
   const login=staffLogins[role];await p.goto(web.origin+'/dashboard');await p.locator('#staff-email').fill(login.email);await p.locator('#staff-password').fill(login.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.locator('#factor-code').fill(web.adm.codeFor(login.email));await p.getByRole('button',{name:'Entrar',exact:true}).click();await p.getByRole('region', {name:'O que resolver'}).waitFor();
   await p.goto(web.origin+'/dashboard#crm');await p.getByText('Horizonte Decoração',{exact:true}).waitFor();await p.screenshot({path:evidence+'/pipeline-'+role+'-'+width+'.png'});
   // Every step is open, 220 px wide and as tall as the page, empty or not; with more cards than fit, only its own step rolls.
   const board=()=>p.evaluate(()=>{const k=document.querySelector('[data-kanban-board]'),all=[...k.querySelectorAll('section')],main=k.closest('[data-part="main"]')??document.scrollingElement;return {steps:all.length,heights:[...new Set(all.map(x=>Math.round(x.getBoundingClientRect().height)))],other:all.filter(x=>Math.round(x.getBoundingClientRect().width)!==220).length,rolls:all.filter(x=>{const b=x.querySelector('[data-kanban-body]');return b.scrollHeight>b.clientHeight+1;}).length,page:main.scrollHeight-main.clientHeight,left:innerHeight-k.getBoundingClientRect().bottom};});
   let seen=await board();assert.deepEqual([seen.steps,seen.heights.length,seen.other],[8,1,0]);assert.ok(seen.page<=1,'a página não rola: '+JSON.stringify(seen));assert.ok(seen.left<=(width<600?75:30),'o quadro vai até o pé: '+JSON.stringify(seen));
   if(role==='owner'){
    const many=async route=>{const r=await route.fetch(),b=await r.json(),one=b.items.find(x=>x.stage==='new')??b.items[0];await route.fulfill({response:r,json:{...b,items:[...b.items,...Array.from({length:30},(_,i)=>({...one,id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),title:'Lead a mais '+i,stage:'new'}))]}});};
    await p.route(/\/api\/admin\/crm(\?|$)/,many);await p.reload();await p.getByText('Lead a mais 29',{exact:true}).waitFor({state:'attached'});const full=await board();assert.deepEqual([full.heights,full.rolls>=1,full.page<=1],[seen.heights,true,true],JSON.stringify(full));
    await p.getByText('Lead a mais 29',{exact:true}).scrollIntoViewIfNeeded();assert.equal((await board()).page<=1,true);await p.unroute(/\/api\/admin\/crm(\?|$)/,many);await p.reload();await p.getByText('Horizonte Decoração',{exact:true}).waitFor();
   }
   // A cut fades what is out of it and moves nothing; each pill says how many it holds.
   const cuts=p.getByRole('group',{name:'O que fazer'}),cards=()=>p.locator('[data-kanban-board] article').evaluateAll(xs=>xs.map(x=>{const r=x.getBoundingClientRect();return {name:x.querySelector('h4').textContent,dim:x.hasAttribute('data-dim'),at:[r.x,r.y,r.height]};}));
   const before=await cards(),pill=cuts.getByRole('button',{name:/^Alta prioridade/}),held=Number((await pill.innerText()).match(/\d+$/)[0]);assert.ok(held>0&&held<before.length);assert.equal(before.some(x=>x.dim),false);
   await pill.click();const after=await cards();assert.equal(after.filter(x=>!x.dim).length,held);assert.deepEqual(after.map(x=>x.name),before.map(x=>x.name));assert.ok(after.every((x,i)=>x.at.every((v,k)=>Math.abs(v-before[i].at[k])<1.5)),'o recorte não mexe em nada: '+JSON.stringify([before,after]));if(role==='owner')await p.screenshot({path:evidence+'/recorte-'+width+'.png'});await cuts.getByRole('button',{name:'Todas',exact:true}).click();
   // What asks for someone is solved on the card, and can be taken back. Who only looks has no button there.
   const finish=p.getByRole('button',{name:'Concluir Revisar proposta com o gestor de Horizonte Decoração',exact:true}),add=p.getByRole('button',{name:'Adicionar lead em Visita',exact:true});
   if(role==='viewer')assert.equal(await finish.count()+await add.count(),0);
   else{
    await finish.click();const said=p.getByText('Revisar proposta com o gestor concluído em Horizonte Decoração.',{exact:true});await said.waitFor();assert.ok((await said.boundingBox()).width>180,'o aviso do canto cabe na tela');await finish.waitFor({state:'detached'});await p.getByRole('button',{name:'Desfazer',exact:true}).click();await finish.waitFor();
    await add.click();let form=p.getByRole('dialog',{name:'Novo lead',exact:true});await form.locator('#crm-title').fill('Café da Praça');await form.getByRole('button',{name:'Salvar lead',exact:true}).click();await form.waitFor({state:'hidden'});
    const step=p.locator('[data-stage="contact"]'),plan=step.getByRole('button',{name:'Definir próximo passo de Café da Praça',exact:true});await plan.click();form=p.getByRole('dialog',{name:'Qual é o próximo passo?',exact:true});await form.locator('#step-what').fill('Marcar a visita');await form.getByRole('button',{name:'Salvar',exact:true}).click();await form.waitFor({state:'hidden'});
    await step.getByText('Marcar a visita',{exact:true}).waitFor();assert.equal(await plan.count(),0);
    // Done, the card asks for the next one at once; "Agora não" leaves the lead without one, and the card says it.
    await p.getByText('Café da Praça',{exact:true}).click();let file=p.getByRole('dialog',{name:'Café da Praça',exact:true});await file.getByRole('button',{name:/^Concluir/}).first().click();
    form=p.getByRole('dialog',{name:'Qual é o próximo passo?',exact:true});await form.waitFor();await form.getByRole('button',{name:'Agora não',exact:true}).click();await form.waitFor({state:'hidden'});await file.getByRole('button',{name:'Definir próximo passo'}).first().waitFor();
    await file.getByRole('button',{name:'Fechar painel',exact:true}).click();await file.waitFor({state:'hidden'});await plan.waitFor();
   }
   const links=p.getByRole('button',{name:'Links de cadastro'}),copyLink=async name=>{await links.click();await p.getByRole('menuitem',{name}).click();};
   if(role==='viewer')assert.equal(await links.count(),0);
   else{
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedLink=text;}}}));
    await copyLink('Copiar meu link de cadastro');await p.getByText('Link individual copiado.',{exact:true}).waitFor();
    const link=new URL(await p.evaluate(()=>window.copiedLink));
    await copyLink('Copiar link geral');await p.getByText('Link geral copiado.',{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>window.copiedLink),web.origin+'/criar-conta');
    assert.equal(link.origin,web.origin);assert.equal(link.pathname,'/criar-conta');
    assert.match(link.searchParams.get('ref'),/^[0-9a-f-]{36}$/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   if(role==='owner'&&width===1440){
    const card=p.getByText('Ateliê Aurora',{exact:true}).locator('xpath=ancestor::article[1]');await card.focus();await p.keyboard.press('Space');await p.keyboard.press('ArrowRight');await p.keyboard.press('Space');
    await p.waitForFunction(async()=>{const r=await fetch('/api/admin/crm?q=Ateliê');return (await r.json()).items[0]?.stage==='contact';});
   }
   await p.getByText('Horizonte Decoração',{exact:true}).click();let panel=p.getByRole('dialog',{name:'Horizonte Decoração',exact:true});if(role==='owner'&&width===1440){
    await panel.getByRole('button',{name:'Editar negociação',exact:true}).click();await panel.locator('#crm-contact').fill('Rascunho não salvo');await panel.getByRole('button',{name:'Fechar painel',exact:true}).click();let confirm=p.getByRole('dialog',{name:'Descartar alterações?',exact:true});await confirm.getByRole('button',{name:'Continuar editando',exact:true}).click();assert.equal(await panel.locator('#crm-contact').inputValue(),'Rascunho não salvo');await panel.getByRole('button',{name:'Cancelar edição',exact:true}).click();confirm=p.getByRole('dialog',{name:'Descartar alterações?',exact:true});await confirm.getByRole('button',{name:'Descartar alterações',exact:true}).click();await panel.getByRole('button',{name:'Editar negociação',exact:true}).waitFor();
   }
   await panel.getByRole('tab',{name:'Roteiro'}).click();
   const guide=panel.getByRole('region',{name:'Roteiro de vendas'}),requests=[];
   const track=r=>{if(r.method()!=='GET')requests.push(r.method());};
   p.on('request',track);
   await guide.getByText('O escopo atende às linhas e às pessoas envolvidas?').waitFor();
   await guide.getByRole('combobox',{name:'Canal do roteiro'}).click();await p.getByRole('option',{name:'E-mail'}).click();
   await guide.getByRole('combobox',{name:'Etapa do roteiro'}).click();await p.getByRole('option',{name:'Conta criada',exact:true}).click();
   await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.playbook=text;}}}));
   await guide.getByRole('button',{name:'Copiar texto'}).click();await guide.getByText('Texto copiado.').waitFor();
   assert.match(await p.evaluate(()=>window.playbook),/primeira análise[\s\S]*Equipe Sales Analyzer/);
   p.off('request',track);assert.deepEqual(requests,[]);
   if(role!=='viewer'){
    await panel.getByRole('tab',{name:'Atividades'}).click();await panel.getByRole('combobox',{name:'Tipo de atividade'}).click();
    await p.getByRole('option',{name:'Primeira resposta',exact:true}).click();await panel.locator('#crm-note').fill('Contato inicial por telefone');
    await panel.getByRole('button',{name:'Registrar atividade'}).click();
    await panel.getByText('Primeira resposta · Contato inicial por telefone').waitFor();
   }
   await panel.getByRole('tab',{name:/Próximos passos/}).click();await panel.getByText('Revisar proposta com o gestor',{exact:true}).waitFor();
   if(role!=='viewer'){
    await panel.getByRole('button',{name:'Novo próximo passo',exact:true}).click();let modal=p.getByRole('dialog',{name:'Novo próximo passo',exact:true});await modal.locator('#crm-work-title').fill('Ligar para confirmar decisão');await modal.locator('#crm-work-time').fill('16:45');await modal.getByRole('button',{name:/^Salvar/}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Ligar para confirmar decisão',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Concluir Ligar para confirmar decisão',exact:true}).click();await panel.getByRole('button',{name:'Reabrir Ligar para confirmar decisão',exact:true}).waitFor();
    await panel.getByRole('button',{name:'Reabrir Ligar para confirmar decisão',exact:true}).click();await panel.getByRole('button',{name:'Concluir Ligar para confirmar decisão',exact:true}).waitFor();
    await panel.getByRole('tab',{name:/Propostas/}).click();await panel.getByRole('button',{name:'Nova proposta',exact:true}).click();modal=p.getByRole('dialog',{name:'Nova proposta',exact:true});await modal.locator('#crm-work-title').fill('Plano comercial anual');await modal.locator('#crm-work-amount').fill('1800');await modal.locator('#crm-scope').fill('Duas linhas');await modal.locator('#crm-valid-until').fill('99/99/2027');await modal.locator('#crm-work-title').focus();await modal.getByText('Data inválida',{exact:true}).waitFor();assert.equal(await modal.locator('form').evaluate(f=>f.checkValidity()),false,'um dia que não existe segura o formulário');await modal.locator('#crm-valid-until').fill(typed('2027-01-31'));await modal.locator('#crm-work-url').fill('https://example.test/proposta');await modal.locator('#crm-work-description').fill('Implantação e acompanhamento.\nCondições revisadas com o cliente.');await modal.getByRole('button',{name:'Salvar proposta',exact:true}).click();await modal.waitFor({state:'hidden'});await panel.getByText('Plano comercial anual',{exact:true}).waitFor();await p.screenshot({path:evidence+'/deal-'+role+'-'+width+'.png'});
    const checkPdf=async(version,content)=>{
     const [download]=await Promise.all([p.waitForEvent('download'),panel.getByRole('button',{name:'Baixar PDF v'+version,exact:true}).click()]);
     assert.ok(download.suggestedFilename().endsWith('-v'+version+'.pdf'));
     const task=getDocument({data:new Uint8Array(await readFile(await download.path()))}),doc=await task.promise;
     const body=(await (await doc.getPage(1)).getTextContent()).items.map(s=>s.str).join(' ');
     await task.destroy();
     assert.ok(body.includes('Versão '+version)&&body.includes(content)&&body.includes('31/01/2027')&&body.includes('1.800,00'));
     assert.ok(body.includes('Condições revisadas')&&body.includes('pagamento são registros separados'));
     assert.doesNotMatch(body,/12h|18h|12:00|18:00/);
    };
    await checkPdf(1,'Duas linhas');
    await panel.getByRole('button',{name:'Editar proposta Plano comercial anual'}).click();
    modal=p.getByRole('dialog',{name:'Editar proposta',exact:true});await modal.locator('#crm-scope').fill('Três linhas');
    await modal.getByRole('button',{name:'Salvar proposta',exact:true}).click();await modal.waitFor({state:'hidden'});
    await checkPdf(2,'Três linhas');
    await panel.getByRole('combobox',{name:'Versão da proposta Plano comercial anual'}).click();
    await p.getByRole('option',{name:/Versão 1/}).click();
    await checkPdf(1,'Duas linhas');
   }else assert.equal(await panel.getByRole('button',{name:'Novo próximo passo'}).count(),0);
   await panel.getByRole('button',{name:'Fechar painel',exact:true}).click();await panel.waitFor({state:'hidden'});await p.getByRole('tab',{name:'Agenda',exact:true}).click();await p.getByRole('heading',{name:role==='manager'?'Minha agenda':'Agenda da equipe',exact:true}).waitFor();await p.getByText('Revisar proposta com o gestor',{exact:true}).waitFor();
   const addTask=p.getByRole('button',{name:'Nova tarefa',exact:true});
   if(role==='viewer')assert.equal(await addTask.count(),0);
   else{
    await addTask.click();
    const form=p.getByRole('dialog',{name:'Nova tarefa',exact:true});
    await form.locator('#crm-work-title').fill('Revisar a agenda interna');
    await form.getByRole('combobox',{name:'Prioridade da tarefa'}).click();await p.getByRole('option',{name:'Alta',exact:true}).click();
    await form.locator('#crm-work-time').fill('10:15');await form.getByRole('button',{name:'Salvar tarefa'}).click();
    const row=p.getByRole('row').filter({hasText:'Revisar a agenda interna'});
    await row.getByText('Sem negociação').waitFor();await row.getByRole('img',{name:'Alta',exact:true}).waitFor();
    await row.getByRole('button',{name:'Concluir',exact:true}).click();await row.waitFor({state:'hidden'});
    const choose=async label=>{await p.getByRole('combobox',{name:'Situação das tarefas'}).click();await p.getByRole('option',{name:label,exact:true}).click();};
    await choose('Concluídas');await row.getByRole('button',{name:'Reabrir'}).click();await row.waitFor({state:'hidden'});
    await choose('Pendentes');await row.getByRole('button',{name:'Concluir',exact:true}).waitFor();
   }
   await p.getByRole('tab',{name:'Metas',exact:true}).click();
   const goals=p.getByRole('table',{name:'Metas comerciais mensais'});
   await goals.getByText('15 min',{exact:true}).first().waitFor();await goals.getByText('50%',{exact:true}).first().waitFor();
   const setGoal=goals.getByRole('button',{name:/Definir meta de/});
   if(role==='owner'){
    await setGoal.first().click();const form=p.getByRole('dialog',{name:'Meta comercial',exact:true});
    await form.getByLabel('Meta de vendas em reais').fill('1000');
    await form.getByRole('button',{name:'Salvar meta'}).click();await goals.getByText('50% da meta').waitFor();
   }else assert.equal(await setGoal.count(),0);
   await p.getByRole('tab',{name:'Demonstrações',exact:true}).click();
   const demo=p.getByRole('region',{name:'Demonstração por segmento'});await demo.waitFor();
   const calls=[],observe=r=>{if(r.url().includes('/api/admin/crm')||r.method()!=='GET')calls.push(r.method());};
   p.on('request',observe);
   for(const sector of ['Turismo','Varejo','Educação','Serviços','Imobiliário']){
    await demo.getByRole('combobox',{name:'Segmento da demonstração'}).click();await p.getByRole('option',{name:sector,exact:true}).click();
    await demo.getByText('Cliente fictício').waitFor();
    await demo.getByRole('button',{name:'Ver resposta'}).click();await demo.getByRole('button',{name:'Ver venda'}).click();
    await demo.getByText(/R\$/).first().waitFor();
    assert.doesNotMatch(await demo.innerText(),/Horizonte Decoração/);
    await demo.getByRole('button',{name:'Reiniciar roteiro'}).click();
   }
   p.off('request',observe);assert.deepEqual(calls,[]);assert.equal(await p.getByRole('button',{name:'Novo lead'}).count(),0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.goto(web.origin+'/dashboard#resultados');
   if(role==='manager')await p.getByRole('heading',{name:'Sem permissão',level:1}).waitFor();
   else{await p.getByRole('heading',{name:'Resultados',level:1}).waitFor();await p.getByRole('table',{name:'Resultados por cliente'}).waitFor();
   assert.equal(await p.getByRole('table',{name:'Resultados por cliente'}).getByRole('switch').count(),0,'A tabela de resultados não deve suspender acessos');}
   await p.screenshot({path:evidence+'/clients-'+role+'-'+width+'.png'});
   if(role==='owner'){
    const company=await p.evaluate(async()=>{const r=await fetch('/api/admin/desk/results?filter=won');return (await r.json()).items[0];});
    await p.goto(web.origin+'/dashboard#resultados/cobrancas?empresa='+company.id);await p.waitForURL(/#faturas\?ver=meta&empresa=/);await p.getByRole('button',{name:'Nova cobrança',exact:true}).click();let modal=p.getByRole('dialog',{name:'Nova cobrança',exact:true});
    assert.equal(await modal.getByRole('combobox',{name:'Cliente',exact:true}).innerText(),company.name,'o cliente do endereço já vem escolhido');await modal.getByRole('combobox',{name:'O que cobrar',exact:true}).click();await p.getByRole('option',{name:'Adesão',exact:true}).click();await modal.getByRole('button',{name:'Mais detalhes',exact:true}).click();await modal.locator('#target-label').fill('Adesão de teste');await modal.locator('#target-investment').fill('1');await modal.getByRole('button',{name:'Salvar cobrança',exact:true}).click();await modal.waitFor({state:'hidden'});await p.goto(web.origin+'/dashboard#faturas');
    const line=p.getByRole('row').filter({hasText:company.name}).filter({hasText:'Adesão'});await line.getByRole('button',{name:/^Cobrar /}).click();modal=p.getByRole('dialog',{name:'Cobrar',exact:true});await modal.getByRole('button',{name:'Já cobrei',exact:true}).click();await modal.waitFor({state:'hidden'});await line.getByText('Falta receber',{exact:true}).waitFor();
    await line.getByRole('button',{name:/^Recebi /}).click();modal=p.getByRole('dialog',{name:'Recebi',exact:true});await modal.locator('#charge-reference').fill('Comprovante de exemplo');await modal.getByRole('button',{name:'Salvar recebimento',exact:true}).click();await modal.waitFor({state:'hidden'});await line.waitFor({state:'detached'});await p.screenshot({path:evidence+'/targets-'+width+'.png'});
   }else{
    assert.equal(await p.evaluate(async()=>(await fetch('/api/admin/finance/targets')).status),403);
   }
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'horizontal page overflow');console.log('OK',role,width);
  }catch(e){await p.screenshot({path:evidence+'/failure-'+role+'-'+width+'.png'});console.log(await p.locator('body').innerText());console.log(errors);throw e;}finally{await ctx.close();await web.close();}
 }
 assert.deepEqual(contract.report(),[]);console.log('CRM, gestão de clientes, metas de retorno e permissões conferidos.');
}finally{await browser.close();}
