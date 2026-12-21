"use client";
import {useState} from "react";
import {DataTable, Segmented} from "@content-ventures/design-system/v3";
import {Activity, ArrowUpRight, CircleX, Coins, Layers, LifeBuoy, Sparkles, Timer} from "lucide-react";
import {useStaffRead} from "../../../lib/staff-client";
import {plural, routeOf, whenAgo} from "../../../lib/staff-rules.mjs";
import {byStage, gaugesOf, healthOf, ms, smallDollars, spans, stageWords, verdictOf} from "../../../lib/motor-rules.mjs";
import {emptyCut, toHash} from "../../../lib/logs-rules.mjs";
import {Failed, Loading} from "./parts";
import {useEveryMinute} from "./desk";
import {CentralPage} from "./central-page";
import {Panel, page} from "./central-parts";
import {Chip, RankBars, Segments, Tile, stageLook, tiles} from "./central-charts";
import {Attention, CompanyQueue, Holds} from "./engine";
import {Logs} from "./logs";
import {useSession} from "./staff-session";
import {MotorTabs} from "./central-menu";
import {Minutes} from "./motor-minutes";
import {OverviewPanels} from "./overview-panels";
import css from "./motor.module.css";

const logs = cut => "#" + toHash({...emptyCut, ...cut});
/** Where each limit is looked into when it is past. */
const where = {erros:logs({fonte:"chamadas", nivel:"problema"}), reserva:logs({fonte:"chamadas", lane:"reserve"}), tempo:logs({fonte:"chamadas"}), fila:logs({fonte:"leituras"}), atividade:logs({fonte:"leituras"})};
const said = {green:"A Zoe está bem.", amber:"A Zoe pede atenção.", red:"A Zoe está com problema."};
const toneOf = {ok:"green", warn:"amber", bad:"red"}, limitIcons = {erros:CircleX, reserva:LifeBuoy, tempo:Timer, fila:Layers, atividade:Activity};

