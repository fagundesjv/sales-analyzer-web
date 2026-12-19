"use client";
import {useState} from "react";
import css from "./motor.module.css";

const clock = at => new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"}), MIN = 60000;
/**
 * The last hour of the engine by minute, each a bar in parts: what went well, what the reserve answered, what failed. A bar is a button: it says its minute,
 * and choosing it leads to the lines of that moment.
 */
export function Minutes({series, height = 180, chosen = "", onChoose}) {
  const [over, setOver] = useState(null), top = Math.max(4, ...series.map(s => s.calls)), end = s => new Date(Date.parse(s.at) + MIN).toISOString(), said = over ?? series.find(s => end(s) === chosen) ?? null;
  return <div className={css.minutes}>
    <p className={css.said} aria-hidden="true">{said ? <><b>{clock(said.at)}</b>{said.calls} {said.calls === 1 ? "chamada" : "chamadas"}{said.failed ? <em>{said.failed} {said.failed === 1 ? "falhou" : "falharam"}</em> : null}{said.reserve ? <span>{said.reserve} na reserva</span> : null}</> : <><i data-part="ok" />deu certo<i data-part="reserve" />na reserva<i data-part="failed" />falhou</>}</p>
    <div className={css.bars} style={{height}} onMouseLeave={() => setOver(null)}>{series.map(s => {const bad = Math.min(s.failed, s.calls), spare = Math.min(s.reserve, s.calls - bad), fine = s.calls - bad - spare;
      return <button key={s.at} type="button" data-chosen={end(s) === chosen ? "" : undefined} aria-pressed={end(s) === chosen} aria-label={clock(s.at) + ": " + s.calls + " chamadas, " + s.failed + " falhas"} onMouseEnter={() => setOver(s)} onFocus={() => setOver(s)} onBlur={() => setOver(null)}
        onClick={() => onChoose(end(s) === chosen ? "" : end(s))}>{s.calls ? <>{bad > 0 && <i data-part="failed" style={{height:100 * bad / top + "%"}} />}{spare > 0 && <i data-part="reserve" style={{height:100 * spare / top + "%"}} />}{fine > 0 && <i data-part="ok" style={{height:100 * fine / top + "%"}} />}</> : <i data-part="none" />}</button>;})}</div>
    <div className={css.axis} aria-hidden="true">{[0, 15, 30, 45].map(i => <span key={i}>{series[i] ? clock(series[i].at) : ""}</span>)}<span>agora</span></div>
  </div>;
}
