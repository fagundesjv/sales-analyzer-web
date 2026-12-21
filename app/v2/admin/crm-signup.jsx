"use client";
import {useState} from 'react';
import {Alert,Button,Input} from '@content-ventures/design-system/v3';
import {Link2} from 'lucide-react';
import {Menu} from '../../../src/ui/os/menu';
import css from './crm.module.css';

/** The sign-up links a seller hands out, in a button of the page: the lead comes to the one who copied, or is dealt among the sellers. */
export function SignupLinks({signupRef}){
 const [copied,setCopied]=useState(''),[manual,setManual]=useState('');
 if(!signupRef)return null;
 async function copy(personal){
  const link=new URL('/criar-conta',window.location.origin);
  if(personal)link.searchParams.set('ref',signupRef);
  setManual('');setCopied('');
  try{await navigator.clipboard.writeText(link.href);setCopied(personal?'Link individual copiado.':'Link geral copiado.');}
  catch{setManual(link.href);}
 }
 return <><Menu label="Links de cadastro" side="bottom" width={260} sections={[{items:[{label:'Copiar meu link de cadastro',icon:Link2,onSelect:()=>copy(true)},{label:'Copiar link geral',icon:Link2,onSelect:()=>copy(false)}]}]} trigger={trigger=><Button variant="secondary" icon={Link2} {...trigger}>Links de cadastro</Button>} />
  {(copied||manual)&&<div className={css.corner}><Alert tone={manual?'info':'success'} compact onDismiss={()=>{setCopied('');setManual('');}}>{manual?<label>Copie o endereço de cadastro<Input readOnly value={manual} onFocus={e=>e.target.select()} /></label>:<span role="status">{copied}</span>}</Alert></div>}</>;
}
