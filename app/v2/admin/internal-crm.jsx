"use client";
import {useEffect,useState} from 'react';
import {Alert,Badge,BarChart,Button,Checkbox,ChartCard,ChartFigures,ChartState,DataTable,Input,Select,Tabs} from '@content-ventures/design-system/v3';
import {CalendarDays,ChartColumn,Columns3,List,Plus,RefreshCw} from 'lucide-react';
import {DetailPage} from '../../../src/ui/os/detail';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {can} from '../../../lib/staff-rules.mjs';
import {brl,crmStages} from '../../../lib/internal-console-rules.mjs';
import {crmQuery,dateLabel,dueState,nextWork,taskKinds,taskPayload} from '../../../lib/crm-work-rules.mjs';
import {Reading} from './parts';
import {DemoScripts} from './crm-demos';
import {CommercialGoals} from './crm-goals';
import {SignupLinks} from './crm-signup';
import {WorkItemForm} from './crm-work-items';
import {DealDialog} from './internal-crm-dialog';
import {CrmPipeline} from './crm-pipeline';
import {CrmSummary} from './crm-summary';
import css from './crm.module.css';
export {CrmSummary} from './crm-summary';

function Agenda({q,responsible,writable,open,team,staffId}){
 const [editing,edit]=useState(null);
 const [status,setStatus]=useState('open'),[page,setPage]=useState(1),action=useStaffAction();
 const params=new URLSearchParams({q,status,page:String(page)});if(responsible==='none')params.set('unassigned','true');else if(responsible)params.set('responsibleId',responsible);
 const read=useStaffRead('crm/agenda?'+params);useEffect(()=>setPage(1),[q,responsible,status]);
 return <section className={css.section}><div className={css.sectionHead}><div><h2>Agenda da equipe</h2><p className={css.muted}>Tarefas com e sem negociação, em ordem de prazo. Horário de Brasília.</p></div>
  {writable&&<Button size="sm" icon={Plus} onClick={()=>edit('new')}>Tarefa sem negociação</Button>}
  {editing&&<WorkItemForm category="tasks" item={editing==='new'?null:editing} dealId={null} team={team} staffId={staffId} close={()=>edit(null)} done={saved=>{edit(null);setPage(1);setStatus(saved.status);read.retry();}} />}<Select label="Situação das tarefas" value={status} options={[{value:'open',label:'Pendentes'},{value:'done',label:'Concluídas'},{value:'canceled',label:'Canceladas'}]} onChange={setStatus} /></div>
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
  <Reading read={read}>{data=><><DataTable label="Agenda da equipe" rows={data.items} rowKey={t=>t.id} empty={<p className={css.empty}>Nenhuma tarefa neste recorte.</p>} columns={[
   {key:'task',header:'Tarefa / negociação',render:t=><span className={css.cell}><b>{t.title}</b>{t.dealId?<Button size="sm" variant="ghost" onClick={()=>open(t.dealId)}>{t.dealTitle}</Button>:<><small>Sem negociação</small>{writable&&<Button size="sm" variant="ghost" onClick={()=>edit(t)}>Editar tarefa</Button>}</>}</span>},
   {key:'due',header:'Prazo',render:t=><span className={css.cell}><Badge tone={status==='done'?'green':dueState(t.dueDay,t.dueTime)==='overdue'?'red':'gray'}>{dateLabel(t.dueDay)}{t.dueTime?' · '+t.dueTime:''}</Badge><small>{taskKinds.find(k=>k.value===t.kind)?.label}</small></span>},
   {key:'priority',header:'Prioridade',render:t=><Badge tone={t.priority==='high'?'amber':'gray'}>{t.priority==='high'?'Alta':'Normal'}</Badge>},
   {key:'person',header:'Responsável',render:t=>t.responsibleName??'Sem responsável'},
   ...(writable?[{key:'action',header:'',render:t=><Button size="sm" variant="secondary" loading={action.pending} onClick={()=>action.run((t.dealId?'crm/'+t.dealId+'/tasks/':'crm/tasks/')+t.id,'PUT',{...taskPayload(t),...(!t.dealId?{priority:t.priority}:{}),status:t.status==='open'?'done':'open'},read.retry)}>{t.status==='open'?'Concluir':'Reabrir'}</Button>}]:[])
  ]} /><Paging total={data.total} page={page} setPage={setPage} /></>}</Reading>
 </section>;
}
function Paging({total,page,setPage}){return <div className={css.pageEnd}><p className={css.muted}>{total} registros · página {page} de {Math.max(1,Math.ceil(total/100))}</p><div className={css.actions}><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button size="sm" variant="secondary" disabled={page*100>=total} onClick={()=>setPage(page+1)}>Próxima</Button></div></div>;}
function LeadList({data,open}){return <DataTable label="Negociações da equipe" rows={data.items} rowKey={d=>d.id} onRowClick={d=>open(d.id)} empty={<p className={css.empty}>Nenhuma negociação neste recorte.</p>} columns={[
 {key:'title',header:'Negociação',render:d=><span className={css.cell}><b>{d.title}</b><small>{d.contact||d.source||'Contato não informado'}</small></span>},
 {key:'stage',header:'Etapa',render:d=><Badge tone={d.stage==='won'?'green':d.stage==='lost'?'red':'gray'}>{crmStages.find(s=>s.value===d.stage)?.label}</Badge>},
 {key:'amount',header:'Valor proposto',numeric:true,render:d=>brl(d.amountCents)},
 {key:'responsible',header:'Responsável',render:d=>d.responsibleName??'Sem responsável'},
 {key:'next',header:'Próxima ação',render:d=>{const n=nextWork(d);return <span className={css.cell}>{n?<><b>{n.label}</b><small>{dateLabel(n.day)}{n.time?' · '+n.time:''}</small></>:<Badge tone="amber">Sem próximo passo</Badge>}</span>;}},
 {key:'priority',header:'Prioridade',render:d=><Badge tone={d.priority==='high'?'amber':'gray'}>{d.priority==='high'?'Alta':'Normal'}</Badge>}
 ]} />;}
