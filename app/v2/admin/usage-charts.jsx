"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar} from "@content-ventures/design-system/v3";
import {dayShort, monthShort, spreadLabels} from "../../../lib/users-rules.mjs";
import {dayName, marksOf, shadeOf} from "../../../lib/usage-rules.mjs";
import css from "./usage-charts.module.css";

/** The width of the box a chart lives in: charts are drawn at their real size, so the words in them never stretch. */
function useWidth(initial = 640) {
  const ref = useRef(null), [width, setWidth] = useState(initial);
  useEffect(() => {
    const node = ref.current;if (!node) return;
    const measure = () => setWidth(Math.max(220, Math.round(node.clientWidth)));
    measure();
    const watcher = new ResizeObserver(measure);watcher.observe(node);
    return () => watcher.disconnect();
  }, []);
  return {ref, width};
}
const label = (bucket, day) => bucket === "month" ? monthShort(day) : dayShort(day);
const plain = value => value.toLocaleString("pt-BR");
/** A bar with its top rounded and its foot on the axis. */
const topRound = (x, y, w, h, r) => {const k = Math.min(r, w / 2, h);return `M${x} ${y + h}V${y + k}Q${x} ${y} ${x + k} ${y}H${x + w - k}Q${x + w} ${y} ${x + w} ${y + k}V${y + h}Z`;};

/** What the pointer is over, in words, beside it: the day and each series with its value. */
function Reading({at, width, title, rows}) {
  return <div className={css.reading} style={at > width / 2 ? {right:width - at + 12} : {left:at + 12}} role="presentation"><b>{title}</b>{rows.map(r => <span key={r.label}><i className={css.tone} data-tone={r.tone} />{r.label}<strong>{r.text}</strong></span>)}</div>;
}
/** The frame of every chart of days: the grid, the axis, the days under it and the day the pointer is over. */
function Frame({items, bucket, name, height, ticks, axis, reading, total, children}) {
  const {ref, width} = useWidth(), [on, setOn] = useState(null), left = 46, right = 6, top = 10, bottom = 24, inner = width - left - right, inside = height - top - bottom, slot = inner / Math.max(1, items.length), most = ticks.at(-1) || 1;
  const level = value => top + inside - value / most * inside, middle = i => left + slot * i + slot / 2, marks = spreadLabels(items.length, Math.max(2, Math.floor(inner / 64)));
  const look = event => {const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left, i = Math.floor(x / slot);setOn(i >= 0 && i < items.length ? i : null);};
  const read = on === null ? null : reading(items[on]);
  return <div ref={ref} className={css.chart} onPointerMove={look} onPointerDown={look} onPointerLeave={() => setOn(null)}>
    <svg width={width} height={height} viewBox={"0 0 " + width + " " + height} role="img" aria-label={name + ", " + items.length + (bucket === "month" ? " meses" : " dias") + (total ? ", " + total + " no total" : "")}>
      {ticks.map(t => <g key={t}><line x1={left} x2={width - right} y1={level(t)} y2={level(t)} className={t === 0 ? css.base : css.grid} /><text x={left - 10} y={level(t) + 4} textAnchor="end" className={css.tick}>{t === 0 ? "0" : axis(t)}</text></g>)}
      {on !== null && <rect x={left + slot * on} y={top} width={slot} height={inside} className={css.over} rx="4" />}
      {children({level, middle, slot, left, width, right, on})}
      {marks.map(i => <text key={items[i].day} x={middle(i)} y={height - 5} textAnchor={i === 0 ? "start" : i === items.length - 1 ? "end" : "middle"} className={css.tick} dx={i === 0 ? -slot / 2 : i === items.length - 1 ? slot / 2 : 0}>{label(bucket, items[i].day)}</text>)}
    </svg>
    {read && <Reading at={middle(on)} width={width} title={bucket === "month" ? monthShort(items[on].day) : dayShort(items[on].day)} rows={read} />}
  </div>;
}

