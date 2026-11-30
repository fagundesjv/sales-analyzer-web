"use client";
import {useEffect} from "react";
import {v2Request} from "./v2-client";

const tabKey = "sa2-usage-tab";
let shown = null;
/** The round of focus now on the screen of this tab (its id), or null. Each signal carries the one that is there when it leaves. */
export function showRound(id) {shown = typeof id === "string" ? id : null;}
/** One id for this tab, kept for as long as the tab lives, so a reload is the same tab and two tabs are two. */
function tabId() {
  try {
    const saved = window.sessionStorage.getItem(tabKey);
    if (saved) return saved;
    const made = crypto.randomUUID();
    window.sessionStorage.setItem(tabKey, made);
    return made;
  } catch {return crypto.randomUUID();}
}
/**
 * The signal of use of a tab: sent when the page opens, every thirty seconds while it is in front, and when it leaves or comes back to the front. Only where the session says so
 * (`capabilities.usage`: the key is on, and never in a support session). The time is counted by the server; the page only says "this tab, in front or not", and which round of focus
 * is on its screen (null when there is none): the server counts the minutes of that round only while it is running. Too many open tabs or a route that is not there stop the signal quietly:
 * it is never worth an error on the screen.
 */
export function useUsagePulse(enabled, context) {
  useEffect(() => {
    if (!enabled || !context) return;
    const clientId = tabId();
    let stopped = false;
    const send = (active, keepalive = false) => {
      if (stopped) return;
      v2Request("usage/pulse", {method:"POST", body:{clientId, active, roundId:shown}, context, keepalive}).catch(error => {if (error.code === "too_many_tabs" || error.status === 404) stopped = true;});
    };
    const tick = () => {if (!document.hidden) send(true);}, change = () => send(!document.hidden), leave = () => send(false, true);
    send(!document.hidden);
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", change);window.addEventListener("pagehide", leave);
    return () => {stopped = true;clearInterval(timer);document.removeEventListener("visibilitychange", change);window.removeEventListener("pagehide", leave);};
  }, [enabled, context]);
}
