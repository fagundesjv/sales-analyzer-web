import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startFixtureWeb} from './fixtures/web-bff.mjs';
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
// Requires a fresh sa_queue_web clone of the backend's isolated fixture database.
assert.equal(process.env.SA_TEST_DATABASE,"isolated");
const target=new URL(process.env.DATABASE_URL);
assert.equal(target.hostname,"127.0.0.1");
assert.equal(target.pathname,"/sa_queue_web");
const apiFile=relative=>pathToFileURL(resolve(process.argv[3],relative)).href;
const {apiServer}=await import(apiFile("src/api.mjs"));
const {pool}=await import(apiFile("src/db.mjs"));
const {admin,company,row}=await import(apiFile("test/account-company.mjs"));
pool.options.options='-c role=sa_api -c lock_timeout=4000';
const server=apiServer().listen(0,'127.0.0.1');
await once(server,'listening');
const web=await startFixtureWeb(process.argv[2],0,null,{upstream:{origin:'http://127.0.0.1:'+server.address().port,serviceKey:process.env.SA_SERVICE_KEY}});
const browser=await chromium.launch({channel:"chrome"});
try{
 for(const width of [1440,390]){
  const c=await company("active"), w=c.workspaceId;
  const chat=async()=>{const id=randomUUID();
    await admin.query("INSERT INTO conversations(workspace_id,connection_id,id,external_id,title,revision) VALUES($1,$2,$3,$4,'Cliente fictício','r1')",[w,c.lineId,id,randomUUID()+'@lid']);
    await admin.query("INSERT INTO readings(workspace_id,conversation_id,revision,evidence,summary,priority,evidence_ids) VALUES($1,$2,'r1',$3,'Quer comprar','high','{}')",[w,id,JSON.stringify([{externalId:randomUUID(),text:"Tenho interesse",direction:"inbound",occurredAt:new Date(Date.now()-2*3600000).toISOString()}])]);
    await admin.query("UPDATE conversations SET published_revision='r1' WHERE id=$1",[id]);return id;
  };
  const [a,,id]=[await chat(),await chat(),await chat()];
  const events=[{direction:"outbound",externalId:"a",text:"Bom dia",occurredAt:new Date(Date.now()-28*3600000).toISOString()},{direction:"inbound",externalId:"b",text:"Tenho uma dúvida",occurredAt:new Date(Date.now()-3600000).toISOString()}];
  await admin.query("INSERT INTO readings(workspace_id,conversation_id,revision,evidence,summary,priority,next_actor) VALUES($1,$2,'r2',$3,'Retorno novo','high','seller')",[w,a,JSON.stringify(events)]);
  await admin.query("UPDATE conversations SET revision='r2',published_revision='r2' WHERE id=$1",[a]);
  await admin.query("INSERT INTO outcome_events(workspace_id,conversation_id,status,recorded_by,recorded_at,amount_cents,confirmed_by,confirmed_at) VALUES($1,$2,'won',$3,now(),10000,$4,now())",[w,id,c.seller.id,c.manager.id]);
  const ctx=await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
  const page=await ctx.newPage();page.setDefaultTimeout(6500);
  await ctx.addCookies([{name:"sa2_session",value:c.manager.token,url:web.origin,httpOnly:true,sameSite:"Strict"}]);
  await ctx.route(/^https?:/, route=>new URL(route.request().url()).origin===web.origin ? route.continue() : route.abort());
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try {
    await page.goto(web.origin+'/#entrada?filtro=todas');
    const progress=page.getByRole("status",{name:"Progresso da fila"});
    if(width===1440) {
      await progress.waitFor();
      assert.match(await progress.innerText(),/2 pendentes · 1 resolvida · 1 após 24h/);
      await page.getByText(/Retomou após 24h · Retorno novo/).first().waitFor();
    }
    const visit=async target=>{
      await page.goto(web.origin+'/#entrada/todos/'+target);
      if(width===390)await page.getByRole('button',{name:'O que fazer',exact:true}).click();
    };
    await visit(id);
    const toggle=label=>page.getByRole("button",{name:label,exact:true});
    await toggle("Reabrir atendimento").click();
    await page.getByText("Conversa reaberta",{exact:true}).waitFor();
    if(width===1440) assert.match(await progress.innerText(),/3 pendentes · 0 resolvidas/);
    await toggle("Concluir atendimento").click();
    await toggle("Reabrir atendimento").waitFor();
    const sale=await row("SELECT count(*)::int AS n,max(amount_cents)::int AS cents FROM outcome_events WHERE conversation_id=$1",[id]);
    assert.deepEqual(sale,{n:1,cents:10000});
    await visit(a);
    await page.getByText("Cliente retomou após 24h",{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log("OK",width,"fila completa, ganho intacto, contato após 24h");
  }
  finally{await ctx.close()}
 }
}finally{await browser.close();await web.close();server.closeAllConnections();server.close();await Promise.all([admin.end(),pool.end()])}