/** Bars by day. `stack`: the parts of a whole, one over the other; `side`: two numbers of the same kind, one beside the other. A day without measure stays marked as such, never as zero. */
export function DayBars({items, series, mode = "stack", bucket, name, format = plain, axis = plain, height = 232, total}) {
  const sum = x => series.reduce((n, s) => n + (x[s.key] ?? 0), 0), high = x => mode === "stack" ? sum(x) : Math.max(...series.map(s => x[s.key] ?? 0)), none = x => series.every(s => x[s.key] === null);
  const ticks = marksOf(Math.max(...items.map(high)));
  const reading = x => none(x) ? [{label:"Sem medição", tone:"none", text:""}] : [...(mode === "stack" && series.length > 1 ? [{label:"Total", tone:"none", text:format(x.total ?? sum(x))}] : []), ...series.map(s => ({label:s.label, tone:s.tone, text:format(x[s.key] ?? 0)}))];
  return <Frame {...{items, bucket, name, height, ticks, axis, reading, total}}>{({level, middle, slot}) => items.map((x, i) => {
    const wide = Math.max(2, Math.min(28, slot * .64));
    if (none(x)) return <line key={x.day} x1={middle(i) - wide / 2} x2={middle(i) + wide / 2} y1={level(0) - 3} y2={level(0) - 3} className={css.blank} />;
    if (mode === "side") {const w = Math.max(1.5, (wide - 2) / series.length);return <g key={x.day}>{series.map((s, k) => x[s.key] > 0 && <path key={s.key} data-tone={s.tone} className={css.mark + " " + css.tone} d={topRound(middle(i) - wide / 2 + k * (w + 2), level(x[s.key]), w, level(0) - level(x[s.key]), 3)} />)}</g>;}
    let foot = 0;const shown = series.filter(s => x[s.key] > 0);
    return <g key={x.day}>{shown.map((s, k) => {const from = level(foot), to = level(foot += x[s.key]), h = Math.max(1, from - to - (k ? 2 : 0)), last = k === shown.length - 1;return <path key={s.key} data-tone={s.tone} className={css.mark + " " + css.tone} d={topRound(middle(i) - wide / 2, to, wide, h, last ? 4 : 0)} />;})}</g>;})}</Frame>;
}

/** A line with its wash: how something grew over the days. */
export function GrowthArea({points, bucket, name, word, made, tone = "concluded", height = 232}) {
  const items = points, ticks = marksOf(Math.max(...points.map(x => x.value ?? 0)));
  const reading = x => x.value === null ? [{label:"Sem medição", tone:"none", text:""}] : [{label:word, tone, text:plain(x.value)}, ...(made && x.made ? [{label:made, tone:"none", text:"+" + plain(x.made)}] : [])];
  return <Frame {...{items, bucket, name, height, ticks, axis:plain, reading}}>{({level, middle, left, width, right, on}) => {
    const known = points.map((x, i) => ({...x, i})).filter(x => x.value !== null), x = i => known.length === 1 ? middle(i) : i === 0 ? left : i === points.length - 1 ? width - right : middle(i), line = known.map((p, k) => (k ? "L" : "M") + x(p.i).toFixed(1) + " " + level(p.value).toFixed(1)).join("");
    return known.length > 0 && <g className={css.tone} data-tone={tone}><path className={css.wash} d={line + "L" + x(known.at(-1).i) + " " + level(0) + "L" + x(known[0].i) + " " + level(0) + "Z"} /><path className={css.line} d={line} />
      {on !== null && points[on].value !== null && <circle className={css.point} cx={x(on)} cy={level(points[on].value)} r="5" />}</g>;}}</Frame>;
}
export const Legend = ({series}) => <ul className={css.legend}>{series.map(s => <li key={s.key ?? s.label}><i className={css.tone} data-tone={s.tone} aria-hidden="true" />{s.label}</li>)}</ul>;

