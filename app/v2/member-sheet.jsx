"use client";
// The card of one person of the team (owner 30/11): who they are, the WhatsApp lines they answer, their use against Zoe's
// Focus in the last 30 days, the conversations of their lines and a way into them. Management (numbers, removal) stays where
// the company's access rules are, one click away.
import {useState} from "react";
import {Alert, Avatar, Badge, Button, ButtonLink, Input} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {useV2Action} from "../../lib/v2-client";
import {useLines} from "../../lib/v2-lines";
import {PersonDialog, RemoveDialog} from "./onboarding/team-access";
import {ArrowLeft, Clock3, Target, CheckCheck, Trophy, MessageSquare, AlertTriangle} from "lucide-react";
import {money} from "../../lib/operation";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {conclusions, openings, timeWords} from "./performance-view";
import css from "./overview.module.css";
import m from "./member-sheet.module.css";

const sum = (days, key) => days.reduce((total, d) => total + (d[key] ?? 0), 0);

/** Name and phone of the person (migration 101). */
function EditMember({person, context, close, saved}) {
  const action = useV2Action(context);
  const [name, setName] = useState(person.name), [phone, setPhone] = useState(person.phone ?? "");
  const change = {...(name.trim() !== person.name ? {name:name.trim()} : {}), ...(phone.trim() !== (person.phone ?? "") ? {phone:phone.trim()} : {})};
  return <ResponsiveDialog open size="sm" title={"Editar " + person.name} onClose={close}
    footer={<Button variant="primary" disabled={!Object.keys(change).length || name.trim().length < 2} loading={action.pending} onClick={() => action.run("team/" + person.id, "PATCH", change, saved)}>Salvar</Button>}>
    <div className={m.form}><label>Nome<Input value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>
      <label>Telefone<Input value={phone} maxLength={20} inputMode="tel" placeholder="(11) 99999-0000" onChange={e => setPhone(e.target.value)} /></label>
      <small>O e-mail de acesso muda pelo suporte, para a pessoa não perder a conta.</small>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}</div>
  </ResponsiveDialog>;
}
/** The whole management of a person (owner, 30/11): data, role, numbers, recovery, pause and removal. */
function Actions({person, context, reload}) {
  const pause = useV2Action(context), recovery = useV2Action(context), role = useV2Action(context);
  const lines = useLines(context, true);
  const [editing, setEditing] = useState(false), [asking, setAsking] = useState(false), [sent, setSent] = useState(false);
  const [numbers, setNumbers] = useState(false), [removing, setRemoving] = useState(false);
  const paused = Boolean(person.pausedAt);
  const accessPerson = {...person, lines:person.lines.map(line => ({...line, type:"shared"}))};
  return <div className={m.actions}>
    <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Editar dados</Button>
    {!person.me && <label className={m.role}><span>Papel</span><select value={person.role} disabled={role.pending}
      onChange={e => role.run("team/" + person.id, "PATCH", {role:e.target.value}, reload)}><option value="seller">Vendedor</option><option value="manager">Gestor</option></select></label>}
    {lines.data && <Button variant="secondary" size="sm" onClick={() => setNumbers(true)}>Números de WhatsApp</Button>}
    <Button variant="secondary" size="sm" loading={recovery.pending} onClick={() => recovery.run("auth/recovery", "POST", {email:person.email}, () => setSent(true))}>Enviar recuperação de senha</Button>
    {!person.me && (paused ? <Button variant="secondary" size="sm" loading={pause.pending} onClick={() => pause.run("team/" + person.id, "PATCH", {paused:false}, reload)}>Reativar acesso</Button>
      : <Button variant="ghost" size="sm" onClick={() => setAsking(true)}>Pausar acesso</Button>)}
    {sent && <span role="status" className={m.note}>E-mail de recuperação enviado para {person.email}.</span>}
    {!person.me && lines.data && <Button variant="ghost" size="sm" onClick={() => setRemoving(true)}>Remover da equipe</Button>}
    {(pause.error || recovery.error || role.error) && <Alert tone="danger" role="alert" compact>{pause.error || recovery.error || role.error}</Alert>}
    {numbers && lines.data && <PersonDialog person={accessPerson} self={person.me} lines={lines.lines} context={context} refresh={() => {lines.retry();reload();}} close={() => setNumbers(false)} remove={() => {setNumbers(false);setRemoving(true);}} />}
    {removing && lines.data && <RemoveDialog person={accessPerson} lines={lines.lines} context={context} refresh={() => {}} close={() => {setRemoving(false);window.location.hash = "equipe";}} />}
    {editing && <EditMember person={person} context={context} close={() => setEditing(false)} saved={() => {setEditing(false);reload();}} />}
    {asking && <ResponsiveDialog open size="sm" title={"Pausar o acesso de " + person.name + "?"} onClose={() => setAsking(false)}
      footer={<><Button variant="ghost" onClick={() => setAsking(false)}>Cancelar</Button><Button variant="danger" loading={pause.pending} onClick={() => pause.run("team/" + person.id, "PATCH", {paused:true}, () => {setAsking(false);reload();})}>Pausar acesso</Button></>}>
      <p>A pessoa não consegue entrar até você reativar. O lugar, os WhatsApps e o histórico continuam.</p></ResponsiveDialog>}
  </div>;
}

