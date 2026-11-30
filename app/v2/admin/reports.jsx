"use client";
import {useState} from "react";
import {Pills} from "../../../src/ui/os/pills";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffRead} from "../../../lib/staff-client";
import {notMeasured, orNotMeasured, periodsOfReport, valueText, whenAgo, milliseconds} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Block, Reading} from "./parts";

const periodItems = periodsOfReport.map(day => ({value:String(day), label:day + " dias"}));
/** Period of the report: seven, thirty or ninety days. */
export function PeriodPills({days, onChange}) {
  return <span className={css.pillsScroll}><Pills size="sm" label="Período" value={String(days)} onChange={value => onChange(Number(value))} items={periodItems} /></span>;
}
/** What the V2 does not record says so, small and gray, instead of showing a zero. */
const quiet = <span className={css.quietValue}>{notMeasured}</span>;

/** Results, as recorded: a value always says how many have none. */
export function ResultsTiles({results}) {
  return <StatTiles label="Resultados" columns={5} items={[
    {id:"won", label:"Vendas confirmadas", value:results.won.count, caption:valueText(results.won)},
    {id:"confirm", label:"A confirmar", value:results.toConfirm, warn:results.toConfirm > 0},
    {id:"open", label:"Em aberto (prioridade alta)", value:results.open.count, caption:valueText(results.open) + " · " + results.open.waitingSeller + " esperando o vendedor"},
    {id:"lost", label:"Perdidas", value:results.lost},
    {id:"resolved", label:"Resolvidas", value:results.resolved},
  ]} />;
}
export function CoverageTiles({coverage}) {
  const share = coverage.conversations > 0 ? Math.round(100 * coverage.read / coverage.conversations) : null;
  return <StatTiles label="Cobertura" items={[
    {id:"share", label:"Conversas lidas", value:share === null ? quiet : share + "%", caption:share === null ? "ainda sem conversas" : coverage.read + " de " + coverage.conversations},
    {id:"lines", label:"Números lidos", value:coverage.linesRead, caption:"de " + coverage.lines},
    {id:"readings", label:"Leituras no período", value:coverage.readings},
    {id:"changed", label:"Mudaram depois da leitura", value:coverage.changedSince, warn:coverage.changedSince > 0},
    {id:"never", label:"Nunca lidas", value:coverage.neverRead, warn:coverage.neverRead > 0},
    {id:"inconclusive", label:"Sem conclusão", value:coverage.inconclusive},
    {id:"last", label:"Última leitura", value:coverage.lastReadingAt ? whenAgo(coverage.lastReadingAt) : quiet},
  ]} />;
}
export function UsageBlock({usage}) {
  return <>
    <StatTiles label="Uso" items={[
      {id:"presence", label:"Presença", value:usage.presence === null ? quiet : orNotMeasured(usage.presence), caption:"a V2 ainda não mede"},
      {id:"time", label:"Tempo de uso", value:usage.usageMs === null ? quiet : orNotMeasured(usage.usageMs, milliseconds), caption:"a V2 ainda não mede"},
      {id:"active", label:"Pessoas com ação no período", value:usage.activePeople},
    ]} />
    {usage.people && <ul className={css.cardList} aria-label="Uso por pessoa">{usage.people.map(person => <li key={person.id}>
      <span className={css.who2}><b>{person.name}</b><span>{person.role === "manager" ? "gestor" : "vendedor"} · {person.actions} ações · {person.outcomes} resultados · {person.confirmations} confirmações · {person.messages} mensagens · {person.returns} retornos · {person.focusRounds} rodadas de foco ({milliseconds(person.focusMs)}) · {person.zoeQuestions} perguntas à Zoe</span></span>
      <span className={person.lastActionAt ? undefined : css.todo}>última ação {person.lastActionAt ? whenAgo(person.lastActionAt) : notMeasured}</span></li>)}</ul>}
  </>;
}

/** Results and coverage of one account, by period: the tab "Uso e resultados". */
export function AccountReport({company}) {
  const [days, setDays] = useState(30), read = useStaffRead("companies/" + company.id + "/report?days=" + days);
  return <>
    <div className={css.blockHead}><span /><PeriodPills days={days} onChange={setDays} /></div>
    <Reading read={read} label="Carregando os resultados…">{data => <>
      <Block title="Resultados"><ResultsTiles results={data.results} /></Block>
      <Block title="Cobertura"><CoverageTiles coverage={data.coverage} /></Block>
      <Block title="Uso"><UsageBlock usage={data.usage} /></Block></>}</Reading></>;
}

