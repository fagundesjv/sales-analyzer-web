"use client";
import {Badge,Button,DataTable,Meter} from '@content-ventures/design-system/v3';
import {Check,ChevronRight,ReceiptText} from 'lucide-react';
import {EmptyState} from '../../../src/ui/os/empty-state';
import {brl} from '../../../lib/internal-console-rules.mjs';
import {canReceiveInvoice,invoiceMonthLabel,invoiceStates} from '../../../lib/client-invoice-rules.mjs';
import css from './client-invoice-table.module.css';

const kind=v=>v.target.kind==='adhesion'?'Adesão':'Mensalidade';
const name=v=>v.target.companyName+' referente a '+v.referenceMonth+' · '+kind(v);
export function InvoiceState({invoice,detail=false}){
 const state=invoiceStates[invoice.state];
 return <Badge tone={state.tone} variant={detail?'soft':'text'} size={detail?'lg':'md'} icon={detail&&invoice.state==='paid'?Check:undefined} title={state.label}>{state.label}</Badge>;
}
function Received({invoice:v}){
 const amount=Number(v.receivedCents),percent=Math.min(100,amount/Number(v.target.investmentCents)*100);
 return <div className={css.received} data-positive={amount>0||undefined}>
  <span>{brl(v.receivedCents)}</span>
  <Meter inline value={percent} tone={percent>=100?'green':amount>0?'amber':'neutral'} label={'Percentual recebido de '+name(v)} />
 </div>;
}
export function InvoiceTable({data,company,month,select,receive}){
 return <DataTable label={company?'Faturas por mês':'Faturas dos clientes'} density="comfortable" rows={data.items} rowKey={v=>v.target.id} onRowClick={select} rowLabel={v=>'Fatura de '+name(v)} empty={<EmptyState size="compact" icon={ReceiptText} title={'Sem faturas em '+invoiceMonthLabel(month).toLocaleLowerCase('pt-BR')} description="Escolha outro mês ou ajuste os filtros para conferir as faturas." />} columns={[
  ...(!company?[{key:'company',header:'Cliente',pinned:true,render:v=><Button size="sm" variant="ghost" className={css.client} onClick={()=>select({...v,history:true})}>{v.target.companyName}</Button>}]:[]),
  {key:'month',header:'Fatura',render:v=><Button size="sm" variant="ghost" title={v.target.label} aria-description={v.target.label} aria-label={'Ver fatura de '+name(v)} onClick={()=>select(v)}>{kind(v)}</Button>},
  {key:'amount',header:'Valor',numeric:true,render:v=><span className={css.money}>{brl(v.target.investmentCents)}</span>},
  {key:'received',header:'Recebido',numeric:true,render:v=><Received invoice={v} />},
  {key:'balance',header:'Saldo',numeric:true,render:v=><span className={css.money} data-due={['open','partial'].includes(v.state)&&Number(v.balanceCents)>0||undefined} data-zero={Number(v.balanceCents)===0||undefined}>{brl(v.balanceCents)}</span>},
  {key:'state',header:'Situação',render:v=><InvoiceState invoice={v} />},
  {key:'action',header:'',align:'end',render:v=>canReceiveInvoice(v)?<Button size="sm" variant="secondary" icon={Check} aria-label={'Dar baixa em '+name(v)} onClick={()=>receive(v.target.id)}>Dar baixa</Button>:<Button size="sm" variant="ghost" icon={ChevronRight} aria-label={'Abrir fatura de '+name(v)} onClick={()=>select(v)} />}
 ]} />;
}
