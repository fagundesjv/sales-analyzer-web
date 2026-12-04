"use client";
import {Avatar, Badge, Button, ButtonLink} from "@content-ventures/design-system/v3";
import {CheckCheck, SearchX} from "lucide-react";
import {money} from "../../lib/operation";
import {inboxHref} from "../../lib/inbox";
import {contactName} from "../../lib/contact-name.mjs";
import {analysisState, riskView} from "../../lib/analysis-rules.mjs";
import {EmptyState} from "../../src/ui/os/empty-state";
import {TemperaturePill} from "./analysis-card";
import {PaceMark} from "./cut-point";
import css from "./radar-action.module.css";

const outcomeWords = {won:"Venda ganha", lost:"Venda perdida", resolved:"Resolvida"};
const stepRank = {agora:0, hoje:1};
const heatRank = {quente:0, morno:1, frio:2};

/** Who needs the company first: the step marked "now", then "today", then the hottest, then the one waiting longest. The API gives the page in no useful order. */
export function urgencyOrder(items) {
  const rank = item => {
    const ready = analysisState(item) === "ready" ? item.analysis : null;
    return [stepRank[ready?.step?.priority] ?? 2, heatRank[ready?.temperature] ?? 3, Date.parse(item.waitingSince ?? "") || Infinity];
  };
  return [...items].sort((a, b) => {
    const x = rank(a), y = rank(b);
    return x[0] - y[0] || x[1] - y[1] || (x[2] === y[2] ? 0 : x[2] < y[2] ? -1 : 1);
  });
}

/** One sentence that says why this person is on the list, in the words of the reading. */
function reasonOf(item) {
  const ready = analysisState(item) === "ready" ? item.analysis : null;
  const risk = ready ? riskView(ready) : null;
  return {
    why: ready?.step?.title || (risk?.has ? risk.text : null) || item.summary,
    detail: ready?.step?.title ? item.summary : null,
    wait: risk?.has && risk.wait ? "Esperando há " + risk.wait : null,
    urgent: ready?.step?.priority === "agora" ? "Responda agora" : ready?.step?.priority === "hoje" ? "Responda hoje" : null,
  };
}

/** The Radar as a list of work: each row says why the person is here and has one button that goes to the conversation. */
export function ActionList({items, closedView, searching, clearFilters}) {
  if (!items.length) return closedView ? <EmptyState icon={SearchX} title={searching ? "Nenhum cliente encontrado" : "Nada neste filtro"}
      description="Volte para quem precisa de você agora." action={<Button variant="secondary" size="sm" onClick={clearFilters}>Limpar filtros</Button>} /> :
    <EmptyState icon={CheckCheck} title="Ninguém esperando por você agora"
      description="Quando um cliente ficar sem resposta ou esfriar, ele aparece aqui."
      action={<ButtonLink href="#entrada" variant="secondary" size="sm">Abrir conversas</ButtonLink>} />;
  const ordered = closedView ? items : urgencyOrder(items);
  const label = closedView ? "Conversas neste filtro" : "Clientes que precisam de você";
  return <section aria-label={label}><ol className={css.list} aria-label={label}>
    {ordered.map((item, index) => {
      const reason = reasonOf(item), done = item.outcome;
      return <li key={item.id} className={css.row} data-first={!closedView && index === 0 || undefined}>
        <span className={css.face}><Avatar name={contactName(item)} decorative /></span>
        <div className={css.text}>
          <p className={css.name}><a className={css.person} href={inboxHref(item.id)}><strong>{contactName(item)}</strong></a>{done ? <Badge tone={done.status === "won" ? "green" : "gray"} dot>{outcomeWords[done.status]}</Badge> :
            reason.urgent ? <Badge tone={reason.urgent === "Responda agora" ? "red" : "amber"} dot>{reason.urgent}</Badge> : <TemperaturePill item={item} />}</p>
          <p className={css.why}>{reason.why}</p>
          {(reason.wait || reason.detail || item.paceCutoff) && <p className={css.meta}>{[reason.wait, reason.detail].filter(Boolean).join(" · ")}<PaceMark cutoff={item.paceCutoff} /></p>}
        </div>
        <div className={css.act}>
          {done?.status === "won" && done.amountCents != null && <span className={css.value}>{money(done.amountCents)}<small>{done.confirmedAt ? "Confirmada" : "A confirmar"}</small></span>}
          <ButtonLink href={inboxHref(item.id)} size="sm" variant={done ? "ghost" : index === 0 ? "primary" : "secondary"}>{done ? "Ver conversa" : "Responder"}</ButtonLink>
        </div>
      </li>;
    })}
  </ol></section>;
}
