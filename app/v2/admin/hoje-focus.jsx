"use client";
import {useState} from "react";
import {Button, ButtonLink, DonutMeter, Input, Timeline} from "@content-ventures/design-system/v3";
import {CalendarClock, Check, Clock3, MessageCircle, PencilLine, Phone, Plus, RotateCcw, Sparkles} from "lucide-react";
import {Menu} from "../../../src/ui/os/menu";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {guide, messageOf, shortReais, verbOf, whatsappLink} from "../../../lib/hoje-rules.mjs";
import {deskInitials, deskWait, riskCauseWords} from "../../../lib/desk-rules.mjs";
import {reais} from "../../../lib/painel-rules.mjs";
import {backAt, snoozes} from "../../../lib/pendencias-rules.mjs";
import {brl, crmStages} from "../../../lib/internal-console-rules.mjs";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {Chip, Pulse, RankBars, problemIcon} from "./central-charts";
import {CompanyFace} from "./face";
import {onlyMine} from "../../../lib/staff-roles.mjs";
import {named} from "../../../lib/contact-name.mjs";
import {useSession} from "./staff-session";
import css from "./hoje.module.css";

const first = name => (name ?? "").split(" ")[0];
const did = {avisado:"avisou o cliente", adiado:"adiou", retomado:"trouxe de volta", nota:"anotou"};

/** What the team wrote down about one item, in its own line, without leaving the page. */
function Note({item, close, done}) {
  const action = useStaffAction(), [text, setText] = useState("");
  return <form className={css.noteForm} onSubmit={event => {event.preventDefault();if (text.trim()) action.run("desk/pendencias", "POST", {companyId:item.companyId, kind:item.kind, action:"nota", note:text.trim()}, done);}}>
    <Input aria-label={"Anotação sobre " + item.title} value={text} onChange={e => setText(e.target.value)} maxLength={500} autoFocus autoComplete="off" placeholder="O que ficou combinado?" />
    <Button type="submit" size="sm" variant="primary" loading={action.pending} disabled={!text.trim()}>Salvar</Button><Button type="button" size="sm" variant="ghost" onClick={close}>Cancelar</Button>
    {action.error && <p role="alert">{action.error}</p>}</form>;
}

/** One problem of the client: what it is, what to do about it in one sentence, the button that does it first, and then the ways to leave it for later. Its colour says how much it presses. */
function Problem({item, operate, busy, mark, solve, fix, noted, lead}) {
  const [writing, setWriting] = useState(false), warned = item.state === "avisada", asleep = item.state === "adiada", hue = asleep || warned ? "gray" : item.severity === "alta" ? "red" : "amber";
  const quiet = asleep ? "Volta " + backAt(item.until) : warned ? "Cliente avisado " + whenAgo(item.since) : null, tool = {size:"sm", variant:"ghost", disabled:busy};
  const say = messageOf(item), link = whatsappLink(item.owner?.phone, say), verb = verbOf(item), main = lead ? "primary" : "secondary";
  return <article className={css.problem} data-quiet={quiet ? "" : undefined} title={item.detail}>
    <div className={css.line}><Chip icon={problemIcon(item.kind)} hue={hue} /><div><h3>{item.title}</h3><p>{quiet ?? guide[item.kind]?.text ?? item.detail}</p><span className={css.hidden}>{item.detail}</span></div>
    </div>
    <div className={css.act}>
      {say && (link ? <ButtonLink size="sm" variant={main} icon={MessageCircle} href={link} target="_blank" rel="noreferrer">Chamar no WhatsApp</ButtonLink> : operate && <Button size="sm" variant={main} icon={Phone} onClick={() => fix("phone", item)}>Adicionar telefone</Button>)}
      {operate && <>{verb && <Button size="sm" variant={say ? "secondary" : main} onClick={() => solve(item)}>{verb}</Button>}
        {item.state === "nova" ? <Button {...tool} icon={Check} onClick={() => mark(item, {action:"avisado"})}>Já avisei</Button> : <Button {...tool} icon={RotateCcw} onClick={() => mark(item, {action:"retomado"})}>{asleep ? "Trazer de volta" : "Reabrir"}</Button>}
        {!asleep && <Menu label="Adiar" side="bottom" width={190} sections={[{items:snoozes.map(s => ({label:s.label, onSelect:() => mark(item, {action:"adiado", hours:s.hours})}))}]}
          trigger={trigger => <Button {...tool} icon={Clock3} {...trigger}>Adiar</Button>} />}
        <Button {...tool} icon={PencilLine} onClick={() => setWriting(x => !x)}>Anotar</Button></>}</div>
    {writing && <Note item={item} close={() => setWriting(false)} done={() => {setWriting(false);noted("Anotação salva em " + item.company + ".");}} />}
  </article>;
}

