"use client";
import {useState} from 'react';
import {Alert,Badge,Button,Checkbox,Field,Input,Select,TagInput,Textarea} from '@content-ventures/design-system/v3';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {cents,dealPayload,editAmount,manualStages} from '../../../lib/internal-console-rules.mjs';
import {Failed} from './parts';
import css from './console.module.css';
export function DealForm({deal,team,writable,done,reload,onDirty=()=>{}}) {
 const [form,setForm]=useState(()=>({...dealPayload(deal),amount:editAmount(deal.amountCents),priority:deal.priority??'normal',source:deal.source??'',tags:deal.tags??[],expectedDay:deal.expectedDay??null,description:deal.description??''})),[search,setSearch]=useState('');
 const companies=useStaffRead(writable?'companies?q='+encodeURIComponent(search):null),action=useStaffAction();
 const set=(key,value)=>{onDirty(true);setForm(f=>({...f,[key]:value}));};
 const rows=companies.data?.items??[],options=[{value:'',label:'Ainda sem conta vinculada'},...rows.map(c=>({value:c.id,label:c.name}))];
 if(deal.companyId&&!rows.some(c=>c.id===deal.companyId))options.push({value:deal.companyId,label:deal.companyName??'Empresa vinculada'});
 const amount=cents(form.amount),valid=form.title.trim().length>=2&&Number.isFinite(amount??0)&&(form.stage!=='lost'||form.lostReason.trim().length>=3)&&(!form.dueDay||form.nextAction.trim());
 function save(event){event.preventDefault();const payload={...form,amountCents:amount};delete payload.amount;if(!deal.id)delete payload.version;
  action.run(deal.id?'crm/'+deal.id:'crm',deal.id?'PUT':'POST',payload,done);
 }
 return <form className={css.form} onSubmit={save}>
  <fieldset disabled={!writable||action.pending} className={css.form} style={{border:0,padding:0,margin:0}}>
   <Field id="crm-title" label="Empresa / negociação">{()=> <Input id="crm-title" value={form.title} onChange={e=>set('title',e.target.value)} required minLength={2} maxLength={140} />}</Field>
   <div className={css.fields}>
    <Field id="crm-contact" label="Contato">{()=> <Input id="crm-contact" value={form.contact} onChange={e=>set('contact',e.target.value)} maxLength={140} />}</Field>
    <Field id="crm-email" label="E-mail">{()=> <Input id="crm-email" type="email" value={form.email} onChange={e=>set('email',e.target.value)} maxLength={160} />}</Field>
    <Field id="crm-phone" label="Telefone">{()=> <Input id="crm-phone" type="tel" value={form.phone} onChange={e=>set('phone',e.target.value)} maxLength={40} />}</Field>
    <Field id="crm-amount" label="Valor da negociação (R$)">{()=> <Input id="crm-amount" inputMode="decimal" value={form.amount} onChange={e=>set('amount',e.target.value)} placeholder="Ainda não informado" />}</Field>
   </div>
   <div className={css.fields}>
    <label>Etapa<Select label="Etapa da negociação" value={form.stage} onChange={value=>set('stage',value)} options={manualStages} /></label>
    <label>Responsável<Select label="Responsável da negociação" value={form.responsibleId??''} onChange={value=>set('responsibleId',value||null)} options={[{value:'',label:'Sem responsável'},...team.map(p=>({value:p.id,label:p.name}))]} /></label>
   </div>
   {form.stage==='lost'&&<Field id="crm-loss" label="Motivo da perda">{()=> <Input id="crm-loss" value={form.lostReason} onChange={e=>set('lostReason',e.target.value)} required minLength={3} maxLength={240} />}</Field>}
   {writable&&<Field id="crm-company-q" label="Buscar conta de cliente para vincular">{()=> <Input id="crm-company-q" type="search" value={search} onChange={e=>setSearch(e.target.value)} maxLength={80} />}</Field>}
   <label>Conta vinculada<Select label="Conta vinculada" value={form.companyId??''} options={options} onChange={value=>set('companyId',value||null)} /></label>
   {companies.error&&<Failed error={companies.error} retry={companies.retry} />}
   {deal.companyId&&<p className={css.note}>O marco automático aparece no quadro quando esta conta existe ou conclui sua primeira análise.</p>}
   <div className={css.fields}>
    <label>Prioridade<Select label="Prioridade" value={form.priority} onChange={v=>set('priority',v)} options={[{value:'normal',label:'Normal'},{value:'high',label:'Alta prioridade'}]} /></label>
    <Field id="crm-source" label="Origem do lead">{()=> <Input id="crm-source" value={form.source} onChange={e=>set('source',e.target.value)} maxLength={80} placeholder="Indicação, Instagram, prospecção…" />}</Field>
    <Field id="crm-expected" label="Previsão de fechamento">{()=> <Input id="crm-expected" type="date" value={form.expectedDay??''} onChange={e=>set('expectedDay',e.target.value||null)} />}</Field>
   </div>
   <label>Etiquetas<TagInput label="Etiquetas" values={form.tags} max={10} onChange={v=>set('tags',v.map(x=>x.slice(0,40)))} /></label>
   <Field id="crm-description" label="Contexto da negociação">{()=> <Textarea id="crm-description" value={form.description} maxLength={2000} onChange={e=>set('description',e.target.value)} />}</Field>
   <Field id="crm-action" label="Próxima ação">{()=> <Input id="crm-action" value={form.nextAction} onChange={e=>set('nextAction',e.target.value)} maxLength={240} />}</Field>
   <Field id="crm-due" label="Dia da próxima ação">{()=> <Input id="crm-due" type="date" value={form.dueDay??''} onChange={e=>set('dueDay',e.target.value||null)} />}</Field>
   {deal.id&&<Checkbox label="Arquivar negociação" checked={form.archived} onChange={e=>set('archived',e.target.checked)} />}
  </fieldset>
  {action.error&&<Alert tone="danger" compact role="alert">{action.error}{action.code==='stale_record'&&<Button size="sm" variant="ghost" onClick={reload}>Recarregar registro</Button>}</Alert>}
  {writable&&<div className={css.actions}><Button type="submit" loading={action.pending} disabled={!valid}>Salvar negociação</Button></div>}
 </form>;
}
