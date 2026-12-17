"use client";
import {useState} from 'react';
import {Alert,Badge,Button,DataTable,Field,Input,Select,Textarea} from '@content-ventures/design-system/v3';
import {Plus,Check,ExternalLink,Pencil,RotateCcw} from 'lucide-react';
import {ProposalVersions} from './crm-proposal-versions';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction} from '../../../lib/staff-client';
import {brl,cents,editAmount} from '../../../lib/internal-console-rules.mjs';
import {blankTask,dateLabel,dueState,proposalStatuses,safeProposalLink,taskKinds,taskPayload} from '../../../lib/crm-work-rules.mjs';
import css from './crm.module.css';

export function WorkItemForm({category,item,dealId,team,staffId,close,done}){
 const isTask=category==='tasks',action=useStaffAction();
 const [form,setForm]=useState(()=>item?{...item,amount:editAmount(item.amountCents)}:isTask?blankTask(staffId):{title:'',amount:'',url:'',description:'',status:'draft'});
 const [dirty,setDirty]=useState(false),[discard,setDiscard]=useState(false);
 const set=(key,value)=>{setDirty(true);setForm(f=>({...f,[key]:value}));};
 function submit(e){e.preventDefault();const payload=isTask?taskPayload(form):{title:form.title,amountCents:cents(form.amount),url:form.url,description:form.description,scope:form.scope??'',validUntil:form.validUntil||null,status:form.status,version:form.version};if(!item)delete payload.version;
  if(isTask&&!dealId)payload.priority=form.priority??'normal';
  action.run((isTask&&!dealId?'crm/tasks':'crm/'+dealId+'/'+category)+(item?'/'+item.id:''),item?'PUT':'POST',payload,done);
 }
 const valid=form.title.trim().length>=2&&(isTask?Boolean(form.dueDay):Number.isFinite(cents(form.amount)??0)&&(!form.url||safeProposalLink(form.url)));
 return <><ResponsiveDialog open size="md" title={(item?'Editar ':'Nova ')+(isTask?'tarefa':'proposta')} description={isTask?'Horários de Brasília. Sem horário, o prazo vale para o dia inteiro.':'Registre a proposta e acompanhe o aceite do cliente.'} onClose={()=>dirty?setDiscard(true):close()}>
  <form className={css.form} onSubmit={submit}>
   <Field id="crm-work-title" label={isTask?'O que precisa ser feito?':'Título da proposta'}>{()=> <Input autoFocus id="crm-work-title" value={form.title} required minLength={2} maxLength={isTask?240:140} onChange={e=>set('title',e.target.value)} />}</Field>
   {isTask?<>
    {!dealId&&<label>Prioridade<Select label="Prioridade da tarefa" value={form.priority??'normal'} options={[{value:'normal',label:'Normal'},{value:'high',label:'Alta'}]} onChange={v=>set('priority',v)} /></label>}
    <label>Tipo<Select label="Tipo de tarefa" value={form.kind} options={taskKinds} onChange={v=>set('kind',v)} /></label>
    <div className={css.fields}><Field id="crm-work-day" label="Data">{()=> <Input id="crm-work-day" type="date" value={form.dueDay} required onChange={e=>set('dueDay',e.target.value)} />}</Field><Field id="crm-work-time" label="Horário (opcional)">{()=> <Input id="crm-work-time" type="time" value={form.dueTime??''} onChange={e=>set('dueTime',e.target.value||null)} />}</Field></div>
    <label>Responsável<Select label="Responsável da tarefa" value={form.responsibleId??''} options={[{value:'',label:'Sem responsável'},...team.map(p=>({value:p.id,label:p.name}))]} onChange={v=>set('responsibleId',v||null)} /></label>
    <label>Situação<Select label="Situação da tarefa" value={form.status} options={[{value:'open',label:'Pendente'},{value:'done',label:'Concluída'},{value:'canceled',label:'Cancelada'}]} onChange={v=>set('status',v)} /></label>
   </>:<>
    <div className={css.fields}><Field id="crm-work-amount" label="Valor proposto (R$)">{()=> <Input id="crm-work-amount" inputMode="decimal" value={form.amount} onChange={e=>set('amount',e.target.value)} placeholder="Não informado" />}</Field><label>Situação<Select label="Situação da proposta" value={form.status} options={proposalStatuses} onChange={v=>set('status',v)} /></label></div>
    <Field id="crm-work-url" label="Link da proposta">{()=> <Input id="crm-work-url" type="url" value={form.url} maxLength={1000} onChange={e=>set('url',e.target.value)} placeholder="https://…" />}</Field>
    <Field id="crm-valid-until" label="Validade da proposta">{()=> <Input id="crm-valid-until" type="date" value={form.validUntil??''} onChange={e=>set('validUntil',e.target.value)} />}</Field>
    <Field id="crm-scope" label="Escopo">{()=> <Textarea id="crm-scope" rows={3} maxLength={2000} value={form.scope??''} onChange={e=>set('scope',e.target.value)} />}</Field>
    <Field id="crm-work-description" label="Condições e observações">{()=> <Textarea id="crm-work-description" value={form.description} maxLength={2000} onChange={e=>set('description',e.target.value)} />}</Field>
    <p className={css.muted}>Preencha valor, validade, escopo e condições para baixar o PDF. Salvar cria uma versão. Marcar como enviada registra um envio feito pela equipe. Proposta aceita não registra recebimento financeiro.</p>
   </>}
   {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
   <div className={css.actions}><Button variant="secondary" onClick={()=>dirty?setDiscard(true):close()}>Cancelar</Button><Button type="submit" loading={action.pending} disabled={!valid}>{isTask?'Salvar tarefa':'Salvar proposta'}</Button></div>
  </form>
 </ResponsiveDialog>{discard&&<Discard close={()=>setDiscard(false)} discard={close} />}</>;
}
export function Discard({close,discard}){return <ResponsiveDialog open size="sm" title="Descartar alterações?" description="Há informações que ainda não foram salvas." onClose={close}><div className={css.actions}><Button variant="secondary" onClick={close}>Continuar editando</Button><Button onClick={discard}>Descartar alterações</Button></div></ResponsiveDialog>;}

export function DealTasks({data,team,staffId,writable,changed}){
 const [editing,setEditing]=useState(null),action=useStaffAction(),tasks=data.tasks??[];
 const toggle=t=>action.run('crm/'+data.deal.id+'/tasks/'+t.id,'PUT',{...taskPayload(t),status:t.status==='open'?'done':'open'},changed);
 return <section className={css.section} aria-label="Tarefas da negociação"><div className={css.sectionHead}><div><h3>Próximos passos</h3><p className={css.muted}>{tasks.filter(t=>t.status==='open').length} pendentes · todos da equipe podem acompanhar</p></div>{writable&&<Button size="sm" icon={Plus} onClick={()=>setEditing('new')}>Nova tarefa</Button>}</div>
  {tasks.length===0?<p className={css.empty}>Nenhuma tarefa. Agende o próximo contato para esta negociação não ficar parada.</p>:<ul className={css.workList}>{tasks.map(t=><li key={t.id}><div><Badge tone={t.status==='done'?'green':t.status==='canceled'?'gray':dueState(t.dueDay,t.dueTime)==='overdue'?'red':'amber'}>{t.status==='done'?'Concluída':t.status==='canceled'?'Cancelada':dueState(t.dueDay,t.dueTime)==='overdue'?'Atrasada':'Pendente'}</Badge><h4>{t.title}</h4><p className={css.muted}>{taskKinds.find(k=>k.value===t.kind)?.label} · {dateLabel(t.dueDay)}{t.dueTime?' às '+t.dueTime:''} · {t.responsibleName??'Sem responsável'}</p></div>{writable&&<div className={css.actions}><Button size="sm" variant="secondary" icon={Pencil} aria-label={'Editar tarefa '+t.title} onClick={()=>setEditing(t)}>Editar</Button><Button size="sm" variant="secondary" icon={t.status==='open'?Check:RotateCcw} loading={action.pending} aria-label={(t.status==='open'?'Concluir ':'Reabrir ')+t.title} onClick={()=>toggle(t)}>{t.status==='open'?'Concluir':'Reabrir'}</Button></div>}</li>)}</ul>}
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}
  {editing&&<WorkItemForm category="tasks" item={editing==='new'?null:editing} dealId={data.deal.id} team={team} staffId={staffId} close={()=>setEditing(null)} done={()=>{setEditing(null);changed();}} />}
 </section>;
}
export function DealProposals({data,writable,changed}){
 const [editing,setEditing]=useState(null),items=data.proposals??[];
 return <section className={css.section} aria-label="Propostas da negociação"><div className={css.sectionHead}><div><h3>Propostas comerciais</h3><p className={css.muted}>Condições, valores e situação de cada proposta.</p></div>{writable&&<Button size="sm" icon={Plus} onClick={()=>setEditing('new')}>Nova proposta</Button>}</div>
  <DataTable label="Propostas" rows={items} rowKey={p=>p.id} empty={<p className={css.empty}>Nenhuma proposta registrada.</p>} columns={[
   {key:'title',header:'Proposta',render:p=><span className={css.cell}><b>{p.title}</b><small>{p.description}</small>{safeProposalLink(p.url)&&<a href={safeProposalLink(p.url)} target="_blank" rel="noopener noreferrer">Abrir documento <ExternalLink size={12} /></a>}</span>},
   {key:'amount',header:'Valor',numeric:true,render:p=>brl(p.amountCents)},
   {key:'status',header:'Situação',render:p=><Badge tone={p.status==='accepted'?'green':p.status==='rejected'?'red':'gray'}>{proposalStatuses.find(s=>s.value===p.status)?.label}</Badge>},
   {key:'versions',header:'Documento',render:p=><ProposalVersions key={p.id+'-'+p.version} proposal={p} history={data.proposalHistory} />},
   ...(writable?[{key:'edit',header:'',render:p=><Button variant="ghost" size="sm" aria-label={'Editar proposta '+p.title} onClick={()=>setEditing(p)}>Editar</Button>}]:[])
  ]} />
  {editing&&<WorkItemForm category="proposals" item={editing==='new'?null:editing} dealId={data.deal.id} close={()=>setEditing(null)} done={()=>{setEditing(null);changed();}} />}
 </section>;
}
