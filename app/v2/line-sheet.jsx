"use client";
// The card of one WhatsApp line (owner 30/11: "quando eu clico em WhatsApp não mostra todas as informações"): its state, the
// conversations of the line, how many were already read by Zoe, risk and sales, the last conversations and the readings.
import {Avatar, Badge, ButtonLink} from "@content-ventures/design-system/v3";
import {ArrowLeft, MessageSquare, ScanText, AlertTriangle, Trophy} from "lucide-react";
import {useState} from "react";
import {useV2Read} from "../../lib/v2-client";
import {lineStates as stateWords, useLines} from "../../lib/v2-lines";
import {LineDialog} from "./lines";
import {conversationTotals, timeWords} from "./performance-view";
import {saleActivity} from "./performance-sales";
import {contactName} from "../../lib/contact-name.mjs";
import {ReadState} from "./read-state";
import css from "./overview.module.css";
import m from "./member-sheet.module.css";

const states = {connected:["green","Conectado"], disconnected:["red","Desconectado"], provisioning:["orange","Em preparação"], unavailable:["red","Indisponível"]};
const runWords = {queued:"Na fila", running:"Lendo", completed:"Concluída", failed:"Falhou"};
const when = iso => iso ? new Date(iso).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"}) : "";

export function LineSheet({id, context, session}) {
  const withLines = session?.capabilities?.lines === true;
  const lines = useV2Read(withLines ? "lines" : "connections?limit=100", context);
  const managed = useLines(context, withLines);
  const usage = useV2Read("performance?days=30", context);
  const [managing, setManaging] = useState(false);
  const numbers = useV2Read("overview?days=90&connectionId=" + id, context);
  const recent = useV2Read("conversations?filter=todas&limit=6&connectionId=" + id, context);
  const runs = useV2Read("diagnostics?limit=10&connectionId=" + id, context);
  return <div className={m.sheet}>
    <a className={m.back} href="#whatsapps"><ArrowLeft size={15} aria-hidden="true" />WhatsApps</a>
    <ReadState read={lines}>{data => {
      // The lines of the company (with the "lines" key) or its connections: the same line, two shapes.
      const found = withLines ? (data.lines ?? []).find(x => x.connectionId === id) : data.items.find(x => x.id === id);
      const line = found && (withLines ? {name:found.name, status:found.state === "connected" ? "connected" : found.state} : found);
      const lineState = withLines && found ? stateWords[found.state] : null;
      const members = withLines && found ? found.members ?? [] : [];
      const people = usage.data?.people ?? [];
      if (!line) return <p className={css.empty}>Este WhatsApp não está mais na empresa.</p>;
      const [tone, label] = states[line.status] ?? ["gray", line.status ?? "—"];
      const counts = recent.data?.counts, overview = numbers.data;
      // Every conversation listed already has Zoe's reading; the last reading says how many the line had in its window.
      const last = runs.data?.items.find(run => run.status === "completed")?.report;
      const analysed = counts ? counts.todas : null, total = last?.conversations ?? analysed;
      return <>
        <header className={m.head}><span className={m.mark}><img src="/assets/whatsapp.svg" width="28" height="28" alt="" /></span>
          <div><h1>{line.name || "WhatsApp"}</h1><p><Badge variant="text" tone={lineState ? lineState[0] : tone}>{lineState ? lineState[1] : label}</Badge>
            {found?.owner?.name ? " · Responsável: " + found.owner.name : overview?.perLine[0]?.owner ? " · " + overview.perLine[0].owner : ""}</p></div>
          {withLines && found && <ButtonLink variant="secondary" href={"#whatsapps/" + id} onClick={e => {e.preventDefault();setManaging(true);}}>Gerenciar linha</ButtonLink>}
          <ButtonLink variant="primary" href={"#entrada?whatsapp=" + id}>Abrir conversas</ButtonLink>
        </header>
        <section className={css.cards} aria-label="Números do WhatsApp">
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon}><MessageSquare size={15} aria-hidden="true" /></span>Conversas</p><strong className={css.big}>{total ?? "—"}</strong><small>{last ? "na última leitura" : "no WhatsApp"}</small></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><ScanText size={15} aria-hidden="true" /></span>Já analisadas</p><strong className={css.big}>{analysed ?? "—"}</strong><small>pela Zoe</small></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="red"><AlertTriangle size={15} aria-hidden="true" /></span>Em risco</p><strong className={css.big}>{counts ? counts.em_risco : "—"}</strong><small>{counts ? counts.esperando + " esperando resposta" : ""}</small></article>
          <article className={css.card}><p className={css.cardLabel}><span className={css.icon} data-tone="green"><Trophy size={15} aria-hidden="true" /></span>Vendas</p><strong className={css.big}>{counts ? counts.vendas : "—"}</strong><small>{counts ? counts.quentes + " quentes agora" : ""}</small></article>
        </section>
        {withLines && <article className={css.panel} aria-label="Quem atende"><header className={css.panelHead}><h2>Quem atende</h2><span className={css.muted}>últimos 30 dias</span></header>
          {members.length ? <ul className={m.lines}>{members.map(person => {
            const days = people.find(p => p.userId === person.id)?.days ?? [], sum = key => days.reduce((t, d) => t + (d[key] ?? 0), 0);
            return <li key={person.id}><span><a className={m.name} href={"#equipe/" + person.id}><strong>{person.name}</strong></a>{found?.owner?.id === person.id && <span className={m.tags}><Badge tone="gray">Responsável</Badge></span>}</span>
              <span className={m.stats}><span>{timeWords(sum("activeMs"))} de uso</span><span>{timeWords(sum("focusMs"))} no Foco</span><span>{conversationTotals(days)}</span>
                <span>{saleActivity(days)}</span></span><span /></li>;
          })}</ul> : <p className={css.empty}>Ninguém atende por esta linha ainda. Use "Gerenciar linha" para incluir pessoas.</p>}
        </article>}
        {managing && found && managed.data && <LineDialog line={managed.lines.find(x => x.connectionId === id) ?? found} session={session} context={context}
          refresh={() => {lines.retry();managed.retry();window.dispatchEvent(new Event("sales:line-updated"));}} close={() => setManaging(false)} />}
        <section className={css.duo}>
          <article className={css.panel} aria-label="Últimas conversas"><header className={css.panelHead}><h2>Últimas conversas</h2><a className={css.more} href={"#entrada?whatsapp=" + id}>Ver todas</a></header>
            <ReadState retain read={recent}>{list => list.items.length ? <ul className={m.lines}>{list.items.map(item => <li key={item.id} className={m.convo}>
              <a href={"#entrada/todos/" + item.id}><Avatar name={contactName(item)} decorative /><span><strong>{contactName(item)}</strong><small>{item.summary}</small></span></a></li>)}</ul>
              : <p className={css.empty}>Nenhuma conversa lida neste WhatsApp ainda.</p>}</ReadState></article>
          <article className={css.panel} aria-label="Leituras"><header className={css.panelHead}><h2>Leituras da Zoe</h2></header>
            <ReadState retain read={runs}>{list => list.items.length ? <ul className={m.lines}>{list.items.map(run => <li key={run.id} className={m.run}>
              <span><strong>{when(run.createdAt)}</strong><small>{runWords[run.status] ?? run.status}</small></span>
              <span className={m.stats}>{run.report?.conversations != null && <span>{run.report.conversations} conversas</span>}{run.report?.opportunities != null && <span>{run.report.opportunities} oportunidades</span>}</span></li>)}</ul>
              : <p className={css.empty}>Nenhuma leitura registrada ainda.</p>}</ReadState></article>
        </section>
      </>;
    }}</ReadState>
  </div>;
}
