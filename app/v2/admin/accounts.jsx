"use client";
import {useState} from "react";
import {Alert, Field, Input, Select} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {whatsappLink} from "../../../lib/hoje-rules.mjs";
import {routeOf} from "../../../lib/staff-rules.mjs";
import {onlyMine} from "../../../lib/staff-roles.mjs";
import {useWallet} from "./scope";
import {useSession} from "./staff-session";
import css from "./staff.module.css";
import desk from "./mesa.module.css";
import {Buttons, Failed, NotFound} from "./parts";
import {ManagerDialog, PhoneDialog, ReleaseDialog} from "./account-dialogs";
import {AccountsPage, Board} from "./contas";
import {Conta} from "./conta";
import {Wallets} from "./mesa-wallets";
import {People} from "./people";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** A company opened by the team: its name, the phone to reach it, the e-mail of the first manager (who gets the invitation) and who looks after it. */
export function NewCompany({close}) {
  const action = useStaffAction(), session = useSession(), mine = onlyMine(session.staff.role) ? session.staff.id : "", wallet = useWallet(), managers = useStaffRead(mine ? null : "team/managers"), [name, setName] = useState(""), [email, setEmail] = useState(""), [phone, setPhone] = useState(""), [by, setBy] = useState(mine);
  const options = [{value:"", label:"Ninguém por enquanto"}, ...(managers.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <ResponsiveDialog open size="sm" title="Novo cliente" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies", "POST", {name:name.trim(), phone:phone.trim(), managerEmail:email.trim().toLowerCase(), ...(by ? {accountManagerId:by} : {})}, data => {close();wallet.retry();window.location.hash = "contas/" + data.companyId;});}}>
      <Field id="new-co-name" label="Nome da empresa">{() => <Input id="new-co-name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={160} autoComplete="off" />}</Field>
      <Field id="new-co-phone" label="WhatsApp com DDD">{() => <Input id="new-co-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} required maxLength={40} autoComplete="off" placeholder="(87) 99999-9999" />}</Field>
      <Field id="new-co-email" label="E-mail de quem vai usar primeiro">{() => <Input id="new-co-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="off" autoCapitalize="none" spellCheck={false} />}</Field>
      <p className={css.muted}>Essa pessoa recebe um convite por e-mail para entrar.</p>
      {!mine && <label>Responsável<Select label="Responsável" value={by} options={options} onChange={setBy} /></label>}
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={name.trim().length < 2 || !whatsappLink(phone) || !email.includes("@")} submit="Criar cliente" close={close} />
    </form>
  </ResponsiveDialog>;
}

const quick = {release:{title:"Liberar", Dialog:ReleaseDialog}, manager:{title:"Responsável", Dialog:ManagerDialog}, phone:{title:"Telefone do cliente", Dialog:PhoneDialog}};
/** What a row asks for, settled without opening the client: releasing or renewing, choosing who answers for it, and the phone that is missing. */
export function QuickFix({kind, id, close, done}) {
  const read = useStaffRead("companies/" + id), {title, Dialog} = quick[kind];
  return read.data ? <Dialog file={read.data} close={close} done={done} reload={read.retry} /> : read.error ? <ResponsiveDialog open size="sm" title={title} onClose={close}><Failed error={read.error} retry={read.retry} /></ResponsiveDialog> : null;
}

/** The accounts: the companies and their people in one list, who looks after each, and the file of one (`contas/<id>`, with its pages after it). */
export function Accounts({session, route}) {
  const here = routeOf(route), role = session.staff.role;
  if (uuid.test(here.id)) return <Conta session={session} here={here} />;
  if (here.id === "") return <Board key={here.params.get("vista") ?? ""} session={session} here={here} />;
  if (here.id === "pessoas") return <People session={session} route={route} />;
  if (here.id === "carteiras") return <AccountsPage current="carteiras" role={role}><div className={desk.results} data-fill=""><Wallets session={session} /></div></AccountsPage>;
  return <NotFound />;
}
