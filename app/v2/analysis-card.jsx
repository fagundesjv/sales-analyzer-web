"use client";
import {useState} from "react";
import {Badge, Button, ButtonLink} from "@content-ventures/design-system/v3";
import {Check, Copy, Eye} from "lucide-react";
import {money} from "../../lib/operation";
import {inboxHref} from "../../lib/inbox";
import {analysisState, citedMessages, isNotCommercial, replyView, riskView, rowTemperature, saleWords, temperatureTones, temperatureWords} from "../../lib/analysis-rules.mjs";
import {MemoryLinks, memoryReferences} from "./memory-source";
import css from "./analysis.module.css";

/** The temperature of a row of a list or of the Radar: only hot, warm and cold have a colour, and no analysis is no pill. */
export function TemperaturePill({item}) {
  const value = rowTemperature(item);
  return value ? <Badge tone={temperatureTones[value]} dot>{temperatureWords[value]}</Badge> : null;
}

/** The statements of the reading point at messages of the conversation: small numbered links beside the sentence, never a column of the same words. */
function Cited({item, ids, label = "Trechos da conversa", name}) {
  const messages = citedMessages(ids, item.evidence);
  if (!messages.length) return null;
  return <span className={css.cited} role="group" aria-label={label}>{messages.map((message, index) => <a key={message.externalId} href={inboxHref(item.id) + "/evidencia/" + encodeURIComponent(message.externalId)}
    aria-label={name ? name + " " + (index + 1) : "Ver o trecho citado" + (messages.length > 1 ? " " + (index + 1) : "")} title="Ver na conversa"><Eye size={13} aria-hidden="true" /></a>)}</span>;
}

/**
 * "Análise da Zoe": what the full reading says of the conversation (`analysis`). Absent field: nothing (the key is off). Null: an earlier reading, said as "ainda não medida", never as a zero.
 * The suggested message is only a draft: it goes to the composer, editable, and the person confirms the sending as for any message.
 */
// The suggested message: the live card's look ("Mensagem sugerida", "Usar na resposta") with the Codex suggestion's
// behaviour (26/11): sources of the text, a stale suggestion that never offers its old words, the waiting states and a refresh.
// The live wording for "writing" and "no_quota" (lib/analysis-rules.mjs); the Codex one for a suggestion that is not available yet.
const replyWaiting = {unavailable: "A sugestão desta leitura ainda não está disponível."};
function CopyReply({text}) {
  const [copied, setCopied] = useState(false);
  return <><Button size="sm" variant="primary" onClick={() => navigator.clipboard?.writeText(text).then(() => {setCopied(true);setTimeout(() => setCopied(false),2500);}, () => {})}>
    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? "Copiada" : "Copiar mensagem"}</Button>
    <small className={css.muted}>Cole no WhatsApp do celular.</small></>;
}
/** The suggested message lives in the conversation, right above the reply (owner, 30/11): the words, where they came from, and one button. */
export function ReplyDock({item, onUseReply, onWrite, refresh, update, context, title = "Sugestão da Zoe", children}) {
  const reply = item.analysis?.reply;
  const has = reply && !(reply.state === "unavailable" && !item.pendingRevision);
  // Refused by the quality check (it only postponed, or asked the client to repeat): say so, the team writes this one (owner, 01/12/2026).
  if (!has) return onWrite ? <section className={css.dock} aria-label="Responder">
    {reply?.state === "unavailable" && <p className={css.muted} role="status">A Zoe não achou uma mensagem boa o bastante para esta conversa. Escreva a sua resposta.</p>}
    <div className={css.dockActions} data-alone><Button size="sm" variant="secondary" onClick={onWrite}>Escrever resposta</Button></div></section> : null;
  const stale = Boolean(item.pendingRevision);
  const ready = !stale && reply.state === "ready" && Boolean(reply.text?.trim());
  const memory = memoryReferences(item.analysis?.memorySources), memoryIds = new Set(memory.map(source => source.reference));
  const ids = [...new Set(reply.evidenceIds ?? [])].filter(id => !memoryIds.has(id));
  const evidence = item.evidence ?? [];
  const sources = ids.filter(id => evidence.some(message => message.externalId === id));
  // The V1's layout (conversation-suggestion.tsx): a card with the Zoe, "Não enviada" and the words, the actions in a column beside it.
  return <section className={css.dock} aria-label={title}>
    <div className={css.dockLayout}>
      <div className={css.dockCard}>
        <div className={css.dockIdentity}><img src="/assets/idle_thumbnail.png" width="24" height="24" alt="" />
          <h4 className={css.dockLabel}>{stale ? update?.title || "Sugestão desatualizada" : title}</h4></div>
        {ready ? <p>{reply.text}</p> : <p className={css.muted} role="status">{stale ? update?.message || "Atualize para ver a nova sugestão." : (replyView(item.analysis).kind === "note" ? replyView(item.analysis).text : replyWaiting.unavailable)}</p>}
        {ready && (sources.length < ids.length || (ids.length === 0 && memory.length === 0)) && <small className={css.muted} role="status">Parte das fontes da sugestão está fora desta leitura. Confira a conversa antes de usar o texto.</small>}
        {context && ready && <MemoryLinks context={context} sources={item.analysis?.memorySources} />}
      </div>
      <div className={css.dockActions}>
        {ready ? (onUseReply ? <Button size="sm" variant="primary" onClick={() => onUseReply(reply.text)}>Usar na resposta</Button> : <CopyReply text={reply.text} />)
          : refresh && (stale || reply.state !== "writing") && <Button size="sm" variant="secondary" loading={update?.pending} disabled={update?.pending} onClick={() => refresh()}>{update?.pending ? "Atualizando sugestão" : "Atualizar sugestão"}</Button>}
        {!ready && update?.href && <ButtonLink size="sm" variant="secondary" href={update.href}>{update.label}</ButtonLink>}
        {onWrite && !ready && <Button size="sm" variant="secondary" onClick={onWrite}>Escrever resposta</Button>}
      </div>
    </div>
    {children && <div className={css.dockQuick}>{children}</div>}
  </section>;
}

