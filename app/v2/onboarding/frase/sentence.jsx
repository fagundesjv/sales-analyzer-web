"use client";
import {useLayoutEffect, useRef} from "react";
import {LinkButton, SaveIndicator, Select, ThemeV3} from "@content-ventures/design-system/v3";
import skin from "../../../../src/ui/os/os-theme.module.css";
import {Mark} from "../shared";
import s from "./sentence.module.css";

// Long values get smaller before they get cut, so no gap ever pushes the screen.
const size = text => ({"--len":Math.max(4,Math.min(60,[...text].length))});

/** A gap of the sentence: a real field, with its own label, in the size of the words around it. */
export function Blank({id, label, value, onValue, error, hint, inputRef, focus, className, type = "text", wrap, ...input}) {
  const shown = value ? type === "password" ? "•".repeat(value.length) : value : hint || "";
  const common = {ref:inputRef,id,value,placeholder:hint,"aria-invalid":!!error || undefined,"aria-describedby":error ? id + "-erro" : undefined};
  // A long name goes to a second line, so the person reads what was written. Enter still sends, as in any other field.
  const box = wrap ? <textarea {...common} rows={1} cols={1} onKeyDown={event => {if (event.key === "Enter") {event.preventDefault();event.currentTarget.form?.requestSubmit();}}}
      onChange={event => onValue(event.target.value.replace(/\s*\n\s*/g," "))} {...input} {...focus} /> :
    <input {...common} type={type} size={1} onChange={event => onValue(event.target.value)} {...input} {...focus} />;
  return <span className={s.blank} data-wrap={wrap || undefined} data-long={(wrap && shown.length > 24) || undefined} data-invalid={!!error || undefined} data-empty={!value || undefined} style={size(shown)}>
    <label htmlFor={id} className={s.hidden}>{label}</label>
    <span className={s.ghost} aria-hidden="true">{shown || " "}</span>
    {box}
  </span>;
}
/** A gap with a closed list: the Select of the Design System, in the size of the words around it. */
export function Pick({id, label, value, onChange, options, hint, invalid, describedBy, searchable, lower}) {
  const chosen = options.find(option => option.value === value)?.label || hint || "";
  return <span className={s.pick} data-empty={!value || undefined} data-lower={lower || undefined} data-invalid={invalid || undefined} style={size(chosen)}>
    <label htmlFor={id} className={s.hidden}>{label}</label>
    <Select id={id} value={value} onChange={onChange} options={options} placeholder={hint} searchable={searchable} invalid={invalid} describedBy={describedBy} /></span>;
}
/** A value already said, and the way back to it. */
export const Said = ({children, label, onClick, lower}) => <a href="#trocar" className={s.said} data-lower={lower || undefined} aria-label={label} onClick={event => {event.preventDefault();onClick();}}>{children}</a>;
export const Lit = ({children, whole}) => <mark className={s.lit} data-whole={whole || undefined}>{children}</mark>;
/** A gap and the mark that closes it stay on the same line. */
export const Keep = ({children}) => <span className={s.keep}>{children}</span>;
export const lower = text => text.charAt(0).toLocaleLowerCase("pt-BR") + text.slice(1);
export const Later = ({children}) => <span className={s.later} aria-hidden="true">{children}</span>;

/** Below the sentence, each problem with the name of its field. */
/** How much of the limit is used, said only near it. */
export const Count = ({field}) => field.hint ? <p className={s.count}><b>{field.label}:</b> {field.hint}</p> : null;
export function Problems({items, text}) {
  if (!items?.length && !text) return null;
  return <div className={s.problems} role="alert">{items?.map(item => <p key={item.id} id={item.id + "-erro"}><b>{item.label}:</b> {item.message}</p>)}{text && <p>{text}</p>}</div>;
}

const phases = {green:"light",paper:"light",night:"dark"};
/** One sentence per screen. The ground says the phase: green to open and to show, paper to set up, night while Zoe reads. */
export function Screen({phase, title, announce = true, name = "Sales Analyzer", corner, save, steps, calm, children, sub, actions, problems, below, aside, useForm, onSubmit, pending}) {
  const heading = useRef(null);
  // With the page itself, never a frame later: a focus that arrives late takes the letters of who already started to type.
  useLayoutEffect(() => {if (announce) heading.current?.focus({preventScroll:true});},[announce,title]);
  const Body = onSubmit ? "form" : "div";
  return <ThemeV3 className={skin.brand} mode={phases[phase]}><ThemeV3 className={skin.mono + " sales-surface"}>
    <div className={s.page} data-phase={phase} data-aside={aside ? "" : undefined} data-calm={calm || undefined}>
      <header className={s.top}><span className={s.brand}><Mark /><b>{name}</b></span>
        <span className={s.corner}>{save && <span className={s.saved} data-status={save.status}><SaveIndicator status={save.status} label={save.label} /></span>}{corner}</span></header>
      <main className={s.main}>
        <h1 ref={heading} tabIndex={-1} className={s.hidden}>{title}</h1>
        <Body className={s.body} {...(onSubmit ? {noValidate:true,onSubmit,"aria-busy":pending || undefined} : {})}>
          <div className={s.sentence}>{children}</div>
          {problems}
          {below && <div className={s.extra}>{below}</div>}
          {(actions || sub) && <div className={s.actions}>{actions && <div className={s.bar}>{actions}</div>}{sub && <div className={s.sub}>{sub}</div>}</div>}
        </Body>
        {aside && <div className={s.aside}>{aside}</div>}
      </main>
      <footer className={s.foot}>
        {steps && <ol className={s.steps} aria-label="Configuração">{steps.map(step => <li key={step.id} data-on={step.on || undefined} aria-current={step.current ? "step" : undefined}>
          {step.onClick ? <button type="button" onClick={step.onClick}>{step.label}</button> : <span>{step.label}</span>}</li>)}</ol>}
        {useForm && <LinkButton tone="inherit" size="md" onClick={useForm}>Prefiro o formulário</LinkButton>}
      </footer>
    </div>
  </ThemeV3></ThemeV3>;
}
