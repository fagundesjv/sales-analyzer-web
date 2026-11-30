"use client";
import {Field, TimeField} from "@content-ventures/design-system/v3";
import {blockedWords, cadenceLabel, cadences, closedHoursWords, coverageLine, dayStrip, effectiveLine, heatmap, heatmapTitle, openHoursOf, perDayLine, sinceLine, windowLabel, windowSaid, windows, cadenceSaid} from "../../lib/reading-settings.mjs";
import {daySpan} from "../../lib/company-profile.mjs";
import css from "./reading-settings.module.css";

function Choice({label, children, columns}) {
  return <div className={css.group}><span className={css.groupLabel} id={"group-" + label.replace(/\W+/g, "-")}>{label}</span><div className={css.chips} role="radiogroup" aria-labelledby={"group-" + label.replace(/\W+/g, "-")} data-columns={columns}>{children}</div></div>;
}

/**
 * The two choices of the analysis, as the design has them: how much history and how often. A frequency the server does not allow stays on the screen, off, with the reason in words;
 * the draft keeps the person's choice, and what holds now is said beside it, never in place of it.
 */
export function ReadingChoice({data, draft, setDraft, editable = true, hint = true}) {
  const blocked = data.cadences.find(item => !item.allowed), line = effectiveLine({...data, cadenceMinutes:draft.cadenceMinutes, effective:draft.cadenceMinutes === data.cadenceMinutes ? data.effective : {cadenceMinutes:data.cadences.find(item => item.minutes === draft.cadenceMinutes)?.readsAs ?? draft.cadenceMinutes, windowDays:draft.windowDays, reason:data.effective.reason}});
  return <div className={css.choice}>
    <Choice label="Quanto do histórico" columns="5">
      {windows.map(days => <button key={days} type="button" role="radio" className={css.chip} aria-checked={draft.windowDays === days} aria-label={windowSaid(days)} disabled={!editable} onClick={() => setDraft({...draft, windowDays:days})}>{windowLabel(days)}</button>)}
    </Choice>
    <Choice label="De quanto em quanto tempo" columns="3">
      {cadences.map(minutes => {
        const item = data.cadences.find(entry => entry.minutes === minutes), allowed = item?.allowed !== false;
        return <button key={minutes} type="button" role="radio" className={css.chip} aria-checked={draft.cadenceMinutes === minutes} disabled={!editable || !allowed} title={allowed ? undefined : blockedWords[data.effective.reason] ?? blockedWords.unknown} onClick={() => setDraft({...draft, cadenceMinutes:minutes})}>{cadenceLabel(minutes)}</button>;
      })}
    </Choice>
    {draft.cadenceMinutes === 1440 && <div className={css.time}><Field id="reading-time" label="Horário da leitura">{({id, describedBy}) => <TimeField id={id} value={draft.dailyTime} step={30} describedBy={describedBy} disabled={!editable} onChange={dailyTime => setDraft({...draft, dailyTime})} />}</Field></div>}
    {blocked && <p className={css.note} data-kind="blocked">{blockedWords[data.effective.reason] ?? blockedWords.unknown}</p>}
    {line && <p className={css.note} data-kind="effective" role="status">{line} <span>A sua escolha fica guardada: quando o motivo passa, ela volta sozinha.</span></p>}
    {hint && !blocked && !line && <p className={css.note}>{closedHoursWords}</p>}
  </div>;
}

/** What is read and where it stands, for the Ajustes: coverage and since when each line has messages. */
export function ReadingFacts({data}) {
  const coverage = coverageLine(data.coverage), lines = data.lines.map(line => sinceLine(line.name, line.historySince)).filter(Boolean);
  if (!coverage && !lines.length) return null;
  return <ul className={css.facts} aria-label="O que já foi lido">{coverage && <li>{coverage}</li>}{lines.map(text => <li key={text}>{text}</li>)}</ul>;
}

/** The picture of the choice: the days of history read and the hours of the day when the Zoe comes back, the store's opening behind them. */
export function AnalysisScene({data, draft, hours, compact = false, now = new Date()}) {
  const reads = data.cadences.find(item => item.minutes === draft.cadenceMinutes)?.readsAs ?? draft.cadenceMinutes, strip = dayStrip(reads, draft.dailyTime, openHoursOf(hours, daySpan)), weeks = heatmap(draft.windowDays, now), text = heatmapTitle(draft.windowDays, now);
  const day = <section className={css.card} aria-label="Em que horas">
    <h3>{draft.cadenceMinutes === 1440 ? "Uma vez por dia" : "A cada " + cadenceLabel(reads).replace(/^1 /, "1 ")}</h3>
    <p>{perDayLine(strip)}</p>
    <div className={css.strip} role="img" aria-label={perDayLine(strip) + (draft.cadenceMinutes === 1440 ? ", às " + draft.dailyTime : "")}>{strip.cells.map(cell => <i key={cell.hour} data-open={cell.open === null ? undefined : cell.open} data-dot={cell.dot}>{cell.dot && <b />}</i>)}</div>
    <div className={css.hoursScale} aria-hidden="true"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
  </section>;
  if (compact) return day;
  return <div className={css.scene}>
    <section className={css.card} aria-label="Quanto do histórico">
      <h3>{text.title}</h3><p>{text.from}</p>
      <div className={css.heat} role="img" aria-label={text.title + ". " + text.from}>
        <div className={css.weekdays} aria-hidden="true">{["seg", "", "qua", "", "sex", "", "dom"].map((label, i) => <span key={i}>{label}</span>)}</div>
        {weeks.map((week, w) => <div key={w} className={css.week}>{week.map((cell, d) => cell ? <i key={d} data-state={cell.state} /> : <em key={d} />)}</div>)}
      </div>
      <hr />
      {day}
    </section>
    <p className={css.zoe}><img src="/assets/idle_thumbnail.png" alt="" width="28" height="28" /><span>Leio o que o WhatsApp entregar. Se o celular só tiver 20 dias de conversa, começo dali e aviso.</span></p>
  </div>;
}
