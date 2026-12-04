"use client";
import {useState} from 'react';
import {Alert,BarChart,Button,Checkbox,ChartCard,ChartFigures,ChartState,Input,KanbanBoard,KanbanColumn,LeadCard,Select,StageIcon} from '@content-ventures/design-system/v3';
import {ChartColumn,Plus,RefreshCw} from 'lucide-react';
import {DetailPage} from '../../../src/ui/os/detail';
import {useStaffRead} from '../../../lib/staff-client';
import {can} from '../../../lib/staff-rules.mjs';
import {brl,crmStages,today} from '../../../lib/internal-console-rules.mjs';
import {Reading} from './parts';
import {DealDialog} from './internal-crm-dialog';
import css from './console.module.css';

export function CrmSummary({data}) {
 const counts=data.stages,open=Object.entries(counts).filter(([key])=>!['won','lost'].includes(key)).reduce((n,[,value])=>n+value,0);
 return <ChartCard titleAs="h2" title="Funil comercial" description="Carteira compartilhada da Sales Analyzer" figures={<ChartFigures items={[{label:'Negociações abertas',value:open,color:'green'},{label:'Contratadas',value:counts.won??0},{label:'Ações até hoje',value:data.due,color:data.due?'amber':'gray'},{label:'Valor aberto informado',value:brl(data.openAmountCents)}]} />}>
  {Object.values(counts).reduce((n,x)=>n+x,0)===0?<ChartState kind="empty" title="O pipeline começa com o primeiro lead" />:<BarChart label="Negociações por etapa" orientation="horizontal" height={260} values="all" data={crmStages.map(s=>({key:s.value,label:s.label,values:{deals:counts[s.value]??0}}))} series={[{key:'deals',label:'Negociações',color:'green'}]} />}
 </ChartCard>;
}
export function InternalCrm({session}) {
 const [q,setQ]=useState(''),[archived,setArchived]=useState(false),[responsible,setResponsible]=useState(''),[stage,setStage]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState(null);
 const params=new URLSearchParams({q,page:String(page)});if(archived)params.set('archived','true');if(responsible)params.set('responsibleId',responsible);if(stage)params.set('stage',stage);
 const read=useStaffRead('crm?'+params),writable=can(session.staff.role,'operate');
 const filter=fn=>value=>{fn(value);setPage(1);};
 return <DetailPage icon={ChartColumn} title="CRM comercial" description="Todos trabalham na mesma carteira de leads e negociações da Sales Analyzer."
  actions={<><Button variant="secondary" icon={RefreshCw} onClick={read.retry}>Atualizar</Button>{writable&&<Button icon={Plus} onClick={()=>setSelected('new')}>Novo lead</Button>}</>}>
  {selected&&<DealDialog id={selected} team={read.data?.team??[]} staffId={session.staff.id} writable={writable} close={()=>setSelected(null)} done={()=>{setSelected(null);read.retry();}} onChanged={read.retry} />}
  <div className={css.dashboard}><div className={css.toolbar}>
   <label>Buscar no CRM<Input type="search" value={q} onChange={e=>filter(setQ)(e.target.value)} maxLength={120} placeholder="Empresa, pessoa, e-mail ou telefone" /></label>
   <label>Responsável<Select label="Responsável" value={responsible} onChange={filter(setResponsible)} options={[{value:'',label:'Toda a equipe'},...(read.data?.team??[]).map(p=>({value:p.id,label:p.name}))]} /></label>
   <label>Etapa<Select label="Etapa" value={stage} onChange={filter(setStage)} options={[{value:'',label:'Todas as etapas'},...crmStages]} /></label>
  </div><Checkbox label="Ver negociações arquivadas" checked={archived} onChange={e=>{setArchived(e.target.checked);setPage(1);}} /><Reading read={read}>{data=><>
   {read.error&&<Alert tone="danger" compact>{read.error.message}</Alert>}
   <ChartFigures items={[{label:'Negociações',value:data.total},{label:'Contratadas',value:data.stages.won??0},{label:'Ações até hoje',value:data.due,color:data.due?'amber':'gray'},{label:'Valor aberto informado',value:brl(data.openAmountCents)}]} />
   <p className={css.note}>Conta criada e análise feita são marcos automáticos da empresa vinculada. Abra um cartão para registrar atividades, mudar a etapa ou concluir a próxima ação.</p>
   <div className={css.board}><KanbanBoard label="Pipeline compartilhado da equipe" fill>{crmStages.filter(s=>!stage||stage===s.value).map(s=>{
    const items=data.items.filter(d=>d.stage===s.value);
    return <KanbanColumn key={s.value} title={s.label} icon={<StageIcon kind={s.value==='won'?'done':s.value==='lost'?'lost':s.value==='new'?'todo':'progress'} />} count={data.stages[s.value]??0} countNoun={{singular:'negociação',plural:'negociações'}} width={290} empty={<p className={css.note}>Nenhuma negociação nesta página.</p>}>
     {items.map(d=><LeadCard key={d.id} company={d.title} code={d.id.slice(0,6)} owner={d.responsibleName??'Sem responsável'} value={d.amountCents===null?null:Number(d.amountCents)/100}
      origin={d.companyName??'Lead'} nextAction={d.nextAction?{label:d.nextAction+(d.dueDay?' · '+d.dueDay.split('-').reverse().join('/'):''),due:d.dueDay&&d.dueDay<today()?'overdue':d.dueDay===today()?'today':'later'}:null}
      onOpen={()=>setSelected(d.id)} />)}
    </KanbanColumn>;
   })}</KanbanBoard></div>
   <div className={css.actions}><span className={css.note}>{data.total} negociações · página {page} de {Math.max(1,Math.ceil(data.total/100))}</span><Button variant="secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button variant="secondary" disabled={page*100>=data.total} onClick={()=>setPage(page+1)}>Próxima</Button></div>
  </>}</Reading></div>
 </DetailPage>;
}
