"use client";
import {Badge,Button,DataTable,Meter} from '@content-ventures/design-system/v3';
import {Check,HandCoins,Pencil,ReceiptText} from 'lucide-react';
import {EmptyState} from '../../../src/ui/os/empty-state';
import {CompanyFace} from './face';
import {Sheet} from './central-parts';
import {brl,today} from '../../../lib/internal-console-rules.mjs';
import {chargeStep,dueWord,invoiceMonthLabel,invoiceStates} from '../../../lib/client-invoice-rules.mjs';
import {useMedia} from '../../../lib/onboarding-view';
import css from './client-invoice-table.module.css';

const shortMonth=month=>invoiceMonthLabel(month).replace(/ de (\d{4})$/,(_,year)=>year===today().slice(0,4)?'':' '+year);
const kind=v=>v.target.kind==='adhesion'?'Adesão':'Mensalidade';
const name=v=>v.target.companyName+' referente a '+v.referenceMonth+' · '+kind(v);
export function InvoiceState({invoice,detail=false}){
 const state=invoiceStates[invoice.state];
 return <Badge tone={state.tone} variant={detail?'soft':'text'} size={detail?'lg':'md'} icon={detail&&invoice.state==='paid'?Check:undefined} title={state.label}>{state.label}</Badge>;
}
function Due({invoice}){const due=dueWord(invoice,today());return due&&<small data-late={due.late||undefined}>{due.text}</small>;}
/** While the goal is not reached there is nothing to receive: the bar shows how much the client already sold of what opens the charge. */
function Received({invoice:v}){
 if(v.state==='tracking')return <div className={css.received} title={'A cobrança abre quando o cliente vender 3× o valor'}>
  <Meter value={Math.min(100,Number(v.target.progressPercent))} tone="neutral" label={'Meta de '+name(v)} />
  <span>vendeu <b>{brl(v.target.gainCents)}</b> de {brl(v.target.targetCents)}</span>
 </div>;
 const amount=Number(v.receivedCents),whole=Number(v.target.investmentCents),percent=Math.min(100,amount/whole*100);
 return <div className={css.received} data-positive={amount>0||undefined}>
  <Meter value={percent} tone={percent>=100?'green':amount>0?'amber':'neutral'} label={'Percentual recebido de '+name(v)} />
  <span><b>{brl(v.receivedCents)}</b> de {brl(v.target.investmentCents)}</span>
 </div>;
}
const steps={charge:{label:'Cobrar',icon:HandCoins,variant:'primary'},receive:{label:'Recebi',icon:Check,variant:'secondary'},edit:{label:'Editar',icon:Pencil,variant:'ghost'},see:{label:'Ver',variant:'ghost'}};
/** The charges in a table, with the one button each asks for now. `month` is null when the list goes over every month: then each line says its own,
 * and only what decides the next step is shown. `goal`: the ones that still wait for the client to sell. */
export function InvoiceTable({data,company,month,goal=false,manages=false,select,act,empty,foot}){
 // With the menu open on a small screen what the charge is goes under the client, so the button is never out of sight.
 const tight=useMedia('(min-width: 721px) and (max-width: 1240px)')&&!company;
 const all=month===null,progress={key:'received',header:goal?'Quanto já vendeu':'Andamento',width:254,render:v=><Received invoice={v} />};
 const balance={key:'balance',header:all?'Valor':'Falta receber',numeric:true,render:v=><span className={css.money} data-due={['open','partial'].includes(v.state)&&Number(v.balanceCents)>0||undefined} data-zero={Number(v.balanceCents)===0||undefined}>{brl(v.balanceCents)}</span>};
 const state={key:'state',header:'Situação',render:v=><span className={css.state}><InvoiceState invoice={v} /><Due invoice={v} /></span>};
 const table=<DataTable label={company?'Cobranças por mês':'Cobranças dos clientes'} variant={company?undefined:'plain'} density="comfortable" rows={data.items} rowKey={v=>v.target.id} onRowClick={select} rowLabel={v=>'Cobrança de '+name(v)} empty={empty??<EmptyState size="compact" icon={ReceiptText} title={'Sem cobranças em '+invoiceMonthLabel(month).toLocaleLowerCase('pt-BR')} description="Escolha outro mês ou ajuste os filtros." />} columns={[
  ...(!company?[{key:'company',header:'Cliente',pinned:true,render:v=><span className={css.who}><CompanyFace name={v.target.companyName} size="md" /><Button size="sm" variant="ghost" className={css.client} onClick={()=>select({...v,history:true})}>{v.target.companyName}</Button>{tight&&<small>{kind(v)}{all&&' · '+shortMonth(v.referenceMonth)}</small>}</span>}]:[]),
  ...(tight?[]:[{key:'month',header:'Cobrança',render:v=><Button size="sm" variant="ghost" className={css.kind} title={v.target.label} aria-description={v.target.label} aria-label={'Ver cobrança de '+name(v)} onClick={()=>select(v)}>{kind(v)}{month===null&&<small>{shortMonth(v.referenceMonth)}</small>}</Button>}]),
  ...(goal?[progress,balance]:all||tight?[balance,state]:[progress,balance,state]),
  {key:'action',header:'',align:'end',render:v=>{const step=chargeStep(v,manages),b=steps[step];return <Button size="sm" variant={b.variant} icon={b.icon} aria-label={b.label+' '+name(v)} onClick={()=>step==='see'?select(v):act(step,v)}>{b.label}</Button>;}}
 ]} />;
 return company?table:<Sheet foot={foot}>{table}</Sheet>;
}
