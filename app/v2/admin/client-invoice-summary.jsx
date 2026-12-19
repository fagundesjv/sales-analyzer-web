import {ChartFigures} from '@content-ventures/design-system/v3';
import {HandCoins,Hourglass,ReceiptText,Wallet} from 'lucide-react';
import {brl,today} from '../../../lib/internal-console-rules.mjs';
import {plural} from '../../../lib/staff-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {invoiceStates} from '../../../lib/client-invoice-rules.mjs';
import {Band,Cell,Segments} from './central-charts';

/** The colour of each state of an invoice, the same in the ring and in the table. */
export const invoiceHue={paid:'green',partial:'teal',open:'amber',ready:'blue',tracking:'gray',void:'red'};
export function InvoiceSummary({summary:s,items,total,compact=false}){
 if(compact)return <ChartFigures items={[{label:'Recebido no mês',value:brl(s.receivedCents),color:'green'},{label:'Falta receber',value:brl(s.balanceCents)},{label:'Cobranças recebidas',value:s.paid}]} />;
 const got=Number(s.receivedCents),due=Number(s.balanceCents),whole=total===items.length,later=items.filter(v=>['tracking','ready'].includes(v.state)).reduce((n,v)=>n+Number(v.balanceCents),0);
 return <Band label="Resumo das cobranças do mês">
  <Cell span wide icon={Wallet} hue="green" label="Recebido no mês" value={reais(got)} unit={whole?'de '+reais(got+due+later):undefined}><Segments label="Dinheiro das cobranças" parts={[{id:'got',label:'recebido',n:got,text:reais(got),hue:'green'},{id:'due',label:'falta receber',n:due,text:reais(due),hue:'amber'},...(whole?[{id:'later',label:'ainda não cobrado',n:later,text:reais(later),hue:'gray'}]:[])].filter(x=>x.n)} /></Cell>
  <Cell span wide icon={ReceiptText} hue="blue" label="Cobranças" value={total} unit="no mês"><Segments label="Cobranças por situação" parts={whole?Object.entries(invoiceStates).map(([id,x])=>({id,label:x.label.toLocaleLowerCase('pt-BR'),n:items.filter(v=>v.state===id).length,hue:invoiceHue[id]})).filter(x=>x.n):[{id:'paid',label:'recebidas',n:s.paid,hue:'green'},{id:'rest',label:'outras',n:total-s.paid,hue:'gray'}]} /></Cell>
 </Band>;
}
/** What to do now, in three numbers: how much can be charged, how much was charged and did not come in, and how many still wait for the goal. */
export function ToDoSummary({ready,owed,waiting}){
 const sum=list=>list.reduce((n,v)=>n+Number(v.balanceCents),0),late=owed.filter(v=>v.dueDay&&v.dueDay<today());
 return <Band label="Resumo das cobranças">
  <Cell icon={HandCoins} hue="blue" label="Para cobrar" value={reais(sum(ready.items))} unit={plural(ready.total,'cobrança','cobranças')} />
  <Cell icon={Wallet} hue="amber" label="Para receber" value={reais(sum(owed))} unit={late.length?plural(late.length,'vencida','vencidas'):plural(owed.length,'cobrança','cobranças')} />
  <Cell icon={Hourglass} hue="gray" label="Esperando a meta" value={waiting??'—'} unit={waiting===1?'cobrança':'cobranças'} />
 </Band>;
}
