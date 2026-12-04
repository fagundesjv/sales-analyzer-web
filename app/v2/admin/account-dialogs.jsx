"use client";
import {useEffect, useState} from "react";
import {Alert, Badge, Field, Input, NumberField, Select} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, placeAddress, plural, proposedLastDay, supportPlaces, supportReasons, today, whenAgo} from "../../../lib/staff-rules.mjs";
import {enterSupportTab, recallReason, rememberReason} from "../../../lib/support-mode";
import css from "./staff.module.css";
import {Buttons, Failed, Loading, Why} from "./parts";

/** Someone else changed the account while the person looked: say so, and read it again so the next try is on the new version. */
function useStale(action, reload) {
  useEffect(() => {if (action.code === "stale_account") reload();}, [action.code, action.error]);
}

/** The common shape of the actions that only need a reason. */
export function ReasonDialog({title, intro, submit, request, close, done, reload}) {
  const action = useStaffAction(), [reason, setReason] = useState("");
  useStale(action, reload);
  return <ResponsiveDialog open size="sm" title={title} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();const r = request(reason.trim());action.run(r.path, r.method, r.body, done);}}>
      {intro && <p>{intro}</p>}
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={reason.trim().length < 3} submit={submit} close={close} />
    </form>
  </ResponsiveDialog>;
}

export function ReleaseDialog({file, close, done, reload}) {
  const {company} = file, asked = company.request?.state === "open" ? company.request : null, renewing = company.paidDay !== null;
  const action = useStaffAction(), [access, setAccess] = useState(asked?.access ?? company.access ?? Math.max(1, company.inUse));
  const [lastDay, setLastDay] = useState(() => proposedLastDay(company)), [reason, setReason] = useState(""), [note, setNote] = useState("");
  useStale(action, reload);
  const ready = access >= 1 && lastDay >= today() && reason.trim().length >= 3;
  return <ResponsiveDialog open size="sm" title={renewing ? "Renovar" : "Liberar"} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();
      action.run("companies/" + company.id + "/payments", "POST", {access, lastDay, reason:reason.trim(), version:company.version, ...(note.trim() ? {note:note.trim()} : {})}, done);}}>
      {asked && <p>A empresa pediu {plural(asked.access, "acesso", "acessos")} {whenAgo(asked.requestedAt)}. Liberar fecha o pedido.</p>}
      <Field id="rel-access" label="Acessos">{() => <NumberField id="rel-access" value={access} onChange={setAccess} min={1} max={10000} stepper fit />}</Field>
      <Field id="rel-day" label="Último dia">{() => <Input id="rel-day" type="date" value={lastDay} min={today()} onChange={e => setLastDay(e.target.value)} required />}</Field>
      <Why value={reason} onChange={setReason} id="rel-why" />
      <Field id="rel-note" label="Nota (opcional)">{() => <Input id="rel-note" value={note} maxLength={200} onChange={e => setNote(e.target.value)} autoComplete="off" />}</Field>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!ready} submit={renewing ? "Renovar" : "Liberar"} close={close} />
    </form>
  </ResponsiveDialog>;
}

