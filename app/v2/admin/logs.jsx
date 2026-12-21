"use client";
import {useEffect, useMemo, useRef, useState} from "react";
import {Alert, Badge, Button, SearchField, Segmented, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, Check, Copy, RefreshCw, ScanText, SlidersHorizontal, X} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, plural} from "../../../lib/staff-rules.mjs";
import {laneWords, stageWords} from "../../../lib/motor-rules.mjs";
import {callCost, commonOf, emptyCut, factsOf, fromHash, levels, ofReading, readingCuts, runLine, searchLines, sources, toHash, tookText} from "../../../lib/logs-rules.mjs";
import {Panel} from "./central-parts";
import {Chip, stageLook} from "./central-charts";
import {Buttons, Failed, Loading, TextAction, Why} from "./parts";
import {useLogs} from "./logs-data";
import {Minutes} from "./motor-minutes";
import css from "./logs.module.css";

const tones = {erro:"red", aviso:"amber", ok:"green"};
const zone = "America/Sao_Paulo";
const time = at => new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", second:"2-digit", timeZone:zone});
const day = at => new Date(at).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit", timeZone:zone});

/** Asks for a new reading of the same WhatsApp, with the reason it goes to the audit with. */
function ReadAgain({run, close, done}) {
  const action = useStaffAction(), [reason, setReason] = useState("");
  return <ResponsiveDialog open size="sm" title="Ler de novo" description={run.company + " · " + run.line} onClose={close}>
    <form className={css.again} onSubmit={event => {event.preventDefault();action.run("companies/" + run.companyId + "/lines/" + run.lineId + "/reading", "POST", {reason:reason.trim()}, done);}}>
      <Why value={reason} onChange={setReason} />{action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={reason.trim().length < 3} submit="Ler de novo" close={close} /></form>
  </ResponsiveDialog>;
}
function CopyButton({text, label}) {
  const [done, setDone] = useState(false);
  useEffect(() => {if (!done) return;const t = setTimeout(() => setDone(false), 1600);return () => clearTimeout(t);}, [done]);
  return <Button size="sm" variant="ghost" icon={done ? Check : Copy} onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => {})}>{done ? "Copiado" : label}</Button>;
}

