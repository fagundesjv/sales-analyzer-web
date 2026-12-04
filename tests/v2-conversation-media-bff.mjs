import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createV2Bff} from '../server/v2-bff.mjs';
import {conversationFilePath} from '../lib/conversation-file.mjs';

test('BFF entrega bytes privados e conserva sessão, empresa e erros',async t=>{
  const id='11111111-1111-4111-8111-111111111111',context=id+'/'+id;
  let mime='audio/ogg',status=200,hits=0;
  const upstream=createServer((req,res)=>{
    hits++;assert.equal(req.headers.authorization,'Bearer fixture-token');
    assert.equal(req.headers['x-v2-context'],context);assert.equal(req.headers['x-service-key'],'s'.repeat(32));
    assert.equal(req.url,'/v1/'+conversationFilePath(id,'mensagem/áudio'));
    res.writeHead(status,{'Content-Type':mime,'X-Provider-Secret':'hidden'});
    res.end(status===200?Buffer.from([0,1,2,255]):JSON.stringify({error:{code:'not_found',message:'Arquivo não encontrado.'}}));
  }).listen(0,'127.0.0.1');await once(upstream,'listening');
  const bff=createServer();bff.listen(0,'127.0.0.1');await once(bff,'listening');
  const origin='http://127.0.0.1:'+bff.address().port;
  bff.on('request',createV2Bff({apiOrigin:'http://127.0.0.1:'+upstream.address().port,webOrigin:origin,serviceKey:'s'.repeat(32)}));
  t.after(async()=>{bff.closeAllConnections();upstream.closeAllConnections();await Promise.all([new Promise(r=>bff.close(r)),new Promise(r=>upstream.close(r))]);});
  const call=headers=>fetch(origin+'/api/v2/'+conversationFilePath(id,'mensagem/áudio'),{headers:{Cookie:'sa2_session=fixture-token','X-V2-Context':context,...headers}});
  const audio=await call();assert.equal(audio.status,200);assert.equal(audio.headers.get('content-type'),'audio/ogg');
  assert.deepEqual(Buffer.from(await audio.arrayBuffer()),Buffer.from([0,1,2,255]));
  assert.equal(audio.headers.get('x-provider-secret'),null);assert.equal(audio.headers.get('cache-control'),'private, no-store');
  assert.equal(audio.headers.get('x-content-type-options'),'nosniff');
  mime='text/html';assert.equal((await call()).headers.get('content-type'),'application/octet-stream');
  status=404;mime='application/json';assert.equal((await call()).status,404);
  assert.equal((await call({Cookie:''})).status,401);
  assert.equal((await call({'X-V2-Context':'invalid'})).status,400);
  assert.equal((await call({'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal(hits,3);
});
