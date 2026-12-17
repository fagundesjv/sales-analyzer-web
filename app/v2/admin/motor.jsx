"use client";
import {useEffect, useState} from "react";
import {Badge, BarChart, ButtonLink, Card, ChartCard, ChartFigures, Drawer, IconTile, Meter, Select, StatCard, Tabs} from "@content-ventures/design-system/v3";
import {Activity, ArrowUpRight, AudioLines, CircleDollarSign, Clock3, FileText, ImageIcon, Link2, ListOrdered, MessageSquareText, RefreshCw, SearchX, Sparkles, Tags} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {Pills} from "../../../src/ui/os/pills";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {clock, plural, routeOf, whenAgo} from "../../../lib/staff-rules.mjs";
import {byStage, callStateWords, callTone, callsFromHash, callsHash, callsQuery, healthOf, laneWords, minuteLabel, motorTabs, ms, percent, smallDollars, spans, stageShort, stageWords, tokens, verdictOf} from "../../../lib/motor-rules.mjs";
import {Failed, Loading, TextAction} from "./parts";
import {useEveryMinute} from "./desk";
import css from "./motor.module.css";

const stageLook = {classify:[Tags, "blue"], draft:[MessageSquareText, "green"], transcribe:[AudioLines, "violet"], image:[ImageIcon, "amber"], document:[FileText, "teal"], chat:[Sparkles, "pink"], link:[Link2, "orange"]};
const look = stage => stageLook[stage] ?? [Activity, "gray"];
const spanWords = {"15m":"Últimos 15 min", "1h":"Última hora", "24h":"Últimas 24 horas"};
const time = at => at ? new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", second:"2-digit", timeZone:"America/Sao_Paulo"}) : "—";
const day = at => new Date(at).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit", timeZone:"America/Sao_Paulo"});
/** Where each limit is looked into when it is past. */
const where = {erros:"zoe/motor/chamadas?failed=true", reserva:"zoe/motor/chamadas?lane=reserve", tempo:"zoe/motor/chamadas", fila:"zoe/processamentos", atividade:"zoe/processamentos"};
const Dot = ({tone}) => <i className={css.dot} data-tone={tone} aria-hidden="true" />;

/** "Saúde agora": the engine's word and its five limits, each a dot, a value and the limit beside it. Problems first, with the way to look. */
function Health({data}) {
  const health = healthOf(data), verdict = verdictOf(health);
  return <Card className={css.health} aria-label="Saúde agora">
    <header className={css.healthHead}><span className={css.kicker}>Saúde agora</span>
      <p className={css.verdict} data-tone={verdict.tone}><Dot tone={verdict.tone} />{verdict.word}</p><small>{verdict.detail}</small></header>
    <ul className={css.checks}>{health.map(h => <li key={h.id} data-state={h.state}><Dot tone={{ok:"green", warn:"amber", bad:"red"}[h.state]} />
      <span className={css.checkLabel}>{h.label}<small>{h.state === "ok" ? h.limit : <a href={"#" + where[h.id]}>{h.id === "fila" || h.id === "atividade" ? "Ver processamentos" : "Ver chamadas"}<ArrowUpRight size={11} aria-hidden="true" /></a>}</small></span><b>{h.value}</b></li>)}</ul>
  </Card>;
}

/** One stage of the engine in the window: how many calls, how many went well, how fast, how much, and which provider and model did them. */
function StageCard({s}) {
  const [Icon, tone] = look(s.stage), done = s.calls - s.failed, all = s.routes.flatMap(r => r.p50 === null ? [] : [r]);
  const p50 = all.length ? Math.max(...all.map(r => r.p50)) : null, p95 = all.length ? Math.max(...all.map(r => r.p95)) : null;
  return <Card as="article" className={css.stage} aria-label={stageWords[s.stage] ?? s.stage}>
    <header className={css.stageHead}><IconTile icon={Icon} tone={tone} size="md" /><div><h3>{stageShort[s.stage] ?? s.stage}</h3><small>{plural(s.calls, "chamada", "chamadas")}</small></div>
      <a className={css.stageLink} href={"#" + callsHash({stage:s.stage})} aria-label={"Ver chamadas de " + (stageWords[s.stage] ?? s.stage)}><ArrowUpRight size={14} aria-hidden="true" /></a></header>
    <Meter label={"Concluídas em " + (stageWords[s.stage] ?? s.stage)} value={done} max={Math.max(1, s.calls)} tone={s.failed / Math.max(1, s.calls) >= .05 ? "amber" : "green"} size="sm"
      start={<span className={css.meterWord}>{percent(done, s.calls)} concluídas</span>} end={s.failed ? <span className={css.bad}>{plural(s.failed, "falha", "falhas")}</span> : <span className={css.muted}>sem falhas</span>} />
    <ul className={css.routes}>{s.routes.map(r => <li key={r.provider + r.model + r.lane}><Dot tone={{principal:"green", reserve:"amber", shadow:"gray"}[r.lane]} />
      <span className={css.model}>{r.model}<small>{r.provider}{r.lane !== "principal" ? " · " + laneWords[r.lane].toLowerCase() : ""}</small></span><b>{r.calls}</b></li>)}</ul>
    <footer className={css.stageFoot}><span><small>Mediana</small>{ms(p50)}</span><span><small>95%</small>{ms(p95)}</span><span><small>Custo</small>{smallDollars(s.costMicros)}</span></footer>
  </Card>;
}

