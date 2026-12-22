"use client";
// The drawings of Resultados › Resumo: a sparkline (with its glow when wide), the funnel as a falling wave (as the V1's
// "Do interesse à venda"), the days as pairs of bars (conversations and sales) and a ring. Plain SVG and boxes over the
// Zoe tokens (zoe-skin), light and dark.
import {useId} from "react";
import {groupDays, rangeWords, shortDay, tickOf} from "../../lib/day-groups.mjs";

// A gradient id safe inside url(#…): React's ids carry colons or guillemets.
const useGradientId = () => "g" + useId().replace(/[^\w-]/g, "");
import css from "./overview.module.css";

export function Spark({values, tone = "ink", wide = false}) {
  const id = useGradientId(), points = values.map(v => v ?? 0), max = Math.max(1, ...points), w = 120, h = wide ? 56 : 34;
  const at = (v, i) => [(i / Math.max(1, points.length - 1)) * w, h - 3 - (v / max) * (h - 8)];
  const path = points.map((v, i) => `${i ? "L" : "M"}${at(v, i).join(",")}`).join(" ");
  return <svg className={wide ? css.sparkWide : css.spark} data-tone={tone} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" preserveAspectRatio="none">
    {wide && <><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      {points.length > 1 && <path d={`${path} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} stroke="none" />}</>}
    <path d={path} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    {points.length > 0 && !wide && <circle cx={w} cy={at(points.at(-1), points.length - 1)[1]} r="2.5" />}</svg>;
}

/** Each step a column; the green falls from the first step to the next, as a wave, lit along its edge. */
export function Funnel({steps}) {
  const id = useGradientId(), top = Math.max(1, steps[0]?.value ?? 0);
  return <div className={css.funnel}>{steps.map((step, i) => {
    const from = (step.value / top) * 100, to = ((steps[i + 1]?.value ?? step.value) / top) * 100;
    const y = v => 100 - Math.max(v, 3) * 0.92, edge = `M0,${y(from)} C40,${y(from)} 60,${y(to)} 100,${y(to)}`;
    const kept = i ? Math.round((step.value / Math.max(1, steps[i - 1].value)) * 100) : null;
    return <div key={step.id} className={css.step}>
      <p className={css.stepHead}><strong>{step.value.toLocaleString("pt-BR")}</strong><span>{Math.round((step.value / top) * 100)}%</span>
        {kept !== null && <small className={css.kept} title="das da etapa anterior">{kept}% da etapa anterior</small>}</p>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={id + i} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className={css.waveTop} /><stop offset="1" className={css.waveFoot} /></linearGradient></defs>
        <path d={`${edge} L100,100 L0,100 Z`} fill={`url(#${id + i})`} />
        <path d={edge} className={css.waveEdge} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className={css.stepLabel}>{step.label}</span>
    </div>;
  })}</div>;
}

/** The days of the period, by week on long ones: conversations in grey and sales in Zoe's green, side by side, on one scale. */
export function DayBars({points}) {
  const drawn = groupDays(points).map(group => ({day:group[0].day, last:group.at(-1).day, conversations:group.reduce((n, p) => n + p.conversations, 0), sales:group.reduce((n, p) => n + p.sales, 0)}));
  const max = Math.max(1, ...drawn.map(p => p.conversations)), weekly = drawn.length < points.length;
  return <figure className={css.days} role="img" aria-label={weekly ? "Conversas e vendas por semana, até " + max + " conversas numa semana" : "Conversas e vendas por dia, até " + max + " conversas num dia"}>
    <div className={css.dayPlot} data-weekly={weekly || undefined}>{drawn.map((p, i) => <span key={p.day} className={css.day} style={{"--i":i}}
      title={rangeWords(p.day, p.last) + ": " + p.conversations + (p.conversations === 1 ? " conversa, " : " conversas, ") + p.sales + (p.sales === 1 ? " venda" : " vendas")}>
      <span className={css.pair}><i data-kind="conversations" style={{height:(p.conversations / max) * 100 + "%"}} />
        <i data-kind="sales" data-zero={!p.sales || undefined} style={{height:(p.sales / max) * 100 + "%"}} /></span>
      <span className={css.dayLabel} data-tick={tickOf(i, drawn.length) ?? undefined}>{tickOf(i, drawn.length) ? shortDay(p.day) : ""}</span></span>)}</div>
  </figure>;
}

export function Ring({share, label}) {
  const r = 42, c = 2 * Math.PI * r, value = Math.max(0, Math.min(1, share || 0));
  return <svg className={css.ring} viewBox="0 0 100 100" role="img" aria-label={label}>
    <circle cx="50" cy="50" r={r} className={css.ringTrack} />
    <circle cx="50" cy="50" r={r} className={css.ringValue} strokeDasharray={`${value * c} ${c}`} transform="rotate(-90 50 50)" />
    <text x="50" y="55" textAnchor="middle">{Math.round(value * 100)}%</text></svg>;
}