/** How the client stands today, drawn: how much was answered, why money waits and who has people waiting. Without a reading there is nothing to draw. */
function Standing({account, sellers}) {
  const n = account.numbers, causes = (account.riskCauses ?? []).filter(c => c.valueCents > 0), busy = (sellers ?? []).filter(s => s.waiting > 0).sort((a, b) => b.waiting - a.waiting).slice(0, 4);
  if (!n) return null;
  const answered = n.respondidas === null ? null : Math.round(n.respondidas * 100);
  return <aside className={css.standing} aria-label={"Como está " + account.name}>
    {answered !== null && <figure><span><DonutMeter value={answered} label="Conversas respondidas" size={64} thickness={7} color={answered >= 80 ? "green" : answered >= 60 ? "amber" : "red"} /><b>{answered}%</b></span><figcaption>das {n.conversas} conversas<br />já têm resposta</figcaption></figure>}
    {causes.length > 0 && <div><h3><b>{reais(n.valorEmRiscoCents ?? 0)}</b> sem resposta</h3><RankBars label="Por que o dinheiro espera" hue="red" faces={false} rows={causes.map(c => ({id:c.id, name:riskCauseWords[c.id] ?? c.name, value:c.valueCents, text:shortReais(c.valueCents)}))} /></div>}
    {busy.length > 0 && <div><h3><b>{n.esperando}</b> esperando</h3><RankBars label="Quem tem cliente esperando" hue="amber" rows={busy.map(s => ({id:s.id, name:s.name, value:s.waiting, text:String(s.waiting)}))} /></div>}
  </aside>;
}

/** Who waits the longest for an answer in this client: each line opens that conversation. */
function Waiting({id}) {
  const read = useStaffRead("desk/conversations?companyId=" + id + "&filter=todos&limit=50"), leads = (read.data?.items ?? []).map(named).sort((a, b) => b.waitMinutes - a.waitMinutes).slice(0, 5);
  if (!leads.length) return null;
  return <section className={css.waiting}><h3>Quem espera há mais tempo <a href={"#contas/" + id + "/conversas?filtro=esperando"}>Ver todos</a></h3>
    <ul aria-label="Quem espera há mais tempo">{leads.map(l => <li key={l.id}><a href={"#contas/" + id + "/conversas?filtro=esperando&conversa=" + l.id}><i aria-hidden="true">{deskInitials(l.contact)}</i><b>{l.contact}</b><span>{l.seller ?? "sem vendedor"}</span>
      <span>{l.valueCents ? shortReais(l.valueCents) : ""}</span><time data-late={l.waitMinutes > 1440 ? "" : undefined}>{deskWait(l.waitMinutes)}</time></a></li>)}</ul></section>;
}