/** "Agora": the health beside the calls of the window, three facts of the queue and the money, and every stage as a card. */
function Now({span, setSpan, read}) {
  const data = read.data;
  if (read.error && !data) return <Failed error={read.error} retry={read.retry} />;
  if (!data) return <Loading label="Lendo o motor…" />;
  const t = data.totals, q = data.queue, resolved = t.settled + t.failed, stages = byStage(data.byRoute);
  const providers = Object.entries(data.byRoute.reduce((m, r) => ({...m, [r.provider]:(m[r.provider] ?? 0) + Number(r.costMicros)}), {})).sort((a, b) => b[1] - a[1]).slice(0, 2);
  return <div className={css.page}>
    <div className={css.hero}>
      <ChartCard title="Chamadas de IA" titleAs="h2" description={spanWords[span] + " · " + plural(t.companies, "empresa atendida", "empresas atendidas")}
        period={{label:"Janela", value:span, onChange:setSpan, options:spans}}
        figures={<ChartFigures items={[
          {label:"Chamadas", value:t.calls.toLocaleString("pt-BR"), hint:t.inFlight ? t.inFlight + " em andamento" : undefined},
          {label:"Falharam", value:percent(t.failed, resolved), color:t.failed ? "red" : undefined, hint:plural(t.failed, "chamada", "chamadas")},
          {label:"Na reserva", value:percent(t.reserve, t.calls), hint:t.shadow ? t.shadow + " em teste paralelo" : "o principal respondeu"},
          {label:"Tempo de resposta", value:ms(t.p50), hint:"95% em até " + ms(t.p95)},
        ]} />}>
        <BarChart label="Chamadas de IA por minuto na última hora" layout="stacked" height={236} appearance="solid"
          series={[{key:"ok", label:"Concluídas", color:"teal"}, {key:"failed", label:"Falharam", color:"red"}]}
          data={data.series.map((s, i) => ({label:minuteLabel(s.at, i), title:clock(s.at), values:{ok:s.calls - s.failed, failed:s.failed}}))} />
      </ChartCard>
      <Health data={data} />
    </div>
    <div className={css.facts}>
      <StatCard icon={CircleDollarSign} tone="green" title="Custo de IA" period={spanWords[span]} value={smallDollars(t.costMicros)}
        breakdown={providers.length ? providers.map(([p, v]) => ({label:p, value:smallDollars(String(v))})) : [{label:"sem gasto", value:"—"}]} />
      <StatCard icon={ListOrdered} tone="blue" title="Fila de leituras" period="agora" value={q.queued} href="#zoe/processamentos"
        breakdown={[{label:"lendo", value:q.running}, {label:"travadas", value:<span className={q.stalled ? css.bad : undefined}>{q.stalled}</span>}]}
        footer={q.oldestWaitingAt ? "A mais antiga espera há " + whenAgo(q.oldestWaitingAt).replace("há ", "") : "Ninguém esperando"} />
      <StatCard icon={Clock3} tone="violet" title="Última chamada" period="de qualquer etapa" value={whenAgo(data.lastCallAt)}
        breakdown={[{label:"última concluída", value:whenAgo(data.lastSettledAt)}]} />
    </div>
    <section className={css.stagesBlock} aria-label="Por etapa">
      <header className={css.blockHead}><h2>Por etapa</h2><small>{spanWords[span].toLowerCase()} · fornecedor e modelo de cada etapa</small></header>
      {stages.length === 0 ? <Card><EmptyState size="compact" icon={Activity} title="Nenhuma chamada de IA nesta janela" description="Escolha uma janela maior ou abra o registro em Chamadas de IA." /></Card> :
        <div className={css.stages}>{stages.map(s => <StageCard key={s.stage} s={s} />)}</div>}
    </section>
    <p className={css.foot}>Tudo vem do registro das chamadas de IA. A resposta do modelo e o conteúdo lido nunca aparecem na Central.</p>
  </div>;
}

