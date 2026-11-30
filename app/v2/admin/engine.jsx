"use client";
import {useState} from "react";
import {Alert, Button, DataTable} from "@content-ventures/design-system/v3";
import {Cpu} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, dollars, holdText, notMeasured, orNotMeasured, plural, seconds, stageText, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Runs} from "./runs";
import {ZoeClients} from "./zoe-clients";
import {Block, Buttons, MoreMenu, Reading, State, Why} from "./parts";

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
const quiet = <span className={css.quietValue}>{notMeasured}</span>;

/** The Zoe's engine, first page: what is waiting, running, stalled and held, what failed, what it cost, and what needs a person. */
export function Engine({session, route = ""}) {
  const [revision, setRevision] = useState(0), engine = useStaffRead("engine", revision), attention = useStaffRead("attention", revision);
  const [dialog, setDialog] = useState(null), [note, setNote] = useState(null), operate = can(session.staff.role, "operate");
  const close = () => setDialog(null), base = item => "companies/" + item.companyId + "/lines/" + item.lineId;
  return <DetailPage icon={Cpu} title="Zoe">
    <ZoeClients route={route} />
    <div className={css.page}>
      <h2 className={css.sectionTitle}>Motor</h2>
      <Reading read={engine} label="Carregando o motor…">{data => <StatTiles label="Números do motor" columns={5} items={[
        {id:"queued", label:"Na fila", value:data.queued, caption:data.oldestWaitingAt ? "a mais antiga espera há " + whenAgo(data.oldestWaitingAt).replace("há ", "") : "nenhuma esperando"},
        {id:"running", label:"Lendo agora", value:data.running},
        {id:"stalled", label:"Paradas", value:data.stalled, caption:data.stalled ? "perderam o prazo; veja em Atenção" : "nenhuma", warn:data.stalled > 0},
        {id:"held", label:"Retidas", value:data.held, caption:data.held ? "o motivo está em Processamentos" : "nenhuma", warn:data.held > 0},
        {id:"failed", label:"Falhas em 24 h", value:data.failedDay, caption:data.failedDay ? "peça Ler de novo na linha" : "nenhuma", warn:data.failedDay > 0},
        {id:"done", label:"Concluídas em 24 h", value:data.completedDay},
        {id:"duration", label:"Duração mediana", value:data.medianSeconds === null ? quiet : orNotMeasured(data.medianSeconds, seconds)},
        {id:"wait", label:"Espera mediana", value:data.medianWaitSeconds === null ? quiet : orNotMeasured(data.medianWaitSeconds, seconds)},
        {id:"cost", label:"Custo do mês", value:dollars(data.spentMicros)},
      ]} />}</Reading>
      <section className={css.card} aria-label="Atenção">
        <header className={css.cardHead}><h2>Atenção</h2><small>falhou e nenhuma leitura depois dela, da mesma linha, terminou</small></header>
        <Reading read={attention} label="Carregando…">{data => data.items.length === 0 ? <p className={css.emptyLine}>Nada pedindo atenção.</p> :
          <ul className={css.rowsList} aria-label="Atenção">{data.items.map(item => <li key={item.id} className={css.rowItem} data-plain="">
            <span className={css.who}><span className={css.name}><a href={"#contas/" + item.companyId}>{item.company}</a> · {item.line}</span>
              <small><span className={css.problem}>parou {stageText(item.stage)} ({item.progress}%)</span>, {plural(item.attempts, "tentativa", "tentativas")}{item.error ? ": " + item.error : ""}</small>
              {!item.active && <small>O que fazer: peça Ler de novo; se falhar outra vez, pause a leitura diária desta linha.</small>}</span>
            <span className={css.rowEnd}>{item.active ? <State tone="amber" word="Lendo de novo" /> : <span className={css.muted}>falhou {whenAgo(item.finishedAt)}</span>}
              {operate && !item.active && <>
                <Button size="sm" variant="secondary" onClick={() => setDialog({kind:"read", item})}>Ler de novo</Button>
                <MoreMenu label={"Mais ações de " + item.line} sections={[{items:[{label:"Pausar a leitura diária", danger:true, onSelect:() => setDialog({kind:"daily", item})}]}]} /></>}</span></li>)}</ul>}</Reading>
        {note && <p className={css.ok} role="status">{note}</p>}
      </section>
    </div>
    {dialog?.kind === "read" && <ReasonDialog title="Ler de novo" intro={"Pede uma leitura nova de " + dialog.item.line + ", da " + dialog.item.company + ". Nada aqui mexe na fila."} submit="Ler de novo" path={base(dialog.item) + "/reading"} body={{}} close={close}
      done={() => {close();setNote("Leitura pedida para " + dialog.item.line + ".");setRevision(x => x + 1);}} />}
    {dialog?.kind === "daily" && <ReasonDialog title="Pausar a leitura diária" intro={"A leitura diária de " + dialog.item.line + ", da " + dialog.item.company + ", para até alguém retomar."} submit="Pausar" path={base(dialog.item) + "/daily"} body={{enabled:false}} close={close}
      done={() => {close();setNote("Leitura diária de " + dialog.item.line + " pausada.");setRevision(x => x + 1);}} />}
  </DetailPage>;
}

/** The Zoe's engine, second page: what is held and why, and every account's queue, failures and cost. */
export function Processing({route = ""}) {
  const engine = useStaffRead("engine");
  return <DetailPage icon={Cpu} title="Processamentos">
    <div className={css.page}>
      <Runs route={route} base="zoe/processamentos" />
      <Reading read={engine} label="Carregando os processamentos…">{data => <>
        <section className={css.card} aria-label="Retidas por motivo">
          <header className={css.cardHead}><h2>Retidas por motivo</h2><small>{data.held} {data.held === 1 ? "retida" : "retidas"}</small></header>
          {Object.keys(data.holds).length === 0 ? <p className={css.emptyLine}>Nenhuma leitura retida.</p> :
            <ul className={css.rowsList}>{Object.entries(data.holds).map(([code, count]) => <li key={code} className={css.rowItem} data-plain=""><span className={css.who}><span className={css.name}>{holdText(code)}</span></span><span className={css.rowEnd}><b>{count}</b></span></li>)}</ul>}
        </section>
        <Block title="Por empresa"><div className={css.tableScroll}>
          <DataTable label="Motor por empresa" stack={false} rows={data.companies} rowKey={c => c.id} columns={[
            {key:"name", header:"Conta", pinned:true, render:c => <a href={"#contas/" + c.id}>{c.name}</a>},
            {key:"queued", header:"Na fila", numeric:true, render:c => c.queued},
            {key:"running", header:"Lendo", numeric:true, render:c => c.running},
            {key:"stalled", header:"Paradas", numeric:true, render:c => <span className={c.stalled ? css.problem : undefined}>{c.stalled}</span>},
            {key:"held", header:"Retidas", numeric:true, render:c => c.held},
            {key:"oldest", header:"Espera mais antiga", render:c => c.oldestWaitingAt ? whenAgo(c.oldestWaitingAt).replace("há ", "") : "nenhuma"},
            {key:"failed", header:"Falhas 24 h", numeric:true, render:c => <span className={c.failedDay ? css.problem : undefined}>{c.failedDay}</span>},
            {key:"done", header:"Concluídas 24 h", numeric:true, render:c => c.completedDay},
            {key:"cost", header:"Custo do mês", numeric:true, render:c => dollars(c.spentMicros)},
          ]} /></div></Block></>}</Reading>
    </div>
  </DetailPage>;
}
