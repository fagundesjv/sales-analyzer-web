"use client";
// Resultados › Visão geral: the V1's portal home and Zoe's overview in one page, with the new way of the product. First what to
// do now (one green button into the right filter of Conversas), then the cards, the funnel and the rhythm, Zoe's panel with the
// queue and its wait, per WhatsApp, the products and the team's work.
import {useState} from "react";
import {Avatar, ButtonLink} from "@content-ventures/design-system/v3";
import {AlertTriangle, ArrowRight, Clock3, MessageSquare, RotateCcw, ShieldAlert, Star, Target, Trophy, Hourglass, Flame} from "lucide-react";
import {money} from "../../lib/operation";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {Funnel, Ring, RhythmChart, Spark, WaitRuler, rulerMarks, rulerPlace} from "./overview-charts";
import css from "./overview.module.css";

const periods = [7, 15, 30, 60, 90];
const filterHref = filter => "#entrada?filtro=" + filter;
export const minutesWords = m => m === null || m === undefined ? "—" : m < 1 ? "menos de 1 min" : m < 60 ? Math.round(m) + " min" : m < 1440 ? Math.floor(m / 60) + " h" + (Math.round(m % 60) ? " " + Math.round(m % 60) + " min" : "") : Math.floor(m / 1440) + (Math.floor(m / 1440) === 1 ? " dia" : " dias");
const n = v => (v ?? 0).toLocaleString("pt-BR");

function Card({icon: Icon, label, value, series, tone}) {
  return <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone={tone}><Icon size={15} aria-hidden="true" /></span>{label}</p>
    <div className={css.cardBody}><strong>{value}</strong>{series && <Spark values={series} tone={tone} />}</div></article>;
}

