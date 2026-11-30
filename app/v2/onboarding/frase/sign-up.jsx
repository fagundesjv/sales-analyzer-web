"use client";
import {useLayoutEffect, useRef, useState} from "react";
import {Alert, Button, LinkButton} from "@content-ventures/design-system/v3";
import {Check} from "lucide-react";
import {passwordRules} from "../../../../lib/onboarding-signup";
import {AccountProblem, Terms} from "../shared";
import {Blank, Count, Keep, Problems, Said, Screen} from "./sentence";
import s from "./sentence.module.css";

const titles = {email:"Crie sua conta",code:"Digite o código",account:"Último passo do cadastro"};
const blankOf = (field, hint, label) => {
  const {id,...input} = field.input;
  return {id,label:label || field.label,value:field.value,onValue:field.set,error:field.error,hint,...input};
};
function CodeBlank({code}) {
  const ref = useRef(null);
  useLayoutEffect(() => {if (!code.closed) ref.current?.focus();},[code.closed]);
  // A wrong code stays selected: the next digit takes its place.
  useLayoutEffect(() => {if (code.state === "invalid" || (code.state === "idle" && !code.value)) {ref.current?.focus();ref.current?.select();}},[code.state,code.value]);
  function change(text) {
    const digits = text.replace(/\D/g,"").slice(0,6);
    code.set(digits);
    if (digits.length === 6 && digits !== code.value) code.verify(digits);
  }
  return <Blank inputRef={ref} id="codigo" label="Código de 6 dígitos" hint="000 000" value={code.value.replace(/^(\d{3})(\d+)/,"$1 $2")} onValue={change} error={code.message} inputMode="numeric" autoComplete="one-time-code" maxLength={12}
    readOnly={code.state === "verifying"} disabled={code.closed} />;
}

export function SentenceSignUp({flow, useForm}) {
  const {step,values,code} = flow;
  const [shown,setShown] = useState(false);
  const login = <span>Já tem conta? <a href="/">Entrar</a></span>;
  const problems = fields => <Problems items={fields.filter(field => field.error).map(field => ({id:field.id,label:field.label,message:field.error}))} text={flow.error} />;
  const base = {phase:"green",title:titles[step],corner:login,useForm,pending:flow.pending};
  if (step === "email") {
    const name = flow.field("name"), email = flow.field("email"), accepted = flow.field("accepted");
    return <Screen {...base} announce={false} onSubmit={flow.submitIdentity} problems={problems([name,email])} below={flow.accept ? <Terms field={accepted} /> : undefined}
      actions={<Button type="submit" variant="primary" size="lg" loading={flow.pending}>Enviar código</Button>} sub="São 7 dias de teste, contados de quando você conectar o WhatsApp.">
      Meu nome é <Blank wrap {...blankOf(name,"seu nome")} /> e meu e‑mail de trabalho é <Keep><Blank {...blankOf(email,"voce@empresa.com.br")} />.</Keep></Screen>;
  }
  if (step === "code") return <Screen {...base} announce={false} onSubmit={event => {event.preventDefault();code.verify();}}
    problems={code.message && <Problems text={code.message} items={[]} />}
    below={<>{code.problem && <Alert tone={code.closed ? "attention" : "danger"} role="alert" compact>{code.problem}</Alert>}
      {code.notice && <Alert tone="success" role="status" compact>{code.notice}</Alert>}</>}
    actions={code.closed && !code.wait ? <Button variant="primary" size="lg" loading={code.resending} onClick={code.resend}>Enviar novo código</Button> :
      <Button type="submit" variant="primary" size="lg" loading={code.state === "verifying"} disabled={code.closed || code.value.length < 6}>Confirmar</Button>}
    sub={<>{code.wait ? <span className={s.wait}>Novo código em {code.wait}</span> : !code.closed && <LinkButton tone="inherit" size="md" disabled={code.resending} onClick={code.resend}>Reenviar código</LinkButton>}
      <span>{code.lasts && code.lasts + " "}Não chegou? Confira o spam. Se você já tem conta, enviamos um aviso para entrar.</span></>}>
    O código que chegou em <Said label={"Trocar o e-mail " + values.email} onClick={flow.backToEmail}>{values.email}</Said> é <Keep><CodeBlank code={code} />.</Keep></Screen>;
  const company = flow.field("company"), password = flow.field("password");
  return <Screen {...base} onSubmit={flow.submitAccount} problems={<Problems items={[company,password].filter(field => field.error).map(field => ({id:field.id,label:field.label,message:field.error}))} />}
    below={<><Count field={company} /><ul className={s.rules} aria-label="Requisitos da senha">{passwordRules.map(rule => <li key={rule.label} data-met={rule.test(password.value) || undefined}><Check size={15} aria-hidden="true" />{rule.label}<span className={s.hidden}>{rule.test(password.value) ? ", atendido" : ", falta"}</span></li>)}</ul>{flow.terms && <Terms field={flow.field("accepted")} />}<AccountProblem flow={flow} /></>}
    actions={<Button type="submit" variant="primary" size="lg" loading={flow.pending}>Criar conta</Button>} sub={<LinkButton tone="inherit" size="md" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Esconder senha" : "Mostrar senha"}</LinkButton>}>
    Minha empresa se chama <Blank wrap {...blankOf(company,"nome da empresa")} /><input type="email" name="username" autoComplete="username" value={values.email} readOnly hidden /> e a senha que eu escolhi é{" "}
    <Keep><Blank {...blankOf(password,"crie uma senha")} type={shown ? "text" : "password"} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} />.</Keep></Screen>;
}
