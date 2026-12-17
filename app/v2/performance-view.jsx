"use client";
// Resultados › Performance (the V1's "Uso", owner 30/11): the time each person used the platform against the time in Zoe's
// Focus, the conversations opened in Focus and the sales registered, day by day. A seller sees only themself.
import {useState} from "react";
import {DetailRows} from "../../src/ui/os/detail";
import {Avatar} from "@content-ventures/design-system/v3";
import {Clock3, Target, CheckCheck} from "lucide-react";
import {DailySales, PerformanceSales, saleActivity} from "./performance-sales";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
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
  return <>
    <section className={css.cards} aria-label="Números do período">
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><Clock3 size={15} aria-hidden="true" /></span>{solo ? "Seu uso" : "Uso da equipe"}</p><strong className={css.big}>{timeWords(active)}</strong><small>{timeWords(focus)} no Foco da Zoe{active ? " (" + Math.round((focus / active) * 100) + "% do uso)" : ""}</small></article>
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><Target size={15} aria-hidden="true" /></span>Abertas no Foco</p><strong className={css.big}>{openings(everyone)?.toLocaleString("pt-BR") ?? "—"}</strong>
        <small>uma vez por conversa em cada rodada</small></article>
      <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><CheckCheck size={15} aria-hidden="true" /></span>Conversas concluídas</p><strong className={css.big}>{conclusions(everyone)?.toLocaleString("pt-BR") ?? "—"}</strong><small>{conclusions(everyone) == null ? "sem dados de conclusão" : "dentro e fora do Foco"}</small></article>
      <PerformanceSales days={everyone} />
    </section>
    <DailyActivity people={data.people} since={data.since}/>
    <article className={css.panel} aria-label="Por pessoa"><header className={css.panelHead}><h2>{solo ? "Seu dia a dia" : "Por pessoa"}</h2>
      <span className={p.legend}><i data-kind="active" />Uso<i data-kind="focus" />Foco da Zoe</span></header>
      {data.people.map(person => <Person key={person.userId} person={person} />)}
      {!data.since && <p className={css.empty}>O tempo de uso começa a contar a partir do primeiro acesso depois desta versão.</p>}
    </article>
  </>;
}

function Person({person}) {
  const max = Math.max(60000, ...person.days.map(d => d.activeMs));
  const active = sum(person.days, "activeMs"), focus = sum(person.days, "focusMs");
  const step = Math.max(1, Math.ceil(person.days.length / 10));
  return <section className={p.person} aria-label={person.name}>
    <div className={p.who}><Avatar name={person.name} decorative /><span><strong>{person.name}{person.me && <small> (você)</small>}</strong>
      <small>{timeWords(active)} de uso · {timeWords(focus)} no Foco · {conversationTotals(person.days)}</small>
      <small>{saleActivity(person.days)}</small>
      <DailySales person={person} /></span></div>
    <div className={p.chart} role="img" aria-label={"Uso e Foco por dia de " + person.name}>
      {person.days.map((d, i) => <div key={d.day} className={p.day} title={dayLabel(d.day) + ": " + timeWords(d.activeMs) + " de uso, " + timeWords(d.focusMs) + " no Foco, " + conversationTotals([d])}>
        <span className={p.bars}><span className={p.bar} data-kind="active" style={{height:(d.activeMs / max) * 100 + "%"}} />
          <span className={p.bar} data-kind="focus" style={{height:(d.focusMs / max) * 100 + "%"}} /></span>
        <span className={p.label}>{i % step === 0 || i === person.days.length - 1 ? dayLabel(d.day) : ""}</span></div>)}
    </div>
  </section>;
}

function DailyActivity({people,since}){
  if(!since||!people.length)return null;
  const daily=new Map();
  for(const person of people)for(const day of person.days){
    const date=day.day;
    if(!daily.has(date))daily.set(date,[]);
    daily.get(date).push(day);
  }
  if(!daily.size)return null;
  return <details className={css.panel}>
    <summary>{people.length===1?"Atividade por dia":"Atividade diária da equipe"}</summary>
    <DetailRows items={[...daily.keys()].sort().reverse().map(day=>{
      const entries=daily.get(day);
      const measured=entries.every(item=>Number.isFinite(item.activeMs));
      const usage=measured?timeWords(sum(entries,"activeMs"))+" de uso":"Uso sem medição";
      const focus=entries.every(item=>Number.isFinite(item.focusMs))?timeWords(sum(entries,"focusMs"))+" no Foco":"Foco sem medição";
      return {label:day.split("-").reverse().join("/"),value:<>{usage} · {focus}<br/>{conversationTotals(entries)}</>};
    })}/>
  </details>;
}
