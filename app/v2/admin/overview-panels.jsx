"use client";
import {useEffect, useState} from "react";
import {BarChart, ButtonLink, ChartCard, ChartFigures, ChartState, DonutChart, Input, LineChart, MeterList, Select, Timeline} from "@content-ventures/design-system/v3";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {count, durationText, eventLines, eventWhen, overviewQuery, panelFromHash, panelHash, perDay, runStatusWords, stageWords} from "../../../lib/panels-rules.mjs";
import {periods} from "../../../lib/users-rules.mjs";
import {connectionSlices, dailyChartData} from "../../../lib/admin-dashboard.mjs";
import {Failed, Loading} from "./parts";
import css from "./overview.module.css";

/** Historical charts use the selected period; connection and queue panels are live snapshots. */
export function OverviewPanels({route}) {
  const [state, setState] = useState(() => panelFromHash(route)), query = overviewQuery(state), read = useStaffRead(query);
  const [metric, setMetric] = useState("messages");
  useEffect(() => setState(panelFromHash(route)), [route]);
  useEffect(() => {const target = "#" + panelHash("geral", state);if (target !== window.location.hash) window.history.replaceState(null, "", target);}, [state]);
  useEffect(() => {const timer = setInterval(() => {if (!document.hidden) read.retry();}, 30000);return () => clearInterval(timer);}, [read.retry]);
  const set = patch => setState(old => ({...old, ...patch})), data = read.path === query ? read.data : null;
  const period = <section className={css.toolbar} aria-label="Período">
    <label>Período<Select label="Período" value={state.period} options={periods} onChange={value => set({period:value, ...(value === "custom" ? {} : {from:"", to:""})})} /></label>
    {state.period === "custom" && <div className={css.range}><label>De<Input type="date" value={state.from} max={state.to || undefined} onChange={event => set({from:event.target.value})} aria-label="De" /></label><label>Até<Input type="date" value={state.to} min={state.from || undefined} onChange={event => set({to:event.target.value})} aria-label="Até" /></label></div>}
    <p>Volume no período selecionado. Conexões e fila atualizam a cada 30 s.</p>
  </section>;
  if (query === null) return <div className={css.dashboard}>{period}<p>Escolha o primeiro e o último dia do período.</p></div>;
  if (read.error && !data) return <div className={css.dashboard}>{period}<Failed error={read.error} retry={read.retry} /></div>;
  if (!data) return <div className={css.dashboard}>{period}<Loading label="Carregando a visão geral…" /></div>;
  const {overview, analytics, ongoing, events} = data, series = dailyChartData(analytics.daily, data.period.bucket);
  const metricLabel = metric === "messages" ? "Mensagens processadas" : "Conversas analisadas", connected = overview.totalCompanies ? Math.round(overview.connectedCompanies / overview.totalCompanies * 100) + "%" : "—";
  return <div className={css.dashboard}>
    {period}
    {read.error && <Failed error={read.error} retry={read.retry} />}
    <div className={css.hero}>
      <ChartCard titleAs="h2" title="Volume processado" description={data.period.label} actions={<Pills label="Métrica do volume" size="sm" value={metric} onChange={setMetric} items={[{value:"messages",label:"Mensagens"},{value:"conversations",label:"Conversas"}]} />}
        figures={<ChartFigures items={[{label:"Mensagens processadas",value:count(analytics.messagesAnalyzed),color:"green"}, {label:"Conversas analisadas",value:count(analytics.conversationsAnalyzed)}, {label:"Média de mensagens / dia",value:count(perDay(analytics.messagesAnalyzed, data.period.days))}]} />}
        footer={"Análises concluídas por " + (data.period.bucket === "month" ? "mês" : "dia") + "."}>
        {analytics.completedRuns === 0 ? <ChartState kind="empty" title="Nenhuma análise concluída neste período" /> : <LineChart label={metricLabel + " no período"} data={series} series={[{key:metric,label:metricLabel,color:"green"}]} area curve="smooth" height={250} format={count} min={0} />}
      </ChartCard>
      <ChartCard titleAs="h2" title="Conexão das empresas" description="Situação atual dos clientes" figures={<ChartFigures items={[{label:"Empresas",value:count(overview.totalCompanies)},{label:"Usuários dos clientes",value:count(overview.totalUsers)}]} />}
        footer={count(overview.connectedWhatsapps) + " WhatsApps conectados agora."}>
        {overview.totalCompanies === 0 ? <ChartState kind="empty" title="Nenhuma empresa cadastrada" /> : <DonutChart label="Empresas com e sem WhatsApp conectado" data={connectionSlices(overview)} centerValue={connected} centerLabel="conectadas" size={180} legend="bottom" format={count} />}
      </ChartCard>
    </div>
    <div className={css.pair}>
      <ChartCard titleAs="h2" title="Análises concluídas" description={data.period.label}
        figures={<ChartFigures items={[{label:"Análises no período",value:count(analytics.completedRuns),color:"blue"}, {label:"Tempo médio de análise",value:durationText(analytics.averageProcessingSeconds)}]} />}>
        {analytics.completedRuns === 0 ? <ChartState kind="empty" title="Nenhuma análise concluída neste período" /> : <BarChart label="Análises concluídas por período" data={series} series={[{key:"runs",label:"Análises concluídas",color:"blue"}]} height={200} format={count} maxBarWidth={24} />}
      </ChartCard>
      <ChartCard titleAs="h2" title="Em andamento agora" description="Etapa e progresso das leituras" actions={<ButtonLink size="sm" variant="ghost" href="#zoe/processamentos">Ver processamentos</ButtonLink>}
        figures={<ChartFigures items={[{label:"Em processamento",value:count(overview.activeRuns),color:"green"}, {label:"Precisam de atenção",value:count(overview.attentionRuns),color:overview.attentionRuns ? "amber" : "gray"}]} />}
        footer={<a href="#erros">Ver erros e alertas</a>}>
        {ongoing.length === 0 ? <ChartState kind="empty" title="Nenhuma análise em andamento agora" /> : <MeterList label="Progresso das análises" shares={false} format={value => value + "%"} items={ongoing.slice(0, 3).map(run => ({key:run.id,label:run.company,value:run.percent,share:run.percent,color:run.status === "stalled" ? "amber" : "green",
          caption:<a href={"#zoe/processamentos?abrir=" + run.id}>{stageWords[run.stage]} · {runStatusWords[run.status]}</a>}))} />}
      </ChartCard>
    </div>
    <ChartCard titleAs="h2" title="Atividade recente" description="Últimos eventos da operação">
      {events.length === 0 ? <ChartState kind="empty" title="Nenhum evento recente" /> : <Timeline label="Eventos recentes" variant="dots" items={events.slice(0, 5).map(event => {const lines = eventLines(event);return {id:event.kind + event.id + event.at,title:lines.title,description:lines.detail,date:eventWhen(event.at).ago,dateTime:event.at};})} />}
    </ChartCard>
  </div>;
}
