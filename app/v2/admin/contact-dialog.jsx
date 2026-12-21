"use client";
import {useState} from "react";
import {Alert,Checkbox,Field,Input} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction,useStaffRead} from "../../../lib/staff-client";
import {Buttons,Failed,Loading,Why} from "./parts";
import css from "./staff.module.css";

export function ContactDialog({person,close,done}){
  const path="people/"+person.id+"/contact",read=useStaffRead(path);
  return <ResponsiveDialog open size="sm" title={"Corrigir cadastro de "+person.name} onClose={close}>
    {read.error?<Failed error={read.error} retry={read.retry}/>:read.data?
      <Correction path={path} data={read.data} done={done} close={close}/>:<Loading label="Conferindo cadastro…"/>}
  </ResponsiveDialog>;
}

function Correction({path,data,done,close}){
  const [email,setEmail]=useState(data.email),[phone,setPhone]=useState(data.phone??"");
  const [reason,setReason]=useState(""),[confirmed,setConfirmed]=useState(false),action=useStaffAction();
  const address=email.trim().toLowerCase(),mobile=phone.trim()||null;
  const changesEmail=address!==data.email;
  const change=set=>event=>{setConfirmed(false);set(event.target.value);};
  function submit(event){
    event.preventDefault();
    if(!confirmed||action.pending)return;
    action.run(path,"PATCH",{currentEmail:data.email,currentPhone:data.phone,email:address,phone:mobile,reason:reason.trim(),confirmed},
      result=>done(result.emailPending?(result.phoneChanged?"Telefone salvo. ":"")+"O titular deve confirmar o novo e-mail em Meu perfil.":"Telefone salvo.")());
  }
  return <form className={css.dialog} onSubmit={submit}>
    <p>Esta correção vale para todos os clientes da pessoa. As linhas, os papéis e o histórico serão mantidos.</p>
    <Field id="contact-phone" label="Telefone pessoal">{()=><Input id="contact-phone" type="tel" autoComplete="off" maxLength={28}
      value={phone} onChange={change(setPhone)} disabled={action.pending}/>}</Field>
    <Field id="contact-address" label="E-mail de acesso">{()=><Input id="contact-address" type="email" required autoComplete="off" maxLength={254}
      value={email} onChange={change(setEmail)} disabled={action.pending}/>}</Field>
    {changesEmail&&<p>O e-mail atual continua válido até o titular usar o código em Meu perfil. Ele tem dez minutos. Não peça o código.</p>}
    <Why value={reason} onChange={value=>{setReason(value);setConfirmed(false);}}/>
    <Checkbox label="Conferi a pessoa e os novos dados" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
    {action.error&&<Alert role="alert" tone="danger" compact>{action.error}</Alert>}
    <Buttons pending={action.pending} disabled={!confirmed||reason.trim().length<3||(!changesEmail&&mobile===data.phone)}
      submit={changesEmail?"Solicitar confirmação":"Salvar telefone"} close={close}/>
  </form>;
}
