"use client";
import {useState} from 'react';
import {Alert,Button,ChartFigures,Field,Input} from '@content-ventures/design-system/v3';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,cents,editAmount,monthLabel,today} from '../../../lib/internal-console-rules.mjs';
import {Reading} from './parts';
import {Discard} from './crm-work-items';
import {invoiceMonthLabel} from '../../../lib/client-invoice-rules.mjs';
import css from './crm.module.css';

function ReceiptForm({invoice,close,done}){
 const [amount,setAmount]=useState(editAmount(invoice.balanceCents)),[day,setDay]=useState(today()),[reference,setReference]=useState(''),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState(false),[requestId]=useState(()=>crypto.randomUUID()),action=useStaffAction();
 const value=cents(amount),valid=Number.isFinite(value)&&value>0&&value<=Number(invoice.balanceCents)&&day&&day<=today();
 const change=setter=>v=>{setDirty(true);setter(v);},requestClose=()=>{if(!action.pending)dirty?setDiscard(true):close();};
 return <><ResponsiveDialog open size="md" title="Confirmar recebimento" description={invoice.target.companyName+' · '+monthLabel(invoice.referenceMonth)} onClose={requestClose} dismissible={!action.pending}>
  <form className={css.form} onSubmit={e=>{e.preventDefault();if(valid)action.run('client-invoices/'+invoice.target.id+'/receipts','POST',{amountCents:value,receivedDay:day,referenceMonth:invoice.referenceMonth,reference,version:invoice.target.version,requestId},done);}}>
   <ChartFigures items={[{label:'Valor da fatura',value:brl(invoice.target.investmentCents)},{label:'Já recebido',value:brl(invoice.receivedCents),color:'green'},{label:'Saldo em aberto',value:brl(invoice.balanceCents)}]} />
   <Field id="charge-month" label="Referente ao mês">{()=> <Input id="charge-month" value={invoiceMonthLabel(invoice.referenceMonth)} readOnly />}</Field>
   <Field id="charge-amount" label="Valor recebido (R$)">{()=> <Input id="charge-amount" inputMode="decimal" value={amount} disabled={action.pending} required onChange={e=>change(setAmount)(e.target.value)} />}</Field>
   <Field id="charge-day" label="Dia do recebimento">{()=> <Input id="charge-day" type="date" value={day} max={today()} required disabled={action.pending} onChange={e=>change(setDay)(e.target.value)} />}</Field>
   <Field id="charge-reference" label="Referência do comprovante">{()=> <Input id="charge-reference" value={reference} maxLength={240} disabled={action.pending} onChange={e=>change(setReference)(e.target.value)} />}</Field>
   <Alert tone="info" compact>O mês da fatura e a data em que o dinheiro entrou ficam registrados separadamente. Um recebimento parcial mantém o restante em aberto.</Alert>
   {Number.isFinite(value)&&value>0&&value<Number(invoice.balanceCents)&&<p className={css.muted}>Após este registro, faltam {brl(Number(invoice.balanceCents)-value)}.</p>}
   {action.error&&<Alert tone="danger" role="alert" compact>{action.error}</Alert>}
   <div className={css.actions}><Button variant="secondary" disabled={action.pending} onClick={requestClose}>Cancelar</Button><Button type="submit" loading={action.pending} disabled={!valid}>Confirmar recebimento</Button></div>
  </form>
 </ResponsiveDialog>{discard&&<Discard close={()=>setDiscard(false)} discard={close} />}</>;
}
export function InvoiceReceiptDialog({id,close,done}){
 const read=useStaffRead('client-invoices/'+id);
 return read.data?<ReceiptForm invoice={read.data} close={close} done={done} />:<ResponsiveDialog open size="md" title="Confirmar recebimento" onClose={close}><Reading read={read}>{()=>null}</Reading></ResponsiveDialog>;
}
export function VoidReceiptDialog({invoice,receipt,close,done}){
 const [reason,setReason]=useState(''),action=useStaffAction();
 return <ResponsiveDialog open size="sm" title="Desfazer registro de recebimento" onClose={()=>{if(!action.pending)close();}}><form className={css.form} onSubmit={e=>{e.preventDefault();action.run('client-invoices/'+invoice.target.id+'/receipts/'+receipt.id+'/void','POST',{version:invoice.target.version,reason},done);}}>
  <p>{brl(receipt.amountCents)} · {invoice.target.companyName} · {monthLabel(invoice.referenceMonth)}</p><p className={css.muted}>O registro fica no histórico como desfeito e o saldo da fatura é recalculado. Isso não devolve dinheiro ao cliente.</p>
  <Field id="receipt-void-reason" label="Motivo">{()=> <Input id="receipt-void-reason" value={reason} minLength={3} maxLength={240} required onChange={e=>setReason(e.target.value)} />}</Field>
  {action.error&&<Alert tone="danger" role="alert" compact>{action.error}</Alert>}<div className={css.actions}><Button variant="secondary" disabled={action.pending} onClick={close}>Cancelar</Button><Button type="submit" loading={action.pending} disabled={reason.trim().length<3}>Desfazer registro</Button></div>
 </form></ResponsiveDialog>;
}
