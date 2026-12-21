"use client";
import {useEffect,useState} from 'react';
import {Alert,Badge,Button,ChartFigures,Drawer,SearchField,Segmented,Select,Timeline} from '@content-ventures/design-system/v3';
import {ArrowLeft,Check,HandCoins,Pencil,Plus,Undo2,X} from 'lucide-react';
import {EmptyState} from '../../../src/ui/os/empty-state';
import {CentralPage} from './central-page';
import {useStaffRead} from '../../../lib/staff-client';
import {brl,currentMonth,today} from '../../../lib/internal-console-rules.mjs';
import {dateLabel} from '../../../lib/crm-work-rules.mjs';
import {canReceiveInvoice,chargesToDo,chargeStep,invoiceStates} from '../../../lib/client-invoice-rules.mjs';
import {can,internalAreaAllowed} from '../../../lib/staff-rules.mjs';
import {InvoiceReceiptDialog,VoidReceiptDialog} from './client-invoice-receipt';
import {ChargeForm,TargetForm} from './client-targets';
import {InvoiceMonthNav} from './client-invoice-month-nav';
import {InvoiceSummary,ToDoSummary} from './client-invoice-summary';
import {InvoiceState,InvoiceTable} from './client-invoice-table';
import {NoPermission,Reading} from './parts';
import {useInvoices} from './scope';
import css from './client-result-panel.module.css';

