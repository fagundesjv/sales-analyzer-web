"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar, ButtonLink, LinkButton, List, ListItem, VisuallyHidden} from "@content-ventures/design-system/v3";
import {ChevronRight} from "lucide-react";
import {ResponsiveDialog} from "../../../../src/ui/os/responsive-dialog";
import {inboxHref} from "../../../../lib/inbox";
import {exactReais} from "../../work-queue";
import s from "./setup.module.css";

// Keep the order chosen by the Radar. Reading a summary never opens the inbox by itself.
export function ResultContacts({rows}) {
  const [selected,setSelected] = useState(null);
  const contact = rows.find(row => row.id === selected);
  if (!rows.length) return null;
  return <div className={s.rows}>
    <List label="Por onde começar" framed={false} bleed>
      {rows.map(row => <ListItem key={row.id}
        leading={<Avatar name={row.title} size="lg" decorative />}
        title={<><VisuallyHidden>{row.summary ? "Ver resumo de " : "Abrir conversa com "}</VisuallyHidden>{row.title}</>}
        meta={row.value ? exactReais(row.value) : undefined}
        trailing={<ChevronRight size={16} aria-hidden="true" />}
        onClick={row.summary ? () => setSelected(row.id) : undefined}
        href={row.summary ? undefined : inboxHref(row.id)} />)}
    </List>
    {contact && <ResponsiveDialog open size="sm" title={contact.title} onClose={() => setSelected(null)}
      footer={<ButtonLink variant="primary" href={inboxHref(contact.id)}>Abrir conversa</ButtonLink>}>
      <p className={s.full}>{contact.summary}</p>
    </ResponsiveDialog>}
  </div>;
}

// Measure the rendered text so short messages never get a needless "read more" action.
export function ResultExcerpt({text,contact,message=false,onExpand}) {
  const ref = useRef(null);
  const [long,setLong] = useState(false);
  const [open,setOpen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    const observer = new ResizeObserver(() => setLong(node.scrollHeight > node.clientHeight + 1));
    observer.observe(node);
    return () => observer.disconnect();
  },[text]);
  const label = message ? "Ver mensagem completa" : "Ver resumo";
  return <>
    <span ref={ref} className={s.excerpt}>{text}</span>
    {long && <LinkButton size="sm" tone="text" aria-label={label + " de " + contact} onClick={() => {onExpand?.();setOpen(true);}}>Ler mais</LinkButton>}
    {open && <ResponsiveDialog open size="sm" title={contact} onClose={() => setOpen(false)}><p className={s.full}>{text}</p></ResponsiveDialog>}
  </>;
}
