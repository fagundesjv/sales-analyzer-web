"use client";
import {useLayoutEffect, useRef, useState} from "react";
import {Button, IconButton, LinkButton, SaveIndicator} from "@content-ventures/design-system/v3";
import {SendHorizontal} from "lucide-react";
import {ResponsiveDialog} from "../../../../src/ui/os/responsive-dialog";
import {Mark, Zoe} from "../shared";
import s from "./chat.module.css";

// ---- what is said
export const Say = ({children, wide}) => <div className={s.say} data-wide={wide || undefined}>{children}</div>;
export const Answer = ({children, note}) => <div className={s.say} data-me>{children}{note && <small>{note}</small>}</div>;
export const Chip = ({children}) => <p className={s.chip}>{children}</p>;
export const Quote = ({who, text, children, example}) => <Say><span className={s.quote}><b>{who}{example && <i>Exemplo</i>}</b>{text}</span>{children}</Say>;
/** Where there are options, they are buttons. Nothing typed is interpreted. */
export const Choices = ({children, label}) => <div className={s.choices} role="group" aria-label={label}>{children}</div>;
export const Choice = props => <Button variant="secondary" size="lg" {...props} className={s.choice} />;

// ---- what is written
export function Composer({onSubmit, pending, disabled, children, below, columns = 1}) {
  return <form className={s.composer} noValidate onSubmit={onSubmit} aria-busy={pending || undefined}>
    <div className={s.slots} data-columns={columns}>{children}</div>
    <IconButton type="submit" icon={SendHorizontal} label="Enviar" size="lg" variant="primary" className={s.send} loading={pending} disabled={disabled} />
    {below && <div className={s.below}>{below}</div>}
  </form>;
}
export const Slot = ({children, grow}) => <div className={s.slot} data-grow={grow || undefined}>{children}</div>;

const glyphs = ["M3 5h18v12H10l-5 4v-4H3z","M4 12 12 4h8v8l-8 8z M16.5 8h.1","M4 9h16v11H4z M8 9a4 4 0 0 1 8 0","M6 11V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4 M4 11h3v4h10v-4h3v8H4z M6 19v2 M18 19v2",
  "M3 7h11v10H3z M14 10h4l3 3v4h-7z M7 18.5h.1 M17 18.5h.1","M12 3v12m0 0 4-4m-4 4-4-4 M4 20h16","M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z","M4 5h16v14H4z M4 9h16"];
const spots = [[12,14,0,-16],[104,30,6,10],[190,8,3,18],[272,26,1,-12],[52,96,5,14],[146,110,2,-8],[232,92,7,20],[310,112,4,-18],[20,180,3,10],[110,196,7,-14],[196,176,0,16],[284,194,6,-6],[60,262,4,-18],[152,274,1,12],[240,258,5,-10],[316,280,2,8]];
const Wall = () => <svg className={s.wall} aria-hidden="true"><defs><pattern id="zoe-wall" width="344" height="344" patternUnits="userSpaceOnUse">
  {spots.map(([x,y,k,turn]) => <path key={x + "-" + y} transform={"translate(" + x + " " + y + ") rotate(" + turn + " 12 12)"} d={glyphs[k]} />)}</pattern></defs><rect width="100%" height="100%" fill="url(#zoe-wall)" /></svg>;

function Record({rows, title, save, foot}) {
  return <><div className={s.recordTop}><span><Mark /><b>Sales Analyzer</b></span>{save && <SaveIndicator status={save.status} label={save.label} />}</div>
    <h2>{title}</h2>
    <dl className={s.rows}>{rows.map(({label,value,change}) => <div key={label}><dt>{label}</dt><dd data-none={!value || undefined}>{value || "ainda não"}</dd>
      {value && change && <LinkButton tone="quiet" size="md" aria-label={"Trocar " + label.toLocaleLowerCase("pt-BR")} onClick={change}>Trocar</LinkButton>}</div>)}</dl>
    {foot && <div className={s.recordFoot}>{foot}</div>}</>;
}

/** The conversation, the place to answer and the company sheet. The subject of the step is its heading, for who listens to it. */
export function Chat({title, status = "online", messages, choices, composer, record, recordTitle, save, foot, corner, useForm, announce = true, focusOn}) {
  const [open,setOpen] = useState(false);
  const scroll = useRef(null), heading = useRef(null);
  useLayoutEffect(() => {
    const box = scroll.current;
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    const watch = new ResizeObserver(() => {box.scrollTop = box.scrollHeight;});
    // The place to answer grows with an error or the keyboard, and the last message stays in view.
    watch.observe(box);
    watch.observe(box.firstElementChild);
    return () => watch.disconnect();
  },[]);
  // The answer has its own place, and the focus goes there. Where the answer is a choice, the subject is announced first.
  // With the page itself, never a frame later: a focus that arrives late takes the letters of who already started to type.
  useLayoutEffect(() => {if (announce) (focusOn && document.getElementById(focusOn) || heading.current)?.focus({preventScroll:true});},[announce,title,focusOn]);
  const sheet = after => <Record rows={record.map(row => ({...row,change:row.change && (() => {after?.();row.change();})}))} title={recordTitle} save={save} foot={foot} />;
  return <div className={s.page}>
    <main className={s.chat}>
      <header className={s.top}><span className={s.face}><Zoe size={34} /></span><span className={s.name}><b>Zoe</b><small role="status">{status}</small></span>
        <span className={s.corner}><Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Ficha</Button>{corner}</span></header>
      <Wall />
      <div className={s.scroll} ref={scroll}><div className={s.messages}>
        <h1 ref={heading} tabIndex={-1} className={s.hidden}>{title}</h1>
        <p className={s.chip}>hoje</p>
        <div className={s.log} role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversa com a Zoe">{messages}</div>
        {choices}
      </div></div>
      <div className={s.bottom}>{composer}<p className={s.plain}><LinkButton tone="quiet" size="md" onClick={useForm}>Prefiro o formulário</LinkButton></p></div>
    </main>
    <aside className={s.record} aria-label="Ficha da empresa">{sheet()}</aside>
    {open && <ResponsiveDialog open size="sm" title={recordTitle} onClose={() => setOpen(false)}><div className={s.sheet}>{sheet(() => setOpen(false))}</div></ResponsiveDialog>}
  </div>;
}
