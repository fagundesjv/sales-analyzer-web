"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar, DonutChart} from "@content-ventures/design-system/v3";
import {ArrowUpRight, CalendarClock, CreditCard, FileText, Image as Picture, KeyRound, Link2, MessageCircleQuestion, MessageSquareText, Mic, PauseCircle, Smartphone, Sparkles, Tags, UserRoundPlus, UserX} from "lucide-react";
import {CompanyFace} from "./face";
import css from "./central-charts.module.css";

/**
 * The visual pieces of the Central. A subject keeps one colour everywhere (clients blue, sales violet, money green, the Zoe teal) and red and amber
 * are only for what is wrong; every colour is a token of the design system, so light and dark come with it.
 */
export const subjects = {clientes:"blue", vendas:"violet", dinheiro:"green", zoe:"teal"};
/** What each stage of the engine looks like, in the motor and in the logs. */
export const stageLook = {classify:{hue:"blue", icon:Tags}, draft:{hue:"violet", icon:MessageSquareText}, transcribe:{hue:"teal", icon:Mic}, image:{hue:"pink", icon:Picture}, document:{hue:"orange", icon:FileText},
  chat:{hue:"sky", icon:MessageCircleQuestion}, link:{hue:"gray", icon:Link2}};
/** What each kind of problem of a client looks like. */
const problemIcons = {whatsapp_desconectado:Smartphone, leitura_falhando:Sparkles, leitura_atrasada:Sparkles, zoe_desligada:Sparkles, zoe_pausada:PauseCircle, plano_vencendo:CreditCard, plano_vencido:CreditCard,
  pedido_liberacao:KeyRound, dono_ausente:UserX, sem_gerente:UserRoundPlus};
export const problemIcon = kind => problemIcons[kind] ?? CalendarClock;

/** An icon on the colour of its subject. */
export function Chip({icon: Icon, hue = "gray", size = "md"}) {
  return <span className={css.chip} data-hue={hue} data-size={size} aria-hidden="true"><Icon /></span>;
}
/** A state in words with its colour before it. */
export function Dot({hue = "gray", title, children}) {
  return <span className={css.dot} data-hue={hue} title={title}><i aria-hidden="true" />{children}</span>;
}
/** A card where the drawing is the content: what it is, one number and the chart. With `to` only its name leads on, so what is inside can be pressed too. */
export function Tile({icon, hue, label, value, unit, note, href, to, alarm, wide, tall, children}) {
  const Tag = href ? "a" : "article";
  return <Tag className={css.tile} href={href} data-hue={hue} data-alarm={alarm ? "" : undefined} data-wide={wide ? "" : undefined} data-tall={tall ? "" : undefined}>
    <header><Chip icon={icon} hue={hue} /><h3>{to ? <a href={to}>{label}<ArrowUpRight size={14} aria-hidden="true" /></a> : label}</h3></header>
    {value !== undefined && <p className={css.value}><strong>{value}</strong>{unit && <span>{unit}</span>}</p>}
    {children && <div className={css.drawing}>{children}</div>}
    {note && <small>{note}</small>}</Tag>;
}
/** A section of a page in the same drawing as the cards: its name with its colour, what goes beside it, and the chart. */
export function Box({icon, hue, label, meta, value, unit, wide, children}) {
  return <section className={css.tile} aria-label={label} data-hue={hue} data-wide={wide ? "" : undefined}>
    <header><Chip icon={icon} hue={hue} /><h2>{label}</h2>{meta && <div className={css.meta}>{meta}</div>}</header>
    {value !== undefined && <p className={css.value}><strong>{value}</strong>{unit && <span>{unit}</span>}</p>}
    {children}</section>;
}
export const tiles = css.tiles;
/** The room a chart has in its card: it is drawn as tall as the card has left, never less than `min`. `rest` is what the chart puts around its drawing (a legend, its labels). */
export function Room({min, rest = 0, children}) {
  const ref = useRef(null), [height, setHeight] = useState(min);
  useEffect(() => {
    const node = ref.current, measure = () => setHeight(Math.max(min, Math.floor(node.clientHeight) - rest)), watcher = new ResizeObserver(measure);
    measure();watcher.observe(node);
    return () => watcher.disconnect();
  }, [min, rest]);
  return <div ref={ref} className={css.room} style={{minHeight:min + rest}}><div>{children(height)}</div></div>;
}
/** The few numbers of a page in one card, side by side: what it is, the number and a small drawing. `wide` gives the drawing the whole rest of the cell; `plain` puts it under the number; `span` takes two places.
 *  `compact`: one low line for the top of a page that needs its height, the icon beside the two words. */
export function Band({label, compact, children}) {
  const cells = [children].flat(2).filter(Boolean);
  return <section className={css.band} data-compact={compact ? "" : undefined} aria-label={label} style={{"--cells":cells.reduce((n, c) => n + (c.props.span ? 2 : 1), 0)}}>{cells}</section>;
}
export function Cell({icon: Icon, hue, label, to, value, unit, alarm, wide, plain, span, title, children}) {
  return <article className={css.cell} data-hue={hue} data-alarm={alarm ? "" : undefined} data-wide={wide ? "" : undefined} data-plain={plain ? "" : undefined} data-span={span ? "" : undefined} title={title}>
    <h3>{Icon && <span className={css.mark} aria-hidden="true"><Icon size={15} strokeWidth={1.9} /></span>}{to ? <a href={to}>{label}<ArrowUpRight size={13} aria-hidden="true" /></a> : label}</h3>
    <div className={css.figure}>{value !== undefined && <p><strong>{value}</strong>{unit && <span>{unit}</span>}</p>}{children && <div className={css.aside}>{children}</div>}</div></article>;
}

