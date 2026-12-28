"use client";
import {useEffect, useRef, useState} from "react";
import {ActionBar, Alert, Button, Checkbox, Field, Input, Section, Select, Switch, Textarea, TimeField} from "@content-ventures/design-system/v3";
import {DetailRows} from "../../src/ui/os/detail";
import {groups, weekdays, dayKeys, limits, states, zones, zoneLabel, format, isWholeDay, profileIssue, suggestedHours, wholeDay} from "../../lib/company-profile.mjs";
import {formatCnpj} from "../../lib/official/cnpj";
import {v2Request, useV2Read} from "../../lib/v2-client";
import {formatLinePhone, maskedInput} from "../operation-fields";
import {ReadState} from "./read-state";
import css from "./settings-forms.module.css";

const stateOptions = [{value:"",label:"Selecione"}, ...states.map(uf => ({value:uf,label:uf}))];
const masks = {
  cnpj: {format:formatCnpj, characters:/[a-z0-9]/i, limit:14},
  cep: {format:value => format("cep",value), characters:/\d/, limit:8},
  phone: {format:formatLinePhone, characters:/\d/, limit:13},
};
const hints = {
  cnpj:{placeholder:"00.000.000/0000-00",autoCapitalize:"characters",spellCheck:false},
  phone:{placeholder:"(11) 98765-4321",inputMode:"tel",autoComplete:"tel"},
  email:{placeholder:"comercial@empresa.com.br",inputMode:"email",autoComplete:"email",autoCapitalize:"none"},
  website:{placeholder:"https://empresa.com.br",inputMode:"url",autoCapitalize:"none",spellCheck:false},
  instagram:{placeholder:"@empresa",autoCapitalize:"none",spellCheck:false},
  facebook:{placeholder:"https://facebook.com/empresa",inputMode:"url",autoCapitalize:"none",spellCheck:false},
  linkedin:{placeholder:"https://linkedin.com/company/empresa",inputMode:"url",autoCapitalize:"none",spellCheck:false},
  cep:{placeholder:"00000-000",inputMode:"numeric",autoComplete:"postal-code"},
};
const sizes = {cep:css.cep,street:css.street,number:css.number,extra:css.extra,district:css.district,
  city:css.city,uf:css.uf,about:css.about};
const fieldId = (section,field) => "company-" + section + "-" + field;
// Unsaved edits survive a visit to another settings page, never a reload.
const kept = new Map();

const configured = profile => !!profile.hours && profile.hoursConfigured !== false;
function sectionDraft(group, profile) {
  if (group.fields) return Object.fromEntries(group.fields.map(([key]) => [key,format(key,profile[group.key][key] ?? "")]));
  if (!configured(profile)) return null;
  return {timezone:profile.hours.timezone ?? "America/Sao_Paulo",days:dayKeys.map(key => {
    const day = profile.hours.days[key];
    return {open:day.open,start:day.start ?? "",end:day.end ?? "",pause:day.pause === true,
      pauseStart:day.pauseStart ?? "",pauseEnd:day.pauseEnd ?? ""};
  })};
}
const allDrafts = profile => Object.fromEntries(groups.map(group => [group.key,sectionDraft(group,profile)]));
function normalized(group, draft) {
  if (!draft) return null;
  if (group.fields) return Object.fromEntries(group.fields.map(([key]) => [key,format(key,draft[key])]));
  return {timezone:draft.timezone,days:Object.fromEntries(dayKeys.map((key,i) => [key,draft.days[i]]))};
}
const differs = (group, draft, profile) =>
  JSON.stringify(normalized(group,draft)) !== JSON.stringify(normalized(group,sectionDraft(group,profile)));
function validProfile(value,workspaceId) {
  return value?.workspaceId === workspaceId && Number.isSafeInteger(value.version) && value.version >= 0 &&
    groups.filter(g => g.fields).every(g => value[g.key] && g.fields.every(([key]) => Object.hasOwn(value[g.key],key) &&
      (value[g.key][key] === null || typeof value[g.key][key] === "string"))) &&
    (value.hours === null || dayKeys.every(key => typeof value.hours?.days?.[key]?.open === "boolean"));
}

