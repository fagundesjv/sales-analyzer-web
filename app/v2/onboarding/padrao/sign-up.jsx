"use client";
import {Alert, Button, CodeInput, ErrorSummary, Field, Input, PasswordField} from "@content-ventures/design-system/v3";
import {ArrowLeft} from "lucide-react";
import {passwordRules} from "../../../../lib/onboarding-signup";
import {AccessPage} from "../access-page";
import {AccountProblem, Terms, Title} from "../shared";
import {ThreadStrip} from "./scene";
import s from "../access.module.css";

const login = <>Já tem conta? <a href="/">Entrar</a></>;
const TextField = ({field, label}) => <Field id={field.id} label={label || field.label} error={field.error} hint={field.hint}>{({describedBy,invalid}) => <Input {...field.input}
  value={field.value} invalid={invalid} aria-describedby={describedBy} onChange={event => field.set(event.target.value)} />}</Field>;

function Identity({flow}) {
  return <form className={s.form} noValidate onSubmit={flow.submitIdentity} aria-busy={flow.pending}>
    <Title className={s.head} announce={false} lead="São 7 dias de teste, contados de quando você conectar o WhatsApp.">Crie sua conta</Title>
    {flow.summary && <ErrorSummary errors={flow.summary} focusKey={flow.tried} />}
    <div className={s.fields}><TextField field={flow.field("name")} label="Seu nome" /><TextField field={flow.field("email")} label="E-mail de trabalho" />{flow.accept && <Terms field={flow.field("accepted")} />}</div>
    {flow.error && <Alert tone="danger" role="alert" compact>{flow.error}</Alert>}
    <Button type="submit" variant="primary" size="lg" className={s.submit} loading={flow.pending}>Enviar código</Button>
  </form>;
}

function Code({flow}) {
  const {code} = flow;
  return <div className={s.form}>
    <Button className={s.back} variant="ghost" size="sm" icon={ArrowLeft} onClick={flow.backToEmail}>Trocar e-mail</Button>
    <Title className={s.head} announce={false} lead={<>Mandamos 6 números para <b>{flow.values.email}</b>.</>}>Digite o código</Title>
    <CodeInput value={code.value} onChange={code.set} onComplete={code.verify} status={code.state} disabled={code.closed} label="Código de 6 dígitos" autoFocus={!code.closed} message={code.message} />
    {code.problem && <Alert tone={code.closed ? "attention" : "danger"} role="alert" compact>{code.problem}</Alert>}
    {code.notice && <Alert tone="success" role="status" compact>{code.notice}</Alert>}
    {code.closed ? <Button variant="primary" size="lg" className={s.submit} loading={code.resending} disabled={!!code.wait} onClick={code.resend}>{code.wait ? "Novo código em " + code.wait : "Enviar novo código"}</Button> :
      <Button variant="primary" size="lg" className={s.submit} loading={code.state === "verifying"} disabled={code.value.length < 6} onClick={() => code.verify()}>Confirmar</Button>}
    <div className={s.resend}><p>{code.lasts && code.lasts + " "}Não chegou? Confira o spam. Se você já tem conta, enviamos um aviso para entrar.</p>
      {!code.closed && <Button variant="secondary" loading={code.resending} disabled={!!code.wait} onClick={code.resend}>{code.wait ? "Novo código em " + code.wait : "Reenviar código"}</Button>}</div>
  </div>;
}

function Account({flow}) {
  const password = flow.field("password");
  return <form className={s.form} noValidate onSubmit={flow.submitAccount} aria-busy={flow.pending}>
    <Title className={s.head} lead="Você vai ser o gestor desta conta.">Último passo do cadastro</Title>
    {flow.summary && <ErrorSummary errors={flow.summary} focusKey={flow.tried} />}
    <div className={s.fields}><TextField field={flow.field("company")} />
      <input type="email" name="username" autoComplete="username" value={flow.values.email} readOnly hidden />
      <Field id={password.id} label={password.label} error={password.error}>{({describedBy,invalid}) => <PasswordField {...password.input}
        value={password.value} onValueChange={password.set} requirements={passwordRules} invalid={invalid} aria-describedby={describedBy} />}</Field></div>
    {flow.terms && <Terms field={flow.field("accepted")} />}
    <AccountProblem flow={flow} />
    <Button type="submit" variant="primary" size="lg" className={s.submit} loading={flow.pending}>Criar conta</Button>
  </form>;
}

export function StandardSignUp({flow}) {
  return <AccessPage step={flow.step} corner={flow.step === "email" ? login : null} footer={flow.step === "email" ? login : null}
    strip={flow.step === "email" ? <div className={s.strip}><ThreadStrip /></div> : null}>
    {flow.step === "email" ? <Identity flow={flow} /> : flow.step === "code" ? <Code flow={flow} /> : <Account flow={flow} />}
  </AccessPage>;
}
