"use client";
import {useState} from "react";
import {Alert, DataTable} from "@content-ventures/design-system/v3";
import {CentralPage} from "./central-page";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {useMedia} from "../../../lib/onboarding-view";
import {can, dollars, holdText, seconds, stageText, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {ZoeClients} from "./zoe-clients";
import {MotorTabs} from "./central-menu";
import own from "./engine.module.css";
import {Panel} from "./central-parts";
import {Buttons, Failed, Loading, MoreMenu, Reading, TextAction, Why} from "./parts";

function ReasonDialog({title, intro, submit, path, body, close, done}) {
  const action = useStaffAction(), [reason, setReason] = useState("");
  return <ResponsiveDialog open size="sm" title={title} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run(path, "POST", {...body, reason:reason.trim()}, done);}}>
      <p>{intro}</p>
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={reason.trim().length < 3} submit={submit} close={close} />
    </form>
  </ResponsiveDialog>;
}

/** "Empresas": the Zoe of every company, its switch, its readings and its pace. */
export function Engine({route = ""}) {
  return <CentralPage title="Motor da Zoe" tabs={<MotorTabs current="empresas" />}><ZoeClients route={route} /></CentralPage>;
}
/** The readings that failed and that no later one made up for, each with the way to read again or to stop its daily reading. Nothing to show, nothing shown. */
export function Attention({session}) {
  const [revision, setRevision] = useState(0), read = useStaffRead("attention", revision), [dialog, setDialog] = useState(null), [note, setNote] = useState(null), operate = can(session.staff.role, "operate");
  const close = () => setDialog(null), base = item => "companies/" + item.companyId + "/lines/" + item.lineId, done = text => () => {close();setNote(text);setRevision(x => x + 1);};
  if (read.error && !read.data) return <Failed error={read.error} retry={read.retry} />;
  if (!read.data?.items.length && !note) return null;
  return <section className={own.attention} aria-label="Leituras que pararam">
    {note && <p className={own.said} role="status">{note}</p>}
    <ul>{(read.data?.items ?? []).map(item => <li key={item.id} title={item.error ?? undefined}>
      <p><a href={"#contas/" + item.companyId}>{item.company}</a><span>{item.active ? "Lendo de novo agora" : "Parou " + stageText(item.stage) + " " + whenAgo(item.finishedAt)}</span></p>
      <span className={own.progress} role="img" aria-label={"Parou em " + item.progress + "%"}><i style={{width:Math.max(2, item.progress) + "%"}} /></span><b aria-hidden="true">{item.progress}%</b>
      {operate && !item.active && <div><TextAction onClick={() => setDialog({kind:"read", item})}>Ler de novo</TextAction>
        <MoreMenu label={"Mais ações de " + item.line} sections={[{items:[{label:"Pausar a leitura diária", danger:true, onSelect:() => setDialog({kind:"daily", item})}]}]} /></div>}</li>)}</ul>
    {dialog?.kind === "read" && <ReasonDialog title="Ler de novo" intro={"Pede uma leitura nova de " + dialog.item.line + ", da " + dialog.item.company + ". Nada aqui mexe na fila."} submit="Ler de novo" path={base(dialog.item) + "/reading"} body={{}} close={close}
      done={done("Leitura pedida para " + dialog.item.line + ".")} />}
    {dialog?.kind === "daily" && <ReasonDialog title="Pausar a leitura diária" intro={"A leitura diária de " + dialog.item.line + ", da " + dialog.item.company + ", para até alguém retomar."} submit="Pausar" path={base(dialog.item) + "/daily"} body={{enabled:false}} close={close}
      done={done("Leitura diária de " + dialog.item.line + " pausada.")} />}
  </section>;
}
/** Why the readings on hold do not go: one line per reason. */
export function Holds() {
  const read = useStaffRead("engine"), held = Object.entries(read.data?.holds ?? {});
  return held.length ? <p className={own.holds}>Retidas: {held.map(([code, n]) => n + " " + holdText(code)).join(" · ")}</p> : null;
}
const totals = d => [dollars(d.spentMicros) + " no mês", d.medianSeconds !== null && "leitura mediana de " + seconds(d.medianSeconds), d.medianWaitSeconds !== null && "espera mediana de " + seconds(d.medianWaitSeconds)].filter(Boolean).join(" · ");
/** The queue, the failures and the cost of every company, with the month and the usual times of all of them. */
export function CompanyQueue() {
  const engine = useStaffRead("engine"), tight = useMedia("(min-width: 721px) and (max-width: 1240px)");
  return <Panel title="Por empresa" meta={engine.data && <span className={own.totals}>{totals(engine.data)}</span>}><Reading read={engine} label="Carregando os clientes…">{data => <div className={css.tableScroll}>
    <DataTable variant="plain" label="Motor por cliente" rows={data.companies} rowKey={c => c.id} columns={[
      {key:"name", header:"Cliente", pinned:true, render:c => <a href={"#contas/" + c.id}>{c.name}</a>},
      {key:"queued", header:"Na fila", numeric:true, render:c => c.queued},
      {key:"running", header:"Lendo", numeric:true, render:c => c.running},
      {key:"stalled", header:"Paradas", numeric:true, render:c => <span className={c.stalled ? css.problem : undefined}>{c.stalled}</span>},
      {key:"held", header:"Retidas", numeric:true, render:c => c.held},
      ...(tight ? [] : [{key:"oldest", header:"Espera mais antiga", render:c => c.oldestWaitingAt ? whenAgo(c.oldestWaitingAt).replace("há ", "") : "nenhuma"}]),
      {key:"failed", header:"Falhas 24 h", numeric:true, render:c => <span className={c.failedDay ? css.problem : undefined}>{c.failedDay}</span>},
      {key:"done", header:"Lidas 24 h", numeric:true, render:c => c.completedDay},
      {key:"cost", header:"Custo do mês", numeric:true, render:c => dollars(c.spentMicros)},
    ]} /></div>}</Reading></Panel>;
}
/** The old address of the readings; the menu leads it to the logs (lib/central-menu.mjs). */
export const Processing = () => <Loading label="Abrindo os logs…" />;
