import {shiftMonth} from './internal-console-rules.mjs';
export const invoiceMonths=Array.from({length:12},(_,i)=>{const label=new Date(Date.UTC(2020,i,1)).toLocaleDateString('pt-BR',{month:'long',timeZone:'UTC'});return {value:String(i+1).padStart(2,'0'),label:label[0].toUpperCase()+label.slice(1)};});
export function invoiceMonthLabel(month){const text=new Date(month+'-01T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});return text[0].toUpperCase()+text.slice(1);}
export const invoiceStates={tracking:{label:'Esperando a meta',tone:'gray'},ready:{label:'Falta cobrar',tone:'blue'},open:{label:'Falta receber',tone:'amber'},partial:{label:'Recebido em parte',tone:'amber'},paid:{label:'Recebida',tone:'green'},void:{label:'Cancelada',tone:'gray'}};
export const canReceiveInvoice=v=>['ready','open','partial'].includes(v.state)&&Number(v.balanceCents)>0;
export const isInvoiceMonth=value=>typeof value==='string'&&/^20\d\d-(0[1-9]|1[012])$/.test(value);
export function moveInvoiceMonth(month,delta){const next=shiftMonth(month,delta);return isInvoiceMonth(next)?next:month;}
export const invoiceQuery=({companyId,month,q,state,page})=>'client-invoices?'+new URLSearchParams({page:String(page),...(companyId?{companyId}:{}),...(month?{month}:{}),...(q?{q}:{}),...(state?{state}:{})});
/**
 * The one thing to do with a charge now: first it is charged, then the money is marked as received. Who may not charge goes straight to the receipt, and
 * one that waits for the goal can only be adjusted.
 */
export const chargeStep=(v,manages)=>v.state==='ready'&&manages?'charge':canReceiveInvoice(v)?'receive':v.state==='tracking'&&manages?'edit':'see';
const dayGap=(day,now)=>Math.round((Date.parse(day+'T00:00:00Z')-Date.parse(now+'T00:00:00Z'))/864e5);
/** When a charge is due, as people say it: "vence hoje", "venceu há 3 dias". */
export function dueWord(v,now){
 if(!v.dueDay||!['open','partial'].includes(v.state))return null;
 const n=dayGap(v.dueDay,now);
 return {late:n<0,text:n===0?'vence hoje':n===1?'vence amanhã':n>0?'vence em '+n+' dias':n===-1?'venceu ontem':'venceu há '+-n+' dias'};
}
/** What asks for someone, the same order every day: who is late to pay, who can be charged, and then who still has days to pay. */
export function chargesToDo(lists,now){
 const rank=v=>v.state==='ready'?1:v.dueDay&&v.dueDay<now?0:2;
 return lists.flat().sort((a,b)=>rank(a)-rank(b)||(a.dueDay??'').localeCompare(b.dueDay??'')||a.target.companyName.localeCompare(b.target.companyName,'pt-BR'));
}
/** What the form of a new charge fills alone from its kind and month: the name and the days whose sales count. */
export function chargeDefaults(kind,month,now){
 if(kind==='adhesion')return {label:'Adesão',fromDay:now,toDay:null};
 const name=invoiceMonthLabel(month).toLocaleLowerCase('pt-BR');
 return {label:'Mensalidade · '+name,fromDay:month+'-01',toDay:new Date(Date.parse(shiftMonth(month,1)+'-01T12:00:00Z')-864e5).toISOString().slice(0,10)};
}
