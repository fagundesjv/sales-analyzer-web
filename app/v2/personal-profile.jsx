"use client";

import {useRef,useState} from "react";
import {Alert,Avatar,Button,CodeInput,Field,Input,PasswordField} from "@content-ventures/design-system/v3";
import {useV2Action,useV2Read} from "../../lib/v2-client";
import {DetailPage,DetailSection,DetailText} from "../../src/ui/os/detail";
import {ReadState} from "./read-state";
import s from "./settings-forms.module.css";

// Canvas can add a color profile (VP8X). Keep just the square pixels, removing ancillary chunks.
function pixels(url){
  if(!url.startsWith("data:image/webp;base64,"))return null;
  const bytes=Uint8Array.from(atob(url.split(",")[1]),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  for(let offset=12;offset+8<=bytes.length;){
    const size=view.getUint32(offset+4,true),end=offset+8+size+size%2;
    if(end>bytes.length)return null;
    if(view.getUint32(offset)===0x56503820){
      const raster=new Uint8Array(12+end-offset);
      raster.set(bytes.subarray(0,12));
      raster.set(bytes.subarray(offset,end),12);
      new DataView(raster.buffer).setUint32(4,raster.length-8,true);
      return "data:image/webp;base64,"+btoa(String.fromCharCode(...raster));
    }
    offset=end;
  }
  return null;
}

async function smallPhoto(file){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)
    throw Error("Selecione uma foto JPG, PNG ou WebP de até 5 MB.");
  const picture=await createImageBitmap(file);
  try{
    const side=Math.min(picture.width,picture.height);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext("2d",{alpha:false});
    ctx.drawImage(picture,(picture.width-side)/2,(picture.height-side)/2,side,side,0,0,96,96);
    for(const quality of [0.85,0.68,0.45,0.28]){
      const encoded=pixels(canvas.toDataURL("image/webp",quality));
      if(encoded&&encoded.length<=6400)return encoded;
    }
    throw Error("Não foi possível preparar essa foto. Escolha outra imagem.");
  }finally{picture.close();}
}

export function PersonalProfile({context,onSaved,onRecover}){
  const profile=useV2Read("profile",context);
  return <ReadState read={profile}>{initial=>
    <Editor initial={initial} context={context} onSaved={onSaved} onRecover={onRecover}/>}
  </ReadState>;
}

function Editor({initial,context,onSaved,onRecover}){
  const save=useV2Action(context),file=useRef(null);
  const [name,setName]=useState(initial.name),[phone,setPhone]=useState(initial.phone??"");
  const [photo,setPhoto]=useState(initial.photo),[email,setEmail]=useState(initial.email);
  const [message,setMessage]=useState(""),[issue,setIssue]=useState(""),[busy,setBusy]=useState(false);
  async function pick(event){
    const selected=event.target.files[0];
    if(!selected)return;
    event.target.value="";
    setIssue("");setMessage("");setBusy(true);
    try{setPhoto(await smallPhoto(selected));}
    catch(e){setIssue(e instanceof DOMException?"Foto inválida. Escolha outra imagem.":e.message);}
    finally{setBusy(false);}
  }
  function submit(event){
    event.preventDefault();setMessage("");
    if(busy)return;
    save.run("profile","PATCH",{name,phone:phone||null,photo},data=>{
      onSaved(data);setName(data.name);setPhone(data.phone??"");setMessage("Perfil salvo.");
    });
  }
  return <DetailPage title="Meu perfil" leading={<Avatar name={name||initial.name} src={photo||undefined}
    imageState={photo?"loaded":undefined} size="lg" decorative/>}
    description="Seus dados pessoais valem para todas as empresas em que você tem acesso.">
    <DetailSection title="Dados pessoais">
      <form className={s.company} onSubmit={submit} onChange={()=>setMessage("")}>
        <div className={s.pause}>
          <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} aria-label="Foto do perfil"/>
          <Button type="button" disabled={save.pending||busy} onClick={()=>file.current?.click()}>{photo?"Trocar foto":"Adicionar foto"}</Button>
          {photo&&<Button type="button" disabled={save.pending||busy} variant="ghost" onClick={()=>{setPhoto(null);setIssue("");setMessage("");}}>Remover foto</Button>}
        </div>
        {issue&&<Alert role="alert" tone="danger">{issue}</Alert>}
        <div className={s.fields}>
          <Field label="Nome pessoal" id="me-name">{()=><Input id="me-name" autoComplete="name" required minLength={2} maxLength={100}
            value={name} disabled={save.pending} onChange={event=>setName(event.target.value)}/>}</Field>
          <Field label="Telefone pessoal" id="me-phone">{()=><Input id="me-phone" type="tel" autoComplete="tel" maxLength={28}
            value={phone} disabled={save.pending} onChange={event=>setPhone(event.target.value)}/>}</Field>
        </div>
        {save.error&&<Alert role="alert" tone="danger">{save.error}</Alert>}
        <div className={s.pause}>
          <Button type="submit" variant="primary" disabled={busy||name.trim().length<2} loading={save.pending}>Salvar perfil</Button>
          {message&&<span role="status">{message}</span>}
        </div>
      </form>
    </DetailSection>
    <DetailSection title="E-mail de acesso">
      <DetailText>{email}</DetailText>
      {initial.canChangeEmail&&<ChangeEmail pendingEmail={initial.pendingEmail} context={context} onChange={data=>{setEmail(data.email);onSaved(data);}}/>}
    </DetailSection>
    <DetailSection title="Senha">
      <DetailText>Para recuperar a senha, saia da conta e solicite o código pelo e-mail de acesso.</DetailText>
      <Button variant="secondary" onClick={onRecover}>Sair e recuperar senha</Button>
    </DetailSection>
  </DetailPage>;
}

