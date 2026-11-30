"use client";
import {Badge, Button} from "@content-ventures/design-system/v3";
import {money} from "../../lib/operation";
import {inboxHref} from "../../lib/inbox";
import {analysisState, citedMessages, isNotCommercial, quotedWords, replyView, riskView, rowTemperature, saleWords, stageWords, stepKindWords, stepPriorityWords, temperatureTones, temperatureWords} from "../../lib/analysis-rules.mjs";
import css from "./analysis.module.css";

/** The temperature of a row of a list or of the Radar: only hot, warm and cold have a colour, and no analysis is no pill. */
export function TemperaturePill({item}) {
  const value = rowTemperature(item);
  return value ? <Badge tone={temperatureTones[value]} dot>{temperatureWords[value]}</Badge> : null;
}

/** The statements of the reading point at messages of the conversation; each one is a link to the message, and the ones the page does not have are left out. */
function Cited({item, ids}) {
  const messages = citedMessages(ids, item.evidence);
  if (!messages.length) return null;
  return <span className={css.cited}>{messages.map((message, index) => <a key={message.externalId} href={inboxHref(item.id) + "/evidencia/" + encodeURIComponent(message.externalId)}
    aria-label={"Ver o trecho citado" + (messages.length > 1 ? " " + (index + 1) : "")}>Ver o trecho</a>)}</span>;
}

/**
 * "Análise da Zoe": what the full reading says of the conversation (`analysis`). Absent field: nothing (the key is off). Null: an earlier reading, said as "ainda não medida", never as a zero.
 * The suggested message is only a draft: it goes to the composer, editable, and the person confirms the sending as for any message.
 */
export function AnalysisCard({item, onUseReply}) {
  const state = analysisState(item);
  if (state === "off") return null;
  if (state === "pending") return <section className={css.card} aria-label="Análise da Zoe"><header className={css.head}><h3>Análise da Zoe</h3></header>
    <p className={css.muted}>Ainda não medida. Esta conversa foi lida antes da análise completa e ganha estes campos na próxima mudança dela.</p></section>;
  const a = item.analysis, risk = riskView(a), reply = replyView(a), step = a.step, sale = a.sale && ["confirmed", "probable", "cancelled"].includes(a.sale.status) ? a.sale : null;
  return <section className={css.card} aria-label="Análise da Zoe">
    <header className={css.head}><h3>Análise da Zoe</h3>
      <span className={css.tags}>{isNotCommercial(a) && <Badge tone="gray">Não comercial</Badge>}
        <Badge tone={temperatureTones[a.temperature]} dot>{temperatureWords[a.temperature]}</Badge>
        {a.stage !== "non_commercial" && stageWords[a.stage] && <span className={css.stage}>{stageWords[a.stage]}</span>}</span></header>
    {a.temperatureReason && <p className={css.reason}>{a.temperatureReason}</p>}
    <dl className={css.rows}>
      <div><dt>Risco</dt><dd>{risk.text}{risk.has && <> <strong>{risk.cause}</strong>{risk.wait && <small> · Esperando há {risk.wait}</small>}</>}</dd></div>
      {step && <div><dt>Próximo passo</dt><dd><span className={css.stepLine}><strong>{step.title}</strong>{stepPriorityWords[step.priority] && <Badge tone={step.priority === "agora" ? "red" : "gray"}>{stepPriorityWords[step.priority]}</Badge>}</span>
        <span>{step.action}</span><small>{stepKindWords[step.kind]}{step.reason ? " · " + step.reason : ""} <Cited item={item} ids={step.evidenceIds} /></small></dd></div>}
      {a.commitment && <div><dt>O que o cliente disse</dt><dd><q>{a.commitment.text}</q> <Cited item={item} ids={a.commitment.evidenceIds} /></dd></div>}
      {a.quoted && <div><dt>Valor citado</dt><dd><strong>{money(a.quoted.amountCents)}</strong><small> · {quotedWords[a.quoted.kind]} <Cited item={item} ids={[a.quoted.evidenceId]} /></small></dd></div>}
      {sale && <div><dt>Venda</dt><dd>{saleWords[sale.status]} <small>· Só vira ganho quando uma pessoa registra o desfecho. <Cited item={item} ids={sale.evidenceIds} /></small></dd></div>}
    </dl>
    {reply.kind === "ready" && <section className={css.reply} aria-label="Mensagem sugerida"><h4>Mensagem sugerida</h4><p>{reply.text}</p>
      {onUseReply ? <Button size="sm" variant="secondary" onClick={() => onUseReply(reply.text)}>Usar na resposta</Button> : <small>O envio de texto está indisponível nesta conversa.</small>}
      <small>Você revisa e confirma antes de enviar. A Zoe nunca envia sozinha.</small></section>}
    {reply.kind === "note" && <p className={css.muted} role="status" aria-label="Mensagem sugerida">{reply.text}</p>}
  </section>;
}
