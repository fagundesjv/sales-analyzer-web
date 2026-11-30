"use client";
import {useEffect, useRef, useState} from "react";
import {dayShort, monthShort, reaisThousand, spreadLabels, ticksOf} from "../../../lib/users-rules.mjs";
import css from "./users-charts.module.css";

/** The width of the box a chart lives in, in pixels: charts are drawn at their real size, so the words in them never stretch. */
function useWidth(initial = 560) {
  const ref = useRef(null), [width, setWidth] = useState(initial);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(Math.max(240, Math.round(node.clientWidth)));
    measure();
    const watcher = new ResizeObserver(measure);watcher.observe(node);
    return () => watcher.disconnect();
  }, []);
  return {ref, width};
}
const label = (bucket, day) => bucket === "month" ? monthShort(day) : dayShort(day);
const smooth = points => points.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");

/** A line with its area under it, and the period before as a dashed line. The axis ends in a round number. */
export function GrowthChart({points, bucket, name, previousName = "Período anterior", unit = "por dia"}) {
  const {ref, width} = useWidth(), height = 250, left = 34, right = 10, top = 10, bottom = 26;
  const max = Math.max(1, ...points.flatMap(x => [x.value ?? 0, x.before ?? 0])), ticks = ticksOf(max), top_ = ticks.at(-1), inner = width - left - right, inside = height - top - bottom;
  const at = i => left + (points.length === 1 ? inner / 2 : i * inner / (points.length - 1)), level = value => top + inside - value / top_ * inside;
  const line = points.map((x, i) => [at(i), level(x.value ?? 0)]), before = points.every(x => x.before === null) ? null : points.map((x, i) => [at(i), level(x.before ?? 0)]);
  const marks = spreadLabels(points.length, Math.max(2, Math.floor(inner / 54))), total = points.reduce((sum, x) => sum + (x.value ?? 0), 0);
  return <div ref={ref} className={css.chart}>
    <svg width={width} height={height} viewBox={"0 0 " + width + " " + height} role="img" aria-label={name + " " + unit + ", " + points.length + (bucket === "month" ? " meses" : " dias") + ", " + total + " no total"}>
      <defs><linearGradient id="users-growth-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" className={css.fillTop} /><stop offset="100%" className={css.fillBottom} /></linearGradient></defs>
      {ticks.map(tick => <g key={tick}><line x1={left} x2={width - right} y1={level(tick)} y2={level(tick)} className={tick === 0 ? css.base : css.grid} /><text x={left - 8} y={level(tick) + 4} textAnchor="end" className={css.tick}>{tick.toLocaleString("pt-BR")}</text></g>)}
      <path d={smooth(line) + " L" + at(points.length - 1) + " " + level(0) + " L" + at(0) + " " + level(0) + " Z"} fill="url(#users-growth-fill)" />
      {before && <path d={smooth(before)} className={css.previous} fill="none" />}
      <path d={smooth(line)} className={css.line} fill="none" />
      {marks.map(i => <text key={i} x={at(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className={css.tick}>{label(bucket, points[i].day)}</text>)}
    </svg>
  </div>;
}

/** Bars for what was won in each day: the axis is in thousands of reais, as the V1 says it. */
export function WonBars({items, bucket}) {
  const {ref, width} = useWidth(380), height = 250, left = 36, right = 8, top = 8, bottom = 26, thousands = items.map(x => Number(x.wonCents) / 100000);
  const ticks = ticksOf(Math.max(1, ...thousands)), top_ = ticks.at(-1), inner = width - left - right, inside = height - top - bottom, slot = inner / Math.max(1, items.length), bar = Math.max(2, Math.min(10, slot * .45));
  const marks = spreadLabels(items.length, Math.max(2, Math.floor(inner / 56))), level = value => top + inside - value / top_ * inside;
  return <div ref={ref} className={css.chart}>
    <svg width={width} height={height} viewBox={"0 0 " + width + " " + height} role="img" aria-label={"Vendas confirmadas por " + (bucket === "month" ? "mês" : "dia") + ", em milhares de reais"}>
      {ticks.map(tick => <g key={tick}><line x1={left} x2={width - right} y1={level(tick)} y2={level(tick)} className={tick === 0 ? css.base : css.grid} strokeDasharray={tick === 0 ? undefined : "3 4"} /><text x={left - 8} y={level(tick) + 4} textAnchor="end" className={css.tick}>{tick.toLocaleString("pt-BR")}</text></g>)}
      {items.map((x, i) => thousands[i] > 0 && <rect key={x.day} x={left + slot * i + (slot - bar) / 2} y={level(thousands[i])} width={bar} height={level(0) - level(thousands[i])} rx={bar / 2} className={css.bar}><title>{label(bucket, x.day) + ": R$ " + reaisThousand(x.wonCents) + " mil"}</title></rect>)}
      {marks.map(i => <text key={items[i].day} x={left + slot * i + slot / 2} y={height - 6} textAnchor={i === 0 ? "start" : i === items.length - 1 ? "end" : "middle"} className={css.tick}>{label(bucket, items[i].day)}</text>)}
    </svg>
  </div>;
}

const tones = {green:"var(--desk-green)", amber:"var(--desk-warning)", grey:"color-mix(in srgb, var(--muted) 70%, var(--paper))", blue:"color-mix(in srgb, #5b9cf6 80%, var(--paper))"};
/** A ring cut in the parts of a whole; the middle says the figure that matters. */
export function Ring({parts, big, small, name, size = 168}) {
  const total = parts.reduce((sum, x) => sum + x.value, 0), radius = size / 2 - 9, round = 2 * Math.PI * radius, gap = parts.filter(x => x.value > 0).length > 1 ? 5 : 0;
  let used = 0;
  return <div className={css.ring} style={{width:size, height:size}}>
    <svg width={size} height={size} viewBox={"0 0 " + size + " " + size} role="img" aria-label={name}>
      <circle cx={size / 2} cy={size / 2} r={radius} className={css.track} fill="none" strokeWidth="9" />
      {total > 0 && parts.filter(x => x.value > 0).map(part => {
        const share = part.value / total * round, from = used;used += share;
        return <circle key={part.id} cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth="9" strokeLinecap="round" stroke={tones[part.tone]} strokeDasharray={Math.max(1, share - gap) + " " + round} strokeDashoffset={-from} transform={"rotate(-90 " + size / 2 + " " + size / 2 + ")"} />;
      })}
    </svg>
    <span className={css.ringText}><b>{big}</b><small>{small}</small></span>
  </div>;
}
export const toneColor = tone => tones[tone];

/** The funnel: each step as wide as its share of those who registered, joined to the next as a stair. */
export function Funnel({steps, name}) {
  const height = 52, gap = 4, width = 260, wide = steps.map(x => x.share === null ? 0 : Math.max(36, x.share));
  return <svg className={css.funnel} width={width} height={steps.length * (height + gap)} viewBox={"0 0 " + width + " " + steps.length * (height + gap)} role="img" aria-label={name}>
    {steps.map((step, i) => {
      const top = wide[i] / 100 * width, bottom = (wide[i + 1] ?? wide[i]) / 100 * width, y = i * (height + gap), mid = width / 2, shade = ["25%", "40%", "55%", "100%"][i] ?? "100%";
      return <g key={step.label}><polygon points={[[mid - top / 2, y], [mid + top / 2, y], [mid + bottom / 2, y + height], [mid - bottom / 2, y + height]].map(p => p.join(",")).join(" ")} fill={i === steps.length - 1 ? "var(--desk-green)" : "color-mix(in srgb, var(--ink) " + shade + ", var(--paper))"} />
        <text x={mid} y={y + height / 2 + 5} textAnchor="middle" className={css.funnelText} data-last={i === steps.length - 1 ? "" : undefined}>{step.value === null ? "—" : step.value.toLocaleString("pt-BR")}</text></g>;
    })}
  </svg>;
}

const thousand = value => value >= 1000 ? (value / 1000).toLocaleString("pt-BR", {maximumFractionDigits:1}) + " mil" : value.toLocaleString("pt-BR");
/** Bars of a count per day (or per month): the axis ends in a round number and says "mil" for thousands, as the V1's volume chart does. */
export function VolumeBars({items, bucket, name, format = thousand}) {
  const {ref, width} = useWidth(640), height = 250, left = 44, right = 8, top = 8, bottom = 26, values = items.map(x => x.value);
  const ticks = ticksOf(Math.max(1, ...values)), top_ = ticks.at(-1), inner = width - left - right, inside = height - top - bottom, slot = inner / Math.max(1, items.length), bar = Math.max(3, Math.min(22, slot * .62));
  const marks = spreadLabels(items.length, Math.max(2, Math.floor(inner / 62))), level = value => top + inside - value / top_ * inside;
  return <div ref={ref} className={css.chart}>
    <svg width={width} height={height} viewBox={"0 0 " + width + " " + height} role="img" aria-label={name + ", " + items.length + (bucket === "month" ? " meses" : " dias") + ", " + values.reduce((sum, x) => sum + x, 0).toLocaleString("pt-BR") + " no total"}>
      {ticks.map(tick => <g key={tick}><line x1={left} x2={width - right} y1={level(tick)} y2={level(tick)} className={tick === 0 ? css.base : css.grid} strokeDasharray={tick === 0 ? undefined : "3 4"} /><text x={left - 8} y={level(tick) + 4} textAnchor="end" className={css.tick}>{tick === 0 ? "0" : format(tick)}</text></g>)}
      {items.map((x, i) => x.value > 0 && <rect key={x.day} x={left + slot * i + (slot - bar) / 2} y={level(x.value)} width={bar} height={level(0) - level(x.value)} rx={Math.min(3, bar / 2)} className={css.bar}><title>{label(bucket, x.day) + ": " + (format === thousand ? x.value.toLocaleString("pt-BR") : format(x.value))}</title></rect>)}
      {marks.map(i => <text key={items[i].day} x={left + slot * i + slot / 2} y={height - 6} textAnchor={i === 0 ? "start" : i === items.length - 1 ? "end" : "middle"} className={css.tick}>{label(bucket, items[i].day)}</text>)}
    </svg>
  </div>;
}
