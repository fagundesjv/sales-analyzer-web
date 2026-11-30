"use client";
import {useId, useState} from "react";
import {Badge, Card, Tooltip} from "@content-ventures/design-system/v3";
import {cardText, emptyAfterCut, impactText, markText, periodLabel, periods, pillLabel, pillText, summaryText, whenText} from "../../lib/cut-point.mjs";
import {useV2Read} from "../../lib/v2-client";
import {Pills} from "../../src/ui/os/pills";
import {ReadState} from "./read-state";
import css from "./cut-point.module.css";

/** "Passou do tempo" stays in the address (?passou=1) and comes back when the page is read again; Conversas and Radar share it. */
export const passedInUrl = () => typeof location !== "undefined" && new URLSearchParams(location.search).get("passou") === "1";
export function rememberPassed(on) {
  const url = new URL(location.href);
  if (on) url.searchParams.set("passou","1");else url.searchParams.delete("passou");
  history.replaceState(history.state,"",url);
}

/** Only where the API says it has the cut point. Without it, nothing of this shows. */
export const hasCutPoint = session => session?.capabilities?.cutPoint === true;

/** The line where the store's usual reply time ran out, at its exact instant in the thread. */
export function CutRule({cutoff, now, empty}) {
  const id = useId();
  return <div className={css.rule} role="group" aria-labelledby={id} data-cutoff="">
    <p className={css.ruleHead}><strong id={id}>{cutoff.title}</strong><time dateTime={cutoff.at}>{whenText(cutoff.at,now)}</time></p>
    <p className={css.ruleText}>{impactText(cutoff)}</p>
    {empty && <p className={css.ruleEmpty}>{emptyAfterCut(cutoff)}</p>}
  </div>;
}

/** The cut inside the conversation: a short rule across the thread with two words in the middle, as a day is drawn. */
export function PaceLine({cycle, minutes, withDate = false}) {
  return <div className={css.line} role="separator" aria-label={pillLabel(cycle,minutes,"Zoe",withDate)} data-pace-cut="">
    <span className={css.pill}><time dateTime={cycle.cutAt}>{pillText(cycle,withDate)}</time></span>
  </div>;
}

/** On a row of a list: it passed, and whether anyone answered yet: green while the customer waits, gray once answered. */
export function PaceMark({cutoff}) {
  if (!cutoff) return null;
  return <span className={css.mark} data-pace-mark={cutoff.answered ? "answered" : "waiting"}><i className={css.markDot} aria-hidden="true" />{markText(cutoff)}</span>;
}

/** "Ponto de corte" of the Dashboard: four numbers, each with one phrase, and the whole 100% under them. */
export function CutPointCard({context}) {
  const [days,setDays] = useState(7);
  // Changing the period keeps what is on the screen until the new numbers come: nothing blinks and nothing moves.
  const read = useV2Read("cut-point?days=" + days,context,0,"cut-point");
  const snapshot = read.data || read.previousData;
  if (!snapshot) return <ReadState read={read} />;
  return <CutPointBody snapshot={snapshot} days={days} setDays={setDays} busy={read.loading} failed={read.error} />;
}
function CutPointBody({snapshot, days, setDays, busy, failed}) {
  const id = useId(), text = cardText(snapshot);
  if (!text) return null;
  return <Card className={css.card} role="region" aria-labelledby={id} aria-busy={busy || undefined} data-pace-credit="" data-days={days}>
    <header className={css.cardHead}>
      <h2 id={id}>Ponto de corte</h2>
      <Tooltip content={text.how}><span className={css.tag} tabIndex={0} data-provisional={text.provisional || undefined}>{text.tag}</span></Tooltip>
      <span className={css.periods}><Pills size="sm" label="Período das vendas" value={String(days)} onChange={value => setDays(Number(value))}
        items={periods.map(day => ({value:String(day),label:periodLabel(day)}))} /></span>
      {text.period && <span className={css.period} aria-live="polite">{text.period}</span>}
    </header>
    {failed && <p className={css.failed} role="alert">Não foi possível trocar o período. Os números abaixo são os de antes.</p>}
    <dl className={css.stats}>
      <div><dt>duração média de uma conversa sem venda</dt><dd className={css.value}>{text.usual}</dd></div>
      {text.neverBack !== null && <div><dt>das conversas sem venda foram abandonadas</dt><dd className={css.value}>{text.neverBack}%</dd></div>}
      {text.zoe && <div data-by="zoe"><dt>{text.zoe.label}</dt><dd className={css.value}>{text.zoe.value}</dd></div>}
      {text.team && <div><dt>{text.team.label}</dt><dd className={css.value}>{text.team.value}</dd></div>}
    </dl>
    {text.split && <p className={css.split} data-cut-split="">
      <span>{text.split.title}</span>
      <Badge tone="red">{text.split.abandoned}</Badge><Badge tone="green">{text.split.seller}</Badge><Badge tone="gray">{text.split.customer}</Badge>
    </p>}
  </Card>;
}

/** The conversation in one line at the top of its reading: whose sale it was, or which side of the cut it is on, and when the cut is. The why waits in the tooltip. */
export function PaceSummary({cutPoint, now}) {
  const id = useId(), text = summaryText(cutPoint,now);
  if (!text) return null;
  return <section className={css.summary} aria-labelledby={id} data-pace-summary="" data-by={text.by ?? undefined}>
    <h4 id={id}><Tooltip content={text.explain}><span className={css.status} tabIndex={0}><Badge variant="text" tone={text.tone} dot>{text.title}</Badge><small>{text.when}</small></span></Tooltip></h4>
  </section>;
}
