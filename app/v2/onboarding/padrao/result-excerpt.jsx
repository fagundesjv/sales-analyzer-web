"use client";
import {useEffect, useRef, useState} from "react";
import {LinkButton} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../../src/ui/os/responsive-dialog";
import s from "./setup.module.css";

// Measure the rendered text so short messages never get a needless "read more" action.
export function ResultExcerpt({text,contact,message=false}) {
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
    <span ref={ref} className={s.excerpt} data-message={message || undefined}>{text}</span>
    {long && <LinkButton size="sm" tone="text" aria-label={label + " de " + contact} onClick={() => setOpen(true)}>{label}</LinkButton>}
    {open && <ResponsiveDialog open size="sm" title={contact} onClose={() => setOpen(false)}><p className={s.full}>{text}</p></ResponsiveDialog>}
  </>;
}
