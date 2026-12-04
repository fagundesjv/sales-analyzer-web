export const crmStages=[{value:'new',label:'Lead'},{value:'contact',label:'Visita'},{value:'proposal',label:'Apresentação feita'},
 {value:'account_created',label:'Conta criada',automatic:true},{value:'analysis_done',label:'Análise feita',automatic:true},{value:'follow_up',label:'Follow-up'},{value:'won',label:'Contratado'},{value:'lost',label:'Perdido'}];
export const manualStages=crmStages.filter(x=>!x.automatic);
export const brl=cents=>cents===null||cents===undefined?'—':(Number(cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const currencyText=(cents,currency)=>cents===null||cents===undefined?'—':(Number(cents)/100).toLocaleString('pt-BR',{style:'currency',currency});
export function decimal(value){const text=String(value).trim().replace(',','.');if(!/^\d+(?:\.\d{1,8})?$/.test(text))return null;return Number(text);}
export function cents(value){
 const raw=String(value).trim();if(raw==='')return null;
 if(!/^\d+(?:[.,]\d{1,2})?$/.test(raw))return NaN;
 const [whole,fraction='']=raw.replace(',','.').split('.'),n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(n)&&n<=100000000000?n:NaN;
}
export const editAmount=value=>value===null||value===undefined?'':String(Number(value)/100);
export function shiftMonth(month,n){const day=new Date(month+'-01T12:00:00Z');day.setUTCMonth(day.getUTCMonth()+n);return day.toISOString().slice(0,7);}
export const monthLabel=month=>new Date(month+'-01T12:00:00Z').toLocaleDateString('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'});
export const currentMonth=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).slice(0,7);
export const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
export const dealPayload=d=>({title:d.title,contact:d.contact,email:d.email,phone:d.phone,companyId:d.companyId,stage:d.manualStage??d.stage,amountCents:d.amountCents===null?null:Number(d.amountCents),responsibleId:d.responsibleId,nextAction:d.nextAction,dueDay:d.dueDay,lostReason:d.lostReason,archived:d.archived,version:d.version,...Object.fromEntries(['priority','source','tags','expectedDay','description'].filter(k=>Object.hasOwn(d,k)).map(k=>[k,d[k]]))});
