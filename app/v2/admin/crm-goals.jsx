"use client";
import {useState} from 'react';
import {Alert,Button,DataTable,Input} from '@content-ventures/design-system/v3';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,cents,currentMonth,editAmount,monthLabel} from '../../../lib/internal-console-rules.mjs';
import {Reading} from './parts';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import css from './crm.module.css';

export function CommercialGoals({owner}){
 const [month,setMonth]=useState(currentMonth),[editing,edit]=useState(null);
 const read=useStaffRead('crm/goals?month='+month);
 return <section className={css.section} aria-label="Metas da equipe comercial">
  <div className={css.sectionHead}><h3>Metas de vendas da SA</h3><label>Mês comercial<Input type="month" min="2000-01" max="2099-12" value={month} onChange={e=>{if(/^20\d\d-(0[1-9]|1[012])$/.test(e.target.value))setMonth(e.target.value);}} /></label></div>
  <p className={css.muted}>A meta considera o valor contratado no mês, por responsável atual. Conversão é a parcela dos negócios encerrados que o time ganhou. As metas de retorno dos clientes ficam no Financeiro.</p>
  <Reading read={read}>{report=>report.month===month&&<DataTable label="Metas comerciais mensais" rows={report.items} rowKey={s=>s.id} columns={[
   {key:'seller',header:'Responsável',render:s=><span className={css.cell}><b>{s.name}</b>{!s.active&&<small>Inativo</small>}</span>},
   {key:'goal',header:'Meta',render:s=><div className={css.cell}><b>{s.targetCents?brl(s.targetCents):'Sem meta'}</b>{owner&&s.active&&<Button variant="ghost" size="sm" aria-label={'Definir meta de '+s.name} onClick={()=>edit(s)}>Definir meta</Button>}</div>},
   {key:'booked',header:'Contratado',render:s=><span className={css.cell}><b>{brl(s.bookedCents)}</b>{s.targetCents&&<small>{Math.round(100*Number(s.bookedCents)/Number(s.targetCents))}% da meta</small>}{s.unpriced>0&&<small>{s.unpriced} sem valor</small>}</span>},
   {key:'conversion',header:'Conversão',render:s=><span className={css.cell}><b>{s.conversion===null?'Sem fechamento':s.conversion.toLocaleString('pt-BR')+'%'}</b><small>{s.won} ganhos · {s.lost} perdidos</small></span>},
   {key:'reply',header:'Primeira resposta',render:s=><span className={css.cell}><b>{s.firstReplyMinutes===null?'Sem medição':s.firstReplyMinutes.toLocaleString('pt-BR')+' min'}</b><small>{s.replies} de {s.leads} leads</small></span>}
  ]} />}</Reading>
  <p className={css.muted}>Tempo médio desde a criação dos leads do mês até o registro de “Primeira resposta” em Atividades. Horário de Brasília.</p>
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
    <Button type="submit" loading={action.pending} disabled={!(target>0||target===null&&item.targetCents)}>{target===null&&item.targetCents?'Remover meta':'Salvar meta'}</Button>
   </div>
  </form>
 </ResponsiveDialog>;
}
