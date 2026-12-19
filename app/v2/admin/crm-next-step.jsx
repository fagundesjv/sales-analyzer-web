"use client";
import {useState} from 'react';
import {Alert,Button,Field,Input} from '@content-ventures/design-system/v3';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {Pills} from '../../../src/ui/os/pills';
import {useStaffAction} from '../../../lib/staff-client';
import {dayFrom,kindOf,leavesEmpty,taskPayload} from '../../../lib/crm-work-rules.mjs';
import {DayField} from './day-field';
import css from './crm.module.css';

const ideas=['Ligar','Mandar mensagem','Mandar proposta','Marcar apresentação'];
const days=[{value:'0',label:'Hoje'},{value:'1',label:'Amanhã'},{value:'3',label:'Em 3 dias'},{value:'7',label:'Em 1 semana'},{value:'other',label:'Outro dia'}];
/** The next step of a negotiation in two questions: what and when. The rest (kind, hour, who) is taken from the negotiation and can be changed in its file. */
export function NextStepDialog({deal,after=null,staffId,close,done}){
 const [title,setTitle]=useState(''),[when,setWhen]=useState('1'),[day,setDay]=useState(()=>dayFrom(1)),action=useStaffAction(),due=when==='other'?day:dayFrom(Number(when));
 function save(event){event.preventDefault();const what=title.trim();
  action.run('crm/'+deal.id+'/tasks','POST',{title:what,kind:kindOf(what),dueDay:due,dueTime:null,responsibleId:deal.responsibleId??staffId,status:'open'},done);}
 return <ResponsiveDialog open size="sm" title="Qual é o próximo passo?" description={deal.title+(after?' · feito: '+after:'')} onClose={close}>
  <form className={css.form} onSubmit={save}>
   <Field id="step-what" label="O que fazer">{()=> <Input id="step-what" autoFocus value={title} onChange={e=>setTitle(e.target.value)} required minLength={2} maxLength={240} autoComplete="off" />}</Field>
   <div className={css.ideas} role="group" aria-label="Sugestões">{ideas.map(x=><Button key={x} size="sm" variant="secondary" onClick={()=>setTitle(x)}>{x}</Button>)}</div>
   <div className={css.when}><span>Quando</span><Pills label="Quando" value={when} onChange={value=>{if(value==='other')setDay(due);setWhen(value);}} items={days} /></div>
   {when==='other'&&<DayField id="step-day" label="Dia" value={day} onChange={setDay} />}
   {action.error&&<Alert tone="danger" role="alert" compact>{action.error}</Alert>}
   <div className={css.actions}><Button variant="secondary" disabled={action.pending} onClick={close}>{after?'Agora não':'Cancelar'}</Button><Button type="submit" variant="primary" loading={action.pending} disabled={title.trim().length<2||!due}>Salvar</Button></div>
  </form>
 </ResponsiveDialog>;
}
/**
 * Finishing the step of a negotiation and saying the next one, the same way on the board, in Hoje and in its file. A finished step that leaves the negotiation
 * without one asks for it at once; a task can be taken back, and the old free text only leaves its record in the history.
 */
export function useSteps({staffId,changed}){
 const [plan,setPlan]=useState(null),[done,setDone]=useState(null),action=useStaffAction();
 function conclude(d,task=d.nextTask){
  const finished=(label,back)=>{setDone({label,title:d.title,back});if(leavesEmpty(d))setPlan({deal:d,after:label});changed();};setDone(null);
  if(!task)return action.run('crm/'+d.id+'/activities','POST',{kind:'task_done',text:'Concluiu: '+d.nextAction,version:d.version},()=>finished(d.nextAction));
  const to='crm/'+d.id+'/tasks/'+task.id;
  action.run(to,'PUT',{...taskPayload(task),status:'done'},saved=>finished(task.title,()=>action.run(to,'PUT',{...taskPayload(task),version:saved?.version??task.version+1,status:'open'},()=>{setDone(null);changed();})));
 }
 const said=done&&!plan&&<div className={css.corner}><Alert tone="success" compact onDismiss={()=>setDone(null)}><span role="status">{done.label} concluído em {done.title}.</span>{done.back&&<Button size="sm" variant="ghost" loading={action.pending} onClick={done.back}>Desfazer</Button>}</Alert></div>;
 const asking=plan&&<NextStepDialog key={plan.deal.id} deal={plan.deal} after={plan.after} staffId={staffId} close={()=>setPlan(null)} done={()=>{setPlan(null);setDone(null);changed();}} />;
 return {conclude,define:deal=>setPlan({deal,after:null}),pending:action.pending,error:action.error,view:<>{said}{asking}</>};
}
