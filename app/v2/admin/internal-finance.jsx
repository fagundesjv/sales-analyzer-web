"use client";
import {useState} from 'react';
import {Alert,BarChart,Button,DataTable,Tabs} from '@content-ventures/design-system/v3';
import {ArrowDownLeft,ArrowUpRight,ChartPie,CircleDollarSign,FileDown,Gauge,LayoutDashboard,Plus,ReceiptText,RefreshCw,Repeat,Server,Settings2,Wallet} from 'lucide-react';
import {CentralPage} from './central-page';
import {InvoiceMonthNav} from './client-invoice-month-nav';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,currencyText,currentMonth,monthLabel,shiftMonth} from '../../../lib/internal-console-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {Dot,Ring,Room,Segments,Tile,tiles} from './central-charts';
import {EmptyState} from '../../../src/ui/os/empty-state';
import {Reading,TextAction} from './parts';
import {Sheet} from './central-parts';
import {FinanceExport} from './finance-export';
import {FinanceSync} from './finance-sync';
import {CostCopy} from './finance-copy';
import {FinanceDialog} from './internal-finance-dialog';
import css from './console.module.css';

/** A service keeps its colour in the ring and in the sheet. */
const hues=['violet','blue','teal','orange','pink','green','sky','amber'];
const hueOf=(services,id)=>hues[services.findIndex(s=>s.id===id)%hues.length];
/** The month in drawings: what came in against what went out, where the money goes, how much of the budget is gone and the dollar of the month. */
export function FinanceCharts({data,refresh}){
 const selected=data.months.at(-1),t=selected.totals,months=data.months,known=selected.services.filter(s=>s.record&&s.brlCents>0).sort((a,b)=>b.brlCents-a.brlCents),budget=selected.settings.budgetCents;
 const left=t.revenueCents===null||t.paidExpensesCents===null?null:t.revenueCents-t.paidExpensesCents,spent=t.costsCents??0;
 return <div className={css.drawn} data-fill="">
  {t.missingFx&&<Alert tone="warning" compact>Há valores em dólar sem câmbio deste mês.</Alert>}
  <div className={tiles} data-columns="2" data-grow="" style={{flexGrow:3}}>
   <Tile wide icon={Wallet} hue="green" label="Caixa do mês" value={left===null?'—':reais(left)} unit={'entrou '+(t.revenueCents===null?'—':reais(t.revenueCents))+', saiu '+(t.paidExpensesCents===null?'—':reais(t.paidExpensesCents))}>
    {months.some(m=>m.entries.length)?<Room min={210} rest={34}>{height=><BarChart label="Recebimentos e pagamentos registrados por mês" height={height} values="none" format={n=>brl(n*100)} data={months.map(m=>({key:m.month,label:monthLabel(m.month).split(' de ')[0],title:monthLabel(m.month),values:{revenue:m.totals.revenueCents===null?null:m.totals.revenueCents/100,expense:m.totals.paidExpensesCents===null?null:m.totals.paidExpensesCents/100}}))} series={[{key:'revenue',label:'Recebido',color:'green'},{key:'expense',label:'Pago',color:'orange'}]} />}</Room>:<p className={css.note}>Nenhum lançamento registrado.</p>}</Tile>
   <Tile icon={ChartPie} hue="violet" label="Custos por serviço" value={t.costsCents===null?'—':reais(t.costsCents)} note={t.missingServices?(t.missingServices===1?'1 serviço sem valor':t.missingServices+' serviços sem valor'):undefined}>
    {known.length?<Ring label="Custos por serviço" total={known.length} unit={known.length===1?'serviço':'serviços'} size={120} parts={known.slice(0,7).map(s=>({id:s.id,label:s.name,n:s.brlCents,text:reais(s.brlCents),hue:hueOf(selected.services,s.id)}))} />:<p className={css.note}>Nenhum custo informado.</p>}</Tile>
  </div>
  <div className={tiles} data-columns="2" data-grow="">
   <Tile wide icon={Gauge} hue={budget&&spent>budget?'red':'blue'} alarm={Boolean(budget&&spent>budget)} label="Orçamento" value={budget?Math.round(100*spent/budget)+'%':'—'} unit={budget?'de '+reais(budget):'Sem orçamento definido'}>
    <Segments label="Orçamento do mês" parts={[{id:'actual',label:'confirmado',n:t.actualCents??0,text:reais(t.actualCents??0),hue:'blue'},{id:'estimate',label:'estimado',n:t.estimatedCents??0,text:reais(t.estimatedCents??0),hue:'amber'},...(budget>spent?[{id:'left',label:'livre',n:budget-spent,text:reais(budget-spent),hue:'gray',off:true}]:[])]} /></Tile>
   <FxQuote key={selected.month} current={selected} refresh={refresh} />
  </div>
 </div>;
}
function FxQuote({current,refresh}){
 const action=useStaffAction(),{month,settings:s}=current,format=value=>value.toLocaleString('pt-BR',{minimumFractionDigits:4,maximumFractionDigits:8});
 return <Tile icon={CircleDollarSign} hue="teal" label="Dólar" value={s.usdBrl?format(s.usdBrl):'—'} unit={s.usdBrl?(s.fxSource==='manual'?'manual':'PTAX'):'sem cotação'}>
  <div className={css.form}>
   {s.ptax&&<p role="status" className={css.note}>{s.ptax.kind==='monthly_average'?'Média mensal':'Última disponível'} · {s.ptax.date.split('-').reverse().join('/')} · {format(s.ptax.rate)}</p>}
   {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
   <div><Button variant="secondary" size="sm" loading={action.pending} disabled={action.pending||month>currentMonth()} onClick={()=>action.run('finance/ptax','POST',{month},refresh)}>Consultar PTAX</Button></div>
  </div></Tile>;
}
/** The sheet of the services: what each one cost in the month, with its weight. */
function Services({current,edit}){
 const most=Math.max(1,...current.services.map(s=>s.brlCents??0));
 return <Sheet empty={!current.services.length&&<EmptyState size="compact" icon={Server} title="Nenhum serviço cadastrado." />}><DataTable variant="plain" label="Despesas por serviço" rows={current.services} rowKey={s=>s.id} columns={[
  {key:'name',header:'Serviço',render:s=><Dot hue={hueOf(current.services,s.id)} title={s.category}><b>{s.name}</b>{s.archived&&<small className={css.note}>Arquivado</small>}</Dot>},
  {key:'brl',header:'Custo',render:s=>s.record?<span className={css.weight} title={s.record.currency==='BRL'?undefined:currencyText(s.record.amount_cents,s.record.currency)}><b>{brl(s.brlCents)}</b><i aria-hidden="true"><em data-hue={hueOf(current.services,s.id)} style={{width:Math.max(2,100*(s.brlCents??0)/most)+'%'}} /></i></span>:<span className={css.note}>—</span>},
  {key:'basis',header:'Base',render:s=>!s.record?<Dot hue="gray">Sem valor</Dot>:<Dot hue={s.record.basis==='estimate'?'amber':'green'} title={s.carriedFrom?'desde '+monthLabel(s.carriedFrom):undefined}>{s.record.basis==='estimate'?'Estimado':'Confirmado'}{s.record.recurring&&<Repeat size={13} role="img" aria-label="recorrente" />}</Dot>},
  {key:'action',header:'',align:'end',render:s=><span className={css.actions}><TextAction onClick={()=>edit({kind:'cost',record:s})}>Informar custo</TextAction><TextAction aria-label={'Editar serviço '+s.name} onClick={()=>edit({kind:'service',record:s})}>Editar</TextAction></span>}
 ]} /></Sheet>;
}
const entryState={expected:['Previsto','amber'],paid:['Confirmado','green'],void:['Cancelado','gray']};
function Entries({current,edit}){
 return <Sheet empty={!current.entries.length&&<EmptyState size="compact" icon={ReceiptText} title="Nenhum lançamento neste mês." />}><DataTable variant="plain" label="Lançamentos financeiros" rows={current.entries} rowKey={e=>e.id} columns={[
  {key:'description',header:'Lançamento',render:e=><span className={css.entry} data-in={e.direction==='revenue'?'':undefined}>{e.direction==='revenue'?<ArrowDownLeft size={16} role="img" aria-label="Receita" />:<ArrowUpRight size={16} role="img" aria-label="Despesa" />}<TextAction onClick={()=>edit({kind:'entry',record:e})}>{e.description}</TextAction></span>},
  {key:'day',header:'Dia',render:e=>e.day.slice(8)+'/'+e.day.slice(5,7)},
  {key:'status',header:'Situação',render:e=><Dot hue={entryState[e.status][1]}>{entryState[e.status][0]}</Dot>},
  {key:'brl',header:'Valor',numeric:true,render:e=><b className={css.sum} data-in={e.direction==='revenue'&&e.status!=='void'?'':undefined} title={e.currency==='BRL'?undefined:currencyText(e.amount_cents,e.currency)}>{e.direction==='revenue'?'+ ':'− '}{brl(e.brlCents)}</b>}
 ]} /></Sheet>;
}
export function InternalFinance(){
 const [month,setMonth]=useState(currentMonth),[tab,setTab]=useState('summary'),[editing,setEditing]=useState(null),read=useStaffRead('finance?from='+shiftMonth(month,-5)+'&to='+month);
 return <CentralPage title="Custos e caixa"
  actions={<><InvoiceMonthNav month={month} onChange={value=>setMonth(value<'2000-06'?'2000-06':value)} min="2000-06" yearLabel="Ano de referência" />
   <Button size="sm" variant="ghost" icon={RefreshCw} aria-label="Atualizar" title="Atualizar" aria-busy={read.loading} onClick={read.retry} />
   {tab==='summary'&&read.data&&<Button icon={Settings2} variant="secondary" onClick={()=>setEditing({kind:'settings'})}>Câmbio e orçamento</Button>}
   {tab==='services'?<Button icon={Plus} variant="primary" onClick={()=>setEditing({kind:'service'})}>Novo serviço</Button>:<Button icon={Plus} variant="primary" onClick={()=>setEditing({kind:'entry'})}>Novo lançamento</Button>}</>}
  tabs={<Tabs label="Partes do financeiro" value={tab} onChange={setTab} items={[{value:'summary',label:'Resumo',icon:LayoutDashboard},{value:'services',label:'Serviços',icon:Server},{value:'entries',label:'Lançamentos',icon:ReceiptText},{value:'files',label:'Importar e exportar',icon:FileDown}]} />}>
  <Reading read={read}>{data=>{
   const current=data.months.at(-1);
   return <div className={css.dashboard} data-fill="">
    {editing&&<FinanceDialog {...editing} month={month} snapshot={current} close={()=>setEditing(null)} done={()=>{setEditing(null);read.retry();}} />}
    {read.error&&<Alert tone="danger" compact>{read.error.message}</Alert>}
    {tab==='summary'&&<FinanceCharts data={data} refresh={read.retry} />}
    {tab==='services'&&<Services current={current} edit={setEditing} />}
    {tab==='entries'&&<Entries current={current} edit={setEditing} />}
    {/* Always mounted: the costs of the connectors are checked by themselves while the page is open, whatever the tab. */}
    <div className={css.dashboard} data-fill="" data-files="" hidden={tab!=='files'}>
     <FinanceExport key={'export-'+current.month} current={current} />
     <FinanceSync key={'sync-'+current.month} current={current} enabled={data.automaticConnections} refresh={read.retry} />
     <CostCopy key={current.month} current={current} refresh={read.retry} />
    </div>
   </div>;
  }}</Reading>
 </CentralPage>;
}
