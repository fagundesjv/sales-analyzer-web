"use client";
import {useEffect, useState} from "react";
import {Input, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, ChevronRight} from "lucide-react";
import {useStaffRead} from "../../../lib/staff-client";
import {count, durationText, eventKinds, eventLines, eventWhen, overviewQuery, panelFromHash, panelHash, perDay, runStatusWords, stageWords} from "../../../lib/panels-rules.mjs";
import {periods} from "../../../lib/users-rules.mjs";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Failed, Loading} from "./parts";
import {Ring, VolumeBars} from "./users-charts";
import css from "./users.module.css";

/** Asks again every so often: the health and the recent activity stay current while the page is open. */
function useEvery(read, seconds) {
  useEffect(() => {const timer = setInterval(() => {if (!document.hidden) read.retry();}, seconds * 1000);return () => clearInterval(timer);}, [read.retry]);
}
const lower = label => label.charAt(0).toLowerCase() + label.slice(1);

/** The V1's overview of the operation: the period, four numbers, the health now, the volume per day, what the messages are made of, what is running and what happened. */
export function OverviewPanels({route}) {
  const [state, setState_] = useState(() => panelFromHash(route)), query = overviewQuery(state), read = useStaffRead(query), [last, setLast] = useState(null);
  useEffect(() => setState_(panelFromHash(route)), [route]);
  useEffect(() => {const target = "#" + panelHash("geral", state);if (target !== window.location.hash) window.history.replaceState(null, "", target);}, [state]);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  useEvery(read, 30);
  const data = read.data ?? last, set = patch => setState_(old => ({...old, ...patch}));
  const period = <section className={css.period} aria-label="Período">
    <label>Período<Select label="Período" value={state.period} options={periods} onChange={value => set({period:value, ...(value === "custom" ? {} : {from:"", to:""})})} /></label>
    {state.period === "custom" && <span className={css.range}><label>De<Input type="date" value={state.from} max={state.to || undefined} onChange={event => set({from:event.target.value})} aria-label="De" /></label><label>Até<Input type="date" value={state.to} min={state.from || undefined} onChange={event => set({to:event.target.value})} aria-label="Até" /></label></span>}
    <p>O período ajusta os indicadores históricos. Saúde e atividade recente continuam atuais.</p>
  </section>;
  if (query === null) return <div className={css.users}>{period}<p className={css.note}>Escolha o primeiro e o último dia do período.</p></div>;
  if (read.error && !data) return <div className={css.users}>{period}<Failed error={read.error} retry={read.retry} /></div>;
  if (!data) return <div className={css.users}>{period}<Loading label="Carregando a visão geral…" /></div>;
  const {overview, analytics, ongoing, events} = data, label = data.period.label, days = data.period.days, monthly = data.period.bucket === "month";
  const kinds = [["Textos", analytics.content.text], ["Áudios", analytics.content.audio], ["Imagens", analytics.content.image], ["Arquivos", analytics.content.document], ["Vídeos e outros", analytics.content.video === null && analytics.content.other === null ? null : (analytics.content.video ?? 0) + (analytics.content.other ?? 0)]];
  const total = kinds.reduce((sum, [, value]) => sum + (value ?? 0), 0), shown = ongoing.slice(0, 2);
  return <div className={css.users}>
    {period}
    <ul className={css.tiles} aria-label="Números do período">
      <li className={css.tile}><span className={css.tileHead}>Conversas analisadas</span><strong className={css.tileValue}>{count(analytics.conversationsAnalyzed)}</strong><span className={css.tileLine}>{plural(analytics.completedRuns, "análise concluída", "análises concluídas")} · {label}</span></li>
      <li className={css.tile}><span className={css.tileHead}>Mensagens processadas</span><strong className={css.tileValue}>{count(analytics.messagesAnalyzed)}</strong><span className={css.tileLine}>{count(perDay(analytics.messagesAnalyzed, days))} por dia, em média · {label}</span></li>
      <li className={css.tile}><a className={css.tileLink} href="#zoe/processamentos" aria-label={"Tempo médio de análise: " + durationText(analytics.averageProcessingSeconds) + ". Ver os processamentos"}><span className={css.tileHead}>Tempo médio de análise<ArrowUpRight size={13} className={css.tileArrow} aria-hidden="true" /></span></a><strong className={css.tileValue}>{durationText(analytics.averageProcessingSeconds)}</strong><span className={css.tileLine}>{analytics.averageProcessingSeconds === null ? "Nenhuma análise concluída neste período" : "Do início até a conclusão · " + label}</span></li>
      <li className={css.tile}><a className={css.tileLink} href="#erros" aria-label={"Precisam de atenção: " + overview.attentionRuns + ". Ver erros e alertas"}><span className={css.tileHead}>Precisam de atenção<ArrowUpRight size={13} className={css.tileArrow} aria-hidden="true" /></span></a><strong className={css.tileValue} data-tone={overview.attentionRuns ? "risk" : undefined}>{count(overview.attentionRuns)}</strong><span className={css.tileLine}>Falhas, pausas e conexões perdidas</span></li>
    </ul>

    <section className={css.panel} aria-label="Saúde agora">
      <header className={css.panelHead}><h2>Saúde agora</h2><small className={css.fine}>atualiza a cada 30 s</small></header>
      <dl className={css.health}>
        <div><dt>Em processamento</dt><dd>{count(overview.activeRuns)}</dd></div>
        <div><dt>WhatsApps conectados</dt><dd>{count(overview.connectedWhatsapps)}</dd></div>
        <div><dt>Empresas com WhatsApp conectado</dt><dd>{overview.connectedCompanies} de {overview.totalCompanies}</dd></div>
        <div><dt>Usuários</dt><dd>{count(overview.totalUsers)}</dd></div>
      </dl>
    </section>

    <section className={css.panel} aria-label="Volume processado por dia">
      <header className={css.panelHead}><div><h2>Volume processado por {monthly ? "mês" : "dia"}</h2><p>Mensagens das análises concluídas · {label}.</p></div></header>
      {analytics.daily.every(x => x.messages === 0) ? <p className={css.note}>Nenhuma análise concluída neste período.</p> : <VolumeBars items={analytics.daily.map(x => ({day:x.day, value:x.messages}))} bucket={data.period.bucket} name="Mensagens processadas" />}
    </section>

    <div className={css.pair} data-even="">
      <section className={css.panel} aria-label="Composição das mensagens">
        <header className={css.panelHead}><div><h2>Composição das mensagens</h2><p>Formatos das análises concluídas · {label}.</p></div></header>
        <div className={css.zoeBox}>
          <Ring name={"Composição das mensagens: " + count(total) + " no total"} parts={[{id:"text", value:analytics.content.text, tone:"green"}]} big={count(total)} small="mensagens" size={190} />
          <ul className={css.legend}>{kinds.map(([name, value]) => <li key={name} data-empty={value === null ? "" : undefined}><i style={{background:value === null ? "var(--line-strong)" : "var(--desk-green)"}} aria-hidden="true" /><span>{name}</span><b>{value === null ? "ainda não medido" : count(value)}</b></li>)}</ul>
        </div>
        <p className={css.fine}>A V2 guarda só o texto das mensagens: os outros formatos ainda não são medidos.</p>
      </section>

      <section className={css.panel} aria-label="Em andamento agora">
        <header className={css.panelHead}><div><h2>Em andamento agora</h2><p>As análises mais recentes em processamento, com a etapa e o progresso.</p></div><a className={css.more} href="#zoe/processamentos">Ver todas<ChevronRight size={13} aria-hidden="true" /></a></header>
        {shown.length === 0 ? <p className={css.note}>Nenhuma análise em andamento agora.</p> : <ul className={css.runs}>{shown.map(run => <li key={run.id}>
          <a href={"#zoe/processamentos?abrir=" + run.id}><span><b>{run.company}</b><small>{stageWords[run.stage]} · {run.messages === null ? "aguardando" : count(run.messages) + " mensagens"} · {runStatusWords[run.status].toLowerCase()}</small><small>{whenAgo(run.updatedAt)}</small></span><i className={css.chip} data-status={run.status}>{run.percent}%</i></a></li>)}</ul>}
        {ongoing.length > shown.length && <p className={css.fine}>Mais {ongoing.length - shown.length} em andamento</p>}
      </section>
    </div>

    <section className={css.panel} aria-label="Eventos recentes">
      <header className={css.panelHead}><div><h2>Eventos recentes</h2><p>Análises, conexões e acessos de suporte dos últimos dias.</p></div></header>
      {events.length === 0 ? <p className={css.note}>Nada aconteceu nos últimos dias.</p> :
        <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Evento</th><th scope="col">Tipo</th><th scope="col" data-num="">Quando</th></tr></thead>
          <tbody>{events.map(event => {const lines = eventLines(event), when = eventWhen(event.at);return <tr key={event.kind + event.id + event.at}>
            <th scope="row"><b>{lines.title}</b><small>{lines.detail}</small></th><td><i className={css.kind} data-tone={lines.tone}>{eventKinds[event.kind]}</i></td><td data-num="">{when.ago}<small>{when.date}</small></td></tr>;})}</tbody></table>}
    </section>
  </div>;
}
