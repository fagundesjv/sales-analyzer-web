import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {commercialReadOnlyRequest} from './commercial-read-only.mjs';
test('o relatório só admite sessão e sinal de uso válido entre as escritas',()=>{
 const origin='http://127.0.0.1:3000',path='/api/v2/usage/pulse';
 const pulse={active:true,clientId:randomUUID(),roundId:null};
 const ok=(body,method='POST',url=origin+path)=>commercialReadOnlyRequest({method:()=>method,url:()=>url,postData:()=>JSON.stringify(body)},origin);
 assert.ok(ok(pulse));assert.ok(ok({...pulse,active:false,roundId:randomUUID()}));
 assert.ok(ok({},'POST',origin+'/api/v2/auth/session'));
 for(const data of [null,{},[],{...pulse,amount:300},{...pulse,clientId:'invalid'},{...pulse,active:'yes'}])assert.equal(ok(data),false);
 assert.equal(ok(pulse,'DELETE'),false);
 for(const url of [origin+'/api/v2/commercial/orders',origin+path+'?extra=true',origin+'/other'+path,'http://localhost:3000'+path])assert.equal(ok(pulse,'POST',url),false);
});
