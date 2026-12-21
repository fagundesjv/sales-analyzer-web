"use client";
import {useEffect, useState} from "react";
import {CircleCheck, Clock3, Target, Users} from "lucide-react";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {dayShort, measuredText, monthShort, percent, reais, usageQuery, usageText} from "../../../lib/users-rules.mjs";
import {hoursText, measures, seriesOf} from "../../../lib/usage-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {Failed, Loading} from "./parts";
import {Band, Box, Cell, Segments} from "./central-charts";
import {DayBars, Legend} from "./usage-charts";
import {UsageList} from "./users-usage-list";
import css from "./users.module.css";

/** A read that keeps the last answer on the screen while the next one comes, so the search keeps its focus. */
export function useKept(read) {
  const [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  return {...read, data:read.data ?? last};
}
const words = {tempo:{name:"Tempo de uso"}, conversas:{name:"Conversas abertas e concluídas"}, ganhos:{name:"Ganhos registrados", format:value => reais(Math.round(value * 100)), axis:value => value >= 1000 ? "R$ " + (value / 1000).toLocaleString("pt-BR") + " mil" : "R$ " + value}};
/** The time in hours, or in minutes when the fullest day has less than two, so the marks of the axis fall on whole numbers. */
function timed(items) {
  const unit = Math.max(...items.map(x => x.total ?? 0)) >= 7200000 ? 3600000 : 60000, over = n => n === null ? null : n / unit;
  return {items:items.map(x => ({day:x.day, focus:over(x.focus), rest:over(x.rest), total:over(x.total)})), format:n => usageText(n * unit), axis:n => n.toLocaleString("pt-BR") + (unit === 60000 ? " min" : " h")};
}

/** How much the platform was used in the period: four numbers, the days, and then who: by company, by person or our own team. Nothing is measured before the first signal, and it is never shown as zero. */
export function UsageTab({state, setState, owner}) {
  const people = useKept(useStaffRead(usageQuery(state))), [measure, setMeasure] = useState("tempo");
  if (usageQuery(state) === null) return <p className={css.note}>Escolha o primeiro e o último dia do período.</p>;
  if (people.error && !people.data) return <Failed error={people.error} retry={people.retry} />;
  if (!people.data) return <Loading label="Carregando o uso…" />;
  const data = people.data, s = data.summary, since = measuredText(data.measuredSince), monthly = data.bucket === "month", drawn = seriesOf(measure, data.daily), time = measure === "tempo", w = words[measure];
  const empty = data.daily.every(x => time ? !x.usageMs : measure === "conversas" ? !x.opened && !x.concluded : !Number(x.wonCents)), shown = time ? timed(drawn.items) : {items:drawn.items, format:w.format, axis:w.axis};
  return <div className={css.gains} data-fill="">
    <div title={since ? "Medido desde " + since + ". Antes disso não há medição." : "O uso ainda não começou a ser medido."}><Band label="Uso em números">
      <Cell icon={Users} hue="blue" label="Pessoas com uso" value={s.activeUsers ?? "—"} unit={s.activeUsers === null ? "ainda sem medição" : "de " + s.users}>{s.activeUsers !== null && <Segments label="Pessoas com uso" size="sm" legend={false} parts={[{id:"on", label:"usaram", n:s.activeUsers, hue:"blue"}, {id:"off", label:"não usaram", n:s.users - s.activeUsers, hue:"none"}]} />}</Cell>
      <Cell icon={Clock3} hue="teal" label="Tempo de uso" value={hoursText(s.usageMs)} unit={s.activeUsers ? hoursText(s.usageMs / s.activeUsers) + " por pessoa" : undefined} />
      <Cell icon={Target} hue="teal" label="Em foco" value={hoursText(s.focusMs)} unit={s.usageMs ? percent(s.focusMs, s.usageMs) + " do uso" : undefined}>{s.usageMs > 0 && <Segments label="Foco dentro do uso" size="sm" legend={false} parts={[{id:"focus", label:"% em foco", n:Math.round(100 * s.focusMs / s.usageMs), hue:"teal"}, {id:"rest", label:"% fora do foco", n:100 - Math.round(100 * s.focusMs / s.usageMs), hue:"none"}]} />}</Cell>
      <Cell icon={CircleCheck} hue="green" label="Conversas concluídas" value={s.concluded.toLocaleString("pt-BR")} unit={"de " + s.opened.toLocaleString("pt-BR") + " abertas"} />
    </Band></div>
    <Box icon={Clock3} hue={measure === "ganhos" ? "green" : time ? "teal" : "blue"} label={"Uso por " + (monthly ? "mês" : "dia")} meta={<Pills size="sm" label="O que o gráfico mostra" value={measure} onChange={setMeasure} items={measures} />}>
      <div className={css.drawn}>{drawn.series.length > 1 && <Legend series={drawn.series} />}{empty ? <p className={css.note}>{time ? "Nenhum uso medido neste período." : "Nada registrado neste período."}</p> : <DayBars {...shown} series={drawn.series} mode={drawn.mode} bucket={data.bucket} name={w.name} />}
        <details className={css.details}><summary>Ver valores</summary><table className={css.values}><thead><tr><th scope="col">{monthly ? "Mês" : "Dia"}</th><th scope="col">Uso</th><th scope="col">Em foco</th><th scope="col">Abertas</th><th scope="col">Concluídas</th><th scope="col">Ganhos</th></tr></thead>
          <tbody>{data.daily.map(x => <tr key={x.day}><th scope="row">{monthly ? monthShort(x.day) : dayShort(x.day)}</th><td>{usageText(x.usageMs)}</td><td>{usageText(x.focusMs)}</td><td>{x.opened}</td><td>{x.concluded}</td><td>{reais(x.wonCents)}</td></tr>)}</tbody></table></details></div>
    </Box>
    <UsageList state={state} setState={setState} people={data} owner={owner} count={plural(data.total, "pessoa", "pessoas")} />
  </div>;
}