function InvoiceDetail({id,role,back,changed,blocking}){
 const read=useStaffRead('client-invoices/'+id),[act,setAct]=useState(null),[voiding,setVoiding]=useState(null),manages=can(role,'manage');
 useEffect(()=>{blocking(Boolean(act||voiding));return()=>blocking(false);},[act,voiding,blocking]);
 const done=()=>{setAct(null);setVoiding(null);read.retry();changed();};
 return <div className={css.stack}><Button size="sm" variant="ghost" icon={ArrowLeft} onClick={back}>Cobranças do mês</Button><Reading read={read}>{invoice=>{const step=chargeStep(invoice,manages);return <>
  <div className={css.heading}><div className={css.invoiceTitle}><h3>{invoice.target.kind==='monthly'?'Mensalidade':'Adesão'}</h3><p className={css.note}>{invoice.target.label}</p></div><InvoiceState invoice={invoice} detail /></div>
  <ChartFigures items={[{label:'Valor da cobrança',value:brl(invoice.target.investmentCents)},{label:'Recebido',value:brl(invoice.receivedCents),color:'green'},{label:'Falta receber',value:brl(invoice.balanceCents)}]} />
  <dl className={css.facts}><div><dt>Vencimento</dt><dd>{invoice.dueDay?dateLabel(invoice.dueDay):'Não definido'}</dd></div><div><dt>O cliente vendeu</dt><dd>{brl(invoice.target.gainCents)} de {brl(invoice.target.targetCents)}</dd></div></dl>
  {invoice.state==='tracking'&&<Alert tone="info" compact>Ainda não dá para cobrar. Faltam {brl(invoice.target.remainingCents)} em vendas do cliente.</Alert>}
  <div className={css.actions}>{step==='charge'&&<Button size="sm" icon={HandCoins} onClick={()=>setAct('charge')}>Cobrar</Button>}{canReceiveInvoice(invoice)&&<Button size="sm" variant={step==='charge'?'secondary':'primary'} icon={Check} onClick={()=>setAct('receive')}>{step==='charge'?'Já recebi':'Recebi'}</Button>}{step==='edit'&&<Button size="sm" variant="secondary" icon={Pencil} onClick={()=>setAct('edit')}>Editar</Button>}</div>
  <section className={css.stack} aria-label="Histórico de recebimentos"><h3 className={css.sectionTitle}>Recebimentos</h3>{!invoice.receipts.length?<p className={css.note}>Nenhum recebimento registrado.</p>:<Timeline variant="dots" label="Registros de recebimento" items={invoice.receipts.map(r=>({id:r.id,title:<span className={css.receiptAmount} data-void={r.voidedAt?true:undefined}>{brl(r.amountCents)}</span>,badge:<Badge tone={r.voidedAt?'gray':'green'}>{r.voidedAt?'Desfeito':'Recebido'}</Badge>,description:'Registrado por '+(r.recordedBy??'Registro anterior'),date:dateLabel(r.receivedDay),dateTime:r.receivedDay,extra:<div className={css.receiptExtra}>{r.reference&&<p className={css.note}>{r.reference}</p>}{r.voidedAt?<p className={css.note}>Desfeito por {r.voidedBy}: {r.voidReason}</p>:manages&&<Button size="sm" variant="ghost" icon={Undo2} onClick={()=>setVoiding(r)}>Desfazer recebimento</Button>}</div>}))} />}</section>
  {act&&<StepDialog step={act} invoice={invoice} close={()=>setAct(null)} done={done} />}{voiding&&<VoidReceiptDialog invoice={invoice} receipt={voiding} close={()=>setVoiding(null)} done={done} />}
 </>;}}</Reading></div>;
}
export function ClientInvoiceHistory({company,role,changed,blocking,initialId=null,initialMonth=currentMonth()}){
 const [selected,setSelected]=useState(initialId),[month,setMonth]=useState(initialMonth),[revision,setRevision]=useState(0);
 const moveMonth=value=>{setMonth(value);setSelected(null);};
 const refresh=()=>{setRevision(x=>x+1);changed();};
 return <div className={css.stack}><InvoiceMonthNav month={month} onChange={moveMonth} /><div hidden={Boolean(selected)}><InvoiceList month={month} company={company} role={role} revision={revision} select={v=>setSelected(v.target.id)} changed={refresh} blocking={blocking} /></div>{selected&&<InvoiceDetail id={selected} role={role} back={()=>setSelected(null)} changed={refresh} blocking={blocking} />}</div>;
}
/** The charges of one month, with the search and the cut by state. */
function InvoiceList({company,role,month,revision=0,select,changed,blocking}){
 const [q,setQ]=useState(''),[state,setState]=useState(''),[paging,setPaging]=useState({month,page:1}),[creating,setCreating]=useState(false),[act,setAct]=useState(null);
 const page=paging.month===month?paging.page:1,setPage=value=>setPaging({month,page:typeof value==='function'?value(page):value});
 useEffect(()=>setPaging({month,page:1}),[month]);
 const read=useInvoices({companyId:company?.id,month,q,state,page},revision);
 useEffect(()=>{blocking(Boolean(creating||act));return()=>blocking(false);},[creating,act,blocking]);
 const done=()=>{setCreating(false);setAct(null);read.retry();changed();};
 const create=can(role,'manage')&&company?<Button size="sm" variant="secondary" icon={Plus} onClick={()=>setCreating(true)}>Nova cobrança</Button>:null;
 return <div className={css.stack} data-fill="">
  {!company&&read.data&&<InvoiceSummary summary={read.data.summary} items={read.data.items} total={read.data.total} />}
  <div className={css.invoiceBar}>
   {!company&&<SearchField label="Buscar cliente" placeholder="Buscar cliente" value={q} onValueChange={v=>{setQ(v);setPage(1);}} />}
   <Select label="Situação da cobrança" value={state} options={[{value:'',label:'Todas as situações'},...Object.entries(invoiceStates).map(([value,s])=>({value,label:s.label}))]} onChange={v=>{setState(v);setPage(1);}} />
   {create&&<div className={css.monthActions}>{create}</div>}</div>
  <Reading read={read}>{data=>{const pages=data.total>data.items.length&&<nav className={css.invoicePagination} aria-label="Páginas das cobranças"><p className={css.note}>{data.total} cobranças · página {page}</p><div className={css.actions}><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Página anterior</Button><Button size="sm" variant="secondary" disabled={page*100>=data.total} onClick={()=>setPage(x=>x+1)}>Próxima página</Button></div></nav>;return <>
   {company&&<InvoiceSummary summary={data.summary} items={data.items} total={data.total} compact />}
   <InvoiceTable data={data} company={company} month={month} manages={can(role,'manage')} select={select} act={(step,invoice)=>setAct({step,invoice})} foot={!company&&pages} />
   {company&&pages}
  </>;}}</Reading>
  {creating&&<TargetForm company={company} scoped={Boolean(company)} defaultMonth={month} close={()=>setCreating(false)} done={done} />}
  {act&&<StepDialog {...act} close={()=>setAct(null)} done={done} />}
 </div>;
}
/** The dialog of the one thing a charge asks for: charging it, marking the money as received, or adjusting one that still waits for the goal. */
function StepDialog({step,invoice,close,done}){
 if(step==='charge')return <ChargeForm item={invoice.target} close={close} done={done} />;
 if(step==='edit')return <TargetForm item={invoice.target} close={close} done={done} />;
 return <InvoiceReceiptDialog id={invoice.target.id} close={close} done={done} />;
}
const views=[{value:'fazer',label:'Para fazer'},{value:'meta',label:'Esperando a meta'},{value:'mes',label:'Por mês'}];
/** The charges of every month in one state, whole up to a hundred. */
const useCharges=(state,asked,revision)=>useInvoices({...asked,state,page:1},revision);
/**
 * What there is to charge and to receive, of every month, in one list: nothing late hides in another month. `goal` shows the ones that cannot be charged yet,
 * with how much the client still has to sell.
 */