/** The chosen line, whole: what happened, its facts, the log of the reading, and the raw record to copy. Never what was read or answered. */
function Detail({line, operate, only, inSheet, close, again}) {
  const reading = line.source === "leituras", more = useStaffRead(reading ? "runs/" + line.raw.id : null), raw = JSON.stringify(line.raw, null, 2);
  return <aside className={css.detail} data-sheet={inSheet ? "" : undefined} aria-label={"Detalhe: " + line.step}>
    <header><div><h2>{!inSheet && line.step}<Badge dot tone={tones[line.level] ?? "gray"}>{levels[line.level]}</Badge></h2><p>{line.company} · {day(line.at)} às {time(line.at)}</p></div>
      {!inSheet && <Button size="sm" variant="ghost" icon={X} aria-label="Fechar detalhe" onClick={close}>Fechar</Button>}</header>
    {line.raw.error && <p className={css.fault}>{line.raw.error}</p>}
    <div className={css.ways}>{reading && operate && ["erro", "aviso"].includes(line.level) && <Button size="sm" variant="primary" onClick={() => again(line.raw)}>Ler de novo</Button>}
      <TextAction onClick={() => only(line.companyId)}>Só este cliente</TextAction><a href={"#contas/" + line.companyId}>Abrir o cliente<ArrowUpRight size={14} aria-hidden="true" /></a></div>
    <dl>{factsOf(line).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {reading && <section><h3>Passo a passo {more.data?.log && <CopyButton text={more.data.log} label="Copiar" />}</h3>{more.error ? <Failed error={more.error} retry={more.retry} /> : more.data ? <pre>{more.data.log}</pre> : <Loading label="Carregando o passo a passo…" />}</section>}
    <section><h3>Registro <CopyButton text={raw} label="Copiar JSON" /></h3><pre>{raw}</pre></section>
  </aside>;
}

const readingLook = {hue:"gray", icon:ScanText};
function Line({line, selected, older, onOpen}) {
  const look = line.source === "leituras" ? readingLook : stageLook[line.raw.stage] ?? readingLook;
  return <li data-day={older ? day(line.at) : undefined}><button type="button" className={css.line} data-level={line.level} data-line={line.id} aria-current={selected ? "true" : undefined} onClick={onOpen}
    aria-label={[levels[line.level], line.step, line.company, time(line.at), line.text].join(", ")}>
    <time dateTime={line.at}>{time(line.at)}</time><span className={css.step}><Chip icon={look.icon} hue={look.hue} size="sm" />{line.step}</span><span className={css.company}>{line.company}</span>
    <span className={css.text}>{line.text}</span><span className={css.num}>{tookText(line.took)}</span><span className={css.num}>{callCost(line.cost)}</span></button></li>;
}

/**
 * "Logs": everything the Zoe's engine did, newest first, as a database's log explorer shows it: the last hour by minute (a bar leads to its minute), the cuts in one row,
 * dense lines that go on their own, and the chosen one open beside them. The address keeps the cut, so a link opens the same lines.
 */
export function Logs({route, session, motor}) {
  const params = useMemo(() => new URLSearchParams(String(route).split("?")[1] ?? ""), [route]);
  const [f, setF] = useState(() => fromHash(params)), [on, setOn] = useState(true), [wide, setWide] = useState(true), [again, setAgain] = useState(null), [note, setNote] = useState(null), list = useRef(null), search = useRef(null);
  useEffect(() => setF(fromHash(params)), [params]);
  useEffect(() => {const to = "#" + toHash(f);if (to !== window.location.hash) window.history.replaceState(null, "", to);}, [f]);
  useEffect(() => {const media = window.matchMedia("(min-width: 1180px)"), change = () => setWide(media.matches);change();media.addEventListener("change", change);return () => media.removeEventListener("change", change);}, []);
  useEffect(() => {if (!note) return;const t = setTimeout(() => setNote(null), 6000);return () => clearTimeout(t);}, [note]);
  const set = patch => setF(old => ({...old, ...patch, ...("abrir" in patch ? {} : {abrir:""})})), live = on && !f.ate && !f.abrir;
  const log = useLogs(f, live), companies = useStaffRead("companies"), lines = useMemo(() => searchLines(log.lines, f.busca), [log.lines, f.busca]);
  // A link to a reading older than the loaded lines still opens it, by its id.
  const found = f.abrir ? log.lines.find(l => l.raw.id === f.abrir) : null, alone = useStaffRead(f.abrir && !found && !log.loading ? "runs/" + f.abrir : null);
  useEffect(() => {if (f.abrir && alone.error) set({abrir:""});}, [alone.error]);
  const open = found ?? (f.abrir && alone.data?.run?.id === f.abrir ? runLine(alone.data.run) : null), names = useMemo(() => {
    const all = new Map([...(companies.data?.items ?? []).map(c => [c.id, c.name]), ...log.lines.map(l => [l.companyId, l.company])]);
    return [...all].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).map(([value, label]) => ({value, label}));
  }, [companies.data, log.lines]);
  const [filters, setFilters] = useState(null), filtering = filters ?? Boolean(f.stage || f.provider || f.lane || f.companyId || ofReading(f.nivel));
  const cutting = f.stage || f.provider || f.lane || f.companyId || f.nivel || f.busca || f.ate || f.fonte !== "tudo", common = f.nivel === "problema" ? commonOf(log.lines) : [], calls = f.fonte !== "leituras";
  // The arrows walk the open line up and down and Esc closes it; "/" goes to the search on its own (SearchField).
  useEffect(() => {
    const press = event => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target?.tagName) || event.target?.isContentEditable;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('[role="menu"], [role="listbox"], dialog[open]')) return;
      if (!open || typing) return;
      if (event.key === "Escape") {event.preventDefault();set({abrir:""});return;}
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0, i = lines.findIndex(l => l.id === open.id), next = step ? lines[i + step] : null;
      if (!next) return;
      event.preventDefault();set({abrir:next.raw.id});
      const row = list.current?.querySelector('[data-line="' + next.id + '"]');row?.focus({preventScroll:true});row?.scrollIntoView({block:"nearest"});
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [open, lines]);
  const detail = open && <Detail key={open.id} line={open} operate={can(session.staff.role, "operate")} inSheet={!wide} only={id => set({companyId:id})} close={() => set({abrir:""})} again={setAgain} />;
  let shownDay = day(new Date());
  return <div className={css.logs} data-fill="">
    <Panel label="Última hora, por minuto">
      {motor.data ? <Minutes series={motor.data.series} height={96} chosen={f.ate} onChoose={at => set({ate:at, fonte:f.fonte === "leituras" ? "tudo" : f.fonte})} /> : <div className={css.hourWait} />}
      {f.ate && <p className={css.moment}>Até {time(f.ate)} de {day(f.ate)} <TextAction onClick={() => set({ate:""})}>Voltar para agora</TextAction></p>}</Panel>
    <div className={css.bar}>
      <Segmented label="De onde" value={f.fonte} onChange={value => set({fonte:value, ...(value === "leituras" ? {stage:"", provider:"", lane:""} : ofReading(f.nivel) ? {nivel:""} : {})})} options={sources} />
      <Button variant="secondary" aria-pressed={f.nivel === "problema"} className={css.faults} onClick={() => set({nivel:f.nivel === "problema" ? "" : "problema"})}><i aria-hidden="true" />Só problemas</Button>
      <div className={css.search}><SearchField ref={search} hotkey="/" shortcut="/" label="Buscar nas linhas carregadas" placeholder="Buscar" value={f.busca} maxLength={80} onValueChange={value => set({busca:value})} /></div>
      <Button variant="ghost" icon={SlidersHorizontal} aria-expanded={filtering} onClick={() => setFilters(!filtering)}>Filtros</Button>
      <Button variant="ghost" aria-pressed={on} className={css.live} data-on={live ? "" : undefined} onClick={() => setOn(x => !x)}><i aria-hidden="true" />{live ? "Ao vivo" : on ? "Em espera" : "Pausado"}</Button>
      <Button variant="ghost" icon={RefreshCw} onClick={log.refresh}>Atualizar</Button>
    </div>
    {filtering && <div className={css.cuts}>
      <Select label="Cliente" value={f.companyId} options={[{value:"", label:"Todos os clientes"}, ...names]} onChange={value => set({companyId:value})} />
      {f.fonte === "leituras" && <Select label="Situação" value={f.nivel} options={readingCuts} onChange={value => set({nivel:value})} />}
      {calls && <><Select label="Etapa" value={f.stage} options={[{value:"", label:"Todas as etapas"}, ...(log.stages.length ? log.stages : Object.keys(stageWords)).map(s => ({value:s, label:stageWords[s] ?? s}))]} onChange={value => set({stage:value})} />
        <Select label="Fornecedor" value={f.provider} options={[{value:"", label:"Todos os fornecedores"}, ...[...new Set([...log.providers, f.provider].filter(Boolean))].map(p => ({value:p, label:p}))]} onChange={value => set({provider:value})} />
        <Select label="Via" value={f.lane} options={[{value:"", label:"Todas as vias"}, ...Object.entries(laneWords).map(([value, label]) => ({value, label}))]} onChange={value => set({lane:value})} /></>}
      {cutting && <TextAction onClick={() => setF({...emptyCut, abrir:""})}>Limpar</TextAction>}
    </div>}
    {common.length > 1 && <ul className={css.common} aria-label="Problemas mais comuns nas linhas carregadas">{common.map(c => <li key={c.text}><button type="button" aria-pressed={f.busca === c.text.slice(0, 80)} onClick={() => set({busca:f.busca === c.text.slice(0, 80) ? "" : c.text.slice(0, 80)})}><b>{c.n}</b>{c.text}</button></li>)}</ul>}
    <div className={css.duo} data-grow="" data-open={detail && wide ? "" : undefined}>
      <div className={css.table}>
        <div className={css.head} aria-hidden="true"><span>Hora</span><span>Etapa</span><span>Cliente</span><span>Mensagem</span><span>Tempo</span><span>US$</span></div>
        {log.error && !log.lines.length ? <Failed error={log.error} retry={log.refresh} /> : log.loading ? <Loading label="Lendo os logs…" /> : !lines.length ? <p className={css.none}>{f.nivel === "problema" && !f.busca ? "Nenhum problema neste recorte." : "Nenhuma linha neste recorte."}</p> :
          <ol ref={list} className={css.lines} aria-label="Logs do motor da Zoe">{lines.map(line => {const older = day(line.at) !== shownDay;shownDay = day(line.at);return <Line key={line.id} line={line} older={older} selected={open?.id === line.id} onOpen={() => set({abrir:open?.id === line.id ? "" : line.raw.id})} />;})}</ol>}
        <div className={css.older}>{log.more && !log.loading && <Button variant="secondary" size="sm" loading={log.busy} onClick={log.older}>Carregar mais antigas</Button>}
          <span className={css.count} role="status">{log.loading ? "Carregando…" : log.more && log.total && !f.busca ? lines.length + " de " + log.total.toLocaleString("pt-BR") + " linhas" : plural(lines.length, "linha", "linhas") + (log.more ? " carregadas" : "")}</span></div>
      </div>
      {wide && detail}
    </div>
    {!wide && detail && <ResponsiveDialog open size="lg" title={open.step} onClose={() => set({abrir:""})}>{detail}</ResponsiveDialog>}
    {again && <ReadAgain run={again} close={() => setAgain(null)} done={() => {setAgain(null);setNote("Leitura pedida para " + again.line + ".");log.refresh();}} />}
    {note && <p className={css.note} role="status"><Check size={15} aria-hidden="true" />{note}</p>}
  </div>;
}