export function MemberSheet({id, context}) {
  const [revision, setRevision] = useState(0);
  const card = useV2Read("team/" + id, context, revision);
  const usage = useV2Read("performance?days=30", context);
  const results = useV2Read("overview?days=30", context);
  return <div className={m.sheet}>
    <a className={m.back} href="#equipe"><ArrowLeft size={15} aria-hidden="true" />Equipe</a>
    <ReadState read={card}>{person => {
      const days = usage.data?.people.find(x => x.userId === person.id)?.days ?? [];
      const mine = new Set(person.lines.map(line => line.id));
      const lines = (results.data?.perLine ?? []).filter(x => mine.has(x.id));
      const lastDay = [...days].reverse().find(d => d.activeMs > 0)?.day;
      return <>
        <header className={m.head}><Avatar name={person.name} size="lg" decorative />
          <div><h1>{person.name}{person.me && <small> (você)</small>}</h1>
            <p>{person.email}{person.phone ? " · " + person.phone : ""} · {person.role === "manager" ? "Gestor" : "Vendedor"}{lastDay ? " · usou pela última vez em " + lastDay.slice(8, 10) + "/" + lastDay.slice(5, 7) : ""}</p>
            {person.pausedAt && <Badge tone="orange" dot>Acesso pausado</Badge>}
            <Actions person={person} context={context} reload={() => setRevision(n => n + 1)} /></div>
          {person.lines.length > 0 && <ButtonLink variant="primary" href={"#entrada?whatsapp=" + person.lines[0].id}>Ver conversas</ButtonLink>}
        </header>
        <section className={css.cards} aria-label="Últimos 30 dias">
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><Clock3 size={15} aria-hidden="true" /></span>Uso em 30 dias</p><strong className={css.big}>{timeWords(sum(days, "activeMs"))}</strong></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><Target size={15} aria-hidden="true" /></span>Foco da Zoe</p><strong className={css.big}>{timeWords(sum(days, "focusMs"))}</strong>
            <small>{sum(days, "activeMs") ? Math.round((sum(days, "focusMs") / sum(days, "activeMs")) * 100) + "% do uso" : "sem uso"}</small></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><CheckCheck size={15} aria-hidden="true" /></span>Conversas concluídas</p><strong className={css.big}>{conclusions(days) ?? "—"}</strong><small>{openings(days) ?? "—"} abertas no Foco</small></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><Trophy size={15} aria-hidden="true" /></span>Ganhos</p><strong className={css.big}>{money(sum(days, "winsCents"))}</strong>
            <small>{sum(days, "wins")} {sum(days, "wins") === 1 ? "venda registrada" : "vendas registradas"}</small></article>
        </section>
        <article className={css.panel} aria-label="WhatsApps"><header className={css.panelHead}><h2>WhatsApps</h2><span className={css.muted}>{person.lines.length}</span></header>
          {person.lines.length ? <ul className={m.lines}>{person.lines.map(line => {
            const numbers = lines.find(x => x.id === line.id);
            return <li key={line.id}><span><strong>{line.name || "WhatsApp"}</strong>
              <span className={m.tags}>{line.responsible && <Badge tone="gray">Responsável</Badge>}{line.attends && <Badge tone="gray">Atende</Badge>}</span></span>
              <span className={m.stats}><span><MessageSquare size={13} aria-hidden="true" />{numbers?.conversations ?? 0} conversas</span>
                <span data-tone={numbers?.atRisk ? "red" : undefined}><AlertTriangle size={13} aria-hidden="true" />{numbers?.atRisk ?? 0} em risco</span>
                <span data-tone={numbers?.sales ? "green" : undefined}><Trophy size={13} aria-hidden="true" />{numbers?.sales ?? 0} vendas</span></span>
              <a href={"#entrada?whatsapp=" + line.id}>Abrir conversas</a></li>;
          })}</ul> : <p className={css.empty}>Sem WhatsApp atribuído. Atribua um número em Ajustes › WhatsApps.</p>}
        </article>
      </>;
    }}</ReadState>
  </div>;
}
