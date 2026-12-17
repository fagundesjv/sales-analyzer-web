"use client";
import {useState} from 'react';
import {Button,Select} from '@content-ventures/design-system/v3';
import {dateLabel} from '../../../lib/crm-work-rules.mjs';
import {brl} from '../../../lib/internal-console-rules.mjs';
import css from './crm.module.css';

export function ProposalVersions({proposal,history=[]}){
 const [selected,choose]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const versions=[proposal,...history.filter(item=>item.id===proposal.id)];
 const item=versions.find(v=>String(v.version)===selected)??proposal;
 const ready=item.validUntil&&item.scope?.trim()&&item.description?.trim()&&item.amountCents!=null&&item.number;
 async function download(){
  setBusy(true);setError('');
  try{const {downloadProposal}=await import('../../../lib/crm-proposal-pdf.mjs');await downloadProposal(item);}
  catch(e){setError(e.message==='unsupported'?'Há caracteres incompatíveis com a fonte da proposta. Confira o texto.':'Não foi possível gerar o PDF. Tente novamente.');}
  finally{setBusy(false);}
 }
 return <div className={css.section}>
  {versions.length>1?<Select label={'Versão da proposta '+proposal.title} value={String(item.version)} onChange={value=>{choose(value);setError('');}}
   options={versions.map(v=>({value:String(v.version),label:'Versão '+v.version+' · '+brl(v.amountCents)}))} />:<small>Versão {item.version}</small>}
  {ready?<><small>SA-{item.number} · Válida até {dateLabel(item.validUntil)}</small>
   <Button variant="secondary" size="sm" loading={busy} onClick={download}>Baixar PDF v{item.version}</Button></>:
   <small>O PDF exige valor, validade, escopo e condições na mesma versão.</small>}
  {error&&<span role="alert">{error}</span>}
 </div>;
}
