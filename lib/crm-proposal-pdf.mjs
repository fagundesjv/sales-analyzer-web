import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {brl} from './internal-console-rules.mjs';
import {dateLabel,proposalStatuses} from './crm-work-rules.mjs';

export async function proposalDocument(item,fontBytes){
 const pdf=await PDFDocument.create();
 pdf.registerFontkit(fontkit);
 const font=await pdf.embedFont(fontBytes,{subset:true});
 const ink=rgb(.05,.13,.16),green=rgb(.01,.38,.30),muted=rgb(.26,.35,.38),paper=rgb(1,1,1);
 const title='Proposta SA-'+item.number+'  /  Versão '+item.version;
 pdf.setTitle(title);pdf.setAuthor('Sales Analyzer');
 const issued=new Date(item.updatedAt);
 pdf.setCreationDate(issued);pdf.setModificationDate(issued);
 const allowed=new Set(font.getCharacterSet());
 let page,y;
 function text(value,x,top,size,color=ink){
  page.drawText(value,{x,y:top,size,font,color});
 }
 function start(){
  page=pdf.addPage([595,842]);y=716;
  page.drawRectangle({x:0,y:758,width:595,height:84,color:ink});
  text('Sales Analyzer',42,794,19,paper);text(title,315,797,11,paper);
  text('Aceite comercial e pagamento são registros separados.',42,35,9,muted);
  text('Página '+pdf.getPageCount(),491,35,9,muted);
 }
 function write(value,size=12,color=ink){
  const str=String(value).normalize('NFC').replace(/\r\n?/g,'\n').replace(/\t/g,'  ').replace(/\u00a0/g,' ');
  const height=Math.ceil(size*1.55);
  const flush=line=>{
   if(y<70)start();
   if(line)text(line.trimEnd(),42,y,size,color);
   y-=height;
  };
  for(const para of str.split('\n')){
   let line='';
   for(const word of para.split(/( +)/)){
    if(!word)continue;
    if([...word].some(c=>!allowed.has(c.codePointAt(0))))throw new Error('unsupported');
    if(font.widthOfTextAtSize(line+word,size)>506){
     if(line){flush(line);line='';}
     if(!word.trim())continue;
    }
    if(font.widthOfTextAtSize(word,size)<=506){line+=word;continue;}
    for(const c of word){
     if(font.widthOfTextAtSize(line+c,size)>506){flush(line);line='';}
     line+=c;
    }
   }
   flush(line);
  }
 }
 function section(label,value){
  y-=13;if(y<128)start();
  write(label,10,green);y-=3;write(value);
 }
 start();
 write(item.title,22);y-=4;
 write(item.opportunity,14,muted);
 if(item.customer!==item.opportunity)write(item.customer,12,muted);
 y-=14;
 write('Emissão em '+issued.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})+'     /     Validade até '+dateLabel(item.validUntil),11);
 write('Situação comercial na versão  ·  '+proposalStatuses.find(s=>s.value===item.status)?.label,11,muted);
 section('VALOR PROPOSTO',brl(item.amountCents));
 section('ESCOPO',item.scope);section('CONDIÇÕES COMERCIAIS',item.description);
 return pdf.save();
}

export async function downloadProposal(item){
 const response=await fetch('/propostas/manrope-variable.ttf');
 if(!response.ok)throw new Error('font');
 const bytes=await proposalDocument(item,await response.arrayBuffer());
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
 const a=document.createElement('a');
 a.href=url;a.download='Proposta-SA-'+item.number+'-v'+item.version+'.pdf';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
