import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const bundle=resolve(process.argv[2]);
test('packaged runtime serves PDF worker, fonts and decoders without exposing source files',async()=>{
  const child=spawn(process.execPath,['server/private-web.mjs'],{cwd:bundle,env:{PATH:process.env.PATH,SA_API_URL:'http://api:4331',SA_SERVICE_KEY:'synthetic-test-key-'.repeat(3)}});
  let output='';
  try {
    await new Promise((accept,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Runtime did not start: '+output)),10000);
      child.stdout.on('data',data=>{output+=data;if(output.includes('pronto na porta interna')){clearTimeout(timer);accept();}});
      child.stderr.on('data',data=>{output+=data;});
      child.once('error',error=>{clearTimeout(timer);reject(error);});
      child.once('exit',()=>{clearTimeout(timer);reject(new Error(output));});
    });
    const worker=(await readdir(resolve(bundle,'site/_next/static/media'))).find(name=>name.startsWith('pdf.worker.min.') && name.endsWith('.mjs'));
    assert.ok(worker,'PDF worker must be bundled');
    const origin='http://127.0.0.1:4319';
    for(const [path,type] of [
      ['/_next/static/media/'+worker,'text/javascript'],
      ['/assets/pdf/standard_fonts/LiberationSans-Regular.ttf','font/ttf'],
      ['/assets/pdf/standard_fonts/FoxitSerif.pfb','application/octet-stream'],
      ['/assets/pdf/wasm/openjpeg.wasm','application/wasm'],
      ['/assets/pdf/cmaps/Adobe-Japan1-UCS2.bcmap','application/octet-stream'],
      ['/assets/pdf/iccs/CGATS001Compat-v2-micro.icc','application/octet-stream'],
    ]) {
      const response=await fetch(origin+path);
      assert.equal(response.status,200,path);
      assert.equal(response.headers.get('content-type'),type,path);
      assert.equal(response.headers.get('x-content-type-options'),'nosniff');
      assert.ok((await response.arrayBuffer()).byteLength>0,path);
    }
    for(const path of ['/package.json','/server/private-web.mjs','/.env','/assets/pdf/../../server/private-web.mjs'])
      assert.equal((await fetch(origin+path)).status,404,path);
  } finally {
    if(child.exitCode===null){const ended=once(child,'exit');child.kill('SIGTERM');await ended;}
  }
});
