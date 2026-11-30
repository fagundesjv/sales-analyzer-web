"use client";
import {useState} from "react";
import {Button, Section} from "@content-ventures/design-system/v3";
import {useV2Read, v2Request} from "../../lib/v2-client";
import css from "./support-history.module.css";

const when = at => new Date(at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});

/** What the support changed in the company, as the manager reads it: the author and what changed, never who of the team or why. Nothing here until the support did something. */
export function SupportHistory({context}) {
  const read = useV2Read("support-history", context, 0, "support-history");
  const [more, setMore] = useState({cursor:undefined, items:[], pending:false, failed:false});
  const first = read.data;
  if (!first || (first.items.length === 0 && more.items.length === 0)) return null;
  const cursor = more.cursor === undefined ? first.nextCursor : more.cursor, items = [...first.items, ...more.items];
  async function next() {
    setMore(old => ({...old, pending:true, failed:false}));
    try {
      const page = await v2Request("support-history?cursor=" + encodeURIComponent(cursor), {context});
      setMore(old => ({cursor:page.nextCursor, items:[...old.items, ...page.items], pending:false, failed:false}));
    } catch {setMore(old => ({...old, pending:false, failed:true}));}
  }
  return <Section variant="panel" title="Histórico do suporte"><ul className={css.list} aria-label="Histórico do suporte">
    {items.map(item => <li key={item.id}><span><b>{item.author}</b> · {item.what}</span><small>{when(item.at)}{item.viewedAs ? " · como " + item.viewedAs : ""}</small></li>)}</ul>
    {more.failed && <p role="alert">Não foi possível carregar mais. Tente de novo.</p>}
    {cursor && <Button size="sm" variant="secondary" loading={more.pending} onClick={next}>Ver mais</Button>}</Section>;
}
