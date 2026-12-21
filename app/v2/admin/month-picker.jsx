"use client";
import {useEffect, useRef, useState} from "react";
import {IconButton, Popover} from "@content-ventures/design-system/v3";
import {Calendar, ChevronDown, ChevronLeft, ChevronRight} from "lucide-react";
import {pillClass} from "../../../src/ui/os/pills";
import {invoiceMonthLabel, invoiceMonths} from "../../../lib/client-invoice-rules.mjs";
import {currentMonth} from "../../../lib/internal-console-rules.mjs";
import css from "./month-picker.module.css";

const steps = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-3, ArrowDown:3};
/** The twelve months of a year, and the arrows to the years beside it. */
function Months({value, min, max, choose}) {
  const [year, setYear] = useState(Number(value.slice(0, 4))), grid = useRef(null), now = currentMonth();
  const walk = event => {
    const all = [...grid.current.children], next = all[all.indexOf(document.activeElement) + (steps[event.key] ?? NaN)];
    if (next && !next.disabled) {event.preventDefault();next.focus();}
  };
  return <>
    <div className={css.year}><IconButton size="sm" variant="ghost" icon={ChevronLeft} label="Ano anterior" disabled={year <= Number(min.slice(0, 4))} onClick={() => setYear(year - 1)} />
      <b aria-live="polite">{year}</b><IconButton size="sm" variant="ghost" icon={ChevronRight} label="Próximo ano" disabled={year >= Number(max.slice(0, 4))} onClick={() => setYear(year + 1)} /></div>
    <div className={css.months} ref={grid} role="group" aria-label={"Meses de " + year} onKeyDown={walk}>{invoiceMonths.map(item => {const month = year + "-" + item.value;
      return <button key={item.value} type="button" className={css.month} aria-label={item.label + " de " + year} aria-pressed={month === value} data-autofocus={month === value ? "" : undefined} data-now={month === now ? "" : undefined} disabled={month < min || month > max} onClick={() => choose(month)}>{item.label.slice(0, 3)}</button>;})}</div>
  </>;
}
/**
 * Chooses a month in a grid of twelve, in the place of the browser's own calendar. As a field it is a control of a form. As a `pill` it is the last of a row of periods: it says
 * the month it holds and opens under itself, so choosing one moves nothing on the page.
 */
export function MonthPicker({id, label, value, onChange, min = "2000-01", max = "2099-12", pill = false, chosen = true, align = pill ? "end" : "start"}) {
  const [open, setOpen] = useState(false), name = invoiceMonthLabel(value), ref = useRef(null);
  const short = value.slice(0, 4) === currentMonth().slice(0, 4) ? name.split(" ")[0] : name.slice(0, 3) + " " + value.slice(0, 4);
  // On the phone the row scrolls sideways: what was chosen stays in sight.
  useEffect(() => {if (pill && chosen) ref.current?.scrollIntoView({block:"nearest", inline:"end"});}, [pill, chosen, short]);
  return <Popover label={label} width={248} align={align} open={open} onOpenChange={next => {setOpen(next);if (next && !chosen) onChange(value);}}
    trigger={props => <button {...props} ref={node => {ref.current = node;props.ref(node);}} id={id} type="button" className={pill ? pillClass + " " + css.pill : css.field} aria-label={pill && !chosen ? undefined : label + ": " + name} aria-pressed={pill ? chosen : undefined}>
      {pill ? chosen ? short : "Mês" : <><Calendar size={15} aria-hidden="true" /><span>{name}</span></>}<ChevronDown size={14} aria-hidden="true" /></button>}>
    {({close}) => <Months value={value} min={min} max={max} choose={month => {onChange(month);close();}} />}
  </Popover>;
}
