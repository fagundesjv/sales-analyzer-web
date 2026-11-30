"use client";

import {useRef, useState} from "react";
import {Alert, Button, ButtonLink, ChoiceCard, Field, Input, PasswordField} from "@content-ventures/design-system/v3";
import {UserPlus} from "lucide-react";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {useV2Action, v2Request} from "../../lib/v2-client";
import {AccessPage} from "./onboarding/access-page";
import door from "./onboarding/access.module.css";
import {AdaptiveButton} from "./adaptive-button";
import s from "./invitations.module.css";

const invitations = "team/invitations";
const expires = new Intl.DateTimeFormat("pt-BR", {dateStyle:"short", timeStyle:"short"});

/** `full` takes the place of the form where nobody else fits. An invitation already being answered stays open. */
export function InviteSeller({workspace, context, compact, onSent, full}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const intent = useRef(null);
  const delivered = receipt?.deliveryStatus === "delivered";

  function edit(value) {
    setEmail(value);
    setError(null);
    setReceipt(null);
  }
  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    const recipient = email.trim().toLowerCase();
    if (intent.current?.email !== recipient) intent.current = {email:recipient, key:crypto.randomUUID()};
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      const result = await v2Request(invitations, {
        method:"POST", body:{email:recipient}, context, key:intent.current.key,
      });
      setReceipt(result);
      onSent?.();
      if (result.deliveryStatus === "delivered") intent.current = null;
    } catch (cause) {
      setError(cause);
      if (["invitation_expired","invitation_used","invitation_canceled"].includes(cause.code)) {
        intent.current = null;
        setReceipt(null);
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
  }
  function show() {
    if (full) return full();
    if (delivered) edit("");
    setOpen(true);
  }
  return <>
    {compact ? <AdaptiveButton icon={UserPlus} variant="primary" label="Convidar vendedor" shortText="Convidar" onClick={show} /> :
      <Button icon={UserPlus} variant="primary" onClick={show}>Convidar vendedor</Button>}
    {open && <ResponsiveDialog open size="sm" title={delivered ? "Convite enviado" : "Convidar vendedor"}
      description={workspace.name} onClose={() => setOpen(false)}>
      {delivered ? <div className={s.form}>
        <p role="status">O código foi enviado para <strong>{receipt.email}</strong>. O acesso de vendedor será liberado após o aceite.</p>
        <p className={s.hint}>Válido até {expires.format(new Date(receipt.expiresAt))}.</p>
        <Button variant="primary" onClick={() => setOpen(false)}>Concluir</Button>
      </div> : <form method="post" className={s.form} onSubmit={submit}>
        <label>E-mail do vendedor<Input type="email" required maxLength={254} autoComplete="off" value={email}
          disabled={sending} onChange={event => edit(event.target.value)} /></label>
        <p className={s.hint}>A pessoa receberá um código válido por 24 horas para entrar nesta empresa como vendedor.</p>
        {receipt && <p role="status">Entrega em andamento para {receipt.email}.</p>}
        {error && <p role="alert">{error.code === "invitation_expired" ? "O convite expirou. Envie um novo código." : error.code === "seat_unavailable" ? "Todos os acessos estão em uso." + (Number.isSafeInteger(error.accessLimit) ? " São " + error.accessLimit + " nesta empresa." : "") : error.message}</p>}
        <Button type="submit" variant="primary" disabled={sending}>{sending ? "Verificando entrega…" :
          receipt ? "Verificar entrega" : error?.code === "invitation_expired" ? "Enviar novo convite" : "Enviar convite"}</Button>
      </form>}
    </ResponsiveDialog>}
  </>;
}

