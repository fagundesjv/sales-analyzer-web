// A disconnected line keeps its archived messages playable. All data and bytes are synthetic.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {json,startFixtureWeb} from './fixtures/web-bff.mjs';

const bundle=resolve(process.argv[2]),evidence=process.env.SA_EVIDENCE_DIR;
if(evidence)await mkdir(evidence,{recursive:true});
const user={id:randomUUID(),name:'Pessoa de teste',email:'pessoa@example.test'},workspace={id:randomUUID(),name:'Empresa fictícia',role:'manager'};
const id=randomUUID(),context=user.id+'/'+workspace.id;
const wav=Buffer.alloc(44+16000*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4x8AAAAASUVORK5CYII=','base64');
function pdf(){
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << >> /Contents 4 0 R >>','<< /Length 0 >>\nstream\n\nendstream',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << >> /Contents 6 0 R >>','<< /Length 0 >>\nstream\n\nendstream'];
  let text='%PDF-1.4\n',offsets=[0];
  objects.forEach((obj,n)=>{offsets.push(Buffer.byteLength(text));text+=(n+1)+' 0 obj\n'+obj+'\nendobj\n';});
  const start=Buffer.byteLength(text);text+='xref\n0 7\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
  return Buffer.from(text+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF');
}
const messages=[
  {externalId:'voice-in',direction:'inbound',text:'Transcrição preservada do cliente.',media:{kind:'audio',seconds:2,state:'completed'}},
  {externalId:'voice-out',direction:'outbound',text:'Transcrição preservada da equipe.',media:{kind:'audio',seconds:2,state:'completed'}},
  {externalId:'picture',direction:'inbound',text:'[Imagem]',media:{kind:'image',seconds:null,state:'not_requested',file:{name:'foto.png',mime:'image/png'}}},
  {externalId:'pdf',direction:'outbound',text:'[Documento]',media:{kind:'document',seconds:null,state:'not_requested',file:{name:'Proposta de exemplo.pdf',mime:'application/pdf'}}},
].map((m,n)=>({...m,occurredAt:new Date(Date.UTC(2026,0,1,10,n)).toISOString()}));
const item={id,title:'Contato fictício',summary:'Conversa arquivada',source:'evolution',priority:'high',evidence:messages};
const state={failed:false,writes:0,hits:0};
const web=await startFixtureWeb(bundle,0,async(req,res,path)=>{
  if(req.method!=='GET'){state.writes++;return json(res,403,{});}
  if(path==='session')return json(res,200,{user,workspace,workspaces:[workspace]});
  assert.equal(req.headers['x-v2-context'],context);
  if(path==='focus')return json(res,200,{round:null});
  if(path==='connections')return json(res,200,{items:[{id:randomUUID(),name:'Linha de teste',source:'whatsapp',status:'disconnected'}],nextCursor:null});
  if(path==='conversations')return json(res,200,{items:[item],nextCursor:null});
  if(path==='conversations/'+id)return json(res,200,item);
  if(path==='conversations/'+id+'/attendance')return json(res,200,{available:false,mode:null,messages:[]});
  const encoded=path.match(new RegExp('^conversations/'+id+'/media/([^/]+)$'))?.[1];
  if(encoded){
    state.hits++;if(state.failed)return json(res,503,{error:{code:'source_unavailable',message:'Arquivo indisponível.'}});
    const key=Buffer.from(encoded,'base64url').toString();
    const [mime,bytes]=key.startsWith('voice')?['audio/wav',wav]:key==='picture'?['image/png',png]:['application/pdf',pdf()];
    res.writeHead(200,{'Content-Type':mime});return res.end(bytes);
  }
  return json(res,404,{});
});
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const width of [1440,390])for(const theme of ['light','dark']){
    const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
    await ctx.addInitScript(theme=>localStorage.setItem('sales-v2-integrated-theme',theme),theme);
    await ctx.route(/^https?:/,route=>new URL(route.request().url()).origin===web.origin?route.continue():route.abort());
    try{
      state.failed=false;await p.goto(web.origin+'/#entrada/todos/'+id);
      const log=p.getByRole('region',{name:'Mensagens da conversa'});
      const audio=log.getByLabel('Ouvir áudio da conversa');
      // The two sources load independently. Wait for both before counting and playing them.
      await audio.nth(1).waitFor();assert.equal(await audio.count(),2,'Incoming and outgoing audios retain their own players');
      for(const player of await audio.all()){
        await player.scrollIntoViewIfNeeded();
        assert.equal(await player.getAttribute('controls'),'');
        await player.click({position:{x:22,y:24}});
        await p.waitForFunction(()=>Array.from(document.querySelectorAll('audio')).some(el=>!el.paused&&el.currentTime>0));
        await player.evaluate(el=>el.pause());
      }
      const transcript=log.getByRole('button',{name:'Ver transcrição',exact:true}).first();
      assert.equal(await transcript.getAttribute('aria-expanded'),'false');
      await transcript.click();assert.equal(await transcript.getAttribute('aria-expanded'),'true');await log.getByText(messages[0].text,{exact:true}).waitFor();
      await log.getByRole('button',{name:'Ampliar imagem'}).click();
      const picture=p.getByRole('dialog',{name:'foto.png',exact:true});await picture.waitFor();await p.keyboard.press('Escape');await picture.waitFor({state:'hidden'});
      await log.getByText('Proposta de exemplo.pdf',{exact:true}).click();
      const document=p.getByRole('dialog',{name:'Proposta de exemplo.pdf',exact:true});
      await document.waitFor();await document.getByText('Página 1 de 2',{exact:true}).waitFor();
      await document.getByRole('button',{name:'Próxima página'}).click();await document.getByText('Página 2 de 2',{exact:true}).waitFor();
      await p.keyboard.press('Escape');await document.waitFor({state:'hidden'});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(evidence)await p.screenshot({path:resolve(evidence,`originals-${width}-${theme}.png`)});
      state.failed=true;await p.reload();await log.getByRole('button',{name:'Tentar novamente'}).first().waitFor();
      await log.getByText('Ver transcrição',{exact:true}).first().click();await log.getByText(messages[0].text,{exact:true}).waitFor();
      state.failed=false;await log.getByRole('button',{name:'Tentar novamente'}).first().click();await audio.first().waitFor();
      assert.equal(state.writes,0,'Reading and playback never start attendance, reconnect a line or send a message');
      assert.deepEqual(errors,[]);console.log(`originals ${width}px ${theme}: audio playback, archived history, transcription, image, PDF and retry OK`);
    }catch(error){
      if(evidence)await p.screenshot({path:resolve(evidence,`failure-${width}-${theme}.png`)});
      throw error;
    }finally{await ctx.close();}
  }
}finally{await browser.close();await web.close();}