export function ManagerDialog({file, close, done}) {
  const read = useStaffRead("team/managers"), action = useStaffAction(), {company} = file;
  const [value, setValue] = useState(company.accountManager?.id ?? "");
  const options = [{value:"", label:"Ninguém"}, ...(read.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <ResponsiveDialog open size="sm" title="Quem cuida" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies/" + company.id, "PATCH", {accountManagerId:value || null}, done);}}>
      {!read.data && !read.error ? <Loading /> : read.error ? <Failed error={read.error} retry={read.retry} /> :
        <label>Quem cuida desta empresa<Select label="Quem cuida desta empresa" value={value} options={options} onChange={setValue} /></label>}
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!read.data || value === (company.accountManager?.id ?? "")} submit="Salvar" close={close} />
    </form>
  </ResponsiveDialog>;
}

/**
 * "Entrar como cliente", as the V1's dialog: the four places as chips (connect the WhatsApp, set up the Zoe, see a conversation, help in the portal), each with the reason it
 * suggests, the reason itself, and as whom and whether to only look or to operate. The reason is always asked and always recorded (the one given before for this account comes
 * back, so the second look does not retype it); the API answers where to go and the page only follows it.
 */
export function SupportDialog({file, role, close, preset = null}) {
  const conversation = preset?.conversation ?? null, remembered = recallReason(file.company.id);
  const people = file.people, [personId, setPersonId] = useState(people.find(x => x.role === "manager")?.id ?? people[0]?.id ?? "");
  const person = people.find(x => x.id === personId), [mode, setMode] = useState(can(role, "operate") ? "operate" : "inspect"), [place, setPlace] = useState(preset?.place ?? "inicio");
  const [view, setView] = useState(people.find(x => x.id === personId)?.role ?? "manager");
  const visiblePeople = people.filter(x => x.role === view), roleLabel = view === "manager" ? "Dono / gestor" : "Vendedor";
  const [reason, setReason] = useState(() => remembered ?? supportReasons[preset?.place ?? "inicio"]), [touched, setTouched] = useState(Boolean(remembered));
  const action = useStaffAction();
  const why = !can(role, "operate") ? "O seu papel só permite olhar." : person?.role === "seller" && role !== "owner" ? "A gestão pela visão do vendedor exige papel de dono na Central ADM." : null;
  const operating = !why && mode === "operate", places = supportPlaces.filter(x => x.value !== "conversa" || conversation);
  const ready = personId && reason.trim().length >= 5 && reason.trim().length <= 240;
  const choose = value => {setPlace(value);if (!touched) setReason(supportReasons[value]);};
  return <ResponsiveDialog open size="sm" title={"Abrir dashboard de " + file.company.name} description="Escolha a conta do dono ou de um vendedor. As alterações ficam registradas com seu acesso de suporte e o motivo." onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();
      action.run("support", "POST", {companyId:file.company.id, personId, mode:operating ? "operate" : "inspect", reason:reason.trim(), destination:place, ...(place === "conversa" ? {conversationId:conversation.id} : {})}, made => {
        rememberReason(file.company.id, reason.trim());enterSupportTab("/dashboard#contas/" + file.company.id);window.location.assign(placeAddress(made.destination));});}}>
      <div className={css.chips} role="group" aria-label="Para quê">
        {places.map(item => <button key={item.value} type="button" className={css.chip} aria-pressed={place === item.value} onClick={() => choose(item.value)}>{item.label}</button>)}
      </div>
      <Why value={reason} onChange={value => {setReason(value);setTouched(true);}} min={5} max={240} id="sup-why" label="Motivo do atendimento" />
      <p className={css.muted}>{place === "conversa" && conversation ? "Abre direto na conversa com " + conversation.contact + "." : "Não inclua senha ou informação sensível."}</p>
      <div className={css.chips} role="group" aria-label="Visões da conta">
        {[{role:"manager",label:"Dono / gestores"},{role:"seller",label:"Vendedores"}].map(item => <button key={item.role} type="button" className={css.chip}
          disabled={!people.some(x => x.role === item.role)} aria-pressed={view === item.role} onClick={() => {setView(item.role);setPersonId(people.find(x => x.role === item.role)?.id ?? "");}}>{item.label}</button>)}
      </div>
      <label>Ver como<Select label="Ver como" value={personId} options={visiblePeople.map(x => ({value:x.id, label:x.name + " · " + roleLabel}))} onChange={setPersonId} /></label>
      <p><Badge>{roleLabel}</Badge>{operating && role === "owner" && " · Gestão completa da empresa"}</p>
      <fieldset className={css.choices}><legend>Como entrar</legend>
        <label className={css.choice}><input type="radio" name="mode" checked={!operating} onChange={() => setMode("inspect")} /><span>Só olhar <small>Vê o que a pessoa vê, sem mudar nada.</small></span></label>
        <label className={css.choice}><input type="radio" name="mode" checked={operating} disabled={!!why} onChange={() => setMode("operate")} /><span>Operar <small>{why ?? (role === "owner" ? "Edita, atende e gerencia a empresa, inclusive na visão do vendedor." : "Edita e atende como a pessoa.")}</small></span></label>
      </fieldset>
      {action.error && <Alert tone="danger" role="alert" compact>{action.code === "not_found" && place === "conversa" ? "Essa conversa não está visível para essa pessoa." : action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!ready} submit="Entrar" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** Name and contact of the company: the person who is the contact, her name and phone. The e-mail is hers and does not change from here. */
export function EditDialog({file, close, done}) {
  const {company, contact, people} = file, action = useStaffAction(), [name, setName] = useState(company.name);
  const [personId, setPersonId] = useState(contact?.personId ?? ""), [contactName, setContactName] = useState(contact?.chosen ? contact.name : ""), [phone, setPhone] = useState(contact?.phone ?? "");
  const patch = {...(name.trim() !== company.name ? {name:name.trim()} : {}), ...(personId && (personId !== contact?.personId || !contact?.chosen || contactName.trim() !== (contact?.chosen ? contact.name : "") || phone.trim() !== (contact?.phone ?? ""))
    ? {contact:{personId, ...(contactName.trim() ? {name:contactName.trim()} : {}), ...(phone.trim() ? {phone:phone.trim()} : {})}} : {})};
  const ready = name.trim().length >= 2 && Object.keys(patch).length > 0 && (!patch.contact || ((!patch.contact.phone || patch.contact.phone.length >= 8) && (!patch.contact.name || patch.contact.name.length >= 2)));
  return <ResponsiveDialog open size="sm" title="Dados da empresa" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies/" + company.id, "PATCH", patch, done);}}>
      <Field id="co-name" label="Nome da empresa">{() => <Input id="co-name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={160} autoComplete="off" />}</Field>
      <label>Pessoa de contato<Select label="Pessoa de contato" value={personId} options={people.map(x => ({value:x.id, label:x.name + " · " + (x.role === "manager" ? "gestor" : "vendedor")}))} onChange={setPersonId} /></label>
      <Field id="co-contact-name" label="Nome do contato (opcional)">{() => <Input id="co-contact-name" value={contactName} onChange={e => setContactName(e.target.value)} maxLength={120} autoComplete="off" />}</Field>
      <Field id="co-phone" label="Telefone (opcional)">{() => <Input id="co-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={40} autoComplete="off" />}</Field>
      <p className={css.muted}>O e-mail do contato é o da pessoa e não muda por aqui.</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!ready} submit="Salvar" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** Invitations of the company: the code goes only to the person's e-mail, and the team never sees it. */
export function InviteDialog({company, close, done}) {
  const action = useStaffAction(), [role, setRole] = useState("seller"), [email, setEmail] = useState("");
  return <ResponsiveDialog open size="sm" title="Convidar para a empresa" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies/" + company.id + "/invitations", "POST", {email:email.trim().toLowerCase(), role}, done);}}>
      <Field id="inv-email" label="E-mail">{() => <Input id="inv-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="off" autoCapitalize="none" spellCheck={false} />}</Field>
      <label>Papel<Select label="Papel" value={role} options={[{value:"seller", label:"Vendedor"}, {value:"manager", label:"Gestor"}]} onChange={setRole} /></label>
      <p className={css.muted}>O código vai para o e-mail da pessoa. Você não o vê.{role === "seller" ? " O convite de vendedor guarda um acesso." : ""}</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!email.includes("@")} submit="Enviar convite" close={close} />
    </form>
  </ResponsiveDialog>;
}
export const statusWords = {
  suspend:{title:"Suspender", intro:"A empresa fica sem acesso até ser reativada. O suporte também deixa de entrar.", log:"Suspender"},
  unsuspend:{title:"Reativar", intro:"A empresa volta a ter acesso.", log:"Reativar"},
  exempt:{title:"Isentar", intro:"A empresa deixa de ter prazo e de pedir liberação.", log:"Isentar"},
  unexempt:{title:"Tirar a isenção", intro:"A empresa volta a seguir o prazo.", log:"Tirar a isenção"},
};
