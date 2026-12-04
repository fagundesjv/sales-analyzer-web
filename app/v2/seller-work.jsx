"use client";
import {useEffect, useState} from "react";
import {Button, ButtonLink} from "@content-ventures/design-system/v3";
import {ArrowRight, CalendarClock, CalendarDays, Check, Pause, Play, Plus, Square} from "lucide-react";
import {IconAction} from "../../src/ui/os/icon-action";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {DetailPage} from "../../src/ui/os/detail";
import {Pills} from "../../src/ui/os/pills";
import {EmptyState, FirstAccess} from "../../src/ui/os/empty-state";
import {inboxHref,localDate} from "../../lib/inbox";
import {showRound} from "../../lib/usage-pulse";
import {contactName,personName} from "../../lib/contact-name.mjs";
import {useV2Action,useV2Page,useV2Read} from "../../lib/v2-client";
import {CursorNav,ReadState,useListSurface} from "./read-state";
import css from "../customer-inbox.module.css";
import f from "../focus.module.css";
import a from "../returns-agenda.module.css";

function TimeActive({round}) {
  const [extra,setExtra] = useState(0);
  useEffect(() => {
    setExtra(0);
    if (round.status !== "running") return;
    const begin = Date.now();
    const timer = setInterval(() => setExtra(Date.now() - begin),1000);
    return () => clearInterval(timer);
  }, [round]);
  const seconds = Math.floor((round.activeMs + extra) / 1000);
  return <b className={f.timer} role="timer" aria-label="Tempo em foco">
    {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}
  </b>;
}

/** Says to the signal of use which round is on this screen while the bar is: it leaves with the bar, and the signal goes back to carrying none. */
function ShowsRound({id}) {
  useEffect(() => {showRound(id);return () => showRound(null);}, [id]);
  return null;
}

const routineMinutes = [0, 10, 20, 30, 40, 50];
/** The Focus routine (backend migration 102, V1 lib/focus/routine.ts): within the ten minutes after the chosen minute of each hour. */
export function inFocusWindow(routine, now = new Date()) {
  if (!routine?.enabled) return false;
  const minute = now.getMinutes();
  return minute >= routine.minute && minute < routine.minute + 10;
}
function RoutineDialog({context, routine, close, saved}) {
  const action = useV2Action(context);
  const [enabled, setEnabled] = useState(routine.enabled), [minute, setMinute] = useState(routine.minute);
  return <ResponsiveDialog open size="sm" title="Lembrete do Foco" onClose={close}
    footer={<Button variant="primary" loading={action.pending} onClick={() => action.run("focus/routine", "PUT", {enabled, minute}, saved)}>Salvar</Button>}>
    <div className="flow"><p>Uma vez por hora, a Zoe lembra você de fazer 10 minutos de Foco. Ela nunca começa sozinha.</p>
      <label className="check-row"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />Lembrar de hora em hora</label>
      <label>No minuto<select value={minute} disabled={!enabled} onChange={e => setMinute(Number(e.target.value))}>
        {routineMinutes.map(m => <option key={m} value={m}>{"às hh:" + String(m).padStart(2, "0")}</option>)}</select></label>
      {action.error && <p role="alert">{action.error}</p>}</div>
  </ResponsiveDialog>;
}

/** Ajustes › Configuração da Zoe: each person's Focus reminder (the card itself carries no settings, owner 30/11). */
export function FocusRoutineSettings({context}) {
  const [revision, setRevision] = useState(0);
  const read = useV2Read("focus/routine", context, revision), action = useV2Action(context);
  if (!read.data) return null;
  const {enabled, minute} = read.data;
  const save = change => action.run("focus/routine", "PUT", change, () => setRevision(n => n + 1));
  return <div className="flow"><label className="check-row"><input type="checkbox" checked={enabled} disabled={action.pending} onChange={e => save({enabled:e.target.checked})} />
    Me lembrar de fazer 10 minutos de Foco a cada hora</label>
    <label>No minuto<select value={minute} disabled={!enabled || action.pending} onChange={e => save({minute:Number(e.target.value)})}>
      {routineMinutes.map(m => <option key={m} value={m}>{"às hh:" + String(m).padStart(2, "0")}</option>)}</select></label>
    {action.error && <p role="alert">{action.error}</p>}</div>;
}

