"use client";
import {useState} from 'react';
import {Button,Input} from '@content-ventures/design-system/v3';
import {Link2} from 'lucide-react';
import css from './crm.module.css';

export function SignupLinks({signupRef}){
 const [copied,setCopied]=useState(''),[manual,setManual]=useState('');
 if(!signupRef)return null;
 async function copy(){
  const link=new URL('/criar-conta',window.location.origin);
  link.searchParams.set('ref',signupRef);
  setManual('');setCopied('');
  try{await navigator.clipboard.writeText(link.href);setCopied('Link individual copiado.');}
  catch{setManual(link.href);}
 }
 return <div className={css.section}>
  <div className={css.actions}>
   <Button variant="secondary" size="sm" icon={Link2} onClick={copy}>Copiar meu link de cadastro</Button>
   <span role="status" className={css.muted}>{copied||'Novos cadastros pelo seu link entram na sua carteira.'}</span>
  </div>
  {manual&&<label>Copie o endereço de cadastro<Input readOnly value={manual} onFocus={e=>e.target.select()} /></label>}
 </div>;
}
