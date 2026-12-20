"use client";
import {Button, Field, Input} from "@content-ventures/design-system/v3";
import {Menu} from "../../../src/ui/os/menu";
import {MoreHorizontal, SearchX, ShieldOff} from "lucide-react";
import {IconAction} from "../../../src/ui/os/icon-action";
import {CentralPage} from "./central-page";
import {EmptyState} from "../../../src/ui/os/empty-state";
import css from "./staff.module.css";
import {stateText} from "../../../lib/staff-rules.mjs";

/** A state is a dot and a word, never a box. */
export function State({company, tone, word, detail}) {
  const text = company ? stateText(company) : {tone, word, detail};
  return <span className={css.state} data-state={company?.situation}><i className={css.dot} data-tone={text.tone} aria-hidden="true" />
    <span>{text.word}{text.detail ? <span className={css.muted}> · {text.detail}</span> : null}</span></span>;
}
/** What the preview shows as an example (the V2 does not record it yet): one quiet dot, never a word beside every figure. */
export function ExampleDot() {
  return <i className={css.exDot} role="img" aria-label="Exemplo da prévia" title="Exemplo da prévia: a V2 ainda não traz este dado" />;
}
/** An action inside a row or a dialog is a text link. */
export function TextAction({children, danger, ...rest}) {
  return <button type="button" className={css.link} data-danger={danger ? "" : undefined} {...rest}>{children}</button>;
}
export function Loading({label = "Carregando…"}) {
  return <p className={css.muted} data-center="" role="status">{label}</p>;
}
export function Failed({error, retry}) {
  return <p role="alert" className={css.error}>{error.message} {retry && <TextAction onClick={retry}>Tentar de novo</TextAction>}</p>;
}
/** The three states of a read, in one place: loading, error with a way to try again, and the data. */
export function Reading({read, children, label}) {
  if (read.error && !read.data) return <Failed error={read.error} retry={read.retry} />;
  if (!read.data) return <Loading label={label} />;
  return children(read.data);
}
export function NotFound() {
  return <CentralPage title="Página não encontrada"><div data-center=""><EmptyState icon={SearchX} size="page" title="Não há nada neste endereço" action={<Button variant="secondary" size="sm" onClick={() => {window.location.hash = "geral";}}>Voltar à visão geral</Button>} /></div></CentralPage>;
}
/** The address exists, but not for this role: the page says so instead of pretending it is not there. */
export function NoPermission({what}) {
  return <CentralPage title="Sem permissão" icon={ShieldOff}><div data-center=""><EmptyState icon={ShieldOff} size="page" title="Você não tem acesso a esta página"
    description={(what ?? "Esta página") + " é de quem administra a equipe. O seu papel não a abre."} action={<Button variant="secondary" size="sm" onClick={() => {window.location.hash = "geral";}}>Voltar à visão geral</Button>} /></div></CentralPage>;
}

/** A block of a page: its name, a quiet word beside it, and what it holds. */
export function Block({title, meta, action, fill, children}) {
  return <section className={css.block} data-block="" data-fill={fill ? "" : undefined} aria-label={title}>
    <div className={css.blockHead}><h2>{title}</h2>{meta && <small>{meta}</small>}{action}</div>{children}</section>;
}

/** The reason every risky action asks for, in the same field everywhere. */
export const Why = ({value, onChange, min = 3, max = 200, id = "why", label = "Motivo", placeholder}) =>
  <Field id={id} label={label}>{() => <Input id={id} value={value} onChange={e => onChange(e.target.value)} required minLength={min} maxLength={max} placeholder={placeholder} autoComplete="off" />}</Field>;
export function Buttons({pending, disabled, submit, close}) {
  return <div className={css.buttons}><Button variant="secondary" onClick={close}>Cancelar</Button><Button type="submit" variant="primary" loading={pending} disabled={disabled}>{submit}</Button></div>;
}

/** The "…" of a row or a page: the actions that are not the main one, the risky ones last and in red. */
export function MoreMenu({label = "Mais ações", sections}) {
  const live = sections.map(section => ({...section, items:section.items.filter(Boolean)})).filter(section => section.items.length);
  if (!live.length) return null;
  return <Menu label={label} side="bottom" width={248} sections={live} trigger={trigger =>
    <IconAction type="button" className={css.more} aria-label={label} title={label} {...trigger}><MoreHorizontal size={18} aria-hidden="true" /></IconAction>} />;
}