function TextField({section, name, label, type, value, change, issue}) {
  const id = fieldId(section,name);
  return <Field id={id} label={label} required={name === "name"} error={issue?.message}
    className={sizes[name]}>
    {({describedBy, invalid}) => name === "about" ?
      <Textarea id={id} rows={4} maxLength={limits.about} value={value} invalid={invalid} aria-describedby={describedBy}
        onChange={event => change(name,event.target.value)} /> :
      name === "uf" ? <Select id={id} searchable value={value} options={stateOptions} invalid={invalid} describedBy={describedBy}
        onChange={next => change(name,next)} /> :
      <Input id={id} type={type || "text"} invalid={invalid} aria-describedby={describedBy} aria-required={name === "name" || undefined}
        maxLength={masks[name] ? undefined : limits[name]} {...hints[name]} {...(masks[name] ?
          maskedInput({...masks[name],value,onValueChange:next => change(name,next)}) :
          {value,onChange:event => change(name,event.target.value)})}
        onBlur={event => change(name,format(name,event.target.value),true)} />}
  </Field>;
}

const workTimes = [["start","Início do expediente"],["end","Fim do expediente"]];
const breakTimes = [["pauseStart","Início do intervalo"],["pauseEnd","Fim do intervalo"]];
function Times({day, fields, update, invalid}) {
  return <div className={css.times}>
    {fields.map(([key,label]) => <Field key={key} label={label}>
      {({id}) => <TimeField id={id} size="sm" value={day[key]} invalid={invalid} onChange={value => update({[key]:value})} />}
    </Field>)}
  </div>;
}

const hourText = time => time ? time.replace(/^0/, "").replace(":00", "h").replace(/:(\d\d)$/, "h$1") : "";
const daySummary = day => !day.open ? "Fechado" : isWholeDay(day) ? "Dia todo" :
  hourText(day.start) + " às " + hourText(day.end) + (day.pause ? ", intervalo " + hourText(day.pauseStart) + " às " + hourText(day.pauseEnd) : "");
function Week({value, change, issue, night, compact}) {
  // One day at a time (owner, 01/12/2026: changing only Saturday opened every day): each day is a line with its hours and "Editar".
  const [editing,setEditing] = useState(() => issue ? dayKeys.indexOf(issue.field) : -1);
  return <div className={css.week}>{value.map((day,i) => {
    const invalid = issue?.field === dayKeys[i];
    const update = patch => {
      // Keep a day opened by validation visible when the first correction clears the issue.
      if (compact) setEditing(i);
      change("days",value.map((current,index) => index === i ? {...current,...patch} : current));
    };
    if (compact && editing !== i && !invalid) return <div key={dayKeys[i]} role="group" aria-label={weekdays[i]} className={css.dayLine}>
      <strong>{weekdays[i]}</strong><span>{daySummary(day)}</span>
      <Button size="sm" variant="ghost" aria-label={"Editar " + weekdays[i]} onClick={() => setEditing(i)}>Editar</Button></div>;
    return <div key={dayKeys[i]} role="group" aria-label={weekdays[i]} className={css.day} data-compact={compact || undefined}>
      <div className={css.dayHead}>
        <Switch id={fieldId("hours",dayKeys[i])} size="sm" label={weekdays[i]} checked={day.open}
          onCheckedChange={open => update({open,start:day.start || "08:00",end:day.end || "18:00"})} />
        {day.open && night && <Checkbox label="24 horas" checked={isWholeDay(day)} onChange={event => update(event.target.checked ? wholeDay : {start:"08:00",end:"18:00"})} />}
      </div>
      {day.open ? <>
        {isWholeDay(day) ? <span className={css.closed}>Dia todo</span> : <>
          <Times day={day} fields={workTimes} invalid={invalid && !issue.pause} update={update} />
          <Checkbox label="Incluir intervalo" checked={day.pause} onChange={event => update({pause:event.target.checked,
            pauseStart:day.pauseStart || "12:00",pauseEnd:day.pauseEnd || "13:00"})} />
        </>}
        {day.pause && <Times day={day} fields={breakTimes} invalid={invalid && issue.pause} update={update} />}
      </> : <span className={css.closed}>Fechado</span>}
      {compact && <Button className={css.done} size="sm" variant="secondary" onClick={() => setEditing(-1)}>Pronto</Button>}
    </div>;
  })}</div>;
}

