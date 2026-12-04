"use client";
import {useEffect,useState} from 'react';
import {Alert,Badge,Button,ChartCard,ChartFigures,Tabs} from '@content-ventures/design-system/v3';
import {Plus} from 'lucide-react';
import {useStaffRead} from '../../../lib/staff-client';
import {brl} from '../../../lib/internal-console-rules.mjs';
import {dateLabel} from '../../../lib/crm-work-rules.mjs';
import {pct,targetVisual} from '../../../lib/client-result-visuals.mjs';
import {Reading} from './parts';
import {ClientTargetProgress} from './client-result-metrics';
import {TargetForm,ChargeForm} from './client-targets';
import css from './client-result-panel.module.css';

export function ClientTargetPanel({company,initialKind,changed,blocking}){
 const [kind,setKind]=useState(initialKind),[page,setPage]=useState(1),[editing,setEditing]=useState(null),[charging,setCharging]=useState(null);
 const read=useStaffRead('finance/targets?companyId='+company.id+'&page='+page);
 useEffect(()=>{blocking(Boolean(editing||charging));return()=>blocking(false);},[editing,charging,blocking]);
 const done=()=>{setEditing(null);setCharging(null);read.retry();changed();};
 return <div className={css.stack}>
  <Tabs label="Tipo de meta" value={kind} onChange={setKind} items={[{value:'adhesion',label:'Adesão'},{value:'monthly',label:'Mensalidade'}]} />
  <div className={css.heading}><p className={css.note}>Cobrança liberada após ganhos confirmados de 3× o investimento contratado.</p><Button size="sm" icon={Plus} onClick={()=>setEditing('new')}>Nova meta</Button></div>
  <Reading read={read}>{data=><>
   {data.items.filter(t=>t.kind===kind).map(t=>{
    const v=targetVisual(t);
    return <ChartCard key={t.id} title={t.label} description={dateLabel(t.fromDay)+' → '+(t.toDay?dateLabel(t.toDay):'em acompanhamento')}>
     <div className={css.stack}>
      <div className={css.goalSummary}><ClientTargetProgress target={t} label={'Meta de '+(kind==='adhesion'?'adesão':'mensalidade')} /><Badge tone={v.tone}>{t.status==='tracking'&&!t.eligible?'Acompanhando meta':v.caption}</Badge></div>
      <ChartFigures items={[{label:'Investimento',value:brl(t.investmentCents)},{label:'Meta · 3×',value:brl(t.targetCents)},{label:'Ganhos confirmados',value:brl(t.gainCents),color:'green'}]} />
      <dl className={css.facts}><div><dt>Falta para a meta</dt><dd>{brl(t.remainingCents)} · {pct(Math.max(0,100-Number(t.progressPercent)))}</dd></div><div><dt>Vendas no período</dt><dd>{t.sales}{t.withoutAmount?' · '+t.withoutAmount+' sem valor':''}</dd></div>{t.reference&&<div><dt>Referência</dt><dd>{t.reference}</dd></div>}</dl>
      <div className={css.actions}>{t.status==='tracking'&&<Button size="sm" variant="secondary" onClick={()=>setEditing(t)}>Editar meta</Button>}{(t.status==='expected'||t.status==='tracking'&&t.eligible)&&<Button size="sm" onClick={()=>setCharging(t)}>{t.status==='expected'?'Confirmar recebimento':'Registrar cobrança'}</Button>}</div>
     </div>
    </ChartCard>;
   })}
   {!data.items.some(t=>t.kind===kind)&&<Alert tone="info">Nenhuma meta de {kind==='adhesion'?'adesão':'mensalidade'} nesta página. Cadastre o investimento e o período para acompanhar o retorno.</Alert>}
   {data.total>100&&<nav className={css.actions} aria-label="Páginas das metas"><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Anterior</Button><span>Página {page}</span><Button size="sm" variant="secondary" disabled={page*100>=data.total} onClick={()=>setPage(x=>x+1)}>Próxima</Button></nav>}
  </>}</Reading>
  <p className={css.note}>Somente vendas confirmadas contam. A cobrança registra o investimento como receita prevista; o recebimento exige confirmação.</p>
  {editing&&<TargetForm scoped company={company} defaultKind={kind} item={editing==='new'?null:editing} close={()=>setEditing(null)} done={done} />}
  {charging&&<ChargeForm item={charging} close={()=>setCharging(null)} done={done} />}
 </div>;
}
