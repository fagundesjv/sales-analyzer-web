"use client";
import {useState} from 'react';
import {Alert,Button,ChartCard,ChartFigures,DataTable,Input} from '@content-ventures/design-system/v3';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction} from '../../../lib/staff-client';
import {brl,monthLabel} from '../../../lib/internal-console-rules.mjs';
import css from './console.module.css';

export function CostReport({report:r,label="Custos da cópia"}){
 return <div className={css.form}>
  <ChartFigures items={[{label:'Confirmados',value:brl(r.actualCents)},{label:'Estimativas',value:brl(r.estimateCents)},{label:'Sem valor',value:r.missing},{label:'Créditos',value:r.credits}]} />
  {r.missingFx&&<Alert tone="warning">Cotação ausente. Confira o câmbio antes de fechar.</Alert>}
  {r.differences>0?<Alert tone="warning">{r.differences} conversões diferem do arquivo de origem. Confira os valores.</Alert>:
   <p>Sem diferenças nos valores comparáveis. {r.rate?'USD/BRL '+r.rate.toLocaleString('pt-BR',{maximumFractionDigits:8}):'Sem câmbio informado'} · Tarifa {r.fee??0}%</p>}
  <DataTable label={label} rows={r.lines} rowKey={line=>line.provider} columns={[
   {key:'provider',header:'Serviço',render:l=><span>{l.provider}{l.recurring?' · recorrente':''}</span>},
   {key:'original',header:'Original',render:l=>l.amount===null?'Sem valor':l.currency+' '+l.amount.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:6})},
   {key:'type',header:'Base',render:l=>l.amount===null?'Pendente':l.basis==='estimate'?'Estimativa':l.amount<0?'Crédito':'Confirmado'},
   {key:'amount',header:'Em reais',render:l=><span>{brl(l.brlCents)}{l.originalBrlCents!==l.brlCents&&' · V1 '+brl(l.originalBrlCents)}</span>}
  ]}/>
 </div>;
}
export function CostCopy({current,refresh}){
 const [open,show]=useState(false),[notice,notify]=useState('');
 const month=current.month,closed=month<new Date().toISOString().slice(0,7);
 if(!closed&&!current.costImport)return null;
 return <ChartCard titleAs="h2" title="Histórico da V1" description={'Conciliação de '+monthLabel(month)+'. A cópia não altera os serviços manuais nem o caixa.'}
  actions={closed?<Button size="sm" variant="secondary" onClick={()=>show(true)}>Importar CSV da V1</Button>:null}>
  {notice&&<p role="status">{notice}</p>}
  {current.costImport?<CostReport report={current.costImport.report}/>:<p>Este mês ainda não tem uma cópia.</p>}
  {open&&<ImportDialog month={month} previous={current.costImport?.revision??null} close={()=>show(false)} saved={changed=>{show(false);notify(changed?'Cópia conferida e salva.':'A mesma cópia já estava salva.');refresh();}}/>}
 </ChartCard>;
}
function ImportDialog({month,previous,close,saved}){
 const action=useStaffAction(),[prepared,prepare]=useState(null),[error,setError]=useState(''),[reading,load]=useState(false);
 async function select(event){
  const file=event.target.files?.[0];prepare(null);action.clear();setError('');
  if(!file)return;
  if(file.size>240000){setError('Escolha um CSV mensal de até 240 KB.');return;}
  load(true);
  try{
   const csv=await file.text();
   await action.run('finance/import','POST',{month,csv,previous,apply:false},response=>prepare({csv,...response}));
  }catch{setError('Não foi possível ler o arquivo.');}
  finally{load(false);}
 }
 return <ResponsiveDialog open size="lg" title="Conferir custos" description={'Use a exportação da V1 de '+monthLabel(month)+'. Confira os campos antes de salvar.'} onClose={close}>
  <div className={css.form}>
   <label>Arquivo mensal<Input type="file" accept=".csv,text/csv" disabled={reading||action.pending} onChange={select}/></label>
   {prepared&&<CostReport report={prepared.report}/>}
   {prepared&&previous&&<p>{prepared.revision===previous?'Arquivo idêntico à cópia salva.':'A nova cópia vai substituir a anterior na consulta deste mês.'}</p>}
   {(error||action.error)&&<Alert tone="danger">{error||action.error}</Alert>}
   <div className={css.toolbar}><Button variant="secondary" onClick={close}>Cancelar</Button>
    <Button disabled={!prepared||reading} loading={action.pending} onClick={()=>action.run('finance/import','POST',{month,csv:prepared.csv,apply:true,previous},r=>saved(r.saved))}>Salvar cópia</Button></div>
  </div>
 </ResponsiveDialog>;
}
