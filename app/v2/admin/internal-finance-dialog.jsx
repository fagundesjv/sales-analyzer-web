"use client";
import {useState} from 'react';
import {Alert,Button,Checkbox,Field,Input,Select} from '@content-ventures/design-system/v3';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {cents,decimal,editAmount,today} from '../../../lib/internal-console-rules.mjs';
import css from './console.module.css';

const currencies=[{value:'BRL',label:'Real (BRL)'},{value:'USD',label:'Dólar (USD)'}];
const titles={service:'Serviço',cost:'Custo do mês',entry:'Lançamento financeiro',settings:'Câmbio e orçamento'};
function initial(kind,r,s){
 if(kind==='service')return{name:r?.name??'',category:r?.category??'Infraestrutura',currency:r?.currency??'USD',archived:r?.archived??false};
 if(kind==='cost')return{amount:editAmount(r.record?.amount_cents),currency:r.record?.currency??r.currency,basis:r.record?.basis??'actual',reference:r.record?.reference??'',recurring:r.record?.recurring??false};
 if(kind==='settings')return{usdBrl:String(s.settings.manual.usdBrl??''),budget:editAmount(s.settings.manual.budgetCents),cardFee:String(s.settings.manual.cardFee??'')};
 return{description:r?.description??'',category:r?.category??'Assinaturas',direction:r?.direction??'revenue',currency:r?.currency??'BRL',amount:editAmount(r?.amount_cents),day:r?.day??today(),status:r?.status??'expected',reference:r?.reference??'',companyId:r?.company_id??null};
}
export function FinanceDialog({kind,record,month,snapshot,close,done}){
 const [form,setForm]=useState(()=>initial(kind,record,snapshot)),[localError,setLocalError]=useState(null),action=useStaffAction(),[q,setQ]=useState('');
 const companies=useStaffRead(kind==='entry'?'companies?q='+encodeURIComponent(q):null),set=(key,value)=>setForm(f=>({...f,[key]:value}));
 function save(event){event.preventDefault();setLocalError(null);let payload={...form},path,method=record?'PUT':'POST';
  if(kind==='settings'){
   const fx=form.usdBrl===''?null:decimal(form.usdBrl),fee=form.cardFee===''?null:decimal(form.cardFee),budget=cents(form.budget);
   if((form.usdBrl!==''&&(fx===null||fx<=0||fx>=10000))||(form.cardFee!==''&&(fee===null||fee>100))||!Number.isFinite(budget??0)){setLocalError('Confira o câmbio, o orçamento e a taxa.');return;}
   payload={month,usdBrl:fx,budgetCents:budget,cardFee:fee,version:snapshot.settings.version};path='finance/settings';method='PUT';
  }else if(kind==='cost'||kind==='entry'){
   const amount=cents(form.amount);if(amount===null||!Number.isFinite(amount)||(kind==='entry'&&amount===0)){setLocalError('Informe um valor válido com até duas casas decimais.');return;}
   payload.amountCents=amount;delete payload.amount;
   if(kind==='cost'){payload.month=month;payload.version=record.ownVersion;path='finance/services/'+record.id+'/cost';method='PUT';}
   else{path='finance/entries'+(record?'/'+record.id:'');if(record)payload.version=record.version;}
  }else{path='finance/services'+(record?'/'+record.id:'');if(record)payload.version=record.version;}
  action.run(path,method,payload,done);
 }
 const inputs=(key,label,props={})=><Field key={key} id={'fin-'+key} label={label}>{()=> <Input id={'fin-'+key} value={form[key]} onChange={e=>set(key,e.target.value)} {...props} />}</Field>;
 const companyOptions=[{value:'',label:'Sem vínculo com cliente'},...(companies.data?.items??[]).map(c=>({value:c.id,label:c.name}))];
 if(form.companyId&&!companyOptions.some(x=>x.value===form.companyId))companyOptions.push({value:form.companyId,label:'Empresa vinculada'});
 return <ResponsiveDialog open size="md" title={titles[kind]} description={kind==='settings'?'Câmbio é próprio deste mês. Orçamento e taxa podem ser herdados do último mês informado.':`Competência: ${month}`} onClose={close}>
  <form onSubmit={save} className={css.form}>
   {kind==='settings'?<>
    {inputs('usdBrl','Câmbio USD → BRL deste mês',{inputMode:'decimal',placeholder:'Não informado'})}
    {inputs('budget','Orçamento mensal (R$)',{inputMode:'decimal',placeholder:'Herdar último orçamento'})}
    {inputs('cardFee','IOF e spread do cartão (%)',{inputMode:'decimal',placeholder:'Herdar última taxa'})}
    <p className={css.note}>Sem câmbio, valores em dólar ficam sem conversão. Não há cotação automática conectada nesta versão.</p>
   </>:<>
    {kind==='service'?<>{inputs('name','Nome do serviço',{required:true,minLength:2,maxLength:100})}{inputs('category','Categoria',{required:true,minLength:2,maxLength:80})}</>:kind==='entry'?<>
     {inputs('description','Descrição',{required:true,minLength:2,maxLength:140})}{inputs('category','Categoria',{required:true,minLength:2,maxLength:80})}
     <label>Tipo<Select label="Tipo do lançamento" value={form.direction} onChange={v=>set('direction',v)} options={[{value:'revenue',label:'Receita'},{value:'expense',label:'Despesa'}]} /></label>
     {inputs('day','Data',{type:'date',required:true})}
     <label>Situação<Select label="Situação do lançamento" value={form.status} onChange={v=>set('status',v)} options={[{value:'expected',label:'Previsto'},{value:'paid',label:'Confirmado'},{value:'void',label:'Cancelado'}]} /></label>
     {inputs('q','Buscar cliente',{value:q,type:'search',maxLength:80,onChange:e=>setQ(e.target.value)})}
     <label>Cliente (opcional)<Select label="Cliente do lançamento" value={form.companyId??''} options={companyOptions} onChange={v=>set('companyId',v||null)} /></label>
    </>:null}
    {kind!=='service'&&inputs('amount','Valor na moeda original',{inputMode:'decimal',required:true})}
    <label>Moeda<Select label="Moeda" value={form.currency} onChange={v=>set('currency',v)} options={currencies} /></label>
    {kind==='cost'&&<><label>Base do custo<Select label="Base do custo" value={form.basis} onChange={v=>set('basis',v)} options={[{value:'actual',label:'Confirmado'},{value:'estimate',label:'Estimativa'}]} /></label><Checkbox label="Repetir nos próximos meses" checked={form.recurring} onChange={e=>set('recurring',e.target.checked)} /></>}
    {kind==='service'&&record&&<Checkbox label="Arquivar serviço" checked={form.archived} onChange={e=>set('archived',e.target.checked)} />}
    {kind!=='service'&&inputs('reference','Referência / comprovante (opcional)',{maxLength:240})}
   </>}
   {(localError||action.error)&&<Alert tone="danger" role="alert" compact>{localError??action.error}</Alert>}
   <div className={css.actions}><Button variant="secondary" disabled={action.pending} onClick={close}>Cancelar</Button><Button type="submit" variant="primary" loading={action.pending}>Salvar</Button></div>
  </form>
 </ResponsiveDialog>;
}