export function HoursForm({draft, change, start, issue, night, compact}) {
  if (!draft) return <div className={css.unset}><p>Horário ainda não informado.</p>
    <Button size="sm" variant="secondary" onClick={start}>Configurar expediente</Button></div>;
  const id = fieldId("hours","timezone");
  const options = (zones.some(([zone]) => zone === draft.timezone) ? zones : [...zones,[draft.timezone,draft.timezone]])
    .map(([value,label]) => ({value,label}));
  return <div className={css.hours}>
    <Week value={draft.days} change={change} issue={issue} night={night} compact={compact} />
    <Field id={id} label="Fuso horário" className={css.zone} error={issue?.field === "timezone" ? issue.message : undefined}>
      {({describedBy, invalid}) => <Select id={id} value={draft.timezone} options={options} invalid={invalid}
        describedBy={describedBy} onChange={value => change("timezone",value)} />}
    </Field>
  </div>;
}

function ProfileForm({initial, session, context}) {
  const workspaceId = session.workspace.id;
  // The same key that opens the setup is the one that lets the hours turn the night.
  const night = session.capabilities?.onboarding === true;
  const [profile,setProfile] = useState(initial);
  const [drafts,setDrafts] = useState(() => {
    const old = kept.get(context);
    return old?.version === initial.version ? old.drafts : allDrafts(initial);
  });
  const [issue,setIssue] = useState(null);
  const [error,setError] = useState("");
  const [conflict,setConflict] = useState(false);
  const [pending,setPending] = useState(false);
  const [saved,setSaved] = useState(false);
  const intents = useRef(new Map());
  const dirty = groups.filter(group => differs(group,drafts[group.key],profile));
  const changed = dirty.length > 0;
  const unsaved = useRef(null);
  unsaved.current = changed ? {version:profile.version,drafts} : null;
  useEffect(() => {
    kept.delete(context);
    return () => {if (unsaved.current) kept.set(context,unsaved.current);};
  },[context]);
  useEffect(() => {
    if (!changed) return;
    const warn = event => event.preventDefault();
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  },[changed]);
  useEffect(() => {
    if (issue?.field) document.getElementById(fieldId(issue.section,issue.field))?.focus();
  },[issue]);

  function change(section, key, value) {
    if (pending) return;
    setDrafts(old => ({...old,[section]:{...old[section],[key]:value}}));
    setSaved(false);
    setError("");
    setIssue(current => current?.section === section ? null : current);
  }
  function settle(section, key, value) {
    setDrafts(old => old[section][key] === value ? old : {...old,[section]:{...old[section],[key]:value}});
  }
  function restore(value) {
    setDrafts(allDrafts(value));
    setIssue(null);setError("");setConflict(false);setSaved(false);
  }
  async function reload() {
    setPending(true);
    try {
      const latest = await v2Request("company/profile",{context});
      if (!validProfile(latest,workspaceId)) throw Error("Confira a empresa antes de editar.");
      setProfile(latest);
      restore(latest);
    } catch (failure) {setError(failure.message);}
    finally {setPending(false);}
  }
  async function submit(event) {
    event.preventDefault();
    if (pending || conflict || !changed) return;
    // Check every changed section before writing the first one.
    for (const group of dirty) {
      const found = profileIssue(group.key,normalized(group,drafts[group.key]),night);
      if (found) {
        setIssue({section:group.key,...found});
        setError(found.field ? "" : found.message);
        return;
      }
    }
    setPending(true);setError("");setIssue(null);
    let current = profile;
    try {
      for (const group of dirty) {
        const body = {version:current.version,section:group.key,data:normalized(group,drafts[group.key])};
        const signature = JSON.stringify(body);
        const intent = intents.current.get(group.key);
        const key = intent?.signature === signature ? intent.key : crypto.randomUUID();
        intents.current.set(group.key,{signature,key});
        const next = await v2Request("company/profile",{context,method:"PATCH",body,key});
        if (!validProfile(next,workspaceId) || next.version <= current.version)
          throw Error("Ainda não foi possível confirmar a alteração. Tente novamente.");
        intents.current.delete(group.key);
        current = next;
        setProfile(next);
        setDrafts(old => ({...old,[group.key]:sectionDraft(group,next)}));
      }
      setSaved(true);
      if (current.contact.name !== session.workspace.name) window.dispatchEvent(new Event("sa2-session-changed"));
    } catch (failure) {
      setError(failure.message);
      setConflict(failure.code === "company_profile_conflict");
    } finally {setPending(false);}
  }
  return <form className={css.company} aria-label="Perfil da empresa" aria-busy={pending} noValidate onSubmit={submit}>
    {groups.map(group => <Section key={group.key} variant="panel" title={group.label} className={css.panel}>
      {group.fields ? <div className={css.fields}>{group.fields.map(([key,label,type]) =>
        <TextField key={key} section={group.key} name={key} label={label} type={type} value={drafts[group.key][key]}
          issue={issue?.section === group.key && issue.field === key ? issue : null}
          change={(name,value,leaving) => leaving ? settle(group.key,name,value) : change(group.key,name,value)} />)}</div> :
        <HoursForm night={night} draft={drafts.hours} issue={issue?.section === "hours" ? issue : null}
          start={() => {setDrafts(old => ({...old,hours:suggestedHours()}));setSaved(false);}}
          change={(key,value) => change("hours",key,value)} />}
      {issue?.section === group.key && !group.fields && issue.field !== "timezone" &&
        <p className={css.sectionError} role="alert">{issue.message}</p>}
    </Section>)}
    {(changed || saved || error) && <div className={css.dock}>
      {error && <Alert tone="danger" role="alert" compact>{error}</Alert>}
      {saved && !changed && <Alert tone="success" role="status" compact onDismiss={() => setSaved(false)}>Perfil atualizado.</Alert>}
      {changed && <ActionBar position="static" status={pending ? "saving" : "unsaved"}
        statusLabel={pending ? "Salvando…" : "Alterações não salvas"}>
        {conflict ? <Button variant="secondary" disabled={pending} onClick={reload}>Carregar versão atual</Button> : <>
          <Button variant="ghost" disabled={pending} onClick={() => restore(profile)}>Descartar</Button>
          <Button type="submit" variant="primary" loading={pending}>Salvar alterações</Button>
        </>}
      </ActionBar>}
    </div>}
  </form>;
}