export function AcceptInvitation({session, onSwitch, showCompanies}) {
  const [mode, setMode] = useState("existing");
  const [password, setPassword] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const change = useV2Action(session && session.user.id + "/" + session.workspace.id);
  const used = error?.code === "invitation_used" || error?.code === "already_member";
  const canceled = error?.code === "invitation_canceled", expired = canceled || error?.code === "invitation_expired";
  const sameAccount = session && receipt?.userId === session.user.id;

  async function accept(event) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      const result = await v2Request(invitations + "/accept", {method:"POST", body:{
        email:fields.get("email").trim(), token:fields.get("token").trim(), password:fields.get("password"), mode,
      }});
      form.reset();
      setPassword("");
      setReceipt(result);
    } catch (cause) {
      setError(cause);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  const away = <a href={session ? "#empresa" : "#dashboard"}>{session ? "Voltar à minha empresa" : "Voltar para entrar"}</a>;
  const done = receipt || used;
  return <AccessPage step="code" corner={done ? null : away} footer={done ? null : away}>
    {done ? <div className={door.done}>
      <div className={door.head}><h1>{receipt ? "Convite aceito" : "Acesso já vinculado"}</h1>
        <p>{receipt ? "Sua conta já tem acesso de vendedor à empresa." : "Entre com a conta convidada para consultar suas empresas."}</p></div>
      {sameAccount ? <Button variant="primary" size="lg" loading={change.pending} onClick={() => change.run("session/workspace", "PUT",
        {workspaceId:receipt.workspaceId}, onSwitch)}>Abrir empresa do convite</Button> :
        session ? <>
          {receipt && <p className={door.note}>Para entrar com a conta convidada, use uma janela privativa. Sua sessão atual continua aberta.</p>}
          <Button variant="primary" size="lg" onClick={showCompanies}>Ver minhas empresas</Button>
        </> : <ButtonLink variant="primary" size="lg" href="#empresa">Entrar com minha conta</ButtonLink>}
      {change.error && <Alert tone="danger" role="alert" compact>{change.error}</Alert>}
    </div> : expired ? <div className={door.done}>
      <div className={door.head}><h1>{canceled ? "Convite cancelado" : "Convite expirado"}</h1><p>Peça um novo código ao gestor da empresa.</p></div>
      <Button variant="primary" size="lg" onClick={() => setError(null)}>Usar outro código</Button>
    </div> : <form method="post" className={door.form} onSubmit={accept} aria-busy={sending || undefined}>
      <div className={door.head}><h1>Aceitar convite</h1><p>Use o e-mail que recebeu o convite e o código enviado pelo gestor.</p></div>
      <div className={door.choices} role="radiogroup" aria-label="Conta do vendedor">
        {[["existing","Já tenho conta"],["create","Criar conta"]].map(([value,label]) => <ChoiceCard key={value} name="account-mode" value={value} title={label} checked={mode === value} disabled={sending}
          onChange={next => {setMode(next);setError(null);}} />)}</div>
      <div className={door.fields}>
        <Field id="convite-email" label="E-mail do convite">{() => <Input id="convite-email" type="email" name="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} required />}</Field>
        <Field id="convite-codigo" label="Código do convite">{() => <Input id="convite-codigo" name="token" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
          pattern="[a-f0-9]{64}" maxLength={64} title="Cole os 64 caracteres do código recebido por e-mail." required />}</Field>
        <Field id="convite-senha" label={mode === "create" ? "Criar senha" : "Senha atual"} hint={mode === "create" ? "Use pelo menos 8 caracteres." : undefined}>{({describedBy}) => <PasswordField key={mode} id="convite-senha" name="password"
          autoComplete={mode === "create" ? "new-password" : "current-password"} minLength={mode === "create" ? 8 : 1} maxLength={256} required aria-describedby={describedBy} value={password} onValueChange={setPassword} />}</Field>
      </div>
      {error && <Alert tone="danger" role="alert" compact>{error.message}</Alert>}
      <Button type="submit" variant="primary" size="lg" className={door.submit} loading={sending}>Aceitar convite</Button>
    </form>}
  </AccessPage>;
}