export function FocusBar({read, action, candidate, currentId, onOpen, context}) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [, tick] = useState(0);
  const routine = useV2Read(context ? "focus/routine" : null, context);
  useEffect(() => {const timer = setInterval(() => tick(n => n + 1), 30000);return () => clearInterval(timer);}, []);
  const reminder = inFocusWindow(routine.data);
  return <div className={css.queueFocusSlot}><ReadState read={read}>{({round}) => {
    const active = round && round.status !== "finished";
    const change = (command, conversationId) => action.run("focus/" + round.id,"PATCH",{
      action:command,version:round.version,...(conversationId ? {conversationId} : {}),
    }, result => {
      if (command === "finish") {setConfirmEnd(false);setReceipt(result);}
      read.retry();
    });
    // Every state lives inside the card, at one height (owner, 30/11): the line under the title says what is going on.
    const failure = action.error && <span className={css.focusError} role="alert">{action.error}</span>;
    const include = active && currentId && currentId !== round.conversationId && round.status === "running";
    const back = active && !currentId && round.conversationId;
    const idleLine = failure || (!candidate ? "Abra uma conversa para começar" : receipt ? "Última rodada: " + (receipt.openedCount ? receipt.openedCount === 1 ? "1 conversa atendida" : receipt.openedCount + " conversas atendidas" : "nenhuma conversa aberta") :
      reminder ? "10 minutos para quem espera" : "Atenda um cliente por vez");
    return <><ShowsRound id={active ? round.id : null} />{active ? <section className={f.inlineBar + " " + css.activeFocus} data-paused={round.status === "paused" || undefined} aria-label="Rodada de foco">
      <div className={f.roundTitle}><span className={css.zoeMark}><img src="/assets/idle_thumbnail.png" width="34" height="34" alt="" /></span>
        <span><strong>Foco da Zoe</strong><small>{failure || (round.status === "paused" ? "Pausada" : "Em andamento")}</small></span>
      </div><TimeActive round={round} /><div className={f.roundTools}>
        {include && <IconAction aria-label="Incluir esta conversa na rodada" title="Incluir esta conversa na rodada" disabled={action.pending} onClick={() => change("open",currentId)}><Plus size={15} /></IconAction>}
        {back && <IconAction aria-label="Voltar à conversa em foco" title="Voltar à conversa em foco" onClick={() => onOpen(round.conversationId)}><ArrowRight size={15} /></IconAction>}
        <IconAction aria-label={round.status === "paused" ? "Retomar rodada" : "Pausar rodada"} title={round.status === "paused" ? "Retomar" : "Pausar"} disabled={action.pending}
          onClick={() => change(round.status === "paused" ? "resume" : "pause")}>{round.status === "paused" ? <Play size={15} /> : <Pause size={15} />}</IconAction>
        <IconAction aria-label="Encerrar rodada" title="Encerrar" disabled={action.pending} onClick={() => setConfirmEnd(true)}><Square size={14} /></IconAction>
      </div></section> : <button type="button" disabled={!candidate || action.pending} className={css.startFocus} data-reminder={reminder && candidate || undefined} onClick={() => {
        action.run("focus","POST",{conversationId:candidate}, value => {setReceipt(null); read.retry(); onOpen(value.conversationId);});
      }} aria-label="Iniciar Foco da Zoe">
        <span className={css.zoeMark}><img src="/assets/idle_thumbnail.png" width="34" height="34" alt="" /></span>
        <span className={css.startCopy}><strong>{reminder && candidate ? "Hora do Foco" : "Foco da Zoe"}</strong><small>{idleLine}</small></span>
        <span className={css.startPlay}><Play size={13} fill="currentColor" /> {action.pending ? "Abrindo…" : "Começar"}</span>
      </button>}
      <ResponsiveDialog open={confirmEnd && !!active} size="sm" title="Encerrar a rodada?" onClose={() => setConfirmEnd(false)}
        footer={<><Button variant="ghost" onClick={() => setConfirmEnd(false)}>Continuar rodada</Button><Button variant="primary" loading={action.pending} onClick={() => change("finish")}>Encerrar agora</Button></>}>
        <p>O tempo em foco e as conversas que você abriu ficam registrados nesta rodada.</p>
      </ResponsiveDialog></>;
  }}</ReadState></div>;
}

export function ScheduleReturn({item,context,close}) {
  const [title,setTitle] = useState("");
  const [dueDate,setDate] = useState(localDate());
  const action = useV2Action(context);
  return <ResponsiveDialog open title="Agendar retorno" description={contactName(item)} size="sm" onClose={() => {if (!action.pending) close();}}>
    <form className="op-form" onSubmit={e => {e.preventDefault();if (title.trim() && dueDate)
      action.run("returns","POST",{title:title.trim(),dueDate,conversationId:item.id},() => close(true));}}>
      <label className="op-field">Próxima ação<input maxLength={240} required value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label className="op-field">Data do retorno<input type="date" required value={dueDate} onChange={e => setDate(e.target.value)} /></label>
      {action.error && <p role="alert">{action.error}</p>}
      <Button type="submit" disabled={!title.trim() || !dueDate || action.pending}>Agendar</Button>
    </form></ResponsiveDialog>;
}

