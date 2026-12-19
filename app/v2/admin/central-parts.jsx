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
export function Panel({title, meta, children, label, flush}) {
  return <section className={app.panel + " " + css.panel} data-flush={flush ? "" : undefined} aria-label={label ?? title}>
    {title && <header className={app.panelHead}><h2>{title}</h2>{meta}</header>}{children}</section>;
}
/** The top of "Hoje": one sentence, the greeting quiet and the news in ink, and the few controls. */
export function PageHead({before, title, status, children}) {
  return <header className={css.head}><h1>{before && <span>{before} </span>}{title}{status}</h1>{children && <div className={css.controls}>{children}</div>}</header>;
}
export const cards = app.cards + " " + css.cards;
export const page = css.page;
