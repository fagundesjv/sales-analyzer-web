"use client";
// Resultados › Performance (the V1's "Uso", owner 30/11), with the look of Zoe's Visão geral (zoe-skin): the time used on
// the platform against the time in Zoe's Focus, the conversations opened in Focus and concluded, and the sales. The team's
// days as one chart (a day picked shows its numbers), then one line per person with their figures (owner 21/12: the old
// list and the loose charts "ficou bem ruim"). A seller sees only themself: their days, no per-person list.
import {useMemo, useState} from "react";
import {Clock3, Target, CheckCheck} from "lucide-react";
import {DailySales, PerformanceSales, series} from "./performance-sales";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {ZoeInitials} from "./zoe-initials";
import css from "./overview.module.css";
import p from "./performance.module.css";

const periods = [7, 15, 30, 60, 90];
const sum = (days, key) => days.reduce((total, d) => total + (d[key] ?? 0), 0);
// While the API rolls out, handled still means openings. No conclusion count
// can be inferred from a response without the new field.
export const openings = days => days.length ? days.reduce((n,d) => n + (d.opened ?? d.handled ?? 0), 0) : null;
export const conclusions = days => days.length && days.every(d => Number.isInteger(d.concluded)) ? sum(days,"concluded") : null;
export const conversationTotals = days => {
  const opened = openings(days), closed = conclusions(days);
  return [opened == null ? "Aberturas sem dados" : opened + (opened === 1 ? " aberta no Foco" : " abertas no Foco"),
    closed == null ? "Conclusões sem dados" : closed + (closed === 1 ? " concluída" : " concluídas")].join(" · ");
};
export const timeWords = ms => {
  const minutes = Math.round(ms / 60000);
  return minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + (minutes % 60) + " min" : "");
};
const dayLabel = day => day.slice(8, 10) + "/" + day.slice(5, 7);
const fullDay = day => day.split("-").reverse().join("/");
const measured = (entries, key) => entries.every(item => Number.isFinite(item[key]));
const shareOf = (part, whole) => whole ? Math.round((part / whole) * 100) + "%" : null;
const count = value => value == null ? "—" : value.toLocaleString("pt-BR");

export function PerformanceView({context}) {
  const [days, setDays] = useState(7);
  const read = useV2Read("performance?days=" + days, context);
  return <div className={css.page}>
    <header className={css.toolbar}><div className={css.periods} role="group" aria-label="Período">
      {periods.map(d => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} dias</button>)}</div></header>
    <ReadState retain read={read}>{data => <Body data={data} />}</ReadState>
  </div>;
}

function Body({data}) {
  const everyone = data.people.flatMap(person => person.days);
  const active = sum(everyone, "activeMs"), focus = sum(everyone, "focusMs");
  const solo = data.people.length === 1;
  return <div className={p.stack}>
    <section className={css.cards} aria-label="Números do período">
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><Clock3 size={15} aria-hidden="true" /></span>{solo ? "Seu uso" : "Uso da equipe"}</p><strong className={css.big}>{timeWords(active)}</strong><small>{timeWords(focus)} no Foco da Zoe{active ? " (" + Math.round((focus / active) * 100) + "% do uso)" : ""}</small></article>
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><Target size={15} aria-hidden="true" /></span>Abertas no Foco</p><strong className={css.big}>{openings(everyone)?.toLocaleString("pt-BR") ?? "—"}</strong>
        <small>uma vez por conversa em cada rodada</small></article>
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><CheckCheck size={15} aria-hidden="true" /></span>Conversas concluídas</p><strong className={css.big}>{conclusions(everyone)?.toLocaleString("pt-BR") ?? "—"}</strong><small>{conclusions(everyone) == null ? "sem dados de conclusão" : "dentro e fora do Foco"}</small></article>
      <PerformanceSales days={everyone} />
    </section>
    <TeamDays people={data.people} since={data.since} solo={solo} />
    {!solo && <article className={css.panel} aria-label="Por pessoa"><header className={css.panelHead}><h2>Por pessoa</h2>
      <Legend /></header>
      <div className={p.people}>{data.people.map(person => <Person key={person.userId} person={person} />)}</div>
    </article>}
  </div>;
}

const Legend = () => <span className={p.legend}><i data-kind="active" />Uso<i data-kind="focus" />Foco da Zoe</span>;

