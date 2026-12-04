"use client";
import {useEffect, useMemo, useState} from "react";
import {Button, Field, Input, SearchField} from "@content-ventures/design-system/v3";
import {CheckCheck, RefreshCw, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {Pills} from "../../../src/ui/os/pills";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, clock, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {pendingState, pendingWhen, snoozes} from "../../../lib/pendencias-rules.mjs";
import css from "./mesa.module.css";
import own from "./pendencias.module.css";
import {Failed, Loading, MoreMenu, TextAction} from "./parts";
import {EnterDialog} from "./mesa-client";
import {useEveryMinute} from "./desk";

const showing = [{value:"abertas", label:"Abertas"}, {value:"adiadas", label:"Adiadas"}, {value:"todas", label:"Todas"}];
const whose = [{value:"equipe", label:"Equipe"}, {value:"minha", label:"Minhas"}];

/** The note of the team on one item: what was said to the client, what was agreed. It goes to the item's history and to the audit of the company. */
function NoteDialog({item, close, done}) {
  const action = useStaffAction(), [note, setNote] = useState("");
  return <ResponsiveDialog open size="sm" title="Anotar" description={item.company + " · " + item.title} onClose={close}>
    <form className={own.form} onSubmit={event => {event.preventDefault();action.run("desk/pendencias", "POST", {companyId:item.companyId, kind:item.kind, action:"nota", note:note.trim()}, done);}}>
      <Field id="pend-note" label="O que aconteceu">{() => <Input id="pend-note" value={note} onChange={e => setNote(e.target.value)} required maxLength={500} autoComplete="off" placeholder="Ex.: falei com a dona, ela reconecta hoje à tarde" />}</Field>
      {action.error && <p className={own.error} role="alert">{action.error}</p>}
      <div className={own.formEnd}><Button type="submit" variant="primary" loading={action.pending} disabled={!note.trim()}>Salvar anotação</Button><TextAction onClick={close}>Cancelar</TextAction></div>
    </form>
  </ResponsiveDialog>;
}

/** One pending item: what is wrong, where it stands with the team, the way in to fix it and the follow-up. */
function Item({item, role, onEnter, onNote, mark, busy}) {
  const state = pendingState(item), last = item.history.find(e => e.note), operate = can(role, "operate");
  return <li className={own.item} data-severity={item.severity}>
    <span className={own.dot} aria-hidden="true" />
    <div className={own.body}>
      <p className={own.title}>{item.title}</p>
      <p className={own.detail}>{item.detail}</p>
      <p className={own.state} data-state={item.state}><span aria-hidden="true" />{state}</p>
      {last && <p className={own.note}>“{last.note}” <small>{last.by} · {whenAgo(last.at)}</small></p>}
    </div>
    <div className={own.actions}>
      {operate && item.destination && <TextAction onClick={() => onEnter(item)}>{item.actionLabel}</TextAction>}
      {operate && item.state === "nova" && <TextAction disabled={busy} onClick={() => mark(item, {action:"avisado"})}>Avisei o cliente</TextAction>}
      {operate && <MoreMenu label={"Mais ações: " + item.title} sections={[
        {label:"Acompanhar", items:[{label:"Anotar", onSelect:() => onNote(item)}, item.state !== "nova" && {label:item.state === "adiada" ? "Trazer de volta agora" : "Voltar para nova", onSelect:() => mark(item, {action:"retomado"})}]},
        {label:"Adiar", items:snoozes.map(s => ({label:s.label, onSelect:() => mark(item, {action:"adiado", hours:s.hours})}))},
        {label:item.company, items:[{label:"Abrir a conta", onSelect:() => {window.location.hash = "contas/" + item.companyId;}}]},
      ]} />}
    </div>
  </li>;
}

/**
 * "Pendências da carteira": every pending item of the desk (the same rules that mark a client "Agir agora"), of every client at once, grouped by client,
 * with what the team did with each one. It is the list a person of the team (or, one day, an agent) goes through to know which client needs a hand and why.
 */
export function Pendencias({session}) {
  const role = session.staff.role, [estado, setEstado] = useState("abertas"), [scope, setScope] = useState("equipe"), [typed, setTyped] = useState(""), [q, setQ] = useState("");
  const [enter, setEnter] = useState(null), [noting, setNoting] = useState(null), [notice, setNotice] = useState(null), [updated, setUpdated] = useState(null);
  useEffect(() => {const t = setTimeout(() => setQ(typed.trim()), 250);return () => clearTimeout(t);}, [typed]);
  const read = useStaffRead("desk/pendencias?estado=" + estado + "&scope=" + scope + (q ? "&q=" + encodeURIComponent(q) : "")), action = useStaffAction();
  useEffect(() => {if (read.data) setUpdated(new Date().toISOString());}, [read.data]);
  useEffect(() => {if (!notice) return;const t = setTimeout(() => setNotice(null), 6000);return () => clearTimeout(t);}, [notice]);
  useEveryMinute(read);
  const data = read.data, c = data?.counts;
  const groups = useMemo(() => {
    const by = new Map();
    for (const item of data?.items ?? []) by.set(item.companyId, [...(by.get(item.companyId) ?? []), item]);
    return [...by.values()];
  }, [data]);
  const mark = (item, body) => action.run("desk/pendencias", "POST", {companyId:item.companyId, kind:item.kind, ...body}, entry => {setNotice(pendingWhen(item, entry));read.retry();});
  const open = item => {
    if (["whatsapps", "zoe"].includes(item.destination)) return setEnter({id:item.companyId, place:item.destination});
    if (item.destination === "carteira") {window.location.hash = "contas/carteiras";return;}
    window.location.hash = "contas/" + item.companyId + "/resumo";
  };
  return <div className={css.resPage}>
    <header className={css.resHead}><div><h2>Quem precisa de uma mão</h2><p>Tudo o que trava um cliente agora, de todas as contas. Resolva por dentro ou registre o que foi combinado.</p></div>
      <Pills size="sm" label="De quem" value={scope} onChange={setScope} items={whose} /></header>
    {c && <StatTiles label="Pendências do recorte" columns={4} items={[
      {id:"open", label:"Abertas", value:c.abertas, warn:c.abertas > 0, caption:plural(c.contas, "cliente", "clientes")},
      {id:"high", label:"Prioridade alta", value:c.alta, warn:c.alta > 0, caption:"WhatsApp caído, leitura falhando, plano vencido"},
      {id:"new", label:"Ninguém avisou", value:c.novas, warn:c.novas > 0, caption:plural(c.avisadas, "já avisada", "já avisadas")},
      {id:"later", label:"Adiadas", value:c.adiadas, caption:"Voltam sozinhas na hora marcada"},
    ]} />}
    <section className={css.listCard} aria-label="Pendências por cliente">
      <div className={css.listHeader}><div><h3>Por cliente{data ? " · " + plural(groups.length, "cliente", "clientes") : ""}</h3><p>A prioridade alta e o que ninguém avisou vêm primeiro.</p></div>
        <div className={css.tools}><span className={css.updated} role="status">{read.loading ? "Atualizando…" : updated ? "Atualizado " + clock(updated) : ""}</span>
          <IconAction type="button" className={css.barIcon} aria-label="Atualizar pendências" disabled={read.loading} onClick={read.retry}><RefreshCw size={15} /></IconAction></div></div>
      <div className={own.filters}>
        <Pills size="sm" label="Quais pendências" value={estado} onChange={setEstado} items={showing.map(x => ({...x, count:x.value === "abertas" ? c?.abertas : x.value === "adiadas" ? c?.adiadas : undefined}))} />
        <div className={css.filterSearch}><SearchField label="Buscar cliente" placeholder="Empresa, dono ou pendência" value={typed} onValueChange={setTyped} maxLength={80} /></div>
      </div>
      {notice && <p className={own.notice} role="status">{notice}</p>}
      {action.error && <p className={own.error} role="alert">{action.error}</p>}
      {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Juntando as pendências da carteira…" /> :
        groups.length === 0 ? <EmptyState size="compact" icon={q ? SearchX : CheckCheck} title={q ? "Nada com essa busca" : estado === "adiadas" ? "Nada adiado" : "Nenhuma pendência aberta"}
          description={q ? "Tente outro nome." : estado === "adiadas" ? "O que for adiado aparece aqui até a hora marcada." : "Todos os clientes deste recorte estão em dia."} /> :
        <ol className={own.groups}>{groups.map(items => {const first = items[0];
          return <li key={first.companyId} className={own.group}>
            <header className={own.groupHead}><a href={"#contas/" + first.companyId}><b>{first.company}</b></a>
              <small>{first.owner.name}{first.owner.phone ? " · " + first.owner.phone : ""} · {first.managerName ?? "Sem gerente"}</small></header>
            <ul className={own.items}>{items.map(item => <Item key={item.id} item={item} role={role} busy={action.pending} onEnter={open} onNote={setNoting} mark={mark} />)}</ul>
          </li>;})}</ol>}
      {data && data.total > data.items.length && <p className={css.method}>Mostrando {data.items.length} de {data.total}. Use a busca para achar as demais.</p>}
    </section>
    <p className={css.method}>As pendências saem das mesmas regras que marcam um cliente como “Agir agora” na mesa e somem sozinhas quando o problema se resolve. O que a equipe faz com cada uma fica no histórico da pendência e na auditoria da empresa.</p>
    {enter && <EnterDialog id={enter.id} role={role} preset={{place:enter.place}} close={() => setEnter(null)} />}
    {noting && <NoteDialog item={noting} close={() => setNoting(null)} done={() => {setNoting(null);setNotice("Anotação salva em " + noting.company + ".");read.retry();}} />}
  </div>;
}
