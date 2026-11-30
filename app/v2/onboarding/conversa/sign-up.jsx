"use client";
import {Alert, Button, CodeInput, Field, Input, PasswordField} from "@content-ventures/design-system/v3";
import {passwordRules} from "../../../../lib/onboarding-signup";
import {AccountProblem, Terms} from "../shared";
import {Answer, Chat, Composer, Quote, Say, Slot} from "./chat";

const titles = {email:"Crie sua conta",code:"Digite o código",account:"Último passo do cadastro"};
const TextSlot = ({field, label, grow}) => <Slot grow={grow}><Field id={field.id} label={label || field.label} error={field.error} hint={field.hint}>{({describedBy,invalid}) => <Input {...field.input}
  value={field.value} invalid={invalid} aria-describedby={describedBy} onChange={event => field.set(event.target.value)} />}</Field></Slot>;

export function ConversationSignUp({flow, useForm}) {
  const {step,values,code} = flow, first = values.name.trim().split(/\s+/)[0];
  const messages = <>
    <Say>Oi! Eu sou a Zoe. Leio as conversas de venda da loja e mostro quem está esperando resposta.</Say>
    <Quote example who="Marina Costa, segunda 11:05" text="vcs parcelam em quantas vezes?">Ela já tinha recebido o preço e está esperando resposta.</Quote>
    <Say>Vamos abrir a sua conta? São 7 dias de teste, que contam de quando o WhatsApp conectar. Como você se chama e qual é o seu e‑mail de trabalho?</Say>
    {step !== "email" && <><Answer>{values.name}, {values.email}</Answer><Say>{flow.noCode ? "Prazer, " + first + "." : "Prazer, " + first + ". Mandei um código de 6 números para o seu e‑mail. Pode colar aqui."}</Say></>}
    {step === "account" && <>{!flow.noCode && <Answer>Código confirmado</Answer>}<Say>Qual é o nome da empresa? E crie uma senha para entrar depois. Ela não aparece na conversa.</Say></>}
  </>;
  const password = flow.field("password");
  const alert = flow.error && <Alert tone="danger" role="alert" compact>{flow.error}</Alert>;
  const composer = step === "email" ? <Composer columns={2} onSubmit={flow.submitIdentity} pending={flow.pending} below={flow.accept || alert ? <>{flow.accept && <Terms field={flow.field("accepted")} />}{alert}</> : undefined}>
      <TextSlot field={flow.field("name")} label="Nome" /><TextSlot grow field={flow.field("email")} label="E-mail de trabalho" /></Composer> :
    step === "code" ? <Composer onSubmit={event => {event.preventDefault();code.verify();}} pending={code.state === "verifying"} disabled={code.closed || code.value.length < 6}
      below={<>{code.problem && <Alert tone={code.closed ? "attention" : "danger"} role="alert" compact>{code.problem}</Alert>}
        {code.notice && <Alert tone="success" role="status" compact>{code.notice}</Alert>}
        <span><Button variant={code.closed ? "primary" : "secondary"} size="sm" loading={code.resending} disabled={!!code.wait} onClick={code.resend}>{code.wait ? "Novo código em " + code.wait : code.closed ? "Enviar novo código" : "Reenviar código"}</Button>
          <Button variant="ghost" size="sm" onClick={flow.backToEmail}>Trocar e-mail</Button></span>
        <p>{code.lasts && code.lasts + " "}Não chegou? Confira o spam. Se você já tem conta, enviamos um aviso para entrar.</p></>}>
      <Slot grow><CodeInput value={code.value} onChange={code.set} onComplete={code.verify} status={code.state} disabled={code.closed} label="Código de 6 dígitos" autoFocus={!code.closed} message={code.message} /></Slot></Composer> :
    <Composer columns={2} onSubmit={flow.submitAccount} pending={flow.pending} below={(flow.error || flow.terms) && <>{flow.terms && <Terms field={flow.field("accepted")} />}<AccountProblem flow={flow} /></>}>
      <TextSlot field={flow.field("company")} /><input type="email" name="username" autoComplete="username" value={values.email} readOnly hidden />
      <Slot grow><Field id={password.id} label={password.label} error={password.error}>{({describedBy,invalid}) => <PasswordField {...password.input} value={password.value} onValueChange={password.set}
        requirements={passwordRules} invalid={invalid} aria-describedby={describedBy} />}</Field></Slot></Composer>;
  const back = step === "email" ? undefined : flow.backToEmail;
  return <Chat title={titles[step]} announce={step === "account"} focusOn="empresa" messages={messages} composer={composer} useForm={useForm} recordTitle={values.company.trim() || "Sua conta"}
    record={[{label:"Responsável",value:step === "email" ? "" : values.name,change:back},{label:"E-mail",value:step === "email" ? "" : values.email,change:back},{label:"Empresa",value:values.company.trim()},
      {label:"O que vende"},{label:"Site ou Instagram"},{label:"CNPJ"},{label:"Horário"},{label:"WhatsApp"}]}
    corner={<a href="/">Entrar</a>} foot={<span>Já tem conta? <a href="/">Entrar</a></span>} />;
}