/** Who weighs the most: a face (`faces="company"` for companies, people by default) or an icon, a bar and the value. A row may lead to its page. */
export function RankBars({label, rows, hue = "blue", faces = true, top}) {
  const most = top ?? Math.max(1, ...rows.map(r => r.value));
  return <ol className={css.rank} aria-label={label} data-plain={faces || rows.some(r => r.icon) ? undefined : ""}>{rows.map(r => {
    const Tag = r.href ? "a" : "span";
    return <li key={r.id}><Tag href={r.href} title={r.title} data-hue={r.hue ?? hue}>{r.icon ? <Chip icon={r.icon} hue={r.hue ?? hue} size="sm" /> : faces && (faces === "company" ? <CompanyFace name={r.face ?? r.name} size="xs" /> : <Avatar name={r.face ?? r.name} size="xs" decorative />)}
      <span className={css.rankName}>{r.name}</span><span className={css.track} aria-hidden="true"><i style={{width:Math.max(r.value > 0 ? 3 : 0, 100 * r.value / most) + "%"}} /></span><b>{r.text}</b></Tag></li>;})}</ol>;
}
/** A whole in its parts: one bar cut in pieces, and what each piece is. A part with `onPick` or `href` cuts what is below. */
export function Segments({label, parts, size = "md", legend = true}) {
  const shown = parts.filter(p => p.n > 0);
  return <div className={css.segments}>
    <div className={css.cut} data-size={size} role="img" aria-label={label + ": " + (shown.map(p => p.n + " " + p.label).join(", ") || "nada")}>{shown.length ? shown.map(p => <i key={p.id} data-hue={p.hue} data-off={p.off ? "" : undefined} style={{flexGrow:p.n}} />) : <i data-hue="none" style={{flexGrow:1}} />}</div>
    {legend && <ul>{parts.map(p => {const inside = <><i data-hue={p.hue} aria-hidden="true" /><b>{p.text ?? p.n}</b> {p.label}</>;
      return <li key={p.id}>{p.onPick ? <button type="button" aria-pressed={Boolean(p.on)} onClick={p.onPick}>{inside}</button> : p.href ? <a href={p.href}>{inside}</a> : <span>{inside}</span>}</li>;})}</ul>}</div>;
}
/** Columns side by side, each with its number on top: the steps of a path, the days of a week. An item with `short` has it written under its column. */
export function Columns({label, items, hue = "violet", numbers = true}) {
  const top = Math.max(1, ...items.map(i => i.n)), named = items.some(i => i.short !== undefined);
  return <ol className={css.columns} {...(items.some(i => i.href) ? {"aria-label":label} : {role:"img", "aria-label":label + ": " + items.map(i => i.label + " " + i.n).join(", ")})} data-numbers={numbers ? "" : undefined} data-named={named ? "" : undefined}>{items.map((i, at) => <li key={i.id ?? at} title={i.title ?? i.label + ": " + i.n} data-empty={i.n ? undefined : ""} data-hue={i.hue ?? hue}>
    {numbers && <span>{i.n || ""}</span>}{i.href ? <a href={i.href} aria-label={i.label}><i style={{height:i.n ? 18 + 82 * i.n / top + "%" : 4}} /></a> : <i style={{height:i.n ? 18 + 82 * i.n / top + "%" : 4}} />}{named && <small>{i.short || "\u00a0"}</small>}</li>)}</ol>;
}
/** A whole as a ring with its number in the middle, the parts named beside it. */
export function Ring({label, total, unit, parts, size = 96}) {
  const shown = parts.filter(p => p.n > 0);
  return <div className={css.ring}>
    <DonutChart label={label} size={size} thickness={Math.round(size / 10)} gap={2} legend="none" centerValue={String(total)} centerLabel={unit} data={shown.map(p => ({key:p.id, label:p.label, value:p.n, color:p.hue}))} />
    <ul>{parts.map(p => {const inside = <><i data-hue={p.hue} aria-hidden="true" /><b>{p.text ?? p.n}</b><span>{p.label}</span></>;
      return <li key={p.id}>{p.onPick ? <button type="button" aria-pressed={Boolean(p.on)} onClick={p.onPick}>{inside}</button> : p.href ? <a href={p.href}>{inside}</a> : <span>{inside}</span>}</li>;})}</ul></div>;
}
/** The last hour of the engine, a bar every few minutes: tall when it worked, red when something failed. */
export function Pulse({series, step = 2}) {
  const bars = [];
  for (let i = 0; i < series.length; i += step) {const part = series.slice(i, i + step);bars.push({at:part[0].at, calls:part.reduce((n, s) => n + s.calls, 0), failed:part.some(s => s.failed)});}
  const top = Math.max(1, ...bars.map(b => b.calls));
  return <div className={css.pulse} aria-hidden="true">{bars.map(b => <i key={b.at} data-hue={b.failed ? "red" : b.calls ? "teal" : "none"} style={{height:b.calls ? 22 + 78 * b.calls / top + "%" : 4}} />)}</div>;
}
