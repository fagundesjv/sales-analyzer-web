"use client";
import {useState} from 'react';
import {Button,Select,Textarea} from '@content-ventures/design-system/v3';
import {channels,salesGuide} from '../../../lib/crm-playbook.mjs';
import {crmStages} from '../../../lib/internal-console-rules.mjs';
import css from './crm.module.css';

export function Playbook({stage}){
 const [channel,setChannel]=useState(channels[0]),[notice,setNotice]=useState('');
 const [step,setStep]=useState(stage);
 const {question,message}=salesGuide(step,channel);
 async function copy(){
  try{await navigator.clipboard.writeText(message);setNotice('Texto copiado.');}
  catch{setNotice('Selecione o texto acima para copiar.');}
 }
 return <section className={css.section} aria-label="Playbook de vendas">
  <h3>Preparar contato</h3>
  <p className={css.muted}>Experimente outra etapa sem alterar a negociação. Revise o texto antes de usar. Não há envio automático aqui.</p>
  <div className={css.fields}>
   <label>Etapa<Select label="Etapa do roteiro" value={step} options={crmStages} onChange={v=>{setStep(v);setNotice('');}} /></label>
   <label>Canal<Select label="Canal do roteiro" value={channel} options={channels.map(value=>({value,label:value}))} onChange={v=>{setChannel(v);setNotice('');}} /></label>
  </div>
  <h4>Pergunta para a conversa</h4><p>{question}</p>
  <label>Texto sugerido<Textarea rows={7} readOnly value={message} onFocus={e=>e.target.select()} /></label>
  <div className={css.actions}><span role="status">{notice}</span><Button onClick={copy}>Copiar texto</Button></div>
 </section>;
}
