"use client";
import {useLayoutEffect, useRef, useState} from "react";
import {Alert, Avatar, Button, ButtonLink, Checkbox, Disclosure, Field, IconButton, Input} from "@content-ventures/design-system/v3";
import {Plus, RefreshCw, Trash2} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {documentText, documents} from "../../../lib/onboarding-signup";
import {devicesFull} from "../../../lib/onboarding-whatsapp";
import {useV2Read, v2Request} from "../../../lib/v2-client";
import {HoursForm} from "../company-profile";
import {formatLinePhone, linePhoneKey, maskedInput} from "../../operation-fields";
import {ReadState} from "../read-state";
import s from "./shared.module.css";

// Pieces with a rule inside, the same in every look.
export const Mark = ({size = 28}) => <i className={s.mark} style={{width:size,height:size}}><img src="/assets/sales-mark.svg" width={Math.round(size * .66)} height={Math.round(size * .66)} alt="" /></i>;
export const Zoe = ({size = 20}) => <img src="/assets/idle_thumbnail.png" width={size} height={size} alt="" />;
const contact = "/assets/contato.svg";
/** A person as the messaging app draws who has no photo. The Avatar has no neutral variant, so the silhouette goes in as its photo. */
export const Person = ({name, size = "md"}) => <span className={s.person}><Avatar name={name} src={contact} imageState="loaded" size={size} decorative /></span>;
/** When the answer did not arrive, the way in is offered instead of a guess. */
export function AccountProblem({flow}) {
  if (!flow.error) return null;
  return <Alert tone={flow.entry || flow.terms ? "attention" : "danger"} role="alert" compact action={flow.entry ? <ButtonLink size="sm" variant="secondary" href="/">Entrar</ButtonLink> : undefined}>{flow.error}</Alert>;
}
/** Bold parts of a text come at the odd places of the list. */
export const Rich = ({parts}) => parts.map((part,i) => i % 2 ? <b key={i}>{part}</b> : part);

/** A step that does not place the focus in a field announces itself by its title. */
export function Title({children, lead, announce = true, className}) {
  const ref = useRef(null);
  const text = typeof children === "string" ? children : undefined;
  // With the page itself, never a frame later: a focus that arrives late takes the letters of who already started to type.
  useLayoutEffect(() => {if (announce) ref.current?.focus({preventScroll:true});},[announce,text]);
  return <div className={className}><h1 ref={ref} tabIndex={-1} style={{outline:"none"}}>{children}</h1>{lead && <p>{lead}</p>}</div>;
}

export function useDocuments() {
  const [open,setOpen] = useState(null);
  const link = key => <a href={"#" + key} onClick={event => {event.preventDefault();setOpen(key);}}>{documents[key]}</a>;
  return [link,open && <ResponsiveDialog open size="sm" title={documents[open]} onClose={() => setOpen(null)}><p style={{margin:0}}>{documentText}</p></ResponsiveDialog>];
}
export function Terms({field}) {
  const [link,dialog] = useDocuments();
  return <div className={s.terms}>
    <Checkbox id={field.id} checked={field.value} invalid={!!field.error} aria-describedby={field.error ? field.id + "-erro" : undefined}
      onChange={event => field.set(event.target.checked)} label={<>Aceito os {link("termos")} e a {link("privacidade")}</>} />
    {field.error && <p id={field.id + "-erro"}>{field.error}</p>}
    {dialog}
  </div>;
}

/** The whole week, one line per day: the same editor of Empresa. */
export function WeekEditor({hours}) {
  return <><div className={s.editor}><HoursForm night compact draft={hours.draft} change={hours.change} issue={hours.issue} start={() => {}} /></div>
    {hours.issue && hours.issue.field !== "timezone" && <Alert tone="danger" role="alert" compact>{hours.issue.message}</Alert>}</>;
}

export function DevicesFull({onAgain, variant = "panel"}) {
  return <Disclosure variant={variant} headingLevel="h2" summary={devicesFull.title}>
    <div className={s.help}><p>{devicesFull.text}</p><ol>{devicesFull.steps.map((parts,i) => <li key={i}><Rich parts={parts} /></li>)}</ol>
      <Button size="sm" variant="secondary" icon={RefreshCw} onClick={onAgain}>{devicesFull.action}</Button></div>
  </Disclosure>;
}

const phoneMask = {format:formatLinePhone, characters:/\d/, limit:13};
/** Numbers of the team talking to itself stay out of the reading from now on. */
export function InternalNumbers({context, saved, close}) {
  const read = useV2Read("onboarding/internal-numbers",context);
  return read.data ? <NumbersForm context={context} saved={saved} close={close} initial={read.data.numbers.map(formatLinePhone)} /> :
    <ResponsiveDialog open size="sm" title="Números internos" onClose={close}><ReadState read={read} full={false} /></ResponsiveDialog>;
}
function NumbersForm({context, saved, close, initial}) {
  const [list,setList] = useState(() => initial.length ? initial : [""]);
  const [sent,setSent] = useState(false);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const filled = list.filter(value => value.trim());
  const bad = value => !!value.trim() && !linePhoneKey(value);
  async function save() {
    setSent(true);setError("");
    if (pending || filled.some(bad)) return;
    setPending(true);
    try {
      await v2Request("onboarding/internal-numbers",{context,method:"PUT",key:crypto.randomUUID(),body:{numbers:filled.map(linePhoneKey)}});
      await saved();
      close();
    } catch (failure) {setError(failure.message);setPending(false);}
  }
  return <ResponsiveDialog open size="sm" title="Números internos" description="As conversas com estes números deixam de ser lidas. O que já foi lido fica. Contatos que o WhatsApp esconde podem continuar na leitura." onClose={() => {if (!pending) close();}}
    footer={<Button variant="primary" loading={pending} onClick={save}>Salvar números</Button>}>
    <div className={s.numbers}>{list.map((value,i) => <div className={s.number} key={i}><Field label={"Número " + (i + 1)} error={sent && bad(value) ? "Inclua o DDD." : undefined}>
      {({id,describedBy,invalid}) => <Input id={id} type="tel" inputMode="tel" placeholder="(11) 98765-4321" invalid={invalid} aria-describedby={describedBy}
        {...maskedInput({...phoneMask,value,onValueChange:next => setList(old => old.map((item,at) => at === i ? next : item))})} />}</Field>
      {list.length > 1 && <IconButton icon={Trash2} variant="ghost" label={"Remover número " + (i + 1)} onClick={() => setList(old => old.filter((_,at) => at !== i))} />}</div>)}
      <Button variant="secondary" size="sm" icon={Plus} disabled={list.length >= 50} onClick={() => setList(old => [...old,""])}>Adicionar número</Button>
      {error && <Alert tone="danger" role="alert" compact>{error}</Alert>}</div>
  </ResponsiveDialog>;
}
