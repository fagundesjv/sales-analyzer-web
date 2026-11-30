"use client";
import {useLayoutEffect, useRef, useState} from "react";
import {flushSync} from "react-dom";
import {Alert, Button, ButtonLink, CodeInput, Field, Input, LinkButton, PasswordField} from "@content-ventures/design-system/v3";
import {ArrowLeft} from "lucide-react";
import {rememberEntry} from "../../lib/onboarding";
import {useV2Action} from "../../lib/v2-client";
import {AccessPage} from "./onboarding/access-page";
import s from "./onboarding/access.module.css";

const back = <a href="#dashboard">Voltar ao login</a>;
/** A step that changes the page announces itself by its title. */
function Heading({children, text}) {
  const ref = useRef(null);
  useLayoutEffect(() => {ref.current?.focus({preventScroll:true});},[text]);
  return <div className={s.head}><h1 ref={ref} tabIndex={-1} style={{outline:"none"}}>{text}</h1>{children}</div>;
}

export function PasswordRecovery() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("email");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sent, setSent] = useState(false);
  const [badCode, setBadCode] = useState(false);
  const send = useV2Action();
  const confirm = useV2Action();
  const pending = send.pending || confirm.pending;
  // The same rules as always: eight characters, at most 72 bytes, and the two alike.
  const passwordError = password.length < 8 ? "Use pelo menos 8 caracteres." : new TextEncoder().encode(password).length > 72 ? "Use uma senha mais curta." : "";
  const alike = password === confirmation ? "" : "As senhas precisam ser iguais.";

  function request(event) {
    event.preventDefault();
    const address = new FormData(event.currentTarget).get("email").trim();
    send.run("auth/recovery", "POST", {email:address}, () => {
      setEmail(address);setCode("");setBadCode(false);setSent(false);setStep("code");
    });
  }
  function update(event) {
    event.preventDefault();
    setSent(true);
    if (pending || code.length !== 6 || passwordError || alike) return;
    confirm.run("auth/recovery/confirm", "POST", {email, code, password}, () => {
      rememberEntry(email);
      setStep("done");
    }, {onFailure:error => {
      // Empty boxes: the same first digit typed again over the old code would be lost.
      if (error.code === "recovery_invalid_code") flushSync(() => {setBadCode(true);setCode("");});
    }});
  }
  function another() {confirm.clearError();setBadCode(false);setCode("");setStep("email");}

  if (step === "done") return <AccessPage><title>Recuperar senha · Sales Analyzer</title><div className={s.done}>
    <Heading text="Senha atualizada"><p role="status">Entre com a nova senha.</p></Heading>
    <ButtonLink href="#dashboard" variant="primary" size="lg">Voltar ao login</ButtonLink></div></AccessPage>;
  if (step === "email") return <AccessPage footer={back} corner={back}><title>Recuperar senha · Sales Analyzer</title><form className={s.form} onSubmit={request}>
    <Heading text="Recuperar senha"><p>Informe o e‑mail da sua conta. Enviamos um código para criar outra senha.</p></Heading>
    <div className={s.fields}><Field id="recuperar-email" label="E-mail">{() => <Input id="recuperar-email" name="email" type="email" inputMode="email" required maxLength={254} autoComplete="username"
      autoCapitalize="none" spellCheck={false} defaultValue={email} />}</Field></div>
    {send.error && <Alert tone="danger" role="alert" compact>{send.error}</Alert>}
    <Button type="submit" variant="primary" size="lg" className={s.submit} loading={send.pending}>Solicitar código</Button>
  </form></AccessPage>;
  const short = sent && code.length !== 6 && !badCode;
  return <AccessPage footer={back} corner={back} step="code"><title>Recuperar senha · Sales Analyzer</title><form className={s.form} noValidate onSubmit={update} aria-busy={pending || undefined}>
    <Button className={s.back} variant="ghost" size="sm" icon={ArrowLeft} disabled={pending} onClick={another}>Trocar e-mail</Button>
    <Heading text="Crie outra senha"><p role="status">Se <b>{email}</b> estiver cadastrado, você recebe um código válido por dez minutos.</p></Heading>
    <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
    <div className={s.fields}>
      <CodeInput label="Código do e-mail" value={code} onChange={value => {setCode(value);setBadCode(false);}} status={badCode || short ? "invalid" : "idle"}
        message={short ? "Digite os 6 números do código." : confirm.error || undefined} disabled={pending} />
      <Field id="recuperar-senha" label="Nova senha" error={sent && passwordError ? passwordError : undefined} hint="Use pelo menos 8 caracteres.">{({describedBy,invalid}) => <PasswordField id="recuperar-senha" name="password" autoComplete="new-password" invalid={invalid}
        aria-describedby={describedBy} value={password} onValueChange={setPassword} />}</Field>
      <Field id="recuperar-repete" label="Confirmar nova senha" error={sent && !passwordError && alike ? alike : undefined}>{({describedBy,invalid}) => <PasswordField id="recuperar-repete" name="confirmation" autoComplete="new-password" invalid={invalid}
        aria-describedby={describedBy} value={confirmation} onValueChange={setConfirmation} />}</Field>
    </div>
    {confirm.error && !badCode && <Alert tone="danger" role="alert" compact>{confirm.error}</Alert>}
    <Button type="submit" variant="primary" size="lg" className={s.submit} loading={confirm.pending}>Atualizar senha</Button>
    <div className={s.links}><LinkButton tone="text" size="md" disabled={pending} onClick={another}>Solicitar outro código</LinkButton></div>
  </form></AccessPage>;
}
