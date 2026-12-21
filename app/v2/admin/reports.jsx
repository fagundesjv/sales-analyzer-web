"use client";
import {useState} from "react";
import {DataTable} from "@content-ventures/design-system/v3";
import {BookOpenCheck, TrendingUp} from "lucide-react";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {milliseconds, peopleRoles, periodsOfReport, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {reais} from "../../../lib/painel-rules.mjs";
import css from "./staff.module.css";
import {Ring, Segments, Tile, tiles} from "./central-charts";
import {Reading} from "./parts";
import {Sheet} from "./central-parts";

const periodItems = periodsOfReport.map(day => ({value:String(day), label:day + " dias"}));
/** Period of the report: seven, thirty or ninety days. */
export function PeriodPills({days, onChange}) {
  return <span className={css.pillsScroll}><Pills size="sm" label="Período" value={String(days)} onChange={value => onChange(Number(value))} items={periodItems} /></span>;
}
/** The parts of the results of an account, for one bar: what was won, what waits for a word, what is open and what was lost. */
export const resultParts = r => [{id:"won", label:r.won.count === 1 ? "ganha" : "ganhas", n:r.won.count, hue:"green"}, {id:"confirm", label:"a confirmar", n:r.toConfirm, hue:"amber"}, {id:"open", label:"em aberto", n:r.open.count, hue:"blue"}, {id:"lost", label:r.lost === 1 ? "perdida" : "perdidas", n:r.lost, hue:"red"}];
/** A value always says how many of its conversations have none. */
const withoutValue = x => x.withoutAmount ? x.withoutAmount + " sem valor" : "";
function Results({results}) {
  const r = results;
  return <Tile icon={TrendingUp} hue="green" label="Vendas" value={reais(Number(r.won.amountCents))} unit={[plural(r.won.count, "confirmada", "confirmadas"), withoutValue(r.won)].filter(Boolean).join(", ")}
    note={[reais(Number(r.open.amountCents)) + " em aberto", r.open.waitingSeller && r.open.waitingSeller + " esperando o vendedor", r.resolved && plural(r.resolved, "resolvida", "resolvidas")].filter(Boolean).join(" · ")}>
    <Segments label="Conversas com resultado" parts={resultParts(r)} /></Tile>;
}
function Coverage({coverage}) {
  const c = coverage, share = c.conversations ? Math.round(100 * c.read / c.conversations) : null;
  return <Tile icon={BookOpenCheck} hue="teal" label="Leitura da Zoe" note={[c.lastReadingAt && "Leu " + whenAgo(c.lastReadingAt), c.linesRead + " de " + plural(c.lines, "número", "números"), c.changedSince && c.changedSince + " mudaram depois"].filter(Boolean).join(" · ")}>
    <Ring label="Conversas lidas" size={116} total={share === null ? "—" : share + "%"} unit="lidas" parts={[{id:"read", label:"lidas", n:c.read, hue:"teal"}, {id:"never", label:"nunca lidas", n:c.neverRead, hue:"gray"}]} /></Tile>;
}
/** What each person did, side by side: the bar is the actions, the rest are the numbers behind it. */
function ByPerson({people}) {
  const most = Math.max(1, ...people.map(x => x.actions));
  return <DataTable variant="plain" label="Uso por pessoa" rows={[...people].sort((a, b) => b.actions - a.actions)} rowKey={x => x.id} columns={[
    {key:"name", header:"Pessoa", render:x => <a className={css.personLink} href={"#usuarios/" + x.id}><b>{x.name}</b> <small>{peopleRoles[x.role]}</small></a>},
    {key:"actions", header:"Ações", render:x => <span className={css.actionBar}><i aria-hidden="true"><em style={{width:100 * x.actions / most + "%"}} /></i>{x.actions}</span>},
    {key:"messages", header:"Mensagens", numeric:true, render:x => x.messages}, {key:"outcomes", header:"Resultados", numeric:true, render:x => x.outcomes}, {key:"returns", header:"Retornos", numeric:true, render:x => x.returns},
    {key:"focus", header:"Foco", numeric:true, render:x => x.focusRounds ? milliseconds(x.focusMs) : "—"}, {key:"questions", header:"Perguntas", hint:"Perguntas feitas à Zoe.", numeric:true, render:x => x.zoeQuestions},
    {key:"last", header:"Última ação", numeric:true, render:x => x.lastActionAt ? whenAgo(x.lastActionAt) : "nenhuma"}]} />;
}

/** The results of one account, by period: what it sold, how much the Zoe read and who worked. */
export function AccountReport({company}) {
  const [days, setDays] = useState(30), read = useStaffRead("companies/" + company.id + "/report?days=" + days);
  return <>
    <div className={css.blockHead}><span /><PeriodPills days={days} onChange={setDays} /></div>
    <Reading read={read} label="Carregando os resultados…">{({results, coverage, usage}) => <>
      <div className={tiles} data-columns="2" data-half data-grow={usage.people?.length ? undefined : ""}><Results results={results} /><Coverage coverage={coverage} /></div>
      {usage.people?.length > 0 && <Sheet><ByPerson people={usage.people} /></Sheet>}</>}</Reading></>;
}