/** The five limits of the engine, each drawn up to where it may go. One that is past leads to the lines that explain it. */
function Limits({data}) {
  const gauges = gaugesOf(data);
  return <section className={css.limits} aria-label="Limites">{healthOf(data).map(h => {const Icon = limitIcons[h.id], past = h.state !== "ok";
    return <article key={h.id} data-tone={toneOf[h.state]} title={h.limit}><h3><Icon size={15} aria-hidden="true" />{h.label}</h3><strong>{h.value}</strong>
      <span className={css.gauge} aria-hidden="true"><i style={{width:gauges[h.id].fill + "%"}} />{gauges[h.id].mark < 100 && <u style={{left:gauges[h.id].mark + "%"}} />}</span>
      {past ? <a href={where[h.id]}>Ver nos logs<ArrowUpRight size={13} aria-hidden="true" /></a> : <small>{h.limit}</small>}</article>;})}</section>;
}
/** Every stage in its colour, the busiest first: how much it worked, what failed, how long it takes, what it costs and who does it. */
function Stages({stages}) {
  const most = Math.max(1, ...stages.map(s => s.calls)), top = (s, key) => {const all = s.routes.flatMap(r => r[key] === null ? [] : [r[key]]);return all.length ? ms(Math.max(...all)) : "—";};
  return <DataTable variant="plain" label="Chamadas por etapa" rows={stages} rowKey={s => s.stage} empty="Nenhuma chamada de IA nesta janela." columns={[
    {key:"stage", header:"Etapa", pinned:true, render:s => <a className={css.stage} href={logs({fonte:"chamadas", stage:s.stage})}><Chip icon={stageLook[s.stage]?.icon ?? Sparkles} hue={stageLook[s.stage]?.hue} size="sm" />{stageWords[s.stage] ?? s.stage}</a>},
    {key:"calls", header:"Chamadas", width:"26%", render:s => <span className={css.amount} data-hue={stageLook[s.stage]?.hue}><b>{s.calls.toLocaleString("pt-BR")}</b><span aria-hidden="true"><i style={{width:100 * (s.calls - s.failed) / most + "%"}} />{s.failed > 0 && <i data-part="failed" style={{width:Math.max(1.5, 100 * s.failed / most) + "%"}} />}</span></span>},
    {key:"failed", header:"Falhas", numeric:true, render:s => s.failed ? <a className={css.bad} href={logs({fonte:"chamadas", stage:s.stage, nivel:"problema"})}>{s.failed}</a> : <span className={css.zero}>0</span>},
    {key:"p95", header:"95% em até", numeric:true, render:s => top(s, "p95")},
    {key:"model", header:"Modelo", render:s => <span className={css.model}>{s.routes[0].model}{s.reserve > 0 && <small>{s.reserve} na reserva</small>}</span>},
  ]} />;
}
/** What the window cost, cut by stage. */
function Cost({stages, total}) {
  const spent = stages.map(s => ({id:s.stage, label:stageWords[s.stage] ?? s.stage, n:Number(s.costMicros), text:smallDollars(s.costMicros), hue:stageLook[s.stage]?.hue ?? "gray"})).filter(s => s.n > 0).sort((a, b) => b.n - a.n);
  return <Tile icon={Coins} hue="green" label="Custo" value={smallDollars(total)}>{spent.length > 0 && <div className={css.cost}><Segments label="Custo por etapa" legend={false} parts={spent} />
    <RankBars label="Custo de cada etapa" rows={spent.slice(0, 5).map(s => ({id:s.id, name:s.label, value:s.n, text:s.text, icon:stageLook[s.id]?.icon ?? Sparkles, hue:s.hue, href:logs({fonte:"chamadas", stage:s.id})}))} /></div>}</Tile>;
}
function Now({read, span, setSpan, session}) {
  const data = read.data;
  if (read.error && !data) return <Failed error={read.error} retry={read.retry} />;
  if (!data) return <Loading label="Lendo o motor…" />;
  const t = data.totals, q = data.queue, verdict = verdictOf(healthOf(data)), stages = byStage(data.byRoute), reading = cut => logs({fonte:"leituras", ...cut});
  return <CentralPage title={said[verdict.tone]} status={<i className={css.state} data-tone={verdict.tone} aria-hidden="true" />} actions={<Segmented label="Janela" value={span} onChange={setSpan} options={spans} />} tabs={<MotorTabs current="agora" />}><div className={page} data-fill="">
    <Limits data={data} />
    <section className={tiles} data-columns={t.calls ? 2 : 1} aria-label="Chamadas de IA na janela">
      <Tile wide icon={Sparkles} hue="teal" label="Chamadas de IA" value={t.calls.toLocaleString("pt-BR")} unit={t.failed ? <a className={css.bad} href={logs({fonte:"chamadas", nivel:"problema"})}>{plural(t.failed, "falha", "falhas")}</a> : t.calls ? undefined : "nenhuma nesta janela"}>
        <Minutes series={data.series} height={t.calls ? 170 : 40} onChoose={at => {if (at) window.location.hash = logs({fonte:"chamadas", ate:at});}} /></Tile>
      {t.calls > 0 && <Cost stages={stages} total={t.costMicros} />}
    </section>
    <div className={css.duo} data-grow="" data-one={stages.length ? undefined : ""}>
      {stages.length > 0 && <Panel title="Por etapa"><Stages stages={stages} /></Panel>}
      <Panel title="Leituras" meta={q.oldestWaitingAt && <span className={css.wait}>a mais antiga espera {whenAgo(q.oldestWaitingAt).replace("há ", "")}</span>}>
        <Segments label="Fila de leituras" parts={[{id:"lendo", label:"lendo", n:q.running, hue:"teal", href:reading({nivel:"rodando"})}, {id:"fila", label:"na fila", n:q.queued, hue:"blue", href:reading({})}, {id:"retida", label:q.held === 1 ? "retida" : "retidas", n:q.held, hue:"amber", href:reading({})},
          {id:"travada", label:q.stalled === 1 ? "travada" : "travadas", n:q.stalled, hue:"red", href:reading({nivel:"problema"})}]} />
        <Attention session={session} /><Holds /></Panel>
    </div>
  </div></CentralPage>;
}

/** The Zoe's engine: how it is now, its logs, and its volume over the days. */
export function Motor({route: hash}) {
  const session = useSession(), here = routeOf(hash), [span, setSpan] = useState("1h"), volume = here.tab === "volume", read = useStaffRead(volume ? null : "motor?span=" + (here.tab === "logs" ? "1h" : span));
  useEveryMinute(read);
  if (here.tab === "logs") return <CentralPage title="Logs"><Logs route={hash} session={session} motor={read} /></CentralPage>;
  if (volume) return <CentralPage title="Motor da Zoe" tabs={<MotorTabs current="volume" />} actions={<a className={css.quiet} href="/#central-ia">Central de IA<ArrowUpRight size={14} aria-hidden="true" /></a>}><div className={page} data-fill="">
    <OverviewPanels route={hash} base="zoe/motor/volume" /><CompanyQueue /></div></CentralPage>;
  return <Now read={read} span={span} setSpan={setSpan} session={session} />;
}
