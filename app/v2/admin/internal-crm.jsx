"use client";
import {useEffect,useState} from 'react';
import {Alert,Avatar,Button,DataTable,Select,Tabs} from '@content-ventures/design-system/v3';
import {CalendarDays,ChartColumn,Columns3,Flag,List,MonitorPlay,Plus,Target} from 'lucide-react';
import {CentralPage} from './central-page';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {can} from '../../../lib/staff-rules.mjs';
import {onlyMine} from '../../../lib/staff-roles.mjs';
import {brl,currentMonth} from '../../../lib/internal-console-rules.mjs';
import {crmQuery,cutDeals,dayWord,dueState,focusCounts,monthTotals,nextWork,pagedQuery,taskKinds,taskPayload} from '../../../lib/crm-work-rules.mjs';
import {Reading} from './parts';
import {DemoScripts} from './crm-demos';
import {CommercialGoals} from './crm-goals';
import {SignupLinks} from './crm-signup';
import {WorkItemForm} from './crm-work-items';
import {DealDialog} from './internal-crm-dialog';
import {CrmPipeline} from './crm-pipeline';
import {Cuts} from './crm-cuts';
import {Headline} from './crm-headline';
import {CrmSummary,Performance,stageHue,stageName} from './crm-summary';
import css from './crm.module.css';
import {Sheet} from './central-parts';

function Agenda({mine,q,responsible,writable,open,team,staffId}){
 const [editing,edit]=useState(null);
 const [status,setStatus]=useState('open'),[page,setPage]=useState(1),action=useStaffAction();
 const params=new URLSearchParams({q,status,page:String(page)});if(responsible==='none')params.set('unassigned','true');else if(responsible)params.set('responsibleId',responsible);
 const read=useStaffRead('crm/agenda?'+params);useEffect(()=>setPage(1),[q,responsible,status]);
 return <section className={css.section} data-fill=""><div className={css.sectionHead}><h2>{mine?'Minha agenda':'Agenda da equipe'}</h2><div className={css.ends}>

  {editing&&<WorkItemForm category="tasks" item={editing==='new'?null:editing} dealId={null} team={team} mine={mine} staffId={staffId} close={()=>edit(null)} done={saved=>{edit(null);setPage(1);setStatus(saved.status);read.retry();}} />}<Select label="Situação das tarefas" value={status} options={[{value:'open',label:'Pendentes'},{value:'done',label:'Concluídas'},{value:'canceled',label:'Canceladas'}]} onChange={setStatus} />{writable&&<Button size="sm" variant="secondary" icon={Plus} title="Uma tarefa sem negociação" onClick={()=>edit('new')}>Nova tarefa</Button>}</div></div>
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
  <Reading read={read}>{data=><Sheet foot={data.total>100&&<Paging total={data.total} page={page} setPage={setPage} />}><DataTable variant="plain" label="Agenda da equipe" rows={data.items} rowKey={t=>t.id} empty={<p className={css.empty}>Nenhuma tarefa neste recorte.</p>} columns={[
   {key:'task',header:'Tarefa',render:t=><span className={css.cell}><b>{t.title}{t.priority==='high'&&<Flag size={13} className={css.flag} role="img" aria-label="Alta" />}</b>{t.dealId?<button type="button" className={css.link} onClick={()=>open(t.dealId)}>{t.dealTitle}</button>:writable?<button type="button" className={css.link} aria-label={'Editar tarefa '+t.title} onClick={()=>edit(t)}>Sem negociação</button>:<small>Sem negociação</small>}</span>},
   {key:'due',header:'Prazo',render:t=><Due day={t.dueDay} time={t.dueTime} done={status!=='open'} />},
   {key:'kind',header:'Tipo',render:t=>taskKinds.find(k=>k.value===t.kind)?.label},
   {key:'person',header:'Responsável',render:t=><Person name={t.responsibleName} />},
   ...(writable?[{key:'action',header:'',render:t=><Button size="sm" variant="secondary" loading={action.pending} onClick={()=>action.run((t.dealId?'crm/'+t.dealId+'/tasks/':'crm/tasks/')+t.id,'PUT',{...taskPayload(t),...(!t.dealId?{priority:t.priority}:{}),status:t.status==='open'?'done':'open'},read.retry)}>{t.status==='open'?'Concluir':'Reabrir'}</Button>}]:[])
  ]} /></Sheet>}</Reading>
 </section>;
}
/** When something is due: red when it is late, amber today, quiet after that. */
function Due({day,time,done}){const state=done?'done':dueState(day,time);return <span className={css.due} data-due={state}><i aria-hidden="true" />{dayWord(day)}{time?' · '+time:''}</span>;}
function Person({name}){return name?<span className={css.person}><Avatar name={name} size="xs" decorative />{name}</span>:<span className={css.person} data-none="">Sem responsável</span>;}
function Paging({total,page,setPage}){return total>100&&<div className={css.pageEnd} data-paging=""><p className={css.muted}>{total} registros · página {page} de {Math.max(1,Math.ceil(total/100))}</p><div className={css.actions}><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button size="sm" variant="secondary" disabled={page*100>=total} onClick={()=>setPage(page+1)}>Próxima</Button></div></div>;}
function LeadList({data,open,foot}){return <Sheet foot={foot}><DataTable variant="plain" label="Negociações da equipe" rows={data.items} rowKey={d=>d.id} onRowClick={d=>open(d.id)} empty={<p className={css.empty}>Nenhuma negociação neste recorte.</p>} columns={[
 {key:'title',header:'Negociação',render:d=><span className={css.cell}><b>{d.title}{d.priority==='high'&&<Flag size={13} className={css.flag} role="img" aria-label="Alta prioridade" />}</b><small>{d.contact||d.source||'Sem contato'}</small></span>},
 {key:'stage',header:'Etapa',render:d=><span className={css.stage} data-hue={stageHue[d.stage]}><i aria-hidden="true" />{stageName(d.stage)}</span>},
 {key:'amount',header:'Valor',numeric:true,render:d=>brl(d.amountCents)},
 {key:'responsible',header:'Responsável',render:d=><Person name={d.responsibleName} />},
 {key:'next',header:'Próximo passo',render:d=>{const n=nextWork(d);return n?<span className={css.cell}><b>{n.label}</b><Due day={n.day} time={n.time} /></span>:['won','lost'].includes(d.stage)?<span className={css.muted}>—</span>:<span className={css.due} data-due="today"><i aria-hidden="true" />Sem próximo passo</span>;}}
 ]} /></Sheet>;}