/** The days of a row as small bars, to tell at a glance who uses every day from who stopped. */
export function Strip({daily, name}) {
  const most = Math.max(1, ...daily.map(x => x.usageMs ?? 0)), used = daily.filter(x => x.usageMs > 0).length;
  return <span className={css.strip} role="img" aria-label={name + ": uso em " + used + " de " + daily.length + (daily.length === 1 ? " dia" : " dias")} data-tight={daily.length > 45 ? "" : undefined}>{daily.map(x => <i key={x.day} data-off={x.usageMs > 0 ? undefined : ""} style={x.usageMs > 0 ? {height:Math.max(14, 100 * x.usageMs / most) + "%"} : undefined} />)}</span>;
}
/** The map of use of a company: a line per person, a square per day, darker when there was more. */
export function UseMap({people, bucket, time}) {
  const days = people[0]?.daily ?? [], most = Math.max(1, ...people.flatMap(p => p.daily.map(d => d.usageMs ?? 0))), marks = spreadLabels(days.length, Math.min(5, days.length));
  return <div className={css.map} style={{"--days":days.length}} data-tight={days.length > 45 ? "" : undefined}>
    {people.map(p => {const used = p.daily.filter(d => d.usageMs > 0).length;return <div key={p.id} className={css.mapRow}>
      <a href={"#usuarios/" + p.id} className={css.mapName}><Avatar name={p.name} size="xs" decorative /><span>{p.name}</span></a>
      <span className={css.cells} role="img" aria-label={p.name + ": uso em " + used + " de " + days.length + (bucket === "month" ? " meses" : " dias")}>{p.daily.map(d => <i key={d.day} className={css.shade} data-shade={shadeOf(d.usageMs, most) ?? "none"} title={label(bucket, d.day) + ": " + (d.usageMs === null ? "sem medição" : d.usageMs > 0 ? time(d.usageMs) : "sem uso")} />)}</span>
      <b>{time(p.usageMs)}</b></div>;})}
    <div className={css.mapRow} aria-hidden="true"><span className={css.scale}>menos{[0, 1, 2, 3, 4].map(n => <i key={n} className={css.shade} data-shade={n} />)}mais</span><span className={css.mapDays}>{marks.map(i => <small key={i} style={{gridColumn:i === days.length - 1 ? "-2" : i + 1}} data-end={i === days.length - 1 ? "" : undefined}>{label(bucket, days[i].day)}</small>)}</span><span /></div>
  </div>;
}
/** The accesses over a day of twenty-four hours: who came in, at what time and until when. */
export function Lanes({days, today, roles}) {
  return <div className={css.lanes}>
    <div className={css.hours} aria-hidden="true"><span />{[0, 6, 12, 18, 24].map(h => <small key={h} style={{left:100 * h / 24 + "%"}}>{h}h</small>)}</div>
    {days.map(d => <section key={d.day} aria-label={"Entradas de " + dayName(d.day, today)}><h4>{dayName(d.day, today)}</h4>
      <ul>{d.lanes.map(l => <li key={l.id}><a href={"#usuarios/" + l.id} className={css.mapName} title={l.email}><Avatar name={l.name} size="xs" decorative /><span>{l.name}</span></a>
        <span className={css.lane}>{l.spans.map(s => <i key={s.id} className={css.tone} data-tone={l.role} style={{left:100 * s.from / 24 + "%", width:"max(6px, " + 100 * (s.to - s.from) / 24 + "%)"}} title={l.name + " (" + roles[l.role] + "): " + s.text} />)}</span>
        <small>{l.spans.length === 1 ? l.spans[0].text : l.spans.length + " entradas"}</small></li>)}</ul></section>)}
  </div>;
}
/** The steps of a path as bars that shrink: how many got to each, and how many stayed behind. */
export function Steps({steps, name}) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return <ol className={css.steps} aria-label={name}>{steps.map(x => <li key={x.label}><span>{x.label}</span><b>{x.value === null ? "—" : plain(x.value)}</b><em>{x.share === null ? "" : x.share + "%"}</em><i aria-hidden="true"><i style={{width:x.value ? Math.max(2, 100 * x.value / top) + "%" : 0}} /></i></li>)}</ol>;
}
