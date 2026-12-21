"use client";
import {useState} from 'react';
import {Alert,Avatar,Button,DataTable,DonutMeter,Input} from '@content-ventures/design-system/v3';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,cents,currentMonth,editAmount,monthLabel} from '../../../lib/internal-console-rules.mjs';
import {MonthPicker} from './month-picker';
import {Reading} from './parts';
import {Sheet} from './central-parts';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import css from './crm.module.css';

export function CommercialGoals({owner,only=null}){
 const [month,setMonth]=useState(currentMonth),[editing,edit]=useState(null);
 const read=useStaffRead('crm/goals?month='+month);
 return <section className={css.section} data-fill="" aria-label="Metas da equipe comercial">
  <div className={css.sectionHead}><h3 title="Valor contratado no mês, por responsável atual">Metas do mês</h3><MonthPicker align="end" label="Mês comercial" value={month} onChange={setMonth} /></div>
  <Reading read={read}>{report=>report.month===month&&<Sheet><DataTable variant="plain" label="Metas comerciais mensais" rows={report.items.filter(s=>!only||s.id===only)} rowKey={s=>s.id} columns={[
   {key:'seller',header:'Responsável',render:s=><span className={css.person}><Avatar name={s.name} size="sm" decorative /><span className={css.cell}><b>{s.name}</b>{!s.active&&<small>Inativo</small>}</span></span>},
   {key:'booked',header:'Contratado',render:s=>{const part=s.targetCents?Math.round(100*Number(s.bookedCents)/Number(s.targetCents)):null;return <span className={css.goal}><b>{brl(s.bookedCents)}</b>{part!==null&&<><i aria-hidden="true" data-done={part>=100?'':undefined}><em style={{width:Math.min(100,part)+'%'}} /></i><small>{part}% da meta</small></>}{s.unpriced>0&&<small>{s.unpriced} sem valor</small>}</span>;}},
   {key:'goal',header:'Meta',render:s=><span className={css.cell+' '+css.tight}>{s.targetCents?<b>{brl(s.targetCents)}</b>:<small>Sem meta</small>}{owner&&s.active&&<button type="button" className={css.link} aria-label={'Definir meta de '+s.name} onClick={()=>edit(s)}>{s.targetCents?'Mudar':'Definir'}</button>}</span>},
   {key:'conversion',header:'Conversão',render:s=>s.conversion===null?<span className={css.muted}>—</span>:<span className={css.dial} title="Parte dos negócios encerrados que o time ganhou"><DonutMeter label={'Conversão de '+s.name} value={s.conversion} size={34} thickness={5} color="green" /><span className={css.cell+' '+css.tight}><b>{s.conversion.toLocaleString('pt-BR')+'%'}</b><small>{s.won} de {s.won+s.lost}</small></span></span>},
   {key:'reply',header:'Primeira resposta',render:s=><span className={css.cell+' '+css.tight} title="Tempo médio da criação do lead ao registro de “Primeira resposta”"><b>{s.firstReplyMinutes===null?'—':s.firstReplyMinutes.toLocaleString('pt-BR')+' min'}</b><small>{s.replies} de {s.leads} leads</small></span>}
  ]} /></Sheet>}</Reading>
  {editing&&<GoalForm item={editing} month={month} close={()=>edit(null)} saved={()=>{edit(null);read.retry();}} />}
 </section>;
}
function GoalForm({item,month,close,saved}){
 const [value,setValue]=useState(editAmount(item.targetCents)),action=useStaffAction(),target=cents(value);
 function submit(event){
  event.preventDefault();
  if(!(target>0||target===null&&item.targetCents))return;
  action.run('crm/goals','PUT',{responsibleId:item.id,month,targetCents:target,version:item.version},saved);
 }
 return <ResponsiveDialog open size="sm" title="Meta comercial" description={item.name+' · '+monthLabel(month)} onClose={close}>
  <form className={css.form} onSubmit={submit}>
   <label>Meta de vendas em reais<Input inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)} /></label>
   {action.error&&<Alert tone="danger">{action.error}</Alert>}
   <div className={css.actions}><Button variant="secondary" onClick={close}>Cancelar</Button>
    <Button type="submit" variant="primary" loading={action.pending} disabled={!(target>0||target===null&&item.targetCents)}>{target===null&&item.targetCents?'Remover meta':'Salvar meta'}</Button>
   </div>
  </form>
 </ResponsiveDialog>;
}
