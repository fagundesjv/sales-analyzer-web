// Real packaged BFF, isolated upstream and synthetic data. Opening a stale suggestion must never start a paid reading.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {json,startFixtureWeb} from './fixtures/web-bff.mjs';

const bundle=process.argv[2],shots=process.env.SA_EVIDENCE_DIR;
assert.ok(bundle,'Informe o pacote Web compilado.');
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const width of [1440,390])for(const theme of ['light','dark']) {
    const user={id:randomUUID(),name:'Pessoa de teste',email:'pessoa@example.test'};
    const workspace={id:randomUUID(),name:'Empresa fictícia',role:'manager'},context=user.id+'/'+workspace.id;
    const line={id:randomUUID(),name:'Linha fictícia',status:'connected',source:'evolution'};
    const oldText='Sugestão anterior que não pode ser usada.',newText='Qual é o CEP de entrega?';
    const item={id:randomUUID(),connectionId:line.id,title:'Contato fictício',source:'evolution',summary:'Entrega em aberto',
      revision:'old',pendingRevision:true,evidence:[{externalId:'msg-test',text:'Qual o valor do frete?',direction:'inbound',occurredAt:'2026-01-01T12:00:00Z'}],
      analysis:{reply:{state:'ready',text:oldText,evidenceIds:['msg-test']}}};
    const state={job:null,paused:false,complete:false,posts:[],keys:new Map(),created:0,otherWrites:0,readOnly:false};
    const fixture=await startFixtureWeb(bundle,0,async(req,res,path)=>{
      if(path==='session')return json(res,200,{user,workspace,workspaces:[workspace],...(state.readOnly?{support:{manage:false}}:{})});
      assert.equal(req.headers['x-v2-context'],context);
      if(path==='diagnostics'&&req.method==='POST') {
        const parts=[];for await(const chunk of req)parts.push(chunk);
        const body=JSON.parse(Buffer.concat(parts).toString()),key=req.headers['idempotency-key'];
        assert.deepEqual(body,{connectionId:line.id});assert.ok(key);
        state.posts.push({body,key});
        if(!state.keys.has(key)) {
          state.created++;state.job={id:randomUUID(),connectionId:line.id,status:'queued',progress:0};
          state.keys.set(key,state.job);
        }
        return json(res,202,state.keys.get(key));
      }
      if(req.method!=='GET'){state.otherWrites++;return json(res,403,{});}
      if(path==='connections')return json(res,200,{items:[line],nextCursor:null});
      if(path==='focus')return json(res,200,{round:null});
      if(path==='zoe/operation')return json(res,200,{paused:state.paused,version:1});
      if(path==='diagnostics')return json(res,200,{items:state.job?[state.job]:[],nextCursor:null});
      if(path==='diagnostics/'+state.job?.id) {
        if(state.complete) {
          state.job.status='completed';state.job.progress=100;state.job.report={conversations:1};
          item.pendingRevision=false;item.revision='new';item.analysis.reply.text=newText;
        }
        return json(res,200,state.job);
      }
      if(path==='conversations')return json(res,200,{items:[item],nextCursor:null});
      if(path==='conversations/'+item.id)return json(res,200,item);
      if(path.endsWith('/attendance'))return json(res,200,{available:false,messages:[]});
      return json(res,404,{});
    });
    const ctx=await browser.newContext({viewport:{width,height:width<600?844:900},reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
    await ctx.addInitScript(theme=>localStorage.setItem('sales-v2-integrated-theme',theme),theme);
    await ctx.route(/^https?:/,route=>new URL(route.request().url()).origin===fixture.origin?route.continue():route.abort());
    const dock=page.getByRole('region',{name:'Sugestão da Zoe',exact:true});
    const go=async()=>{await page.goto(fixture.origin+'/#entrada/todos/'+item.id);await dock.waitFor();};
    const reload=async()=>{await page.reload();await dock.waitFor();};
    try {
      await go();await dock.getByText(/Peça a atualização/).waitFor();
      assert.equal(state.posts.length,0);assert.equal(await dock.getByText(oldText,{exact:true}).count(),0);
      // A lost response replays the same intent. It cannot start the analysis twice.
      await page.route('**/api/v2/diagnostics',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        await route.fetch();await route.abort('timedout');
      });
      await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).click();
      await dock.getByText(/Não foi possível conectar/).waitFor();
      assert.equal(state.created,1);
      await page.unroute('**/api/v2/diagnostics');
      await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).click();
      await dock.getByRole('heading',{name:'Atualizando sugestão',exact:true}).waitFor();
      assert.equal(state.created,1);assert.equal(state.posts.length,2);assert.equal(state.posts[0].key,state.posts[1].key);
      assert.equal(await dock.getByRole('button',{name:'Atualizando sugestão',exact:true}).isDisabled(),true);
      state.complete=true;
      await dock.getByText(newText,{exact:true}).waitFor();
      assert.equal(await dock.getByText(oldText,{exact:true}).count(),0);
      // A stale card explains the actual connection instead of offering a refresh that cannot run.
      item.pendingRevision=true;item.analysis.reply.text=oldText;state.complete=false;state.job=null;line.status='disconnected';
      const before=state.posts.length;await reload();
      await dock.getByRole('heading',{name:'WhatsApp desconectado',exact:true}).waitFor();
      assert.equal(await dock.getByRole('link',{name:'Reconectar WhatsApp',exact:true}).getAttribute('href'),'#whatsapps/'+line.id);
      assert.equal(await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).count(),0);
      assert.equal(state.posts.length,before);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(shots)await page.screenshot({path:shots+'/sugestao-desconectada-'+width+'-'+theme+'.png',animations:'disabled'});
      line.status='connected';state.paused=true;await reload();
      await dock.getByRole('heading',{name:'Leituras pausadas',exact:true}).waitFor();
      assert.equal(await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).count(),0);
      state.paused=false;state.job={id:randomUUID(),connectionId:line.id,status:'failed',error:'ai_cost_limit'};await reload();
      await dock.getByRole('heading',{name:'Limite de leitura atingido',exact:true}).waitFor();
      await dock.getByRole('link',{name:'Conferir uso',exact:true}).waitFor();
      assert.equal(await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).count(),0);
      state.job=null;state.readOnly=true;await reload();
      await dock.getByText(/Esta visão é só de leitura/).waitFor();
      assert.equal(await dock.getByRole('button',{name:'Atualizar sugestão',exact:true}).count(),0);
      assert.equal(state.posts.length,before);assert.equal(state.otherWrites,0);assert.deepEqual(errors,[]);
      console.log(JSON.stringify({width,theme,requestQueued:true,sameKeyRetry:true,automaticallyReady:true,disconnected:true,paused:true,quota:true,readOnly:true}));
    } finally {await ctx.close();await fixture.close();}
  }
} finally {await browser.close();}
