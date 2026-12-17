// Run only inside the packaged-pair job. The synthetic line and two internal
// readings are created by the normal diagnostic before this browser opens.
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';
import {commercialReadOnlyRequest} from './commercial-read-only.mjs';

const {SA_INTEGRADO_DIR:dir,SA_INTEGRADO_PROJECT:project,SA_EVIDENCE_DIR:output,SA_ENGINE_EXTERNAL_ORIGIN:origin}=process.env;
assert.equal(process.env.SA_CI_PAIR_FIXTURE,'1');
assert.match(project,/^sa-v2-ci-[0-9]{1,20}$/);
assert.ok(dir&&output&&process.argv[2]);
const meta=await lstat(dir);
assert.ok(meta.isDirectory()&&!(meta.mode&0o077));
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const input=async name=>JSON.parse(await readFile(join(dir,name),'utf8'));
const account=(await input('contas.json')).gestora,fixture=await input('focus-fixture.json');
assert.ok(account.email.endsWith('.test')&&(account.senha||account.password));
assert.equal(fixture.sourceMode,'synthetic_fixture');
assert.equal(fixture.status,'ready');
assert.equal(new Set(fixture.cases.map(c=>c.opportunityId)).size,2);
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
assert.ok(fixture.cases.every(c=>uuid(c.conversationId)&&uuid(c.opportunityId)&&c.revision));
const revision=(await readFile(join(resolve(process.argv[2]),'REVISION'),'utf8')).trim();
const health=await fetch(origin+'/healthz',{redirect:'error',signal:AbortSignal.timeout(10000)});
assert.equal(health.status,200);
const runtime=await health.json();
assert.deepEqual(runtime,{status:'ok',revision});
function attempts(){
 const count=execFileSync('docker',['compose','--profile','a','-p',project,'-f',join(dir,'candidate-images.json'),
  'exec','-T','db','psql','-U','sa_v2','-d','sa_v2','-Atqc','SELECT count(*) FROM ai_calls'],
  {encoding:'utf8',timeout:20000,stdio:['ignore','pipe','ignore']}).trim();
 assert.match(count,/^\d+$/);return Number(count);
}
const browser=await chromium.launch({channel:'chrome'});
async function scenario(width,selected){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[];
 const button=name=>page.getByRole('button',{name,exact:true});
 page.setDefaultTimeout(25000);page.on('pageerror',()=>errors.push('browser'));
 const target='opportunities/'+selected.opportunityId,base=origin+'/api/v2/';
 const pathFor=id=>'#conversa/'+id+(id===selected.conversationId?'/pedido/'+selected.opportunityId:'')+'?windowDays=90';
 const after=(method,path)=>page.waitForResponse(r=>r.request().method()===method&&r.url().split('?')[0]===base+path);
 const answer=async pending=>{
  const response=await pending;
  assert.ok(response.ok(),'Resposta da API local '+new URL(response.url()).pathname+' '+response.status());
  return response.json();
 };
 // Only login, telemetry, round commands and a single explicitly confirmed
 // internal step on this fixture are permitted. No delivery command.
 await ctx.route(/^https?:/,route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname.slice('/api/v2/'.length);
  if(url.origin===origin){
   if(commercialReadOnlyRequest(req,origin))return route.continue();
   if(req.url()===base+path){
    if(req.method()==='POST'&&path==='focus')return route.continue();
    if(req.method()==='PATCH'&&path.startsWith('focus/')&&uuid(path.slice(6)))return route.continue();
    if(req.method()==='POST'&&path===target+'/resolve'){
     const body=req.postDataJSON();
     if(body.kind==='internal'&&body.expectedRevision===selected.revision)return route.continue();
    }
   }
  }
  errors.push('unexpected_request');return route.abort();
 });
 try{
  await page.goto(origin+'/#entrada');
  await page.getByLabel('E-mail',{exact:true}).fill(account.email);
  await page.getByLabel('Senha',{exact:true}).fill(account.senha||account.password);
  const login=after('POST','auth/session');await button('Entrar').click();
  const session=await answer(login);
  assert.equal(session.workspace.id,fixture.workspaceId);assert.equal(session.capabilities.commercialViews,true);
  const realLocalIdentity=(await ctx.cookies()).some(c=>c.name==='sa2_session'&&c.httpOnly)&&!Object.hasOwn(session,'token');
  assert.ok(realLocalIdentity);
  const identity=session.user.id+'/'+session.workspace.id;
  const read=async path=>page.evaluate(async({path,identity})=>{
   const res=await fetch('/api/v2/'+path,{cache:'no-store',headers:{'X-V2-Context':identity}});
   if(!res.ok)throw Error('Leitura local recusada '+res.status);
   return res.json();
  },{path,identity});
  await page.goto(origin+'/#entrada?windowDays=90');
  await page.getByRole('region',{name:'Lista de atendimentos'}).waitFor({state:'attached'});
  const before=attempts();
  async function open(id){
   assert.ok(uuid(id));
   const detail=after('GET','conversations/'+id);
   await page.goto(origin+'/'+pathFor(id));
   assert.equal((await answer(detail)).id,id);
  }
  const initial=await read(target+'/reading');
  assert.equal(initial.reading.state,'pending');assert.equal(initial.reading.step.writes,false);
  assert.equal(initial.reading.revision,selected.revision);
  // On narrow displays an idle round starts from the list, not a thread.
  const start=after('POST','focus');await button('Iniciar Foco da Zoe').click();
  const first=await answer(start);
  assert.ok(uuid(first.conversationId));
  assert.equal(first.queue.opened,1);
  assert.ok(first.queue.pending>=20,'A fila sintética precisa de pelo menos 20 pendências');
  const serverTenMinutes=first.durationMs===600000&&first.remainingMs>590000&&first.activeMs+first.remainingMs===first.durationMs;
  assert.ok(serverTenMinutes);
  const command=async (label,action)=>{
   const pending=after('PATCH','focus/'+first.id);
   await button(label).click();
   assert.equal((await pending).request().postDataJSON().action,action);
   const result=await answer(pending);assert.equal(result.id,first.id);
   return result;
  };
  const paused=await command('Pausar rodada','pause');
  assert.equal(paused.status,'paused');await button('Retomar rodada').waitFor();
  const frozen=(await read('focus')).round;
  assert.equal(frozen.remainingMs,paused.remainingMs);
  let round=await command('Retomar rodada','resume');
  const pauseResume=round.status==='running'&&round.remainingMs<=paused.remainingMs;
  assert.ok(pauseResume);await button('Pausar rodada').waitFor();
  const opened=new Set([first.conversationId]);
  while(opened.size<20){
   const next=opened.has(selected.conversationId)?round.queue.nextConversationId:selected.conversationId;
   assert.ok(next&&!opened.has(next),'Sem uma próxima conversa inédita na fila');
   await open(next);
   round=await command('Incluir esta conversa na rodada','open');
   assert.equal(round.conversationId,next);opened.add(next);
   assert.equal(round.queue.opened,opened.size);
   assert.equal(round.queue.processed,first.queue.processed);
   assert.equal(round.queue.pending,first.queue.pending);
  }
  await open(selected.conversationId);
  const pane=button('O que fazer');
  await page.locator('section[aria-label="Pedido selecionado"]').waitFor({state:'attached'});
  if(await pane.isVisible()&&await pane.getAttribute('aria-pressed')==='false')await pane.click();
  await button('Resolver ação interna').click();
  const submitted=after('POST',target+'/resolve');
  await button('Confirmar ação interna').click();
  await answer(submitted);
  const updated=(await read('focus')).round;
  const manualInternalResolver=updated.queue.resolved===first.queue.resolved+1&&updated.queue.pending===first.queue.pending-1;
  assert.ok(manualInternalResolver);
  await button('Encerrar rodada').click();
  const finished=await command('Encerrar agora','finish');
  assert.equal(finished.status,'finished');assert.equal(finished.queue.pending,updated.queue.pending);
  const aiAttemptsAdded=attempts()-before;assert.equal(aiAttemptsAdded,0);
  assert.deepEqual(errors,[]);
  return {width,revision,packagedRuntime:runtime.revision===revision,realLocalIdentity,serverTenMinutes,pauseResume,
   manualInternalResolver,pendingPreserved:finished.queue.pending,twentyUniqueUiOpens:opened.size,aiAttemptsAdded};
 }finally{await ctx.close();}
}
try{
 const results=[];
 for(const [i,width] of [1440,390].entries())results.push(await scenario(width,fixture.cases[i]));
 await mkdir(output,{recursive:true});
 await writeFile(join(output,'normal-focus-results.json'),JSON.stringify(results)+'\n',{flag:'wx',mode:0o600});
}finally{await browser.close();}
