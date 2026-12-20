"use client";
import {useEffect, useState} from "react";
import {BarChart, LineChart, Select, Timeline} from "@content-ventures/design-system/v3";
import {Activity, BookOpenCheck, History, Loader, Smartphone} from "lucide-react";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {count, durationText, eventLines, eventWhen, overviewQuery, panelFromHash, panelHash, perDay, runStatusWords, stageWords} from "../../../lib/panels-rules.mjs";
import {periods} from "../../../lib/users-rules.mjs";
import {connectionSlices, dailyChartData} from "../../../lib/admin-dashboard.mjs";
import {Box, RankBars, Ring, tiles} from "./central-charts";
import {DayRange} from "./day-field";
import {Failed, Loading} from "./parts";
import css from "./overview.module.css";

/** Historical charts use the selected period; connection and queue panels are live snapshots. */
export function OverviewPanels({route, base = "geral"}) {
  const [state, setState] = useState(() => panelFromHash(route)), query = overviewQuery(state), read = useStaffRead(query);
  const [metric, setMetric] = useState("messages");
  useEffect(() => setState(panelFromHash(route)), [route]);
  useEffect(() => {const target = "#" + panelHash(base, state);if (target !== window.location.hash) window.history.replaceState(null, "", target);}, [state]);
  useEffect(() => {const timer = setInterval(() => {if (!document.hidden) read.retry();}, 30000);return () => clearInterval(timer);}, [read.retry]);
  const set = patch => setState(old => ({...old, ...patch})), data = read.path === query ? read.data : null;
  const period = <section className={css.toolbar} aria-label="Período">
    <Select label="Período" value={state.period} options={periods} onChange={value => set({period:value, ...(value === "custom" ? {} : {from:"", to:""})})} />
    {state.period === "custom" && <DayRange from={state.from} to={state.to} onChange={set} />}
  </section>;
  if (query === null) return <div className={css.dashboard}>{period}<p>Escolha o primeiro e o último dia do período.</p></div>;
  if (read.error && !data) return <div className={css.dashboard}>{period}<Failed error={read.error} retry={read.retry} /></div>;
  if (!data) return <div className={css.dashboard}>{period}<Loading label="Carregando a visão geral…" /></div>;
  const {overview, analytics, ongoing, events} = data, series = dailyChartData(analytics.daily, data.period.bucket);
  const messages = metric === "messages", metricLabel = messages ? "Mensagens processadas" : "Conversas analisadas", total = messages ? analytics.messagesAnalyzed : analytics.conversationsAnalyzed;
  const nothing = <p className={css.quiet}>Nenhuma análise concluída neste período</p>, slices = connectionSlices(overview);
  return <div className={css.dashboard} data-fill="">
    {period}
    {read.error && <Failed error={read.error} retry={read.retry} />}
    <div className={tiles} data-columns="2">
      <Box wide icon={Activity} hue="teal" label="Volume processado" value={count(total)} unit={(messages ? "mensagens, " : "conversas, ") + count(perDay(total, data.period.days)) + " por dia"} meta={<Pills label="Métrica do volume" size="sm" value={metric} onChange={setMetric} items={[{value:"messages",label:"Mensagens"},{value:"conversations",label:"Conversas"}]} />}>
        {analytics.completedRuns === 0 ? nothing : <LineChart label={metricLabel + " no período"} data={series} series={[{key:metric,label:metricLabel,color:"teal"}]} area curve="smooth" height={230} format={count} min={0} />}</Box>
      <Box icon={Smartphone} hue="green" label="Conexão dos clientes" value={overview.totalCompanies ? Math.round(overview.connectedCompanies / overview.totalCompanies * 100) + "%" : "—"} unit="conectadas">
        <div className={css.center}><Ring label="Clientes com e sem WhatsApp conectado" total={overview.totalCompanies} unit="empresas" size={132} parts={slices.map((x, i) => ({id:x.key, label:x.label, n:x.value, hue:i ? "gray" : "green"}))} />
          <dl className={css.facts}><div><dt>WhatsApps no ar</dt><dd>{count(overview.connectedWhatsapps)}</dd></div><div><dt>Usuários</dt><dd>{count(overview.totalUsers)}</dd></div></dl></div></Box>
    </div>
    <div className={tiles} data-columns="2" data-half="" data-grow="">
      <Box icon={BookOpenCheck} hue="violet" label="Análises concluídas" value={count(analytics.completedRuns)} unit={durationText(analytics.averageProcessingSeconds) + " em média"}>
        {analytics.completedRuns === 0 ? nothing : <BarChart label="Análises concluídas por período" data={series} series={[{key:"runs",label:"Análises concluídas",color:"violet"}]} height={190} values="none" format={count} maxBarWidth={24} />}</Box>
      <Box icon={Loader} hue="blue" label="Em andamento agora" value={count(overview.activeRuns)} unit={overview.activeRuns === 1 ? "leitura" : "leituras"} meta={<a className={css.alarm} data-on={overview.attentionRuns ? "" : undefined} href="#zoe/motor/logs?fonte=leituras&nivel=problema">{count(overview.attentionRuns)} com problema</a>}>
        {ongoing.length === 0 ? <p className={css.quiet}>Nenhuma análise em andamento agora</p> : <RankBars label="Progresso das análises" hue="blue" top={100} rows={ongoing.slice(0, 6).map(run => ({id:run.id,name:run.company,value:run.percent,text:run.percent + "%",hue:run.status === "stalled" ? "amber" : "blue",title:stageWords[run.stage] + " · " + runStatusWords[run.status],href:"#zoe/motor/logs?fonte=leituras&abrir=" + run.id}))} />}</Box>
    </div>
    <Box icon={History} hue="gray" label="Atividade recente">
      {events.length === 0 ? <p className={css.quiet}>Nenhum evento recente</p> : <Timeline label="Eventos recentes" variant="dots" items={events.slice(0, 5).map(event => {const lines = eventLines(event);return {id:event.kind + event.id + event.at,title:lines.title,description:lines.detail,date:eventWhen(event.at).ago,dateTime:event.at};})} />}
    </Box>
  </div>;
}
