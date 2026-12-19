"use client";
import {useState} from 'react';
import {Alert,Button,Checkbox,Field,Input,Select,TagInput,Textarea} from '@content-ventures/design-system/v3';
import {ChevronDown} from 'lucide-react';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {cents,dealPayload,editAmount,manualStages,today} from '../../../lib/internal-console-rules.mjs';
import {DayField} from './day-field';
import {Failed} from './parts';
import css from './console.module.css';

/** The client already registered that this negotiation became. Asked only inside the details, so the list is read only when they are open. */
function ClientPick({deal,value,change}){
 const [search,setSearch]=useState(''),companies=useStaffRead('companies?q='+encodeURIComponent(search)),rows=companies.data?.items??[],options=[{value:'',label:'Nenhum ainda'},...rows.map(c=>({value:c.id,label:c.name}))];
 if(deal.companyId&&!rows.some(c=>c.id===deal.companyId))options.push({value:deal.companyId,label:deal.companyName??'Cliente vinculado'});
 return <><Field id="crm-company-q" label="Buscar cliente para vincular">{()=> <Input id="crm-company-q" type="search" value={search} onChange={e=>setSearch(e.target.value)} maxLength={80} />}</Field>
  <label>Cliente vinculado<Select label="Cliente vinculado" value={value} options={options} onChange={change} /></label>
  {companies.error&&<Failed error={companies.error} retry={companies.retry} />}</>;
}
/**
 * A negotiation in four questions: the company, who to talk to, the phone and the next step. The rest waits in "Mais detalhes", closed for a new one and open
 * for one that exists. `mine`: a negotiation of a seller stays with them, so nobody is asked who answers for it.
 */
export function DealForm({deal,team,mine=false,writable,done,reload,onDirty=()=>{}}) {
 const [form,setForm]=useState(()=>({...dealPayload(deal),amount:editAmount(deal.amountCents),priority:deal.priority??'normal',source:deal.source??'',tags:deal.tags??[],expectedDay:deal.expectedDay??null,description:deal.description??''})),[more,setMore]=useState(Boolean(deal.id));
 const action=useStaffAction(),off=!writable||action.pending;
 const set=(key,value)=>{onDirty(true);setForm(f=>({...f,[key]:value}));};
 // A step always has its day: writing the first letter proposes today, and clearing the step takes the day with it.
 const step=value=>{onDirty(true);setForm(f=>({...f,nextAction:value,dueDay:value.trim()?f.dueDay??today():null}));};
 const amount=cents(form.amount),lost=form.stage==='lost',valid=form.title.trim().length>=2&&Number.isFinite(amount??0)&&(!lost||form.lostReason.trim().length>=3)&&(!form.dueDay||form.nextAction.trim());
 function save(event){event.preventDefault();const payload={...form,amountCents:amount};delete payload.amount;if(!deal.id)delete payload.version;
  action.run(deal.id?'crm/'+deal.id:'crm',deal.id?'PUT':'POST',payload,done);
 }
 return <form className={css.form} onSubmit={save}>
  <fieldset disabled={off} className={css.form} style={{border:0,padding:0,margin:0}}>
   <Field id="crm-title" label="Nome da empresa">{()=> <Input id="crm-title" autoFocus={!deal.id} value={form.title} onChange={e=>set('title',e.target.value)} required minLength={2} maxLength={140} autoComplete="off" />}</Field>
   <div className={css.fields}>
    <Field id="crm-contact" label="Com quem falar">{()=> <Input id="crm-contact" value={form.contact} onChange={e=>set('contact',e.target.value)} maxLength={140} autoComplete="off" />}</Field>
    <Field id="crm-phone" label="Telefone com DDD">{()=> <Input id="crm-phone" type="tel" value={form.phone} onChange={e=>set('phone',e.target.value)} maxLength={40} autoComplete="off" />}</Field>
   </div>
   <div className={css.fields}>
    <Field id="crm-action" label="Próximo passo">{()=> <Input id="crm-action" value={form.nextAction} onChange={e=>step(e.target.value)} maxLength={240} placeholder="Ex.: ligar para apresentar" autoComplete="off" />}</Field>
    <DayField id="crm-due" label="Quando" value={form.dueDay} disabled={off} onChange={v=>set('dueDay',v||null)} />
   </div>
   {!deal.id&&<button type="button" className={css.moreToggle} aria-expanded={more} aria-controls="crm-more" onClick={()=>setMore(x=>!x)}><ChevronDown size={16} aria-hidden="true" />Mais detalhes</button>}
   {more&&<div id="crm-more" className={css.form}>
    <div className={css.fields}>
     <Field id="crm-amount" label="Valor da negociação (R$)">{()=> <Input id="crm-amount" inputMode="decimal" value={form.amount} onChange={e=>set('amount',e.target.value)} placeholder="Ainda não informado" />}</Field>
     <Field id="crm-email" label="E-mail">{()=> <Input id="crm-email" type="email" value={form.email} onChange={e=>set('email',e.target.value)} maxLength={160} />}</Field>
     <label>Etapa<Select label="Etapa da negociação" value={form.stage} onChange={value=>set('stage',value)} options={manualStages} /></label>
     {!mine&&<label>Responsável<Select label="Responsável da negociação" value={form.responsibleId??''} onChange={value=>set('responsibleId',value||null)} options={[{value:'',label:'Sem responsável'},...team.map(p=>({value:p.id,label:p.name}))]} /></label>}
     <Field id="crm-source" label="De onde veio">{()=> <Input id="crm-source" value={form.source} onChange={e=>set('source',e.target.value)} maxLength={80} placeholder="Indicação, Instagram, prospecção…" />}</Field>
     <DayField id="crm-expected" label="Quando deve fechar" value={form.expectedDay} disabled={off} onChange={v=>set('expectedDay',v||null)} />
     <label>Prioridade<Select label="Prioridade" value={form.priority} onChange={v=>set('priority',v)} options={[{value:'normal',label:'Normal'},{value:'high',label:'Alta prioridade'}]} /></label>
     <label>Etiquetas<TagInput label="Etiquetas" values={form.tags} max={10} onChange={v=>set('tags',v.map(x=>x.slice(0,40)))} /></label>
    </div>
    <Field id="crm-description" label="Anotações">{()=> <Textarea id="crm-description" value={form.description} maxLength={2000} onChange={e=>set('description',e.target.value)} />}</Field>
    {writable&&<ClientPick deal={deal} value={form.companyId??''} change={value=>set('companyId',value||null)} />}
   </div>}
   {lost&&<Field id="crm-loss" label="Motivo da perda">{()=> <Input id="crm-loss" value={form.lostReason} onChange={e=>set('lostReason',e.target.value)} required minLength={3} maxLength={240} />}</Field>}
   {deal.id&&<Checkbox label="Arquivar negociação" checked={form.archived} onChange={e=>set('archived',e.target.checked)} />}
  </fieldset>
  {action.error&&<Alert tone="danger" compact role="alert">{action.error}{action.code==='stale_record'&&<Button size="sm" variant="ghost" onClick={reload}>Recarregar registro</Button>}</Alert>}
  {writable&&<div className={css.actions}><Button type="submit" variant="primary" loading={action.pending} disabled={!valid}>{deal.id?'Salvar negociação':'Salvar lead'}</Button></div>}
 </form>;
}
