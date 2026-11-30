"use client";
import {useEffect, useState} from "react";
import {staffRequest} from "../../lib/staff-client";
import {leaveSupportTab, supportReturn} from "../../lib/support-mode";
import {supportBar} from "../../lib/staff-rules.mjs";
import css from "./support-bar.module.css";

/** Leaving ends the ticket on the server (when the team's login still stands) and goes back to where the person came from. */
export async function leaveSupport() {
  try {await staffRequest("support", {method:"DELETE"});} catch { /* the ticket ends by itself; the tab leaves anyway */ }
  const back = supportReturn();
  leaveSupportTab();
  window.location.assign(back);
}

/** Fixed on top of every page of the company while the team is in it: where, as whom, how long, and the way out. */
export function SupportBar({session}) {
  const [now, setNow] = useState(() => Date.now()), [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(tick);
  }, []);
  const bar = supportBar(session, now);
  return <div className={css.bar} role="region" aria-label="Modo suporte" data-support={bar.looking ? "inspect" : "operate"} data-soon={bar.soon ? "" : undefined}>
    <span className={css.text}>{bar.text}</span>
    <span className={css.time} role="timer">{bar.time}</span>
    <span className={css.warn} role="status">{bar.soon && bar.left > 0 ? bar.time : ""}</span>
    <button type="button" className={css.leave} disabled={leaving} onClick={() => {setLeaving(true);leaveSupport();}}>Sair do suporte</button>
  </div>;
}

/** What a tab in support mode shows when the ticket is gone: never the customers' sign in. */
export function SupportEnded() {
  return <main className={css.ended}>
    <h1>A sessão de suporte terminou.</h1>
    <p><a href={supportReturn()} onClick={() => leaveSupportTab()}>Voltar à Central</a></p>
  </main>;
}