export function OverviewDashboard({context, lines = []}) {
  const [days, setDays] = useState(7), [line, setLine] = useState(null), [rhythm, setRhythm] = useState("conversations");
  const read = useV2Read("overview?days=" + days + (line ? "&connectionId=" + line : ""), context);
  return <div className={css.page}>
    <header className={css.toolbar}>
      <div className={css.periods} role="group" aria-label="Período">{periods.map(d => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} dias</button>)}</div>
      {lines.length > 1 && <select className={css.lineSelect} aria-label="WhatsApp" value={line ?? ""} onChange={e => setLine(e.target.value || null)}>
        <option value="">Todos os WhatsApps</option>{lines.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    </header>
    <ReadState retain read={read}>{data => <Body data={data} rhythm={rhythm} setRhythm={setRhythm} />}</ReadState>
  </div>;
}

function Body({data, rhythm, setRhythm}) {
  const {cards, zoe, act} = data, needing = zoe.waiting;
  const rhythmTabs = [["conversations", "Conversas", v => n(v)], ["firstReply", "1ª resposta", minutesWords], ["sales", "Vendas", v => n(v)]];
  const tab = rhythmTabs.find(([id]) => id === rhythm);
  const maxProduct = Math.max(1, ...data.products.map(p => p.conversations));
  const variedProducts = data.products.length > 1 && Math.min(...data.products.slice(0, 8).map(p => p.conversations)) < maxProduct;
  return <>
    <section className={css.hero} aria-label="Para agir agora">
      <article className={css.now}>
        <div><p className={css.kicker}>Para agir agora</p>
          <h2>{needing ? (needing === 1 ? "1 cliente esperando resposta" : n(needing) + " clientes esperando resposta") : "Ninguém esperando resposta agora"}</h2>
          <p className={css.muted}>{zoe.waitingLate ? n(zoe.waitingLate) + " há mais de 30 min" : "Todos respondidos dentro de 30 min"}{zoe.hotWaiting ? " · " + n(zoe.hotWaiting) + (zoe.hotWaiting === 1 ? " quente" : " quentes") : ""}</p></div>
        <ButtonLink href={filterHref(needing ? "esperando" : "todas")} variant="primary">{needing ? "Responder agora" : "Abrir conversas"}<ArrowRight size={15} aria-hidden="true" /></ButtonLink>
      </article>
      <nav className={css.quick} aria-label="Atalhos para Conversas">
        <a href={filterHref("follow_up")}><span className={css.icon} data-tone="amber"><RotateCcw size={15} aria-hidden="true" /></span>Sem retomada<strong>{n(act.noReturn)}</strong></a>
        <a href={filterHref("em_risco")}><span className={css.icon} data-tone="red"><AlertTriangle size={15} aria-hidden="true" /></span>Com sinais de risco<strong>{n(act.atRisk)}</strong></a>
        <a href={filterHref("quentes_esperando")}><span className={css.icon} data-tone="red"><Flame size={15} aria-hidden="true" /></span>Quentes esperando<strong>{n(zoe.hotWaiting)}</strong></a>
      </nav>
    </section>

    <section className={css.cards} aria-label="Números do período">
      <Card icon={MessageSquare} label="Conversas" value={n(cards.conversations.value)} series={cards.conversations.series} />
      <Card icon={Target} label="Com interesse" value={n(cards.interested.value)} series={cards.interested.series} />
      <Card icon={Trophy} label="Vendas" value={n(cards.sales.value)} series={cards.sales.series} tone="green" />
      <Card icon={Clock3} label="1ª resposta" value={minutesWords(cards.firstReply.minutes)} series={cards.firstReply.series} />
    </section>

    <section className={css.duo}>
      <article className={css.panel} aria-label="Do interesse à venda"><header className={css.panelHead}><h2>Do interesse à venda</h2>
        {data.funnel[0].value > 0 && <span className={css.pill}>{Math.round((data.funnel[3].value / data.funnel[0].value) * 100)}% viram venda</span>}</header>
        <Funnel steps={data.funnel} /></article>
      <article className={css.panel} aria-label="Ritmo"><header className={css.panelHead}><h2>Ritmo</h2>
        <div className={css.tabs} role="group" aria-label="Medida do ritmo">{rhythmTabs.map(([id, label]) => <button key={id} type="button" aria-pressed={rhythm === id} onClick={() => setRhythm(id)}>{label}</button>)}</div></header>
        <RhythmChart points={data.rhythm} field={rhythm} format={tab[2]} /></article>
    </section>

    <section className={css.zoe} aria-label="Painel da Zoe">
      <div className={css.zoeCards}>
        <article className={css.card} data-tone="red"><p className={css.cardLabel}><span className={css.icon} data-tone="red"><ShieldAlert size={15} aria-hidden="true" /></span>Valor em risco</p>
          <strong className={css.big} data-tone="red">{money(zoe.valueAtRisk)}</strong><small>{n(zoe.opportunitiesAtRisk)} {zoe.opportunitiesAtRisk === 1 ? "oportunidade" : "oportunidades"}</small></article>
        <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="amber"><Hourglass size={15} aria-hidden="true" /></span>Esperando resposta</p>
          <strong className={css.big}>{n(zoe.waiting)}</strong><small>{n(zoe.waitingLate)} há mais de 30 min</small></article>
        <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="red"><Flame size={15} aria-hidden="true" /></span>Quentes esperando</p>
          <strong className={css.big}>{n(zoe.hotWaiting)}</strong><small>{zoe.hotWaiting ? "responda primeiro" : "nenhum quente esperando"}</small></article>
        <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><Star size={15} aria-hidden="true" /></span>Favoritos</p>
          <strong className={css.big}>{n(zoe.favorites)}</strong><small>prioridades da equipe</small></article>
      </div>
      <Temperatures temps={zoe.temperatures} />
      <article className={css.panel} aria-label="Esperando resposta"><header className={css.panelHead}><h2>Esperando resposta <span className={css.muted}>· quem espera há mais tempo primeiro</span></h2>
        {zoe.waiting > zoe.queue.length && <a className={css.more} href={filterHref("esperando")}>Ver os {n(zoe.waiting)}</a>}</header>
        {zoe.queue.length ? <div className={css.queue}>
          <div className={css.queueScale} aria-hidden="true"><span /><span className={css.scaleTrack}>{rulerMarks.map(([m, label]) => <span key={m} style={{left:rulerPlace(m) * 100 + "%"}}>{label}</span>)}</span><span>espera</span><span>valor</span></div>
          {zoe.queue.map(item => <a key={item.id} className={css.queueRow} href={"#entrada/todos/" + item.id}>
            <span className={css.who}><Avatar name={item.title} decorative /><span><strong>{item.title}</strong><small>{item.summary}</small></span></span>
            <WaitRuler minutes={item.waitMinutes} />
            <span className={css.wait} data-late={item.waitMinutes > 30 || undefined}>{minutesWords(item.waitMinutes)}</span>
            <span className={css.value}>{item.valueCents ? money(item.valueCents) : "—"}</span></a>)}
        </div> : <p className={css.empty}>Ninguém esperando resposta agora.</p>}
      </article>
    </section>

    <section className={css.trio}>
      <article className={css.panel} aria-label="Por WhatsApp"><header className={css.panelHead}><h2>Por WhatsApp</h2><span className={css.muted}>{n(data.perLine.length)}</span></header>
        {data.perLine.length ? <table className={css.table}><thead><tr><th>WhatsApp</th><th>Conversas</th><th>Em risco</th><th>Vendas</th></tr></thead>
          <tbody>{data.perLine.map(x => <tr key={x.id}><td><strong>{x.name}</strong>{x.owner && <small>{x.owner}</small>}</td><td>{n(x.conversations)}</td>
            <td><span className={css.num} data-tone={x.atRisk ? "red" : undefined}>{n(x.atRisk)}</span></td><td><span className={css.num} data-tone={x.sales ? "green" : undefined}>{n(x.sales)}</span></td></tr>)}</tbody></table>
          : <p className={css.empty}>Sem conversas no período.</p>}</article>
      <article className={css.panel} aria-label="Produtos"><header className={css.panelHead}><h2>Produtos</h2><span className={css.muted}>conversas · vendas</span></header>
        {data.products.length ? <ul className={css.products}>{data.products.slice(0, 8).map(p => <li key={p.label}><p><span>{p.label}</span><span>{n(p.conversations)} · <b>{n(p.sales)}</b></span></p>
          {variedProducts && <span className={css.bar}><span style={{width:(p.conversations / maxProduct) * 100 + "%"}} /></span>}</li>)}</ul>
          : <p className={css.empty}>A Zoe mostra aqui os produtos citados nas conversas.</p>}</article>
      <article className={css.panel} aria-label="Trabalho da equipe"><header className={css.panelHead}><h2>Trabalho da equipe</h2><span className={css.muted}>{n(data.team.handled)} de {n(data.team.total)}</span></header>
        <div className={css.ringWrap}><Ring share={data.team.total ? data.team.handled / data.team.total : 0} label="Conversas tratadas no período" /><p className={css.muted}>conversas tratadas</p></div></article>
    </section>
  </>;
}

function Temperatures({temps}) {
  const total = temps.quente + temps.morno + temps.frio;
  return <article className={css.temps} aria-label="Temperatura das conversas de venda"><span>{n(total)} conversas de venda</span>
    <span className={css.tempBar}>{total > 0 && ["quente", "morno", "frio"].map(t => <span key={t} data-temp={t} style={{width:(temps[t] / total) * 100 + "%"}} />)}</span>
    <span className={css.tempLegend}>{[["quente", "quente", "quentes"], ["morno", "morno", "mornos"], ["frio", "frio", "frios"]].map(([t, one, many]) =>
      <a key={t} href={filterHref(many)}><i data-temp={t} />{n(temps[t])} {temps[t] === 1 ? one : many}</a>)}</span></article>;
}
