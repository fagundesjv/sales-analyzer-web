"use client";
import {useEffect,useState} from 'react';
import {Alert,Button,Field,Input,KanbanBoard,KanbanColumn,KanbanPlaceholder,LeadCard,StageIcon,useKanbanDrag} from '@content-ventures/design-system/v3';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction} from '../../../lib/staff-client';
import {brl,crmStages,dealPayload} from '../../../lib/internal-console-rules.mjs';
import {dateLabel,dueState,nextWork} from '../../../lib/crm-work-rules.mjs';
import css from './crm.module.css';

export function CrmPipeline({data,writable,stage,open,changed}){
 const [overlay,setOverlay]=useState({}),[notice,setNotice]=useState(''),[loss,setLoss]=useState(null),[reason,setReason]=useState('');
 const action=useStaffAction();useEffect(()=>setOverlay({}),[data]);
 const columns=crmStages.filter(s=>!stage||s.value===stage),byId=new Map(data.items.map(d=>[d.id,d]));
 const lanes=columns.map(s=>({id:s.value,label:s.label,ids:data.items.filter(d=>(overlay[d.id]??d.stage)===s.value).map(d=>d.id),collapsed:s.automatic}));
 function persist(d,target,lostReason=d.lostReason){action.run('crm/'+d.id,'PUT',{...dealPayload(d),stage:target,lostReason},()=>{setOverlay({});setLoss(null);changed();});}
 const drag=useKanbanDrag({lanes,labelOf:id=>byId.get(id)?.title??id,onMove:move=>setOverlay(old=>({...old,[move.id]:move.column})),onDrop:move=>{
  const d=byId.get(move.id),target=crmStages.find(s=>s.value===move.column);setOverlay({});
  if(!d||d.stage===move.column)return;
  if(target.automatic){setNotice('Conta criada e análise feita são marcos automáticos. Vincule a conta pela ficha da negociação.');return;}
  setNotice('');if(move.column==='lost'){setReason('');setLoss(d);}else persist(d,move.column);
 }});
 return <><p className={css.muted}>{writable?'Arraste entre etapas ou use Espaço e as setas no cartão. ':''}Conta criada e análise feita acompanham os marcos reais da empresa vinculada.</p>
  {notice&&<Alert tone="info" compact>{notice}</Alert>}{action.error&&<Alert tone="danger" compact>{action.error}<Button size="sm" variant="ghost" onClick={changed}>Atualizar quadro</Button></Alert>}
  <div className={css.board}><KanbanBoard label="Pipeline compartilhado da equipe" fill>{lanes.map(lane=>{
   const s=columns.find(s=>s.value===lane.id),sum=lane.ids.map(id=>byId.get(id)?.amountCents).filter(x=>x!==null&&x!==undefined);
   return <KanbanColumn key={s.value} title={s.label} icon={<StageIcon kind={s.value==='won'?'done':s.value==='lost'?'lost':s.value==='new'?'todo':'progress'} />} count={lane.ids.length} total={sum.length?brl(sum.reduce((a,b)=>a+Number(b),0)):'Valor não informado'} totalHint="proposto" width={290} empty={<p className={css.empty}>{s.automatic?'O marco aparece ao vincular uma conta.':'Nenhuma negociação neste recorte.'}</p>} {...(writable&&!action.pending&&!s.automatic?drag.columnProps(s.value):{})}>
    {drag.layout(s.value,lane.ids).map(entry=>{if(entry.kind==='slot')return <KanbanPlaceholder key={entry.key} height={entry.height} motion={entry.motion} />;const d=byId.get(entry.id),next=nextWork(d);
     return <LeadCard key={d.id} company={d.title} code={d.id.slice(0,6)} owner={d.responsibleName??'Sem responsável'} value={d.amountCents===null?null:Number(d.amountCents)/100} origin={d.source||d.companyName||'Origem não informada'} interests={[...(d.priority==='high'?[{label:'Alta prioridade',tone:'amber'}]:[]),...(d.tags??[]).map(label=>({label}))]} nextAction={next?{label:next.label+(next.day?' · '+dateLabel(next.day):'')+(next.time?' às '+next.time:''),due:dueState(next.day,next.time)}:null} note={!next&&!['won','lost'].includes(d.stage)?{text:'Defina o próximo passo',tone:'amber'}:undefined} onOpen={()=>open(d.id)} lifted={drag.draggingId===d.id||drag.pickedId===d.id} {...(writable&&!action.pending?drag.cardProps(d.id,s.value):{})} />;
    })}
   </KanbanColumn>;
  })}</KanbanBoard>{drag.region}</div>
  {loss&&<ResponsiveDialog open size="sm" title="Marcar negociação como perdida" description={loss.title} onClose={()=>setLoss(null)}><form className={css.form} onSubmit={e=>{e.preventDefault();persist(loss,'lost',reason);}}><Field id="crm-move-loss" label="Motivo da perda">{()=> <Input id="crm-move-loss" value={reason} onChange={e=>setReason(e.target.value)} minLength={3} maxLength={240} required />}</Field>{action.error&&<Alert tone="danger" compact>{action.error}</Alert>}<div className={css.actions}><Button variant="secondary" onClick={()=>setLoss(null)}>Cancelar</Button><Button type="submit" disabled={reason.trim().length<3} loading={action.pending}>Confirmar perda</Button></div></form></ResponsiveDialog>}
 </>;
}
