"use client";
import {useId} from "react";
import css from "./waves.module.css";

/** The lowest panel keeps this height: a zero still shows where it would be. */
export const waveFloor = 0.1;
/**
 * The one wave under every panel (the V1's, drawn here without a chart library): a point at the middle of each panel, as high as its share
 * against the highest (never under the floor), a little higher at the start and lower at the end so the curve enters and leaves the row.
 */
export function wavePoints(shares) {
  const values = shares.map(share => share !== null && Number.isFinite(share) && share > 0 ? share : 0), top = Math.max(0, ...values);
  const height = share => top > 0 ? Math.max(waveFloor, share / top * 0.86) : waveFloor;
  const middle = values.map((share, index) => ({x:index + 0.5, y:height(share)}));
  if (!middle.length) return [];
  return [{x:0, y:Math.min(0.97, middle[0].y * 1.1)}, ...middle, {x:values.length, y:Math.max(waveFloor * 0.7, middle[middle.length - 1].y * 0.82)}];
}
/** A share of a ring, 0 to 1; null without a base. */
export const ringShare = value => value === null || value === undefined || !Number.isFinite(value) ? null : Math.min(1, Math.max(0, value));

/** The smooth line through the points (monotone, as the V1's chart draws it): `M x y C …`, y counted from the top. */
function curve(points) {
  const n = points.length, slope = [], tangent = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1].y - points[i].y) / (points[i + 1].x - points[i].x));
  tangent[0] = slope[0];tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {tangent[i] = 0;tangent[i + 1] = 0;continue;}
    const a = tangent[i] / slope[i], b = tangent[i + 1] / slope[i], size = a * a + b * b;
    if (size > 9) {const k = 3 / Math.sqrt(size);tangent[i] = k * a * slope[i];tangent[i + 1] = k * b * slope[i];}
  }
  let d = "M" + points[0].x + " " + (1 - points[0].y);
  for (let i = 0; i < n - 1; i++) {
    const from = points[i], to = points[i + 1], gap = (to.x - from.x) / 3;
    d += " C" + (from.x + gap) + " " + (1 - (from.y + tangent[i] * gap)) + " " + (to.x - gap) + " " + (1 - (to.y - tangent[i + 1] * gap)) + " " + to.x + " " + (1 - to.y);
  }
  return d;
}
/** The fine wavy lines over the heat, as the V1's pattern: one line every few percent of the height, a small wave along each. */
function lines(count) {
  let d = "";
  for (let y = 0.04; y < 1; y += 0.075) {
    d += "M0 " + y.toFixed(3);
    for (let x = 0; x < count; x += 1 / 8) d += " q" + (1 / 32).toFixed(4) + " -0.03 " + (1 / 16).toFixed(4) + " 0 t" + (1 / 16).toFixed(4) + " 0";
  }
  return d;
}

function Slice({id, index, count, path, wavy}) {
  return <svg className={css.slice} viewBox={index + " 0 1 1"} preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id + "-heat"} gradientUnits="userSpaceOnUse" x1="0" x2={count} y1="0" y2="0">
        <stop offset="0" stopColor="var(--wave-from)" /><stop offset="0.38" stopColor="var(--wave-mid)" /><stop offset="0.7" stopColor="var(--wave-to)" /><stop offset="1" stopColor="var(--wave-end)" />
      </linearGradient>
      <clipPath id={id + "-clip"}><path d={path} /></clipPath>
    </defs>
    <path d={path} fill={"url(#" + id + "-heat)"} />
    <path d={wavy} fill="none" stroke="var(--wave-line)" strokeWidth="1.1" vectorEffect="non-scaling-stroke" clipPath={"url(#" + id + "-clip)"} />
  </svg>;
}

/**
 * Panels in a wave, as the V1's: one continuous area runs under a row of panels and each panel shows its slice of it, so the heights read as
 * one landscape (the share of a common base). Each panel is one action (filter, open) with its figure above it and one line of its own controls.
 * panels: [{id, share, label, icon, tone: "danger" | "warning", header, note, actionLabel, active, pulse}]
 */
export function WavePanels({panels, onSelect, className = ""}) {
  const id = useId().replace(/\W/g, ""), points = wavePoints(panels.map(panel => panel.share)), count = panels.length;
  const path = points.length ? curve(points) + " L" + count + " 1 L0 1 Z" : "", wavy = lines(count);
  return <div className={css.panels + " " + className} style={{"--wave-count":count}}>
    {panels.map((panel, index) => <div key={panel.id} className={css.column} data-id={panel.id} data-active={Boolean(panel.active)} data-tone={panel.tone ?? "warning"}>
      <div className={css.header}>{panel.header}</div>
      <div className={css.note}>{panel.note}</div>
      <span className={css.panel} data-pulse={Boolean(panel.pulse)} data-empty={panel.share === null ? "" : undefined} aria-hidden="true">
        {panel.share !== null && <Slice id={id + index} index={index} count={count} path={path} wavy={wavy} />}
        {panel.label && <span className={css.pill} data-icon={Boolean(panel.icon)}>{panel.icon && <i>{panel.icon}</i>}<span>{panel.label}</span></span>}
      </span>
      <button type="button" className={css.hit} aria-pressed={onSelect ? Boolean(panel.active) : undefined} aria-label={panel.actionLabel} disabled={!onSelect} onClick={() => onSelect?.(panel.id)} />
    </div>)}
  </div>;
}

/** A share as a ring (0 to 1, null without a base): the green of what is done, a quiet rest, and whatever reads it in the middle. */
export function Ring({value, label, size = 76, thickness = 7, children}) {
  const share = ringShare(value), r = size / 2 - 1 - thickness / 2, length = 2 * Math.PI * r, done = share === null ? 0 : share * length;
  return <span className={css.ring} style={{width:size, height:size}} role="img" aria-label={label}>
    <svg width={size} height={size} viewBox={"0 0 " + size + " " + size} aria-hidden="true" focusable="false">
      <circle className={css.ringLeft} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} />
      {share !== null && share > 0 && <circle className={css.ringDone} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} strokeLinecap={share < 1 ? "round" : "butt"}
        strokeDasharray={done + " " + (length - done)} transform={"rotate(-90 " + size / 2 + " " + size / 2 + ")"} />}
    </svg>
    {children && <span className={css.ringCenter}>{children}</span>}
  </span>;
}
