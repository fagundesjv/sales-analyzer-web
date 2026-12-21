"use client";
import app from "../overview.module.css";
import css from "./central-parts.module.css";

/** The pieces of the customer's "Visão geral", for the team's pages: the same card, the same panel, from the same style. */
export function FactCard({icon: Icon, label, value, tone, warm, href, note, children}) {
  const Tag = href ? "a" : "article";
  return <Tag className={app.card + " " + css.fact} data-tone={warm ? "red" : undefined} href={href}>
    <p className={app.cardLabel}><span className={app.icon} data-tone={tone}><Icon size={15} aria-hidden="true" /></span>{label}</p>
    <div className={css.line}><strong className={app.big} data-tone={tone === "red" ? "red" : undefined}>{value}</strong>{children}</div>
    {note && <small>{note}</small>}</Tag>;
}
export function Panel({title, meta, children, label, flush, fill}) {
  return <section className={app.panel + " " + css.panel} data-flush={flush ? "" : undefined} data-fill={fill ? "" : undefined} aria-label={label ?? title}>
    {title && <header className={app.panelHead}><h2>{title}</h2>{meta}</header>}{children}</section>;
}
/** The card of a list, down to the foot of the window whatever the number of lines: what cuts it on top, the lines, and what closes it at the bottom. With no line there is no table: `empty` says so in the middle. */
export function Sheet({label, foot, empty, children}) {
  return <section className={css.sheet} data-fill="" aria-label={label}>{empty ? <div data-center="">{empty}</div> : children}{foot && <div className={css.sheetFoot} data-foot="">{foot}</div>}</section>;
}
/** The top of "Hoje": one sentence, the greeting quiet and the news in ink, and the few controls. */
export function PageHead({before, title, status, children}) {
  return <header className={css.head}><h1>{before && <span>{before} </span>}{title}{status}</h1>{children && <div className={css.controls}>{children}</div>}</header>;
}
export const cards = app.cards + " " + css.cards;
export const page = css.page;
