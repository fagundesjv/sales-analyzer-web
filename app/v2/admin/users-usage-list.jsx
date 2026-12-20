"use client";
import {useState} from "react";
import {Avatar, Button, SearchField, Segmented, Select} from "@content-ventures/design-system/v3";
import {ChevronDown, SearchX, Users} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useStaffRead} from "../../../lib/staff-client";
import {reais, usageCompaniesQuery, usageSorts, usageText} from "../../../lib/users-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {CompanyFace} from "./face";
import {Failed, Loading, TextAction} from "./parts";
import {SupportUsage} from "./support-usage";
import {Strip, UseMap} from "./usage-charts";
import {useKept} from "./users-usage";
import css from "./usage.module.css";

const when = at => new Date(at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"});
/** The time of use of a row as a bar against the biggest of the page, with the part that was focus inside it. */
export const TimeBar = ({usageMs, focusMs, most}) => <span className={css.time}><b>{usageText(usageMs)}</b><i aria-hidden="true">{usageMs > 0 && <i style={{width:Math.max(2, 100 * usageMs / most) + "%"}}><i style={{width:100 * (focusMs ?? 0) / usageMs + "%"}} /></i>}</i><small>{usageMs === null ? "sem medição" : usageText(focusMs) + " em foco"}</small></span>;
function Pager({data, label, word, words, go}) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return <nav className={css.pager} data-foot="" aria-label={label}><span>{plural(data.total, word, words)}{pages > 1 && " · página " + data.page + " de " + pages}</span>
    {pages > 1 && <span><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => go(data.page - 1)}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => go(data.page + 1)}>Próxima</Button></span>}</nav>;
}
/** A row that opens right under itself; the first one comes open, so what there is inside is never a secret. */
function Row({id, open, onToggle, name, sub, face, href, cells, label, children}) {
  return <li className={css.row} data-open={open ? "" : undefined}>
    <div className={css.line}>
      <span className={css.who}>{face}<span><a href={href}>{name}</a><small>{sub}</small></span></span>
      {cells}
      <button type="button" className={css.more} aria-expanded={open} aria-controls={"uso-" + id} aria-label={label} onClick={onToggle}><ChevronDown size={17} aria-hidden="true" /></button>
    </div>
    {open && <div className={css.inside} id={"uso-" + id}>{children}</div>}
  </li>;
}
function Companies({state, setState}) {
  const read = useKept(useStaffRead(usageCompaniesQuery(state))), [open, setOpen] = useState(undefined), data = read.data;
  if (read.error && !data) return <Failed error={read.error} retry={read.retry} />;
  if (!data) return <Loading label="Carregando os clientes…" />;
  if (!data.items.length) return <EmptyState size="compact" icon={SearchX} title="Nenhum cliente encontrado" action={state.q ? <TextAction onClick={() => setState({q:"", cpage:1})}>Limpar a busca</TextAction> : undefined} />;
  const most = Math.max(1, ...data.items.map(c => c.usageMs ?? 0)), shown = data.items.some(c => c.id === open) || open === null ? open : data.items.find(c => c.usageMs > 0)?.id;
  return <section aria-label="Uso por cliente" data-fill=""><div className={css.head} data-kind="empresas" aria-hidden="true"><span>Cliente</span><span>{data.bucket === "month" ? "Mês a mês" : "Dia a dia"}</span><span>Tempo de uso</span><span>Concluídas</span><span>Ganhos</span><span /></div>
    <ol className={css.rows} data-kind="empresas">{data.items.map(c => <Row key={c.id} id={c.id} open={shown === c.id} onToggle={() => setOpen(shown === c.id ? null : c.id)} name={c.name} href={"#contas/" + c.id} face={<CompanyFace name={c.name} size="md" />}
      sub={c.activeUsers === null ? plural(c.memberCount, "pessoa", "pessoas") : c.activeUsers + " de " + plural(c.memberCount, "pessoa usou", "pessoas usaram")} label={(shown === c.id ? "Fechar " : "Ver as pessoas de ") + c.name}
      cells={<><span className={css.days}><Strip daily={c.daily} name={c.name} /></span><TimeBar usageMs={c.usageMs} focusMs={c.focusMs} most={most} /><span data-num=""><b>{c.concluded.toLocaleString("pt-BR")}</b><small>de {c.opened.toLocaleString("pt-BR")}</small></span><span data-num=""><b>{reais(c.wonCents)}</b></span></>}>
      {c.people.length ? <UseMap people={c.people} bucket={data.bucket} time={usageText} /> : <p className={css.none}>Ninguém neste cliente ainda.</p>}</Row>)}</ol>
    <Pager data={data} label="Páginas do uso por cliente" word="cliente" words="clientes" go={page => setState({cpage:page}, {keepPage:true})} /></section>;
}
function People({state, setState, data}) {
  const most = Math.max(1, ...data.items.map(x => x.usageMs ?? 0));
  if (!data.items.length) return <EmptyState size="compact" icon={state.q ? SearchX : Users} title="Nenhuma pessoa encontrada" action={state.q ? <TextAction onClick={() => setState({q:""})}>Limpar a busca</TextAction> : undefined} />;
  return <section aria-label="Uso por pessoa" data-fill=""><div className={css.head} data-kind="pessoas" aria-hidden="true"><span>Pessoa</span><span>Tempo de uso</span><span>Rodadas de foco</span><span>Concluídas</span><span>Ganhos</span><span /></div>
    <ol className={css.rows} data-kind="pessoas">{data.items.map(x => <Row key={x.id} id={x.id} open={state.who === x.id} onToggle={() => setState({who:state.who === x.id ? "" : x.id}, {keepPage:true})} name={x.name} href={"#usuarios/" + x.id} sub={x.email} face={<Avatar name={x.name} size="sm" decorative />}
      label={(state.who === x.id ? "Fechar as rodadas de " : "Ver as rodadas de ") + x.name}
      cells={<><TimeBar usageMs={x.usageMs} focusMs={x.focusMs} most={most} /><span data-num=""><b>{x.completed}</b><small>de {plural(x.rounds, "iniciada", "iniciadas")}</small></span><span data-num=""><b>{x.concluded.toLocaleString("pt-BR")}</b><small>de {x.opened.toLocaleString("pt-BR")}</small></span><span data-num=""><b>{reais(x.wonCents)}</b></span></>}>
      {!data.rounds.length ? <p className={css.none}>Nenhuma rodada de foco neste período.</p> : <ul className={css.rounds} aria-label={"Rodadas de " + x.name}>{data.rounds.map(r => <li key={r.id}><time dateTime={r.startedAt}>{when(r.startedAt)}</time><span>{r.company}</span><TimeBar usageMs={r.activeMs} focusMs={r.activeMs} most={Math.max(...data.rounds.map(y => y.activeMs), 1)} /><small>{plural(r.opened, "conversa aberta", "conversas abertas")}</small></li>)}</ul>}</Row>)}</ol>
    <Pager data={data} label="Páginas do uso" word="pessoa" words="pessoas" go={page => setState({page}, {keepPage:true})} /></section>;
}
const views = [{value:"empresas", label:"Clientes"}, {value:"pessoas", label:"Pessoas"}];
/** Who used it: each company with the map of its people by day, each person with the rounds of focus, and, for the owner, how long our own team was inside a client. */
export function UsageList({state, setState, people, owner}) {
  const by = state.by === "equipe" && !owner ? "empresas" : state.by;
  return <div className={css.card} data-fill="">
    <div className={css.tools}><Segmented label="Uso de quem" value={by} onChange={value => setState({by:value, who:""}, {keepPage:true})} options={owner ? [...views, {value:"equipe", label:"Nossa equipe"}] : views} />
      {by !== "equipe" && <div className={css.search}><SearchField label={by === "empresas" ? "Buscar cliente" : "Buscar pessoa"} placeholder={by === "empresas" ? "Nome da empresa" : "Nome ou e-mail"} value={state.q} onValueChange={value => setState({q:value, cpage:1})} maxLength={80} /></div>}
      {by === "pessoas" && <div className={css.sort}><Select label="Ordenar o uso por" value={state.usort} options={usageSorts} onChange={value => setState({usort:value})} /></div>}</div>
    {by === "empresas" ? <Companies state={state} setState={setState} /> : by === "pessoas" ? <People state={state} setState={setState} data={people} /> : <SupportUsage state={state} />}
  </div>;
}