export function InternalCrm({session}){
 const mine=onlyMine(session.staff.role),[view,show]=useState('board'),[f,setF]=useState({q:'',responsible:mine?session.staff.id:'',stage:'',focus:'',archived:false,page:1}),[selected,setSelected]=useState(null),[many,setMany]=useState(false);
 const deals=['board','list'].includes(view),cut=many&&deals?f:{...f,focus:'',stage:''};
 // Up to a hundred negotiations, the page has them all: a cut is instant and the counts are exact. With more, the API cuts.
 const read=useStaffRead(view==='demos'?null:pagedQuery(cut)),month=useStaffRead(deals?'crm/goals?month='+currentMonth():null),writable=can(session.staff.role,'operate'),set=(k,v)=>setF(x=>({...x,[k]:v,page:1})),setView=next=>{show(next);if(next!=='list'&&f.stage)set('stage','');},start=stage=>setSelected({stage}),refresh=()=>{read.retry();month.retry();};
 // Coming back to the page reads it again: what a colleague changed shows without a button.
 useEffect(()=>{const back=()=>{if(document.visibilityState==='visible'){read.retry();month.retry();}};document.addEventListener('visibilitychange',back);return()=>document.removeEventListener('visibilitychange',back);},[read.retry,month.retry]);
 useEffect(()=>{if(read.data&&!cut.focus&&!cut.stage)setMany(read.data.total>100);},[read.data]);
 const whole=read.data&&!many?read.data.items:null,rows=(month.data?.items??[]).filter(r=>f.responsible==='none'?false:!f.responsible||r.id===f.responsible),totals=month.data?monthTotals(rows):null,thisMonth=currentMonth();
 const openOnes=read.data?Object.entries(read.data.stages).reduce((n,[s,x])=>n+(['won','lost'].includes(s)?0:x),0):undefined,leads=whole&&!f.q&&!f.archived?whole.filter(d=>new Date(d.createdAt).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).startsWith(thisMonth)).length:totals?.leads;
 const team=(read.data?.team??[]).filter(p=>!mine||p.id===session.staff.id);
 return <CentralPage title="CRM"
  actions={view==='demos'||view==='goals'?null:<>{writable&&<><SignupLinks signupRef={read.data?.signupRef} /><Button icon={Plus} variant="primary" onClick={()=>start('new')}>Novo lead</Button></>}</>}
  tabs={<Tabs label="Visões do CRM" value={view} onChange={setView} items={[{value:'board',label:'Funil',icon:Columns3},{value:'list',label:'Lista',icon:List},{value:'agenda',label:'Agenda',icon:CalendarDays},{value:'performance',label:'Resultados',icon:ChartColumn},{value:'goals',label:'Metas',icon:Target},{value:'demos',label:'Demonstrações',icon:MonitorPlay}]} />}>
  {selected&&<DealDialog key={selected.stage??selected} id={selected.stage?'new':selected} stage={selected.stage} team={team} mine={mine} staffId={session.staff.id} writable={writable} close={()=>setSelected(null)} done={()=>{setSelected(null);refresh();}} onChanged={refresh} />}
  {view==='demos'?<DemoScripts />:view==='goals'?<CommercialGoals owner={can(session.staff.role,'manage')} only={mine?session.staff.id:null} />:<div className={css.workspace} data-fill="">
   {deals&&<Headline openCents={read.data?.openAmountCents} open={openOnes} leads={leads} totals={totals} />}
   <Cuts f={f} set={set} team={mine?null:team} chips={deals} counts={whole&&focusCounts(whole)} />
   {view==='agenda'?<Agenda mine={mine} team={team} staffId={session.staff.id} q={f.q} responsible={f.responsible} writable={writable} open={setSelected} />:<>
    <Reading read={read}>{data=><>
     {view==='performance'?<Performance data={data} alone={mine} />:view==='list'?<><CrmSummary data={many?data:cutDeals(data,{focus:f.focus})} stage={f.stage} pick={value=>set('stage',value)} /><LeadList data={many?data:cutDeals(data,f)} open={setSelected} foot={data.total>100&&<Paging total={data.total} page={f.page} setPage={page=>setF(x=>({...x,page}))} />} /></>:
      <CrmPipeline data={data} focus={many?'':f.focus} totals={totals} writable={writable} staffId={session.staff.id} open={setSelected} create={start} goals={can(session.staff.role,'manage')?()=>setView('goals'):undefined} changed={refresh} />}
     {view==='board'&&<Paging total={data.total} page={f.page} setPage={page=>setF(x=>({...x,page}))} />}
    </>}</Reading>
   </>}
  </div>}
 </CentralPage>;
}