const hoursText = day => day.open ? (isWholeDay(day) ? "24 horas" : day.start + " às " + day.end) +
  (day.pause ? " · intervalo " + day.pauseStart + " às " + day.pauseEnd : "") : "Fechado";
function ProfileSummary({profile}) {
  return <div className={css.company}>{groups.map(group => <Section key={group.key} variant="panel" title={group.label} className={css.panel}>
    {group.fields ? <DetailRows items={group.fields.map(([key,label]) => (
      {label,value:format(key,profile[group.key][key] ?? "") || "Não informado"}))} /> :
      configured(profile) ? <DetailRows items={[
        ...dayKeys.map((key,i) => ({label:weekdays[i],value:hoursText(profile.hours.days[key])})),
        {label:"Fuso horário",value:zoneLabel(profile.hours.timezone) || "Não informado"},
      ]} /> : <p className={css.closed}>Horário ainda não informado.</p>}
  </Section>)}</div>;
}

export function CompanyProfile({session,context}) {
  const read = useV2Read("company/profile",context);
  const editable = session.workspace.role === "manager" && session.capabilities?.settings?.companyProfileWrite === true;
  return <ReadState read={read}>{value => !validProfile(value,session.workspace.id) ?
    <p role="alert">Não foi possível confirmar o perfil desta empresa.</p> :
    editable ? <ProfileForm initial={value} session={session} context={context} /> : <ProfileSummary profile={value} />}</ReadState>;
}
