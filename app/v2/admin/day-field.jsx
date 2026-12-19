"use client";
import {useState} from "react";
import {DatePicker, DateRangePicker, Field, TimeField} from "@content-ventures/design-system/v3";
import {today} from "../../../lib/internal-console-rules.mjs";
import css from "./day-field.module.css";

/** What was typed and is not a day (or an hour) is said under the field, and holds the form: the form never goes with the value of before in silence. */
function useTyped(id) {
  const [error, setError] = useState(null);
  return [error ?? undefined, message => {setError(message);document.getElementById(id)?.setCustomValidity(message ?? "");}];
}
/** The ISO day of a whole dd/mm/aaaa that exists, or null while it is being typed. */
function whole(text) {
  const n = text.replace(/\D/g, "").slice(0, 8), iso = n.slice(4) + "-" + n.slice(2, 4) + "-" + n.slice(0, 2), at = new Date(iso + "T12:00:00Z");
  return n.length === 8 && !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? iso : null;
}
/** A day of a form: typed as dd/mm/aaaa or chosen in the calendar of the DS, never in the browser's own. The value is ISO, "" without a day. */
export function DayField({id, label, value, onChange, min, max, disabled}) {
  const [error, typed] = useTyped(id);
  // The picker only takes what was typed when the field is left. A whole day counts at once, so the button of the form is ready as soon as the day is.
  const onTyping = event => {const day = whole(event.target.value);if (day && !(min && day < min) && !(max && day > max)) {typed(null);if (day !== value) onChange(day);}};
  return <Field id={id} label={label} error={error}>{({describedBy, invalid}) => <div onChange={onTyping}>
    <DatePicker editable id={id} value={value ?? ""} onChange={onChange} min={min} max={max} disabled={disabled} describedBy={describedBy} invalid={invalid} onInputError={typed} /></div>}</Field>;
}
export function HourField({id, label, value, onChange}) {
  const [error, typed] = useTyped(id);
  return <Field id={id} label={label} error={error}>{({describedBy, invalid}) =>
    <TimeField id={id} value={value ?? ""} onChange={onChange} placeholder="Dia inteiro" describedBy={describedBy} invalid={invalid} onInputError={typed} />}</Field>;
}
/** The two days of a period of one's own, in one control beside the list of periods. */
export const DayRange = ({from, to, onChange}) =>
  <div className={css.range}><DateRangePicker aria-label="Dias do período" startLabel="De" endLabel="Até" placeholder="Escolher os dias" duration={false} max={today()} start={from} end={to} onChange={({start, end}) => onChange({from:start, to:end})} /></div>;
