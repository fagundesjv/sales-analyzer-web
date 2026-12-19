"use client";
import {useState} from 'react';
import {Alert,Button,ButtonLink,ChartFigures,Field,Input,Select} from '@content-ventures/design-system/v3';
import {ChevronDown,ExternalLink,MessageCircle,Phone} from 'lucide-react';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,cents,currentMonth,editAmount,today} from '../../../lib/internal-console-rules.mjs';
import {dateLabel,safeProposalLink} from '../../../lib/crm-work-rules.mjs';
import {chargeDefaults} from '../../../lib/client-invoice-rules.mjs';
import {whatsappLink} from '../../../lib/hoje-rules.mjs';
import {DayField} from './day-field';
import {MonthPicker} from './month-picker';
import {Discard} from './crm-work-items';
import {PhoneDialog} from './account-dialogs';
import {InvoiceReceiptDialog} from './client-invoice-receipt';
import css from './crm.module.css';
import own from './console.module.css';

const kinds=[{value:'monthly',label:'Mensalidade'},{value:'adhesion',label:'Adesão'}];
/**
 * A charge in four questions: the client, the kind, how much and the month. Its name and the days whose sales count follow the kind and the month, and can be
 * changed in "Mais detalhes", which also keeps the contract and the payment link. The goal is the rule of the contract: 3× what is charged.
 */
export function TargetForm({item,company,defaultKind='monthly',defaultMonth=currentMonth(),scoped=false,close,done}){
 const [f,setF]=useState(()=>item?{...item,referenceMonth:item.referenceMonth??item.fromDay.slice(0,7),investment:editAmount(item.investmentCents)}
  :{companyId:company?.id??'',kind:defaultKind,investment:'',referenceMonth:defaultMonth,reference:'',invoiceUrl:'',...chargeDefaults(defaultKind,defaultMonth,today())});
 const [mineKeys,setMineKeys]=useState(()=>new Set(item?['label','fromDay','toDay']:[])),[q,setQ]=useState(''),[more,setMore]=useState(false),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState(false),action=useStaffAction();
 const companies=useStaffRead(scoped?null:'companies?q='+encodeURIComponent(q)),rows=companies.data?.items??[],amount=cents(f.investment),options=rows.map(c=>({value:c.id,label:c.name}));
 // What a person wrote stays; the rest follows the kind and the month.
 const set=(k,v)=>{setDirty(true);setMineKeys(x=>new Set([...x,k]));setF(x=>({...x,[k]:v}));};
 const follow=(k,v)=>{setDirty(true);setF(x=>{const next={...x,[k]:v},auto=chargeDefaults(next.kind,next.referenceMonth,today());return {...next,...Object.fromEntries(Object.entries(auto).filter(([key])=>!mineKeys.has(key)))};});};
 for(const c of [company,item&&{id:item.companyId,name:item.companyName}])if(c&&!options.some(x=>x.value===c.id))options.push({value:c.id,label:c.name});
 const valid=f.companyId&&f.label.trim().length>=2&&Number.isFinite(amount)&&amount>0&&f.fromDay&&(!f.toDay||f.toDay>=f.fromDay)&&(f.kind!=='monthly'||f.toDay)&&(!f.invoiceUrl||safeProposalLink(f.invoiceUrl));
 function submit(e){e.preventDefault();const b={companyId:f.companyId,kind:f.kind,label:f.label,referenceMonth:f.referenceMonth,investmentCents:amount,fromDay:f.fromDay,toDay:f.toDay,reference:f.reference,invoiceUrl:f.invoiceUrl};if(item)b.version=item.version;action.run('finance/targets'+(item?'/'+item.id:''),item?'PUT':'POST',b,done);}
 const leave=()=>dirty?setDiscard(true):close();
 return <><ResponsiveDialog open size="md" title={item?'Editar cobrança':'Nova cobrança'} description={scoped?company.name:undefined} onClose={leave}><form className={css.form} onSubmit={submit}>
  {!scoped&&<>{(q||companies.data?.next||rows.length>=20)&&<Field id="target-company-q" label="Buscar cliente">{()=> <Input id="target-company-q" type="search" value={q} maxLength={80} onChange={e=>setQ(e.target.value)} />}</Field>}
   <label>Cliente<Select label="Cliente" value={f.companyId} options={[{value:'',label:'Escolha o cliente'},...options]} onChange={v=>set('companyId',v)} /></label></>}
  <div className={css.fields}><label>O que cobrar<Select label="O que cobrar" value={f.kind} options={kinds} onChange={v=>follow('kind',v)} /></label>
   <Field id="target-investment" label="Valor (R$)">{()=> <Input id="target-investment" inputMode="decimal" value={f.investment} onChange={e=>set('investment',e.target.value)} required />}</Field></div>
  <Field id="target-month" label="Mês">{()=> <MonthPicker id="target-month" label="Mês da cobrança" value={f.referenceMonth} onChange={v=>follow('referenceMonth',v)} />}</Field>
  <p className={css.muted}>{amount>0?'Dá para cobrar quando o cliente vender '+brl(amount*3)+' (3× o valor).':'Dá para cobrar quando o cliente vender 3× o valor.'}</p>
  <button type="button" className={own.moreToggle} aria-expanded={more} aria-controls="target-more" onClick={()=>setMore(x=>!x)}><ChevronDown size={16} aria-hidden="true" />Mais detalhes</button>
  {more&&<div id="target-more" className={css.form}>
   <Field id="target-label" label="Nome da cobrança">{()=> <Input id="target-label" value={f.label} onChange={e=>set('label',e.target.value)} minLength={2} maxLength={100} required />}</Field>
   <div className={css.fields}><DayField id="target-from" label="Contar vendas a partir de" value={f.fromDay} onChange={v=>set('fromDay',v)} /><DayField id="target-to" label={f.kind==='monthly'?'Até':'Até (opcional)'} value={f.toDay} min={f.fromDay||undefined} onChange={v=>set('toDay',v||null)} /></div>
   <Field id="target-reference" label="Contrato (opcional)">{()=> <Input id="target-reference" value={f.reference} maxLength={240} onChange={e=>set('reference',e.target.value)} />}</Field>
   <Field id="target-invoice" label="Link de pagamento (opcional)">{()=> <Input id="target-invoice" type="url" value={f.invoiceUrl} maxLength={1000} onChange={e=>set('invoiceUrl',e.target.value)} placeholder="https://…" />}</Field>
  </div>}
  {(action.error||companies.error)&&<Alert tone="danger" compact>{action.error??companies.error.message}</Alert>}
  <div className={css.actions}><Button variant="secondary" onClick={leave}>Cancelar</Button><Button type="submit" variant="primary" loading={action.pending} disabled={!valid}>Salvar cobrança</Button></div>
 </form></ResponsiveDialog>{discard&&<Discard close={()=>setDiscard(false)} discard={close} />}</>;
}
/**
 * Charging: the message goes by the team's own hand, with the amount, the day and the link already written, and then the charge is marked as made. One that was
 * already charged opens the receipt.
 */
