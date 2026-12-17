"use client";
import {useState} from 'react';
import {Alert,BarChart,Button,ButtonLink,ChartCard,ChartFigures,ChartState,DataTable,Input,LineChart} from '@content-ventures/design-system/v3';
import {Banknote,Plus,Settings2} from 'lucide-react';
import {DetailPage} from '../../../src/ui/os/detail';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,currencyText,currentMonth,monthLabel,shiftMonth} from '../../../lib/internal-console-rules.mjs';
import {Reading,TextAction} from './parts';
import {FinanceExport} from './finance-export';
import {FinanceSync} from './finance-sync';
import {CostCopy} from './finance-copy';
import {FinanceDialog} from './internal-finance-dialog';
import css from './console.module.css';

export function FinanceCharts({data,compact=false}) {
 const selected=data.months.at(-1),t=selected.totals,hasServices=selected.services.some(s=>s.record),hasEntries=data.months.some(m=>m.entries.length);
 const series=data.months.map(m=>({key:m.month,label:monthLabel(m.month).split(' de ')[0],title:monthLabel(m.month),values:{revenue:m.totals.revenueCents===null?null:m.totals.revenueCents/100,expense:m.totals.paidExpensesCents===null?null:m.totals.paidExpensesCents/100,cost:m.totals.costsCents===null?null:m.totals.costsCents/100}}));
 return <div className={css.dashboard}>
  {t.missingFx&&<Alert tone="warning" compact>Há valores em dólar sem câmbio deste mês. Informe o câmbio para converter; os totais afetados ficam indisponíveis.</Alert>}
  <div className={css.pair}>
   <ChartCard titleAs="h2" title="Caixa registrado" description={'Recebimentos e pagamentos confirmados · '+monthLabel(selected.month)} actions={compact?<ButtonLink href="#financeiro" variant="ghost" size="sm">Abrir financeiro</ButtonLink>:undefined}
    figures={<ChartFigures items={[{label:'Recebimentos confirmados',value:brl(t.revenueCents),color:'green'},{label:'Pagamentos confirmados',value:brl(t.paidExpensesCents),color:'red'}]} />}
    footer="Somente lançamentos confirmados. Liberações de acesso e propostas não contam como recebimentos.">
    {!hasEntries?<ChartState kind="empty" title="Nenhum lançamento registrado" />:<LineChart label="Recebimentos e pagamentos registrados por mês" data={series} series={[{key:'revenue',label:'Recebimentos',color:'green'},{key:'expense',label:'Pagamentos',color:'red'}]} height={220} min={0} format={n=>brl(n*100)} />}
   </ChartCard>
   <ChartCard titleAs="h2" title="Custos por serviço" description={'Competência · '+monthLabel(selected.month)} figures={<ChartFigures items={[{label:'Confirmados',value:brl(t.actualCents)},{label:'Estimados',value:brl(t.estimatedCents),color:'amber'},{label:'Orçamento',value:brl(selected.settings.budgetCents)}]} />}
    footer={t.missingServices?`${t.missingServices} serviços sem valor. O total informado é parcial.`:'Custos por competência, separados dos lançamentos de caixa.'}>
    {!hasServices||!selected.services.some(s=>s.record&&s.brlCents!==null)?<ChartState kind="empty" title="Cadastre serviços e informe os custos" />:<BarChart label="Custos registrados por serviço em reais" orientation="horizontal" height={220} values="all" data={selected.services.filter(s=>s.record&&s.brlCents!==null).map(s=>({key:s.id,label:s.name,values:{cost:s.brlCents/100}}))} series={[{key:'cost',label:'Custo informado',color:'blue'}]} format={n=>brl(n*100)} />}
   </ChartCard>
  </div>
 </div>;
}
export function OwnerFinanceSummary(){
 const month=currentMonth(),read=useStaffRead('finance?from='+shiftMonth(month,-5)+'&to='+month);
 return <Reading read={read}>{data=><FinanceCharts data={data} compact />}</Reading>;
}
function FxQuote({current,refresh}){
 const action=useStaffAction(),{month,settings:s}=current;
 const format=value=>value.toLocaleString('pt-BR',{minimumFractionDigits:4,maximumFractionDigits:8});
 const label=s.ptax?.kind==='monthly_average'?'Média mensal':'Última disponível';
 return <div className={css.form}>
  <div className={css.toolbar}>
   <span>{s.usdBrl?'USD/BRL aplicado · '+format(s.usdBrl)+(s.fxSource==='manual'?' (manual)':' (PTAX)'):'Sem cotação para este mês'}</span>
   <Button variant="secondary" size="sm" loading={action.pending} disabled={action.pending||month>currentMonth()} onClick={()=>action.run('finance/ptax','POST',{month},refresh)}>Consultar PTAX</Button>
  </div>
  {s.ptax&&<p role="status">{label} · {s.ptax.date.split('-').reverse().join('/')} · USD/BRL {format(s.ptax.rate)}{s.fxSource==='manual'?' · A taxa manual tem prioridade.':''}</p>}
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
 </div>;
}
export function InternalFinance(){
 const [month,setMonth]=useState(currentMonth),[editing,setEditing]=useState(null),read=useStaffRead('finance?from='+shiftMonth(month,-5)+'&to='+month);
 return <DetailPage title="Financeiro" icon={Banknote} description="Despesas, orçamento e caixa da Sales Analyzer. Acesso exclusivo do dono."
  actions={<><Button variant="secondary" icon={Plus} onClick={()=>setEditing({kind:'service'})}>Adicionar serviço</Button><Button icon={Plus} onClick={()=>setEditing({kind:'entry'})}>Novo lançamento</Button></>}>
  <div className={css.dashboard}>
   <div className={css.toolbar}><label>Mês de referência<Input type="month" value={month} min="2000-06" max="2099-12" onChange={e=>{if(/^20\d\d-\d\d$/.test(e.target.value))setMonth(e.target.value);}} /></label><Button variant="secondary" icon={Settings2} disabled={!read.data} onClick={()=>setEditing({kind:'settings'})}>Câmbio e orçamento</Button><Button variant="ghost" onClick={read.retry}>Atualizar</Button></div>
   <Reading read={read}>{data=>{
    const current=data.months.at(-1);
    return <>
     {editing&&<FinanceDialog {...editing} month={month} snapshot={current} close={()=>setEditing(null)} done={()=>{setEditing(null);read.retry();}} />}
     {read.error&&<Alert tone="danger" compact>{read.error.message}</Alert>}
     <FxQuote key={'fx-'+current.month} current={current} refresh={read.retry} />
     <FinanceCharts data={data} />
     <FinanceExport key={'export-'+current.month} current={current} />
     <FinanceSync key={'sync-'+current.month} current={current} enabled={data.automaticConnections} refresh={read.retry} />
     <CostCopy key={current.month} current={current} refresh={read.retry} />
     <ChartCard titleAs="h2" title="Planilha de serviços" description="Valores manuais por mês, com recorrência e indicação de estimativa." footer="As cópias de meses fechados aparecem separadamente em Histórico da V1.">
      <DataTable label="Despesas por serviço" rows={current.services} rowKey={s=>s.id} empty="Nenhum serviço cadastrado." columns={[
       {key:'name',header:'Serviço',render:s=><span>{s.name}{s.archived?' · Arquivado':''}<br /><small>{s.category}</small></span>},
       {key:'original',header:'Valor original',numeric:true,render:s=>s.record?currencyText(s.record.amount_cents,s.record.currency):'Não informado'},
       {key:'brl',header:'Em reais',numeric:true,render:s=>brl(s.brlCents)},
       {key:'basis',header:'Base',render:s=>!s.record?'Sem valor':`${s.record.basis==='estimate'?'Estimado':'Confirmado'}${s.carriedFrom?' · desde '+monthLabel(s.carriedFrom):''}${s.record.recurring?' · recorrente':''}`},
       {key:'action',header:'Ações',render:s=><><TextAction onClick={()=>setEditing({kind:'cost',record:s})}>Informar custo</TextAction>{' · '}<TextAction onClick={()=>setEditing({kind:'service',record:s})}>Editar serviço</TextAction></>}
      ]} />
     </ChartCard>
     <ChartCard titleAs="h2" title="Lançamentos do mês" description="Receitas e despesas, previstas ou confirmadas. Cancelar preserva o histórico.">
      <DataTable label="Lançamentos financeiros" rows={current.entries} rowKey={e=>e.id} empty="Nenhum lançamento neste mês." columns={[
       {key:'day',header:'Dia',render:e=>e.day.split('-').reverse().join('/')},
       {key:'description',header:'Descrição',render:e=><TextAction onClick={()=>setEditing({kind:'entry',record:e})}>{e.description}</TextAction>},
       {key:'direction',header:'Tipo',render:e=>e.direction==='revenue'?'Receita':'Despesa'},
       {key:'status',header:'Situação',render:e=>({expected:'Previsto',paid:'Confirmado',void:'Cancelado'})[e.status]},
       {key:'amount',header:'Valor',numeric:true,render:e=>currencyText(e.amount_cents,e.currency)},
       {key:'brl',header:'Em reais',numeric:true,render:e=>brl(e.brlCents)}
      ]} />
     </ChartCard>
    </>;
   }}</Reading>
  </div>
 </DetailPage>;
}
