"use client";
// Resultados › Resumo: only results, with the look of Zoe's Visão geral (zoe-tokens + zoe-skin). What waits now (who waits,
// the hot ones, the value at risk, the first reply, temperatures, the queue) lives in the Visão geral and is not repeated
// here (the owner, 21/12). The sales of the period first, then the funnel from interest to sale, the days, the team's work,
// each WhatsApp and the products. The page reaches the foot of the window.
import {useRef, useState} from "react";
import {Trophy} from "lucide-react";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {useFill} from "./use-fill";
import {byWeek} from "../../lib/day-groups.mjs";
import {DayBars, Funnel, Ring, Spark} from "./overview-charts";
import css from "./overview.module.css";

const periods = [7, 15, 30, 60, 90];
const n = v => (v ?? 0).toLocaleString("pt-BR");
const share = (part, whole) => whole ? Math.round((part / whole) * 100) : 0;

export function OverviewDashboard({context, lines = []}) {
  const [days, setDays] = useState(7), [line, setLine] = useState(null);
  const read = useV2Read("overview?days=" + days + (line ? "&connectionId=" + line : ""), context);
  return <div className={css.page}>
    <header className={css.toolbar}>
      <div className={css.periods} role="group" aria-label="Período">{periods.map(d => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} dias</button>)}</div>
      {lines.length > 1 && <select className={css.lineSelect} aria-label="WhatsApp" value={line ?? ""} onChange={e => setLine(e.target.value || null)}>
        <option value="">Todos os WhatsApps</option>{lines.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    </header>
    <ReadState retain read={read}>{data => <Body data={data} days={days} />}</ReadState>
  </div>;
}

function Body({data, days}) {
  const root = useRef(null);
  useFill(root);
  const {cards, funnel, team} = data, total = funnel[0].value, sales = funnel[3].value;
  const rhythmTitle = byWeek(data.rhythm.length) ? "Semana a semana" : "Dia a dia";
  const best = data.rhythm.reduce((top, d) => d.sales > (top?.sales ?? 0) ? d : top, null);
  const maxProduct = Math.max(1, ...data.products.map(p => p.conversations));
  const variedProducts = data.products.length > 1 && Math.min(...data.products.slice(0, 8).map(p => p.conversations)) < maxProduct;
  return <div ref={root} className={css.body}>
    <section className={css.top}>
      <article className={css.win} data-won={sales > 0 || undefined} aria-label="Vendas no período">
        <p className={css.cardLabel}><span className={css.icon} data-tone="green"><Trophy size={15} aria-hidden="true" /></span>Vendas no período</p>
        <strong className={css.winFigure}>{n(sales)}</strong>
        <p className={css.winLine}><b>{share(sales, total)}%</b> das {n(total)} conversas viraram venda</p>
        {best && <p className={css.muted}>Melhor dia: {best.day.slice(8, 10) + "/" + best.day.slice(5, 7)}, com {n(best.sales)} {best.sales === 1 ? "venda" : "vendas"}</p>}
        <Spark values={cards.sales.series} tone="green" wide />
      </article>
      <article className={css.panel} aria-label="Do interesse à venda"><header className={css.panelHead}><h2>Do interesse à venda</h2>
        <span className={css.muted}>últimos {days} dias</span></header>
        <Funnel steps={funnel} /></article>
    </section>

    <section className={css.mid}>
      <article className={css.panel} aria-label={rhythmTitle}><header className={css.panelHead}><h2>{rhythmTitle}</h2>
        <span className={css.legend}><i data-kind="conversations" />Conversas<i data-kind="sales" />Vendas</span></header>
        <DayBars points={data.rhythm} /></article>
      <article className={css.panel} aria-label="Trabalho da equipe"><header className={css.panelHead}><h2>Trabalho da equipe</h2><span className={css.muted}>{n(team.handled)} de {n(team.total)}</span></header>
        <div className={css.ringWrap}><Ring share={team.total ? team.handled / team.total : 0} label="Conversas tratadas no período" /><p className={css.muted}>das conversas do período foram tratadas</p></div></article>
    </section>

    <section className={css.bottom}>
      <article className={css.panel} aria-label="Por WhatsApp"><header className={css.panelHead}><h2>Por WhatsApp</h2><span className={css.muted}>{n(data.perLine.length)}</span></header>
        {data.perLine.length ? <table className={css.table}><thead><tr><th>WhatsApp</th><th>Conversas</th><th>Vendas</th><th>Conversão</th></tr></thead>
          <tbody>{data.perLine.map(x => <tr key={x.id}><td><strong>{x.name}</strong>{x.owner && <small>{x.owner}</small>}</td><td>{n(x.conversations)}</td>
            <td><span className={css.num} data-tone={x.sales ? "green" : undefined}>{n(x.sales)}</span></td>
            <td><span className={css.rate}><span className={css.bar}><span style={{width:share(x.sales, x.conversations) + "%"}} /></span>{share(x.sales, x.conversations)}%</span></td></tr>)}</tbody></table>
          : <p className={css.empty}>Sem conversas no período.</p>}</article>
      <article className={css.panel} aria-label="Produtos"><header className={css.panelHead}><h2>Produtos</h2><span className={css.muted}>conversas · vendas</span></header>
        {data.products.length ? <ul className={css.products}>{data.products.slice(0, 8).map(p => <li key={p.label}><p><span>{p.label}</span><span>{n(p.conversations)} · <b>{n(p.sales)}</b></span></p>
          {variedProducts && <span className={css.bar}><span style={{width:(p.conversations / maxProduct) * 100 + "%"}} /></span>}</li>)}</ul>
          : <p className={css.empty}>A Zoe mostra aqui os produtos citados nas conversas.</p>}</article>
    </section>
  </div>;
}
