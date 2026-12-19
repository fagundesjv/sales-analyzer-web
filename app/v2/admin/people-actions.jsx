"use client";
import {ContactDialog} from "./contact-dialog";
import {useState} from "react";
import {Alert, Button, Select} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {staffRequest, useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, peopleRoles} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Buttons, Failed, Loading, MoreMenu, Why} from "./parts";

/** Role in a company. Every change says why and shows in the audit. */
function RoleDialog({person, company, role, close, done}) {
  const action = useStaffAction(), next = role === "manager" ? "seller" : "manager", [value, setValue] = useState(next), [reason, setReason] = useState("");
  return <ResponsiveDialog open size="sm" title={"Papel de " + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies/" + company.id + "/people/" + person.id + "/role", "PUT", {role:value, reason:reason.trim()}, done);}}>
      <p>{person.name} na {company.name}: hoje {peopleRoles[role].toLowerCase()}.</p>
      <label>Novo papel<Select label="Novo papel" value={value} options={Object.entries(peopleRoles).map(([v, label]) => ({value:v, label}))} onChange={setValue} /></label>
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={value === role || reason.trim().length < 3} submit="Mudar papel" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** The lines the person attends in a company: the ones ticked are the ones she is in. */
function LinesDialog({person, company, close, done}) {
  const read = useStaffRead("companies/" + company.id), [picked, setPicked] = useState(null), action = useStaffAction(), [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const lines = read.data?.lines ?? [], was = new Set(lines.filter(x => x.members.some(m => m.id === person.id)).map(x => x.id)), now = picked ?? was;
  const toggle = id => setPicked(old => {const set = new Set(old ?? was);set.has(id) ? set.delete(id) : set.add(id);return set;});
  async function save(event) {
    event.preventDefault();setBusy(true);setError(null);
    try {
      for (const line of lines) {
        const base = "companies/" + company.id + "/lines/" + line.id + "/members/" + person.id;
        if (now.has(line.id) && !was.has(line.id)) await staffRequest(base, {method:"PUT"});
        if (!now.has(line.id) && was.has(line.id)) await staffRequest(base + "?confirm=true", {method:"DELETE"});
      }
      done();
    } catch (failure) {setError(failure.message);setBusy(false);}
  }
  const changed = lines.some(x => now.has(x.id) !== was.has(x.id));
  return <ResponsiveDialog open size="sm" title={"Linhas de " + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={save}>
      {!read.data ? (read.error ? <Failed error={read.error} retry={read.retry} /> : <Loading />) : lines.length === 0 ? <p>A {company.name} não tem números conectados.</p> :
        <fieldset className={css.checks}><legend>Em quais números {person.name} atende na {company.name}</legend>
          {lines.map(line => <label key={line.id} className={css.choice}><input type="checkbox" checked={now.has(line.id)} onChange={() => toggle(line.id)} /><span>{line.name} <small>{line.type === "shared" ? "número do cliente" : "número do vendedor"}</small></span></label>)}</fieldset>}
      {error && <Alert tone="danger" role="alert" compact>{error}</Alert>}
      <Buttons pending={busy} disabled={!changed} submit="Salvar" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** Taking someone out shows the numbers that will be disconnected and lets the ones that stay be chosen. */
function RemoveDialog({person, company, close, done}) {
  const read = useStaffRead("companies/" + company.id), action = useStaffAction(), [reason, setReason] = useState(""), [keep, setKeep] = useState([]);
  const own = (read.data?.lines ?? []).filter(x => x.type === "own" && x.members.some(m => m.id === person.id));
  return <ResponsiveDialog open size="sm" title={"Tirar " + person.name + " da " + company.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies/" + company.id + "/people/" + person.id + "/removal", "POST", {reason:reason.trim(), keepConnected:keep}, done);}}>
      <p>{person.name} perde o acesso à {company.name} e deixa de atender pelas linhas dela.</p>
      <p>Os outros clientes, o histórico e a identidade são preservados. Confira os números antes de confirmar a desvinculação.</p>
      {!read.data ? (read.error ? <Failed error={read.error} retry={read.retry} /> : <Loading />) : own.length === 0 ? <p>Nenhum número do vendedor será desconectado.</p> :
        <fieldset className={css.checks}><legend>Números que serão desconectados. Marque os que ficam conectados.</legend>
          {own.map(line => <label key={line.id} className={css.choice}><input type="checkbox" checked={keep.includes(line.id)} onChange={event => setKeep(old => event.target.checked ? [...old, line.id] : old.filter(x => x !== line.id))} /><span>{line.name} <small>manter conectado</small></span></label>)}</fieldset>}
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={!read.data || reason.trim().length < 3} submit="Tirar do cliente" close={close} />
    </form>
  </ResponsiveDialog>;
}

function SuspendDialog({person, returning, close, done}) {
  const action = useStaffAction(), [reason, setReason] = useState("");
  return <ResponsiveDialog open size="sm" title={(returning ? "Devolver " : "Suspender ") + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("people/" + person.id + (returning ? "/return" : "/suspension"), "POST", {reason:reason.trim()}, done);}}>
      <p>{returning ? person.name + " volta a poder entrar, em todos os clientes." : person.name + " terá as sessões encerradas em todos os clientes. Os vínculos, o histórico e os acessos contratados são mantidos. Para reverter, use Devolver."}</p>
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={reason.trim().length < 3} submit={returning ? "Devolver" : "Suspender"} close={close} />
    </form>
  </ResponsiveDialog>;
}

function SessionsDialog({person, close, done}) {
  const action = useStaffAction();
  return <ResponsiveDialog open size="sm" title={"Encerrar as sessões de " + person.name} onClose={close}>
    <div className={css.dialog}>
      <p>{person.name} é desconectada de todos os aparelhos e entra de novo com a própria senha.</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <div className={css.buttons}><Button variant="secondary" onClick={close}>Cancelar</Button><button type="button" className={css.link} disabled={action.pending} onClick={() => action.run("people/" + person.id + "/sessions", "DELETE", undefined, done)}>Encerrar as sessões</button></div>
    </div>
  </ResponsiveDialog>;
}

/**
 * What the team does about a person of a customer: only the "…", the risky ones last and in red; no button on the row.
 * `person` is what concerns the person (access, sessions, suspension), `membership` what concerns her place in one account (role, lines, leaving it),
 * and `all` both together, for the list of an account. Nothing here shows, receives or changes a password.
 */
export function PersonActions({person, company, role, memberRole, onChanged, onRename, scope = "all", variant = "menu"}) {
  const [dialog, setDialog] = useState(null), [note, setNote] = useState(null), send = useStaffAction();
  if (!can(role, "operate")) return null;
  const close = () => setDialog(null), done = message => () => {setDialog(null);setNote(message);onChanged?.();};
  const mine = {label:"Mudar papel", onSelect:() => setDialog("role")}, lines = {label:"Linhas", onSelect:() => setDialog("lines")}, leave = {label:"Tirar do cliente", danger:true, onSelect:() => setDialog("remove")};
  const access = {label:"Reenviar acesso", onSelect:() => send.run("people/" + person.id + "/access", "POST", undefined, () => setNote("E-mail para escolher outra senha enviado a " + person.email + "."))};
  const sessions = {label:"Encerrar sessões", onSelect:() => setDialog("sessions")};
  const suspension = person.suspended ? {label:"Devolver", onSelect:() => setDialog("return")} : {label:"Suspender", danger:true, onSelect:() => setDialog("suspend")};
  const correct = can(role,"manage")&&{label:"Corrigir cadastro",onSelect:()=>setDialog("contact")};
  const menu = scope === "person" ? [{items:[correct,access, sessions]}, {items:[suspension]}] : scope === "membership" ? [{items:[mine, lines]}, {items:[leave]}] :
    [{items:[company && mine, company && lines, onRename && {label:"Editar nome", onSelect:onRename}, correct, access, sessions]}, {items:[suspension, company && leave]}];
  return <span className={css.rowTools}>
    {variant === "buttons" ? <span className={css.buttons}>{menu.flatMap(section => section.items.filter(Boolean)).map(item => <Button key={item.label} size="sm" variant="secondary" disabled={send.pending} onClick={item.onSelect}>{item.label}</Button>)}</span> :
      <MoreMenu label={scope === "membership" ? "Mais ações de " + person.name + " em " + company.name : "Mais ações de " + person.name} sections={menu} />}
    {send.error && <span className={css.error} role="alert">{send.error}</span>}
    {note && <span className={css.ok} role="status">{note}</span>}
    {dialog==="contact"&&can(role,"manage")&&<ContactDialog person={person} close={close} done={done}/>}
    {dialog === "role" && <RoleDialog person={person} company={company} role={memberRole} close={close} done={done("Papel mudado.")} />}
    {dialog === "lines" && <LinesDialog person={person} company={company} close={close} done={done("Linhas atualizadas.")} />}
    {dialog === "remove" && <RemoveDialog person={person} company={company} close={close} done={done(person.name + " saiu da " + company.name + ".")} />}
    {dialog === "suspend" && <SuspendDialog person={person} close={close} done={done(person.name + " foi suspensa.")} />}
    {dialog === "return" && <SuspendDialog person={person} returning close={close} done={done(person.name + " voltou.")} />}
    {dialog === "sessions" && <SessionsDialog person={person} close={close} done={done("Sessões encerradas.")} />}
  </span>;
}
