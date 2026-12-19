"use client";
import {Avatar,Badge,BrandMark,Button,KanbanCard} from '@content-ventures/design-system/v3';
import {Check,CircleAlert,Clock3,Flag,Plus} from 'lucide-react';
import {dayWord,dealNeed,nextWork,quietDays} from '../../../lib/crm-work-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import css from './crm-board.module.css';

const tones={overdue:'red',today:'amber'};
const brasilia=at=>new Date(at).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
/** The day of the next step, in the colour of its urgency; for today with an hour, the hour says more than "hoje". */
function When({next,need}){
 const day=dayWord(next.day),text=day==='hoje'&&next.time?next.time:day;
 return <Badge size="sm" tone={tones[need]??'gray'} icon={need?Clock3:undefined} title={[day,next.time].filter(Boolean).join(' às ')}>{text}</Badge>;
}
/**
 * A negotiation on the board: who it is, how much and from where, whose it is and when. What asks for someone says it in colour and is solved right there:
 * the step of today or a late one is concluded, and the one without a next step gets one. `dim` is out of the chosen cut: it stays in its place, faded.
 */
export function DealCard({d,dim,busy,onDone,onPlan,...props}){
 const next=nextWork(d),need=dealNeed(d),closed=['won','lost'].includes(d.stage),value=d.amountCents===null?'Sem valor':reais(Number(d.amountCents)),quiet=need==='missing'?quietDays(d):0,tags=d.tags??[];
 return <KanbanCard {...props} title={d.title} leading={<BrandMark name={d.title} size="xs" variant="soft" decorative />} className={css.card} data-dim={dim?'':undefined} data-need={need??undefined}
  summary={value+'. Responsável '+(d.responsibleName??'sem responsável')+'.'+(d.priority==='high'?' Alta prioridade.':'')}>
  <p className={css.worth}>{d.priority==='high'&&<Flag size={12} aria-hidden="true" />}<b data-none={d.amountCents===null?'':undefined}>{value}</b><span>{d.source||d.companyName||d.contact}</span></p>
  <div className={css.line}>
   <span className={css.who} data-none={d.responsibleName?undefined:''}>{d.responsibleName?<Avatar name={d.responsibleName} size="xs" decorative />:null}<span>{d.responsibleName??'Sem responsável'}</span></span>
   {closed?d.closedAt&&<Badge size="sm" tone={d.stage==='won'?'green':'gray'}>{dayWord(brasilia(d.closedAt))}</Badge>:next&&<When next={next} need={need} />}
  </div>
  {d.stage==='lost'&&d.lostReason&&<p className={css.step}>{d.lostReason}</p>}
  {!closed&&next&&(need?<p className={css.alert} data-tone={tones[need]}><CircleAlert size={13} aria-hidden="true" /><span>{next.label}</span></p>:<p className={css.step}>{next.label}</p>)}
  {quiet>=3&&<p className={css.alert} data-tone="amber"><CircleAlert size={13} aria-hidden="true" /><span>Parado há {quiet} dias</span></p>}
  {tags.length>0&&!closed&&<p className={css.tags}>{tags.slice(0,2).map(t=><Badge key={t} size="sm" variant="outline">{t}</Badge>)}{tags.length>2&&<span title={tags.slice(2).join(', ')}>+{tags.length-2}</span>}</p>}
  {need&&(onDone||onPlan)&&<span className={css.act} data-no-drag="" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
   {need==='missing'?<Button size="sm" variant="secondary" icon={Plus} disabled={busy} aria-label={'Definir próximo passo de '+d.title} onClick={onPlan}>Definir próximo passo</Button>
    :<Button size="sm" variant="secondary" icon={Check} disabled={busy} aria-label={'Concluir '+next.label+' de '+d.title} onClick={onDone}>Concluir</Button>}</span>}
 </KanbanCard>;
}
