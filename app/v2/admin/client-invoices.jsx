"use client";
import {useEffect,useState} from 'react';
import {Alert,Badge,Button,ChartFigures,Drawer,SearchField,Select,Timeline} from '@content-ventures/design-system/v3';
import {ArrowLeft,Check,Plus,ReceiptText,Undo2} from 'lucide-react';
import {DetailPage} from '../../../src/ui/os/detail';
import {useStaffRead} from '../../../lib/staff-client';
import {brl,currentMonth} from '../../../lib/internal-console-rules.mjs';
import {dateLabel} from '../../../lib/crm-work-rules.mjs';
import {canReceiveInvoice,invoiceQuery,invoiceStates} from '../../../lib/client-invoice-rules.mjs';
import {InvoiceReceiptDialog,VoidReceiptDialog} from './client-invoice-receipt';
import {ChargeForm,TargetForm} from './client-targets';
import {InvoiceMonthNav} from './client-invoice-month-nav';
import {InvoiceSummary} from './client-invoice-summary';
import {InvoiceState,InvoiceTable} from './client-invoice-table';
import {NoPermission,Reading} from './parts';
import css from './client-result-panel.module.css';

function InvoiceDetail({id,role,back,changed,blocking}){
 const read=useStaffRead('client-invoices/'+id),[receiving,setReceiving]=useState(false),[charging,setCharging]=useState(false),[voiding,setVoiding]=useState(null);
 useEffect(()=>{blocking(Boolean(receiving||charging||voiding));return()=>blocking(false);},[receiving,charging,voiding,blocking]);
 const done=()=>{setReceiving(false);setCharging(false);setVoiding(null);read.retry();changed();};
 return <div className={css.stack}><Button size="sm" variant="ghost" icon={ArrowLeft} onClick={back}>Faturas do mês</Button><Reading read={read}>{invoice=><>
  <div className={css.heading}><div className={css.invoiceTitle}><h3>{invoice.target.kind==='monthly'?'Mensalidade':'Adesão'}</h3><p className={css.note}>{invoice.target.label}</p></div><InvoiceState invoice={invoice} detail /></div>
  <ChartFigures items={[{label:'Valor da fatura',value:brl(invoice.target.investmentCents)},{label:'Recebido',value:brl(invoice.receivedCents),color:'green'},{label:'Saldo',value:brl(invoice.balanceCents)}]} />
  <dl className={css.facts}><div><dt>Vencimento</dt><dd>{invoice.dueDay?dateLabel(invoice.dueDay):'Não definido'}</dd></div><div><dt>Regra de cobrança</dt><dd>3× o investimento</dd></div></dl>
  {invoice.state==='tracking'&&<Alert tone="info" compact>Esta fatura aguarda a meta. Faltam {brl(invoice.target.remainingCents)} em ganhos confirmados para liberar a cobrança.</Alert>}
  <div className={css.actions}>{canReceiveInvoice(invoice)&&<Button size="sm" icon={Check} onClick={()=>setReceiving(true)}>Registrar recebimento</Button>}{role==='owner'&&invoice.state==='ready'&&<Button size="sm" variant="secondary" onClick={()=>setCharging(true)}>Registrar cobrança</Button>}</div>
  <section className={css.stack} aria-label="Histórico de recebimentos"><h3 className={css.sectionTitle}>Recebimentos</h3>{!invoice.receipts.length?<p className={css.note}>Nenhum recebimento registrado.</p>:<Timeline variant="dots" label="Registros de recebimento" items={invoice.receipts.map(r=>({id:r.id,title:<span className={css.receiptAmount} data-void={r.voidedAt?true:undefined}>{brl(r.amountCents)}</span>,badge:<Badge tone={r.voidedAt?'gray':'green'}>{r.voidedAt?'Registro desfeito':'Recebido'}</Badge>,description:'Registrado por '+(r.recordedBy??'Registro anterior'),date:dateLabel(r.receivedDay),dateTime:r.receivedDay,extra:<div className={css.receiptExtra}>{r.reference&&<p className={css.note}>{r.reference}</p>}{r.voidedAt?<p className={css.note}>Desfeito por {r.voidedBy}: {r.voidReason}</p>:role==='owner'&&<Button size="sm" variant="ghost" icon={Undo2} onClick={()=>setVoiding(r)}>Desfazer registro</Button>}</div>}))} />}</section>
  {receiving&&<InvoiceReceiptDialog id={id} close={()=>setReceiving(false)} done={done} />}{charging&&<ChargeForm item={invoice.target} close={()=>setCharging(false)} done={done} />}{voiding&&<VoidReceiptDialog invoice={invoice} receipt={voiding} close={()=>setVoiding(null)} done={done} />}
 </>}</Reading></div>;
}
export function ClientInvoiceHistory({company,role,changed,blocking,initialId=null,initialMonth=currentMonth()}){
 const [selected,setSelected]=useState(initialId),[month,setMonth]=useState(initialMonth),[revision,setRevision]=useState(0);
 const moveMonth=value=>{setMonth(value);setSelected(null);};
 const refresh=()=>{setRevision(x=>x+1);changed();};
 return <div className={css.stack}><InvoiceMonthNav month={month} onChange={moveMonth} /><div hidden={Boolean(selected)}><InvoiceList month={month} onMonthChange={moveMonth} navigation={false} company={company} role={role} revision={revision} select={v=>setSelected(v.target.id)} changed={refresh} blocking={blocking} /></div>{selected&&<InvoiceDetail id={selected} role={role} back={()=>setSelected(null)} changed={refresh} blocking={blocking} />}</div>;
}
function InvoiceList({company,role,month,onMonthChange,navigation=true,revision=0,select,changed,blocking}){
 const [q,setQ]=useState(''),[state,setState]=useState(''),[paging,setPaging]=useState({month,page:1}),[creating,setCreating]=useState(false),[receiving,setReceiving]=useState(null);
 const page=paging.month===month?paging.page:1,setPage=value=>setPaging({month,page:typeof value==='function'?value(page):value});
 useEffect(()=>setPaging({month,page:1}),[month]);
 const query=invoiceQuery({companyId:company?.id,month,q,state,page}),reading=useStaffRead(query,revision),read={...reading,data:reading.path===query?reading.data:null};
 useEffect(()=>{blocking(Boolean(creating||receiving));return()=>blocking(false);},[creating,receiving,blocking]);
 const done=()=>{setCreating(false);setReceiving(null);read.retry();changed();};
 const create=role==='owner'?<Button size="sm" icon={Plus} onClick={()=>setCreating(true)}>Nova fatura</Button>:null;
 return <div className={css.stack}>
  {navigation?<InvoiceMonthNav month={month} onChange={onMonthChange} actions={create} />:create&&<div className={css.invoiceListActions}>{create}</div>}
  <div className={css.invoiceFilters}>{!company&&<SearchField label="Buscar faturas" placeholder="Empresa ou descrição" value={q} onValueChange={v=>{setQ(v);setPage(1);}} />}
   <Select label="Situação da fatura" value={state} options={[{value:'',label:'Todas as situações'},...Object.entries(invoiceStates).map(([value,s])=>({value,label:s.label}))]} onChange={v=>{setState(v);setPage(1);}} />
  </div>
  <Reading read={read}>{data=><>
   <InvoiceSummary summary={data.summary} month={month} compact={Boolean(company)} />
   <InvoiceTable data={data} company={company} month={month} select={select} receive={setReceiving} />
   <nav className={css.invoicePagination} aria-label="Páginas das faturas"><p className={css.note}>{data.total} {data.total===1?'fatura':'faturas'}{data.total>100?' · página '+page:''}</p>{(data.total>100||page>1)&&<div className={css.actions}><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Página anterior</Button><Button size="sm" variant="secondary" disabled={page*100>=data.total} onClick={()=>setPage(x=>x+1)}>Próxima página</Button></div>}</nav>
  </>}</Reading>
  {creating&&<TargetForm company={company} scoped={Boolean(company)} invoice defaultKind="monthly" defaultMonth={month} close={()=>setCreating(false)} done={done} />}
  {receiving&&<InvoiceReceiptDialog id={receiving} close={()=>setReceiving(null)} done={done} />}
 </div>;
}
export function ClientInvoices({session}){
 const role=session.staff.role,[month,setMonth]=useState(currentMonth),[selected,setSelected]=useState(null),[blocked,setBlocked]=useState(false),[revision,setRevision]=useState(0);
 if(!['owner','account_manager'].includes(role))return <NoPermission what="Faturas e recebimentos dos clientes" />;
 const changed=()=>setRevision(x=>x+1);
 return <DetailPage icon={ReceiptText} title="Faturas dos clientes" description="Acompanhe cada competência, dê baixa nos valores recebidos e confira os saldos em aberto.">
  <InvoiceList role={role} month={month} onMonthChange={setMonth} revision={revision} select={v=>setSelected({company:{id:v.target.companyId,name:v.target.companyName},id:v.history?null:v.target.id,month})} changed={changed} blocking={setBlocked} />
  {selected&&<Drawer open size="lg" title={'Faturas de '+selected.company.name} description="Histórico mês a mês" dismissible={!blocked} onClose={()=>{if(!blocked)setSelected(null);}}><ClientInvoiceHistory company={selected.company} role={role} initialId={selected.id} initialMonth={selected.month} changed={changed} blocking={setBlocked} /></Drawer>}
 </DetailPage>;
}