function ReturnRow({task,context,refresh}) {
  const [edit,setEdit] = useState(false);
  const [date,setDate] = useState(task.dueDate);
  const action = useV2Action(context);
  const open = task.status === "open";
  const update = delta => action.run("returns/" + task.id,"PATCH",{version:task.version,...delta},() => {setEdit(false);refresh();});
  return <li className={a.row}><div className={a.detail}>
    <small className={a.date} data-late={open && task.dueDate < localDate()}>{task.dueDate.split("-").reverse().join("/")}</small>
    <a href={inboxHref(task.conversationId)}>{task.title}</a><small>{personName(task.conversationTitle)}{task.replyUnavailable === "previous_number" ? " · Número anterior, sem resposta" : task.replyUnavailable === "line_archived" ? " · Linha arquivada, sem resposta" : ""}</small></div>
    <div className={a.actions}>{open && <Button variant="ghost" size="sm" icon={CalendarClock}
      onClick={() => {setDate(task.dueDate);setEdit(true);}}>Reagendar</Button>}
      <Button size="sm" icon={Check} disabled={action.pending} onClick={() => update({status:open ? "completed" : "open"})}>
        {open ? "Concluir" : "Reabrir"}</Button>
    </div>{action.error && <p role="alert">{action.error} <button type="button" onClick={refresh}>Reler retorno</button></p>}
    <ResponsiveDialog open={edit} title="Reagendar retorno" size="sm" onClose={() => setEdit(false)}>
      <form className="op-form" onSubmit={e => {e.preventDefault();update({dueDate:date});}}>
        <label className="op-field">Nova data<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        {action.error && <p role="alert">{action.error}</p>}
        <Button type="submit" disabled={!date || action.pending}>Salvar data</Button></form></ResponsiveDialog>
  </li>;
}
export function ConnectedReturns({context}) {
  const [view,setView] = useState("open");
  const page = useV2Page("returns?status=" + (view === "done" ? "completed" : "open") + (view === "today" ? "&throughDate=" + localDate() : ""),context);
  const openIsEmpty = view === "open" && !page.previous && page.data?.items.length === 0;
  const completed = useV2Read(openIsEmpty ? "returns?status=completed&limit=1" : null, context);
  const checking = openIsEmpty && !completed.data;
  const firstAccess = openIsEmpty && completed.data?.items.length === 0;
  const browse = useListSurface(page,checking,firstAccess);
  if (!browse && !firstAccess) return <ReadState read={checking ? completed : page} />;
  if (firstAccess) return <FirstAccess icon={CalendarDays} preview="returns"
    title="Agenda livre" description="Agende seu próximo contato em uma conversa. Os retornos combinados com os clientes aparecem aqui."
    action={<ButtonLink variant="primary" href="#entrada">Abrir conversas</ButtonLink>} />;
  return <DetailPage title="Retornos" icon={CalendarClock}>
    <div className={a.agenda}><div className={a.toolbar}><Pills label="Agenda de retornos" value={view} onChange={setView}
      items={[{value:"open",label:"Em aberto"},{value:"today",label:"Até hoje"},{value:"done",label:"Concluídos"}]} /></div>
      <ReadState retain read={checking ? completed : page}>{({items}) => items.length ? <ul className={a.list} aria-label="Retornos agendados">
        {items.map(task => <ReturnRow key={task.id} task={task} context={context} refresh={page.retry} />)}</ul> :
        <EmptyState icon={CalendarDays} title={page.previous ? "Esta página está vazia" :
          view === "done" ? "Nenhum retorno concluído" : view === "today" ? "Tudo em dia por hoje" : "Nenhum retorno em aberto"}
          description={page.previous ? "Volte para os retornos da página anterior." :
            view === "done" ? "Os retornos concluídos aparecerão aqui." :
            view === "today" ? "Não há retornos pendentes até hoje. Confira os próximos da agenda." :
            "Agende o próximo contato diretamente em uma conversa."}
          action={page.previous ? <Button variant="secondary" size="sm" onClick={page.previous}>Página anterior</Button> :
            view === "today" ? <Button variant="secondary" size="sm" onClick={() => setView("open")}>Ver todos em aberto</Button> :
            <Button variant="secondary" size="sm" onClick={() => setView(view === "done" ? "open" : "done")}>
              {view === "done" ? "Ver em aberto" : "Ver concluídos"}</Button>} />}</ReadState>
      <CursorNav page={page} label="Páginas de retornos" /></div>
  </DetailPage>;
}