function ChangeEmail({context,onChange,pendingEmail}){
  const [step,setStep]=useState(pendingEmail?"verify":"start"),[email,setEmail]=useState(pendingEmail??""),[code,setCode]=useState("");
  const action=useV2Action(context);
  const [password,setPassword]=useState("");
  function request(event){
    event.preventDefault();
     action.run("profile/email","POST",{email,password},()=>setStep("verify"),{retryKey:crypto.randomUUID()});
    setPassword("");
  }
  function confirm(event){
    event.preventDefault();
    if(code.length!==6)return;
    action.run("profile/email/confirm","POST",{email,code},data=>{
      setCode("");setEmail("");setStep("done");onChange(data);
    },{retryKey:crypto.randomUUID(),onFailure:()=>setCode("")});
  }
  if(step==="start"||step==="done")return <>
    {step==="done"&&<p role="status">E-mail confirmado. Use o novo endereço no próximo acesso.</p>}
    <Button variant="secondary" onClick={()=>setStep("ask")}>Trocar e-mail</Button>
  </>;
  return <form className={s.company} onSubmit={step==="ask"?request:confirm}>
    {step==="ask"?<div className={s.fields}>
      <Field id="me-email" label="Novo e-mail">{()=><Input id="me-email" type="email" autoComplete="email" required
        value={email} maxLength={254} onChange={event=>setEmail(event.target.value)} disabled={action.pending}/>}</Field>
      <Field id="me-pass" label="Senha atual">{()=><PasswordField id="me-pass" name="password" autoComplete="current-password" value={password} onValueChange={setPassword} required/>}</Field>
    </div>:<>
      {pendingEmail===email&&<DetailText>A equipe da Sales Analyzer solicitou esta troca. Só confirme se foi você quem pediu. Nunca compartilhe o código.</DetailText>}
      <DetailText>Digite o código enviado para {email}. Ele vale por 10 minutos. A confirmação encerra suas outras sessões.</DetailText>
      <CodeInput label="Código de confirmação" value={code} onChange={setCode} disabled={action.pending}/>
    </>}
    {action.error&&<Alert role="alert" tone="danger">{action.error}</Alert>}
    <div className={s.pause}>
      <Button type="submit" variant="primary" loading={action.pending} disabled={step==="verify"&&code.length!==6}>
        {step==="ask"?"Enviar código":"Confirmar novo e-mail"}
      </Button>
      <Button type="button" variant="ghost" disabled={action.pending} onClick={()=>{action.clearError();setCode("");setPassword("");setStep("start");}}>Cancelar</Button>
    </div>
  </form>;
}