/** The side of a conversation: what to do now and what the Zoe understood, with the details in sight in a few short lines. */
export function AnalysisCard({item, summary, showReplySources=false}) {
  const state = analysisState(item);
  if (state === "off") return summary ? <section className={css.card} aria-label="O que a Zoe entendeu"><h3 className={css.label}>O que a Zoe entendeu</h3><p className={css.summary}>{summary}</p></section> : null;
  if (state === "pending") return <section className={css.card} aria-label="Análise da Zoe"><h3 className={css.label}>O que a Zoe entendeu</h3>
    {summary && <p className={css.summary}>{summary}</p>}
    <p className={css.muted}>A análise completa chega na próxima mensagem desta conversa.</p></section>;
  const a = item.analysis, risk = riskView(a), step = a.step, outcome = item.outcome;
  const sale = !outcome && a.sale && ["confirmed", "probable", "cancelled"].includes(a.sale.status) ? a.sale : null;
  const urgent = step && ["agora", "hoje"].includes(step.priority);
  const memoryIds=new Set(memoryReferences(a.memorySources).map(source=>source.reference));
  const sources=showReplySources&&!item.pendingRevision&&a.reply?.state==="ready"&&a.reply.text?.trim()
    ? citedMessages(a.reply.evidenceIds,item.evidence).map(row=>row.externalId).filter(id=>!memoryIds.has(id)) : [];
  const facts = [
    sources.length>0 && ["Fontes da sugestão",<Cited item={item} ids={sources} label="Fontes da sugestão" name="Ver fonte" />],
    risk?.has && ["Risco", <>{risk.cause || risk.text}{risk.wait && <small> · esperando há {risk.wait}</small>}</>],
    a.commitment && ["O cliente disse", <><q>{a.commitment.text}</q> <Cited item={item} ids={a.commitment.evidenceIds} /></>],
    a.quoted && ["Valor citado", <><strong>{money(a.quoted.amountCents)}</strong> <Cited item={item} ids={[a.quoted.evidenceId]} /></>],
    sale && ["Venda", <>{saleWords[sale.status]} <Cited item={item} ids={sale.evidenceIds} /></>],
  ].filter(Boolean);
  return <section className={css.card} aria-label="Análise da Zoe">
    {step && <section className={css.next} aria-label="O que fazer agora"><h3 className={css.label}>O que fazer agora</h3>
      <div className={css.step}><span className={css.stepTitle}><strong>{step.title}</strong>{urgent && <Badge tone={step.priority === "agora" ? "red" : "amber"} dot>{step.priority === "agora" ? "Agora" : "Hoje"}</Badge>}</span>
        {step.action && step.action !== step.title && <p>{step.action} <Cited item={item} ids={step.evidenceIds} /></p>}</div>
    </section>}
    <section className={css.understood} aria-label="O que a Zoe entendeu"><header className={css.head}><h3 className={css.label}>O que a Zoe entendeu</h3>
      {isNotCommercial(a) ? <Badge tone="gray">Não é venda</Badge> : <Badge tone={temperatureTones[a.temperature]} dot>{temperatureWords[a.temperature]}</Badge>}</header>
      {summary ? <p className={css.summary}>{summary}</p> : a.temperatureReason && <p className={css.summary}>{a.temperatureReason}</p>}
      {facts.length > 0 && <dl className={css.facts}>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    </section>
  </section>;
}
