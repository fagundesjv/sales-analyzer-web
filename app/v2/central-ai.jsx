"use client";
import {useEffect, useState} from "react";
import {Alert, Button, ButtonLink, Field, Input, PasswordField} from "@content-ventures/design-system/v3";
import {Cpu} from "lucide-react";
import {DetailPage, DetailText} from "../../src/ui/os/detail";
import {Pills} from "../../src/ui/os/pills";
import {useV2Action, useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {AiCatalog} from "./central-ai-catalog";
import {AiRoutes} from "./central-ai-routes";
import {AiOverview} from "./central-ai-overview";
import css from "./central-ai.module.css";
import {AccessPage} from "./onboarding/access-page";
import access from "./onboarding/access.module.css";

function StaffLogin({done}) {
  const action = useV2Action();
  const [password,setPassword] = useState("");
  return <AccessPage audience="ai" footer={<a href="#dashboard">Voltar ao produto</a>}>
    <form className={access.form} onSubmit={event=>{
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      action.run("staff/auth/session","POST",{email:form.get("email").trim(),password},done);
    }}>
      <div className={access.head}><h1>Central de IA</h1><p>Entre com sua conta da equipe administrativa.</p></div>
      <div className={access.fields}>
        <Field id="ai-email" label="E-mail">{() => <Input id="ai-email" name="email" type="email" required autoComplete="username"
          placeholder="voce@empresa.com" autoCapitalize="none" spellCheck={false} />}</Field>
        <Field id="ai-password" label="Senha">{() => <PasswordField id="ai-password" name="password" required autoComplete="current-password"
          placeholder="Digite sua senha" value={password} onValueChange={setPassword} />}</Field>
      </div>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Button type="submit" variant="primary" size="lg" disabled={action.pending}>{action.pending ? "Entrando…" : "Entrar na Central"}</Button>
    </form>
  </AccessPage>;
}

function StaffFactor({session,done}) {
  const action=useV2Action(), enroll=session.secondFactor.state==="enroll";
  const [secret,setSecret]=useState(null), [reserve,setReserve]=useState(null);
  if (reserve) return <div className={access.form}>
    <div className={access.head}><h1>Guarde seus códigos de reserva</h1>
      <p>Cada código vale uma vez. Guarde em um local privado antes de continuar.</p></div>
    <pre className={access.secret}>{reserve.reserveCodes.join("\n")}</pre>
    <Button variant="primary" size="lg" onClick={()=>done(reserve.session)}>Continuar para a Central</Button>
  </div>;
  return <div className={access.form}>
    <div className={access.head}><h1>{enroll ? "Configurar segundo fator" : "Confirmar segundo fator"}</h1>
      {secret && <><p>Adicione esta chave ao seu aplicativo autenticador.</p><code className={access.secret}>{secret.secret}</code></>}
    </div>
    {enroll && !secret && <Button variant="primary" size="lg" onClick={()=>action.run("staff/factor/secret","POST",{},setSecret)}>Preparar autenticador</Button>}
    {(!enroll || secret) && <form className={access.form} onSubmit={event=>{
      event.preventDefault();const code=new FormData(event.currentTarget).get("code");
      action.run("staff/factor","POST",{code},value=>value.reserveCodes ? setReserve(value) : done(value.session));
    }}>
      <div className={access.fields}>
        <Field id="ai-code" label="Código do autenticador ou de reserva">{() => <Input id="ai-code" name="code" required autoComplete="one-time-code" maxLength={24} />}</Field>
      </div>
      <Button type="submit" variant="primary" size="lg" disabled={action.pending}>Confirmar código</Button>
    </form>}
    {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
  </div>;
}

function Library({staff}) {
  const [tab,setTab]=useState("routes"), [revision,setRevision]=useState(0);
  const catalog=useV2Read("staff/ai/catalog",undefined,revision);
  const refresh=()=>setRevision(v=>v+1);
  if (catalog.error?.status===404) return <DetailText>A biblioteca ainda não foi ativada neste ambiente.</DetailText>;
  return <>
    <Pills label="Áreas da Central de IA" value={tab} onChange={setTab} items={[
      {value:"routes",label:"Modelos por função"},{value:"catalog",label:"Biblioteca"},{value:"overview",label:"Custo e operação"},
    ]} />
    <ReadState read={catalog}>{data=>tab==="catalog" ? <AiCatalog data={data} refresh={refresh} /> :
      tab==="routes" ? <AiRoutes key={revision} catalog={data} /> : <AiOverview canEdit={data.canEdit} settings={data.settings} refreshCatalog={refresh} />}</ReadState>
    {staff.role!=="owner" && <DetailText>Seu perfil permite consultar as configurações.</DetailText>}
  </>;
}
export function CentralAi() {
  const [session,setSession]=useState(undefined), [revision,setRevision]=useState(0);
  useEffect(()=>{const expired=()=>setSession(null);window.addEventListener("sa2-staff-session-ended",expired);return()=>window.removeEventListener("sa2-staff-session-ended",expired);},[]);
  const read=useV2Read(session===undefined?"staff/session":null,undefined,revision), logout=useV2Action();
  const current=session===undefined?read.data:session;
  if (session===null || session===undefined && read.error?.status===401) return <StaffLogin done={setSession} />;
  if (!current) return <main className={css.central}><ReadState read={read} /></main>;
  const actions = <><ButtonLink href="#dashboard" variant="ghost" size="sm">Abrir produto</ButtonLink>
    <Button size="sm" variant="secondary" disabled={logout.pending} onClick={()=>logout.run("staff/session","DELETE",undefined,()=>setSession(null))}>Sair da Central</Button></>;
  const error = logout.error && <p role="alert">{logout.error}</p>;
  if (current.secondFactor.state!=="verified") return <AccessPage audience="ai" footer={<div className={access.links}>{actions}</div>}>
    <div className={access.form}>
      <p className={access.note}>{current.staff.name} · Central de IA</p>
      {error}
      <StaffFactor session={current} done={setSession} />
    </div>
  </AccessPage>;
  return <main className={css.central}>
    <DetailPage title="Central de IA" icon={Cpu} description={current.staff.name+" · Administração do motor da Zoe"} actions={actions}>
      {error}
      <Library key={current.staff.id} staff={current.staff} />
      {read.error?.status===403 && <Button onClick={()=>{setSession(undefined);setRevision(v=>v+1);}}>Conferir acesso</Button>}
    </DetailPage>
  </main>;
}
