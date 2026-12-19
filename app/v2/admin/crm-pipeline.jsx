"use client";
import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Field,Input,KanbanBoard,KanbanColumn,KanbanPlaceholder,StageIcon,useKanbanDrag} from '@content-ventures/design-system/v3';
import {Plus} from 'lucide-react';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction} from '../../../lib/staff-client';
import {crmStages,dealPayload} from '../../../lib/internal-console-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {byUrgency,dealMatches} from '../../../lib/crm-work-rules.mjs';
import {DealCard} from './crm-deal-card';
import {MonthCard} from './crm-headline';
import {useSteps} from './crm-next-step';
import {stageHue} from './crm-summary';
import css from './crm-board.module.css';
import form from './crm.module.css';

const path=crmStages.filter(s=>!['won','lost'].includes(s.value)),stepOf=value=>Math.max(.1,path.findIndex(s=>s.value===value)/path.length);
/**
 * The board of the sales. Every step is open and goes to the foot of the window; the cards roll inside it, the ones that ask for someone first.
 * `focus` is the chosen cut: what is out of it fades in its place, so nothing on the board moves.
 */
export function CrmPipeline({data,focus='',totals,writable,staffId,open,create,goals,changed}){
 const [overlay,setOverlay]=useState({}),[notice,setNotice]=useState(''),[loss,setLoss]=useState(null),[reason,setReason]=useState('');
 const action=useStaffAction(),steps=useSteps({staffId,changed}),board=useRef(null);useEffect(()=>setOverlay({}),[data]);
 const items=byUrgency(data.items),byId=new Map(items.map(d=>[d.id,d]));
 // `collapsed` here is only for the drag: the keyboard skips the steps nobody moves a card to. Every step stays open on the screen.
 const lanes=crmStages.map(s=>({id:s.value,label:s.label,ids:items.filter(d=>(overlay[d.id]??d.stage)===s.value).map(d=>d.id),collapsed:s.automatic}));
 // In a long step, the first card of the cut may be below the fold: the step rolls to it.
 useEffect(()=>{if(!focus)return;for(const body of board.current?.querySelectorAll('[data-kanban-body]')??[]){const first=body.querySelector('article:not([data-dim])');if(first)body.scrollTop=first.offsetTop-body.offsetTop-4;}},[focus]);
 function persist(d,target,lostReason=d.lostReason){action.run('crm/'+d.id,'PUT',{...dealPayload(d),stage:target,lostReason},()=>{setOverlay({});setLoss(null);changed();});}
 const drag=useKanbanDrag({lanes,labelOf:id=>byId.get(id)?.title??id,onMove:move=>setOverlay(old=>({...old,[move.id]:move.column})),onDrop:move=>{
  const d=byId.get(move.id),target=crmStages.find(s=>s.value===move.column);setOverlay({});
  if(!d||d.stage===move.column)return;
  if(target.automatic){setNotice('Conta criada e análise feita são marcos automáticos. Vincule o cliente pela ficha da negociação.');return;}
  setNotice('');if(move.column==='lost'){setReason('');setLoss(d);}else persist(d,move.column);
 }});
 const busy=action.pending||steps.pending,free=writable&&!busy,error=action.error??steps.error;
 return <>{notice&&<Alert tone="info" compact onDismiss={()=>setNotice('')}>{notice}</Alert>}{error&&<Alert tone="danger" compact>{error}<Button size="sm" variant="ghost" onClick={changed}>Atualizar quadro</Button></Alert>}
  <div className={css.board} ref={board}><KanbanBoard label="Funil" fill>{lanes.map((lane,i)=>{
   const s=crmStages[i],held=lane.ids.map(id=>byId.get(id)).filter(d=>dealMatches(d,focus)),sum=held.map(d=>d.amountCents).filter(x=>x!==null&&x!==undefined);
   return <KanbanColumn key={s.value} title={s.label} className={css.lane} data-stage={s.value} icon={<StageIcon tone={stageHue[s.value]} progress={stepOf(s.value)} kind={s.value==='won'?'done':s.value==='lost'?'lost':s.value==='new'?'todo':'progress'} />} count={held.length} total={sum.length?reais(sum.reduce((a,b)=>a+Number(b),0)):undefined}
    empty={<p className={css.empty}>{s.automatic?'Entra sozinha':'Vazia'}</p>} footer={writable&&!s.automatic&&!['won','lost'].includes(s.value)?<Button className={css.add} size="sm" variant="ghost" icon={Plus} aria-label={'Adicionar lead em '+s.label} onClick={()=>create(s.value)}>Adicionar</Button>:undefined} {...(free&&!s.automatic?drag.columnProps(s.value):{})}>
    {s.value==='won'&&<MonthCard key="month" totals={totals} onGoal={goals} />}
    {drag.layout(s.value,lane.ids).map(entry=>{if(entry.kind==='slot')return <KanbanPlaceholder key={entry.key} height={entry.height} motion={entry.motion} />;const d=byId.get(entry.id);
     return <DealCard key={d.id} d={d} dim={!dealMatches(d,focus)} busy={busy} onDone={writable?()=>steps.conclude(d):undefined} onPlan={writable?()=>steps.define(d):undefined} onOpen={()=>open(d.id)} lifted={drag.draggingId===d.id||drag.pickedId===d.id} {...(free?drag.cardProps(d.id,s.value):{})} />;
    })}
   </KanbanColumn>;
  })}</KanbanBoard>{drag.region}</div>
  {steps.view}
  {loss&&<ResponsiveDialog open size="sm" title="Marcar negociação como perdida" description={loss.title} onClose={()=>setLoss(null)}><form className={form.form} onSubmit={e=>{e.preventDefault();persist(loss,'lost',reason);}}><Field id="crm-move-loss" label="Motivo da perda">{()=> <Input id="crm-move-loss" value={reason} onChange={e=>setReason(e.target.value)} minLength={3} maxLength={240} required />}</Field>{action.error&&<Alert tone="danger" compact>{action.error}</Alert>}<div className={form.actions}><Button variant="secondary" onClick={()=>setLoss(null)}>Cancelar</Button><Button type="submit" variant="primary" disabled={reason.trim().length<3} loading={action.pending}>Confirmar perda</Button></div></form></ResponsiveDialog>}
 </>;
}