/** One call, whole, in the side drawer: what it did, how long, how much, the error. Never the input or the output of the model. */
function CallDrawer({call, close}) {
  const [Icon, tone] = look(call?.stage);
  return <Drawer open={Boolean(call)} onClose={close} size="md" title={call ? stageWords[call.stage] ?? call.stage : ""} leading={call ? <IconTile icon={Icon} tone={tone} size="md" /> : null}
    description={call ? call.company + " · " + day(call.createdAt) + " às " + time(call.createdAt) : ""}>
    {call && <div className={css.drawer}>
      <p className={css.verdict} data-tone={callTone[call.state]}><Dot tone={callTone[call.state]} />{callStateWords[call.state]}{call.httpStatus ? <small>HTTP {call.httpStatus}</small> : null}</p>
      {call.error && <p className={css.error}>{call.error}</p>}
      <div className={css.trio}><span><small>Tempo</small>{ms(call.latencyMs)}</span><span><small>Tokens</small>{tokens(call.inputTokens === null ? null : call.inputTokens + (call.outputTokens ?? 0))}</span>
        <span><small>Custo</small>{call.costMicros ? smallDollars(call.costMicros) : "—"}</span></div>
      <dl className={css.facts2}>{[
        ["Fornecedor", call.provider], ["Modelo", call.model + (call.confirmedModel && call.confirmedModel !== call.model ? " (respondeu " + call.confirmedModel + ")" : "")],
        ["Via", laneWords[call.lane] + (call.retry ? " · segunda tentativa" : "")], ...(call.inputTokens === null ? [] : [["Tokens", tokens(call.inputTokens) + " de entrada · " + tokens(call.outputTokens) + " de saída"]]),
        ...(call.audioSeconds ? [["Áudio", call.audioSeconds + " s"]] : []), ["Reservado", smallDollars(call.reservedMicros)],
        ["Começou", time(call.createdAt)], ["Terminou", time(call.resolvedAt)], ["Tabela de preço", call.priceVersion + (call.routeVersion ? " · rota v" + call.routeVersion : "")],
        ["Pedido no fornecedor", call.requestId ?? "—"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <a className={css.textLink} href={"#" + callsHash({companyId:call.companyId})} onClick={close}>Chamadas de {call.company}<ArrowUpRight size={12} aria-hidden="true" /></a>
      <p className={css.foot}>A entrada e a resposta do modelo ficam só no banco: a Central mostra o que aconteceu, nunca o que foi lido.</p>
    </div>}
  </Drawer>;
}

/** "Chamadas de IA": the log, newest first, as quiet rows (time, stage, company, model, state, time and cost), cuts in the address and fifty more at a time. */
function Calls({params}) {
  const f = callsFromHash(params), query = callsQuery(f), read = useStaffRead(query);
  const [more, setMore] = useState([]), [busy, setBusy] = useState(false), [error, setError] = useState(null), [open, setOpen] = useState(null);
  useEffect(() => {setMore([]);setError(null);}, [query]);
  const set = change => {window.location.hash = callsHash({...f, ...change});};
  const pages = read.data ? [read.data, ...more] : [], items = pages.flatMap(p => p.items), last = pages.at(-1);
  const next = async () => {setBusy(true);setError(null);try {const page = await staffRequest(callsQuery(f, items.at(-1)));setMore(m => [...m, page]);} catch (e) {setError(e);} finally {setBusy(false);}};
  const company = f.companyId ? items.find(c => c.companyId === f.companyId)?.company : null;
  return <Card className={css.log} padding="none" aria-label="Registro das chamadas">
    <div className={css.toolbar}>
      <Pills size="sm" label="Quais chamadas" value={f.failed ? "falhas" : "todas"} onChange={v => set({failed:v === "falhas" ? "true" : "", state:""})} items={[{value:"todas", label:"Todas"}, {value:"falhas", label:"Só falhas"}]} />
      <div className={css.selects}>
        <Select label="Etapa" value={f.stage} options={[{value:"", label:"Todas as etapas"}, ...(read.data?.stages ?? Object.keys(stageWords)).map(s => ({value:s, label:stageWords[s] ?? s}))]} onChange={v => set({stage:v})} />
        <Select label="Fornecedor" value={f.provider} options={[{value:"", label:"Todos os fornecedores"}, ...(read.data?.providers ?? []).map(p => ({value:p, label:p}))]} onChange={v => set({provider:v})} />
        <Select label="Via" value={f.lane} options={[{value:"", label:"Todas as vias"}, ...Object.entries(laneWords).map(([value, label]) => ({value, label}))]} onChange={v => set({lane:v})} />
      </div>
    </div>
    {company && <p className={css.cut}>Só {company} · <TextAction onClick={() => set({companyId:""})}>ver todas as empresas</TextAction></p>}
    {read.error && !read.data ? <div className={css.pad}><Failed error={read.error} retry={read.retry} /></div> : !read.data ? <div className={css.pad}><Loading label="Carregando as chamadas…" /></div> : items.length === 0 ?
      <EmptyState size="compact" icon={SearchX} title="Nenhuma chamada com esses filtros" description="Tire um filtro para ver mais." /> :
      <ol className={css.calls} aria-label="Chamadas de IA">{items.map(c => {const [Icon, tone] = look(c.stage);
        return <li key={c.id}><button type="button" className={css.call} onClick={() => setOpen(c)} aria-label={"Abrir chamada de " + (stageWords[c.stage] ?? c.stage) + " de " + c.company + " às " + time(c.createdAt)}>
          <span className={css.when}>{time(c.createdAt)}<small>{day(c.createdAt)}</small></span>
          <IconTile icon={Icon} tone={tone} size="sm" />
          <span className={css.what}><b>{stageWords[c.stage] ?? c.stage}</b><small>{c.company}</small></span>
          <span className={css.model}>{c.model}<small>{c.provider}{c.lane !== "principal" ? " · " + laneWords[c.lane].toLowerCase() : ""}</small></span>
          <span className={css.state} data-tone={callTone[c.state]}><Dot tone={callTone[c.state]} /><span>{callStateWords[c.state]}{c.error ? <small>{c.error}</small> : null}</span></span>
          <span className={css.num}>{ms(c.latencyMs)}</span>
          <span className={css.num}>{c.costMicros ? smallDollars(c.costMicros) : "—"}</span>
        </button></li>;})}</ol>}
    {error && <div className={css.pad}><Failed error={error} /></div>}
    {last?.more && <div className={css.more}><TextAction disabled={busy} onClick={next}>{busy ? "Carregando…" : "Mostrar mais 50"}</TextAction></div>}
    <CallDrawer call={open} close={() => setOpen(null)} />
  </Card>;
}

/** "Motor da Zoe": the V1's engine panel on the V2's data. The page says at once whether the engine is well; "Agora" shows why, "Chamadas de IA" each call. */
export function Motor({route: hash}) {
  const here = routeOf(hash), tab = here.tab === "chamadas" ? "chamadas" : "";
  const [span, setSpan] = useState("1h"), read = useStaffRead("motor?span=" + span);
  useEveryMinute(read);
  const verdict = read.data ? verdictOf(healthOf(read.data)) : null;
  return <DetailPage icon={Activity} title="Motor da Zoe" status={verdict ? <Badge tone={verdict.tone} dot size="sm">{verdict.word}</Badge> : null}
    description={read.data ? "Atualizado às " + clock(read.data.at) + " · se atualiza a cada minuto" : "Como a IA da Zoe está trabalhando agora"}
    actions={<><ButtonLink href="/#central-ia" variant="secondary" size="sm">Central de IA</ButtonLink><IconAction type="button" aria-label="Atualizar o motor" disabled={read.loading} onClick={read.retry}><RefreshCw size={15} aria-hidden="true" /></IconAction></>}
    tabs={<div className={css.tabs}><Tabs label="Seções do motor" size="sm" value={tab} items={motorTabs.map(x => ({value:x.id, label:x.label}))} onChange={value => {window.location.hash = value ? callsHash({}) : "zoe/motor";}} /></div>}>
    {tab === "chamadas" ? <Calls params={here.params} /> : <Now span={span} setSpan={setSpan} read={read} />}
  </DetailPage>;
}