/** What the team already did with the client, newest first. */
function Trail({items}) {
  const events = items.flatMap(i => i.history.map(h => ({...h, what:i.title}))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  if (!events.length) return null;
  return <section className={css.trail}><h3>O que já foi feito</h3><Timeline variant="dots" label="O que já foi feito" items={events.map((e, i) => ({id:e.at + i, title:first(e.by) + " " + did[e.action], description:e.note ? "“" + e.note + "”" : e.what, date:whenAgo(e.at), dateTime:e.at}))} /></section>;
}

/** The top of what is open, as the top of a conversation: the face, the name, and the way to talk to the person. */
function Top({name, href, text, phone, face, children}) {
  const link = whatsappLink(phone);
  return <header className={css.top}>{face ?? <CompanyFace name={name} size="lg" />}<div><h2>{href ? <a href={href}>{name}</a> : name}</h2><p>{text}</p></div>
    <div className={css.ways}>{link && <ButtonLink size="sm" variant="secondary" icon={MessageCircle} href={link} target="_blank" rel="noreferrer">Chamar no WhatsApp</ButtonLink>}{children}</div></header>;
}
function Client({entry, row, ...tools}) {
  const mine = onlyMine(useSession().staff.role);
  return <><Top name={entry.title} href={"#contas/" + entry.companyId} text={[entry.owner.name, mine ? null : entry.managerName ? "responsável: " + entry.managerName : "sem responsável"].filter(Boolean).join(" · ")} phone={entry.items.some(messageOf) ? null : entry.owner.phone}>
      <ButtonLink size="sm" variant="ghost" href={"#contas/" + entry.companyId}>Ver cliente</ButtonLink></Top>
    <div className={css.body} data-aside={row?.account.numbers ? "" : undefined}><div className={css.main}><div className={css.problems}>{entry.items.map((item, i) => <Problem key={item.id} item={item} lead={i === 0} {...tools} />)}</div>{row?.account.numbers?.esperando > 0 && <Waiting key={entry.companyId} id={entry.companyId} />}<Trail items={entry.items} /></div>
      {row && <Standing account={row.account} sellers={row.sellers} />}</div></>;
}
function Sale({entry, operate, busy, steps:flow, openDeal}) {
  const d = entry.deal, steps = crmStages.filter(s => s.value !== "lost"), at = steps.findIndex(s => s.value === d.stage);
  return <><Top name={entry.title} text={[d.contact, d.phone].filter(Boolean).join(" · ") || "Sem contato informado"} phone={d.phone} />
    <div className={css.body}><div className={css.problems}><article className={css.problem}><div className={css.line}><Chip icon={CalendarClock} hue={entry.tone} /><div><h3>{entry.line}</h3><p>{entry.missing ? "Combine o próximo contato para a venda não parar." : entry.late ? plural(entry.late, "dia", "dias") + " de atraso" : entry.when}</p></div></div>
        <div className={css.act}>{operate && (entry.missing ? <Button size="sm" variant="primary" icon={Plus} onClick={() => flow.define(d)}>Definir próximo passo</Button> : <Button size="sm" variant="primary" icon={Check} loading={busy} onClick={() => flow.conclude(d)}>Concluir</Button>)}
          <Button size="sm" variant="secondary" onClick={() => openDeal(d.id)}>Abrir negociação</Button></div></article></div>
      <section className={css.path} aria-label="Onde a venda está"><p><strong>{brl(d.amountCents)}</strong><span>{steps[at]?.label ?? d.stage} · {entry.responsible ?? "sem responsável"}</span></p>
        <ol aria-hidden="true">{steps.map((s, i) => <li key={s.value} title={s.label} data-done={i <= at ? "" : undefined} data-here={i === at ? "" : undefined} />)}</ol></section></div></>;
}
function Engine({entry, motor}) {
  const a = entry.alert, queue = a.place === "processamentos";
  return <><Top name="Zoe" text={queue ? "Fila de leituras" : "Chamadas de IA"} face={<span className={css.zoeFace} data-size="lg" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="/assets/sales-mark.svg#mark" /></svg></span>} />
    <div className={css.body}><div className={css.problems}><article className={css.problem} title={a.detail}><div className={css.line}><Chip icon={Sparkles} hue={entry.tone} /><div><h3>{a.title}</h3><p>{a.detail}</p></div></div>
        <div className={css.act}><Button size="sm" variant="primary" onClick={() => {window.location.hash = "zoe/motor/logs?" + (queue ? "fonte=leituras" : "fonte=chamadas") + "&nivel=problema";}}>Ver nos logs</Button><Button size="sm" variant="secondary" onClick={() => {window.location.hash = "zoe/motor";}}>Abrir o motor</Button></div></article></div>
      {motor && <section className={css.hour} aria-label="A última hora da Zoe"><Pulse series={motor.series} step={1} /></section>}</div></>;
}
/** The chosen line of the queue, open. */
export function Focus(props) {
  const {entry, error} = props, Kind = {cliente:Client, adiada:Client, venda:Sale, zoe:Engine}[entry.kind];
  return <div className={css.focus}><Kind {...props} />{error && <p className={css.error} role="alert">{error}</p>}</div>;
}
