import {shiftMonth} from './internal-console-rules.mjs';
export const invoiceMonths=Array.from({length:12},(_,i)=>{const label=new Date(Date.UTC(2020,i,1)).toLocaleDateString('pt-BR',{month:'long',timeZone:'UTC'});return {value:String(i+1).padStart(2,'0'),label:label[0].toUpperCase()+label.slice(1)};});
export function invoiceMonthLabel(month){const text=new Date(month+'-01T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});return text[0].toUpperCase()+text.slice(1);}
export const invoiceStates={tracking:{label:'Aguardando meta',tone:'gray'},ready:{label:'Pronta para cobrar',tone:'blue'},open:{label:'Em aberto',tone:'amber'},partial:{label:'Recebido em parte',tone:'amber'},paid:{label:'Paga',tone:'green'},void:{label:'Cancelada',tone:'gray'}};
export const canReceiveInvoice=v=>['ready','open','partial'].includes(v.state)&&Number(v.balanceCents)>0;
export const isInvoiceMonth=value=>typeof value==='string'&&/^20\d\d-(0[1-9]|1[012])$/.test(value);
export function moveInvoiceMonth(month,delta){const next=shiftMonth(month,delta);return isInvoiceMonth(next)?next:month;}
export const invoiceQuery=({companyId,month,q,state,page})=>'client-invoices?'+new URLSearchParams({page:String(page),...(companyId?{companyId}:{}),...(month?{month}:{}),...(q?{q}:{}),...(state?{state}:{})});