/** The team's days (or a seller's own): use and Focus side by side; the picked day's numbers underneath. */
function TeamDays({people, since, solo}) {
  const days = useMemo(() => {
    const byDay = new Map();
    for (const person of people) for (const day of person.days) byDay.set(day.day, [...(byDay.get(day.day) ?? []), day]);
    return [...byDay.keys()].sort().map(day => ({day, entries:byDay.get(day), activeMs:sum(byDay.get(day), "activeMs"), focusMs:sum(byDay.get(day), "focusMs")}));
  }, [people]);
  const [picked, setPicked] = useState(null);
  const title = solo ? "Seu dia a dia" : "Dia a dia da equipe";
  if (!since || !days.length) return <article className={css.panel} aria-label={title}><header className={css.panelHead}><h2>{title}</h2></header>
    <p className={css.empty}>O tempo de uso começa a contar a partir do primeiro acesso depois desta versão.</p></article>;
  const current = days.find(d => d.day === picked) ?? [...days].reverse().find(d => d.activeMs || d.focusMs) ?? days.at(-1);
  const max = Math.max(60000, ...days.map(d => d.activeMs)), step = Math.max(1, Math.ceil(days.length / 10));
  const usage = measured(current.entries, "activeMs"), inFocus = measured(current.entries, "focusMs");
  return <article className={css.panel} aria-label={title}>
    <header className={css.panelHead}><h2>{title}</h2><span className={p.headSide}><Legend />{solo && <DailySales person={people[0]} />}</span></header>
    <div className={p.plot} role="group" aria-label="Dias do período">{days.map((d, i) => <button key={d.day} type="button" className={p.col} style={{"--i":i}}
      aria-pressed={d === current} aria-label={fullDay(d.day) + ": " + timeWords(d.activeMs) + " de uso, " + timeWords(d.focusMs) + " no Foco"} onClick={() => setPicked(d.day)}>
      <span className={p.bars}><span className={p.bar} data-kind="active" style={{height:(d.activeMs / max) * 100 + "%"}} />
        <span className={p.bar} data-kind="focus" data-zero={!d.focusMs || undefined} style={{height:(d.focusMs / max) * 100 + "%"}} /></span>
      <span className={p.label}>{i % step === 0 || i === days.length - 1 ? dayLabel(d.day) : ""}</span></button>)}</div>
    <dl className={p.picked} aria-live="polite">
      <div><dt>Dia</dt><dd>{fullDay(current.day)}</dd></div>
      <div><dt>Uso</dt><dd>{usage ? timeWords(current.activeMs) : "sem medição"}</dd></div>
      <div><dt>No Foco</dt><dd data-tone="green">{inFocus ? timeWords(current.focusMs) : "sem medição"}{usage && inFocus && current.activeMs > 0 && <small>{shareOf(current.focusMs, current.activeMs)}</small>}</dd></div>
      <div><dt>Abertas no Foco</dt><dd>{count(openings(current.entries))}</dd></div>
      <div><dt>Concluídas</dt><dd>{count(conclusions(current.entries))}</dd></div>
    </dl>
  </article>;
}

function Person({person}) {
  const active = sum(person.days, "activeMs"), focus = sum(person.days, "focusMs");
  const confirmed = series(person.days, "confirmedWins"), registered = series(person.days, "wins");
  const max = Math.max(60000, ...person.days.map(d => d.activeMs));
  return <section className={p.person} aria-label={person.name}>
    <div className={p.who}><ZoeInitials name={person.name} /><span><strong>{person.name}{person.me && <small> (você)</small>}</strong>
      <small>{timeWords(active)} de uso</small></span></div>
    <dl className={p.figures}>
      <div><dt>No Foco</dt><dd data-tone="green">{timeWords(focus)}{active > 0 && <small>{shareOf(focus, active)}</small>}</dd></div>
      <div><dt>Abertas no Foco</dt><dd>{count(openings(person.days))}</dd></div>
      <div><dt>Concluídas</dt><dd>{count(conclusions(person.days))}</dd></div>
      <div><dt>Vendas confirmadas</dt><dd>{confirmed?.amount ?? "—"}{registered && <small>{registered.amount} registradas</small>}</dd></div>
    </dl>
    <div className={p.mini} aria-hidden="true">{person.days.map((d, i) => <span key={d.day} className={p.bars} style={{"--i":i}} title={dayLabel(d.day)}>
      <span className={p.bar} data-kind="active" style={{height:(d.activeMs / max) * 100 + "%"}} />
      <span className={p.bar} data-kind="focus" data-zero={!d.focusMs || undefined} style={{height:(d.focusMs / max) * 100 + "%"}} /></span>)}</div>
    <span className={p.sales}><DailySales person={person} /></span>
  </section>;
}