export function ChargeForm({item,close,done}){
 const receive=item.status==='expected',action=useStaffAction(),[day,setDay]=useState(today()),[asking,ask]=useState(false),file=useStaffRead(receive?null:'companies/'+item.companyId);
 if(receive)return <InvoiceReceiptDialog id={item.id} close={close} done={done} />;
 if(asking)return <PhoneDialog file={file.data} close={()=>ask(false)} done={()=>{ask(false);file.retry();}} />;
 const link=safeProposalLink(item.invoiceUrl),contact=file.data?.contact,phone=contact?contact.phone:file.data?.openingPhone,name=(contact?.name??'').split(' ')[0],chat=day&&whatsappLink(phone,'Oi'+(name?', '+name:'')+'! Aqui é da Sales Analyzer. Segue a cobrança de '+brl(item.investmentCents)+' ('+item.label+'), com vencimento em '+dateLabel(day)+'.'+(link?' '+link:''));
 return <ResponsiveDialog open size="md" title="Cobrar" description={item.companyName+' · '+item.label} onClose={close}><form className={css.form} onSubmit={e=>{e.preventDefault();action.run('finance/targets/'+item.id+'/charge','POST',{action:'charge',day,reference:item.reference,version:item.version,entryVersion:item.entryVersion},done);}}>
  <ChartFigures items={[{label:'Valor a cobrar',value:brl(item.investmentCents)},{label:'O cliente já vendeu',value:brl(item.gainCents),color:'green'}]} />
  <DayField id="charge-day" label="Vence em" value={day} onChange={setDay} />
  <p className={css.muted}>Mande a cobrança para o cliente e depois toque em “Já cobrei”.</p>
  <div className={css.links}>{chat&&<ButtonLink size="sm" variant="secondary" icon={MessageCircle} href={chat} target="_blank" rel="noreferrer">Chamar no WhatsApp</ButtonLink>}{file.data&&!chat&&day&&<Button size="sm" variant="secondary" icon={Phone} onClick={()=>ask(true)}>Adicionar telefone</Button>}{link&&<ButtonLink size="sm" variant="secondary" icon={ExternalLink} href={link} target="_blank" rel="noopener noreferrer">Abrir link de pagamento</ButtonLink>}</div>
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}<div className={css.actions}><Button variant="secondary" onClick={close}>Cancelar</Button><Button type="submit" variant="primary" loading={action.pending} disabled={!day}>Já cobrei</Button></div>
 </form></ResponsiveDialog>;
}
