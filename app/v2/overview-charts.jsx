"use client";
// The drawings of Resultados › Visão geral: a sparkline, the funnel as a falling wave (as the V1's "Do interesse à venda"),
// a line of the rhythm per day, a ring and the bar of the wait. Plain SVG over the theme's tokens, light and dark.
import css from "./overview.module.css";

export function Spark({values, tone = "ink"}) {
  const points = values.map(v => v ?? 0), max = Math.max(1, ...points), w = 120, h = 34;
  const path = points.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, points.length - 1)) * w},${h - 3 - (v / max) * (h - 8)}`).join(" ");
  return <svg className={css.spark} data-tone={tone} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" preserveAspectRatio="none">
    <path d={path} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    {points.length > 0 && <circle cx={w} cy={h - 3 - (points.at(-1) / max) * (h - 8)} r="2.5" />}</svg>;
}

/** Each step a column; the green falls from the first step to the next, as a wave. */
export function Funnel({steps}) {
  const top = Math.max(1, steps[0]?.value ?? 0);
  return <div className={css.funnel}>{steps.map((step, i) => {
    const from = (step.value / top) * 100, to = ((steps[i + 1]?.value ?? step.value) / top) * 100;
    const y = v => 100 - Math.max(v, 3) * 0.92;
    return <div key={step.id} className={css.step}>
      <p className={css.stepHead}><strong>{step.value.toLocaleString("pt-BR")}</strong><span>{Math.round((step.value / top) * 100)}%</span></p>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0,${y(from)} C40,${y(from)} 60,${y(to)} 100,${y(to)} L100,100 L0,100 Z`} />
      </svg>
      <span className={css.stepLabel}>{step.label}</span>
    </div>;
  })}</div>;
}

export function RhythmChart({points, field, format = v => v}) {
  const w = 600, h = 180, values = points.map(p => p[field]), known = values.filter(v => v !== null);
  const max = Math.max(1, ...known), x = i => (i / Math.max(1, points.length - 1)) * w, y = v => h - 18 - (v / max) * (h - 34);
  const line = values.map((v, i) => v === null ? null : [x(i), y(v)]).filter(Boolean);
  const d = line.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join(" ");
  const step = Math.max(1, Math.ceil(points.length / 7));
  return <figure className={css.rhythm}>
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={"Ritmo por dia, até " + format(max)}>
      {[0, 0.5, 1].map(t => <line key={t} x1="0" x2={w} y1={y(max * t)} y2={y(max * t)} className={css.grid} />)}
      {line.length > 1 && <path d={`${d} L${line.at(-1)[0]},${h - 18} L${line[0][0]},${h - 18} Z`} className={css.area} />}
      {line.length > 0 && <path d={d} className={css.line} vectorEffect="non-scaling-stroke" />}
    </svg>
    <figcaption className={css.axis}>{points.map((p, i) => i % step === 0 || i === points.length - 1 ?
      <span key={p.day} style={{left:(i / Math.max(1, points.length - 1)) * 100 + "%"}}>{p.day.slice(8, 10) + "/" + p.day.slice(5, 7)}</span> : null)}</figcaption>
  </figure>;
}

export function Ring({share, label}) {
  const r = 42, c = 2 * Math.PI * r, value = Math.max(0, Math.min(1, share || 0));
  return <svg className={css.ring} viewBox="0 0 100 100" role="img" aria-label={label}>
    <circle cx="50" cy="50" r={r} className={css.ringTrack} />
    <circle cx="50" cy="50" r={r} className={css.ringValue} strokeDasharray={`${value * c} ${c}`} transform="rotate(-90 50 50)" />
    <text x="50" y="55" textAnchor="middle">{Math.round(value * 100)}%</text></svg>;
}

/** The wait on the V1's ruler: 0, 30 min, 2 h, 1 day, 3 days; past 30 minutes the bar turns amber. */
const marks = [[0, "0"], [30, "30 min"], [120, "2 h"], [1440, "1 dia"], [4320, "3 dias"]];
const place = minutes => {
  const m = Math.max(0, minutes);
  for (let i = 1; i < marks.length; i++) if (m <= marks[i][0]) {
    const [a] = marks[i - 1], [b] = marks[i];
    return ((i - 1) + (m - a) / (b - a)) / (marks.length - 1);
  }
  return 1;
};
export function WaitRuler({minutes}) {
  const at = place(minutes) * 100, late = place(30) * 100;
  return <span className={css.ruler} aria-hidden="true"><span className={css.rulerLate} style={{left:late + "%", width:Math.max(0, at - late) + "%"}} />
    <span className={css.rulerDot} style={{left:at + "%"}} data-late={minutes > 30 || undefined} /></span>;
}
export const rulerMarks = marks;
export const rulerPlace = place;