function Charges({goal,role,company,revision,select,changed,blocking}){
 const [act,setAct]=useState(null),asked={companyId:company||undefined},ready=useCharges('ready',asked,revision),open=useCharges('open',asked,revision),partial=useCharges('partial',asked,revision),tracking=useCharges('tracking',asked,revision);
 const parts=goal?[tracking]:[ready,open,partial],failed=parts.find(r=>r.error&&!r.data),all=parts.every(r=>r.data);
 useEffect(()=>{blocking(Boolean(act));return()=>blocking(false);},[act,blocking]);
 const done=()=>{setAct(null);changed();},items=all?goal?tracking.data.items:chargesToDo(parts.map(r=>r.data.items),today()):[],total=all?parts.reduce((n,r)=>n+r.data.total,0):0;
 return <div className={css.stack} data-fill="">
  {ready.data&&open.data&&partial.data&&<ToDoSummary ready={ready.data} owed={[...open.data.items,...partial.data.items]} waiting={tracking.data?.total} />}
  <Reading read={{data:all?items:null,error:failed?.error??null,retry:()=>parts.forEach(r=>r.retry())}}>{()=><>
   <InvoiceTable data={{items}} month={null} goal={goal} manages={can(role,'manage')} select={select} act={(step,invoice)=>setAct({step,invoice})}
    empty={<EmptyState size="compact" icon={Check} title={goal?'Nenhuma cobrança esperando a meta':'Nada para cobrar nem para receber'} />}
    foot={total>items.length&&<p>Mostrando {items.length} de {total}. Veja o restante em “Por mês”.</p>} /></>}</Reading>
  {act&&<StepDialog {...act} close={()=>setAct(null)} done={done} />}
 </div>;
}
/** The charges of the clients in one page: what to do now, what still waits for the goal, and each month. The old address of the goals leads here (lib/central-menu.mjs). */
export function ClientInvoices({session,route=''}){
 const role=session.staff.role,params=new URLSearchParams(route.split('?')[1]??''),[view,setView]=useState(()=>views.some(v=>v.value===params.get('ver'))?params.get('ver'):'fazer'),[company,setCompany]=useState(params.get('empresa')??'');
 const [month,setMonth]=useState(currentMonth),[creating,setCreating]=useState(false),[selected,setSelected]=useState(null),[blocked,setBlocked]=useState(false),[revision,setRevision]=useState(0),only=useStaffRead(company?'companies/'+company:null);
 if(!internalAreaAllowed(role,'faturas'))return <NoPermission what="Cobranças dos clientes" />;
 const changed=()=>setRevision(x=>x+1),select=v=>setSelected({company:{id:v.target.companyId,name:v.target.companyName},id:v.history?null:v.target.id,month:v.referenceMonth}),name=only.data?.company.name??'Um cliente';
 return <CentralPage title="Cobranças" tabs={<Segmented label="O que mostrar" value={view} onChange={setView} options={views} />} actions={can(role,'manage')&&<Button size="sm" variant="primary" icon={Plus} onClick={()=>setCreating(true)}>Nova cobrança</Button>}>
  {company&&view!=='mes'&&<div className={css.monthActions}><Button size="sm" variant="secondary" icon={X} aria-label={'Tirar o filtro de '+name} onClick={()=>setCompany('')}>{name}</Button></div>}
  {view==='mes'?<><InvoiceMonthNav month={month} onChange={setMonth} /><InvoiceList role={role} month={month} revision={revision} select={select} changed={changed} blocking={setBlocked} /></>
   :<Charges goal={view==='meta'} role={role} company={company} revision={revision} select={select} changed={changed} blocking={setBlocked} />}
  {creating&&<TargetForm company={only.data?.company} defaultMonth={month} close={()=>setCreating(false)} done={()=>{setCreating(false);changed();}} />}
  {selected&&<Drawer open size="lg" title={'Cobranças de '+selected.company.name} description="Histórico mês a mês" dismissible={!blocked} onClose={()=>{if(!blocked)setSelected(null);}}><ClientInvoiceHistory company={selected.company} role={role} initialId={selected.id} initialMonth={selected.month} changed={changed} blocking={setBlocked} /></Drawer>}
 </CentralPage>;
}