function Performance({data}){
 const p=data.performance;
 return <div className={css.workspace}><CrmSummary data={data} />{p&&<div className={css.reportGrid}><ChartCard title="Carteira por responsável" description="Negociações abertas e contratadas no recorte atual"><BarChart label="Negociações por responsável" height={300} orientation="horizontal" values="all" data={p.team.map(t=>({key:t.id??'none',label:t.name,values:{open:t.open,won:t.won}}))} series={[{key:'open',label:'Abertas',color:'amber'},{key:'won',label:'Contratadas',color:'green'}]} /></ChartCard><ChartCard title="Origem das negociações" description="Distribuição da carteira compartilhada"><BarChart label="Negociações por origem" height={300} orientation="horizontal" data={p.sources.map((s,i)=>({key:String(i),label:s.name,values:{deals:s.count}}))} series={[{key:'deals',label:'Negociações',color:'green'}]} /></ChartCard></div>}<p className={css.muted}>Valores do CRM são propostas e negociações. Recebimentos e despesas ficam no Financeiro do dono.</p></div>;
}
export function InternalCrm({session}){
 const [view,setView]=useState('board'),[f,setF]=useState({q:'',responsible:'',stage:'',priority:'',focus:'',archived:false,page:1}),[selected,setSelected]=useState(null);
 const read=useStaffRead(view==='demos'?null:crmQuery(f)),writable=can(session.staff.role,'operate'),set=(k,v)=>setF(x=>({...x,[k]:v,page:1}));
 const team=read.data?.team??[];
 return <DetailPage icon={ChartColumn} title="CRM comercial" description="Uma carteira compartilhada. Cada negociação com responsável, próximo passo e histórico."
  actions={view==='demos'?null:<><Button variant="secondary" icon={RefreshCw} onClick={read.retry}>Atualizar</Button>{writable&&<Button icon={Plus} onClick={()=>setSelected('new')}>Novo lead</Button>}</>}
  tabs={<Tabs label="Visões do CRM" value={view} onChange={setView} items={[{value:'board',label:'Pipeline',icon:Columns3},{value:'list',label:'Lista',icon:List},{value:'agenda',label:'Agenda',icon:CalendarDays},{value:'performance',label:'Resultados',icon:ChartColumn},{value:'goals',label:'Metas'},{value:'demos',label:'Demonstrações'}]} />}>
  {selected&&<DealDialog key={selected} id={selected} team={team} staffId={session.staff.id} writable={writable} close={()=>setSelected(null)} done={()=>{setSelected(null);read.retry();}} onChanged={read.retry} />}
  {view==='demos'?<DemoScripts />:view==='goals'?<CommercialGoals owner={session.staff.role==='owner'} />:<div className={css.workspace}>
   {writable&&<SignupLinks signupRef={read.data?.signupRef} />}
   <div className={css.filters}><label>Buscar no CRM<Input type="search" value={f.q} onChange={e=>set('q',e.target.value)} maxLength={120} placeholder="Empresa, contato, origem ou etiqueta" /></label><label>Responsável<Select label="Responsável" value={f.responsible} onChange={v=>set('responsible',v)} options={[{value:'',label:'Toda a equipe'},{value:'none',label:'Sem responsável'},...team.map(p=>({value:p.id,label:p.name}))]} /></label>{view!=='agenda'&&<><label>Etapa<Select label="Etapa" value={f.stage} onChange={v=>set('stage',v)} options={[{value:'',label:'Todas as etapas'},...crmStages]} /></label><label>Prioridade<Select label="Prioridade no quadro" value={f.priority} onChange={v=>set('priority',v)} options={[{value:'',label:'Todas'},{value:'high',label:'Alta prioridade'},{value:'normal',label:'Normal'}]} /></label></>}</div>
   {view==='agenda'?<Agenda team={team} staffId={session.staff.id} q={f.q} responsible={f.responsible} writable={writable} open={setSelected} />:<>
    <div className={css.focusRow}>{[{value:'',label:'Todas'},{value:'overdue',label:'Atrasadas'},{value:'today',label:'Para hoje'},{value:'missing',label:'Sem próximo passo'}].map(item=><Button key={item.value} size="sm" variant={f.focus===item.value?'primary':'secondary'} onClick={()=>set('focus',item.value)}>{item.label}</Button>)}<Checkbox label="Ver negociações arquivadas" checked={f.archived} onChange={e=>set('archived',e.target.checked)} /></div>
    <Reading read={read}>{data=><>
     <ChartFigures items={[{label:'Negociações no recorte',value:data.total},{label:'Valor aberto informado',value:brl(data.openAmountCents),color:'green'},{label:'Ações até hoje',value:data.due,color:data.due?'amber':'gray'},{label:'Sem próximo passo',value:data.missing??0,color:data.missing?'amber':'gray'}]} />
     {view==='performance'?<Performance data={data} />:view==='list'?<LeadList data={data} open={setSelected} />:<CrmPipeline data={data} stage={f.stage} writable={writable} open={setSelected} changed={read.retry} />}
     {view!=='performance'&&<Paging total={data.total} page={f.page} setPage={page=>setF(x=>({...x,page}))} />}
    </>}</Reading>
   </>}
  </div>}
 </DetailPage>;
}
