"use client";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {staffRequest} from "../../../lib/staff-client";
import {callLine, callsPath, merge, nextSources, runLine, runsPath, showsCalls, showsRuns} from "../../../lib/logs-rules.mjs";

const PACE = 10000;
/** Newer lines go on top of what is loaded; a line that came again takes its newest state. */
const onTop = (fresh, old) => {const ids = new Set(fresh.map(l => l.id));return [...fresh, ...old.filter(l => !ids.has(l.id))];};
const sourcesOf = f => [showsCalls(f) && "chamadas", showsRuns(f) && "leituras"].filter(Boolean);
async function page(source, f, {before, number = 1, signal} = {}) {
  if (source === "chamadas") {const data = await staffRequest(callsPath(f, before), {signal});return {id:source, lines:data.items.map(callLine), more:data.more, page:number, providers:data.providers, stages:data.stages};}
  const data = await staffRequest(runsPath(f, number), {signal});
  return {id:source, lines:data.items.map(runLine), more:data.page * data.limit < data.total, page:data.page, total:data.total};
}

/** The log as it goes: the two sources read at once and kept as one list, older lines on request, and the new ones on their own while `live`. */
export function useLogs(f, live) {
  const key = [...sourcesOf(f), f.nivel, f.stage, f.provider, f.lane, f.companyId, f.ate].join("|"), latest = useRef(f);
  const [state, setState] = useState({key:"", parts:[], error:null, at:null}), [busy, setBusy] = useState(false), [tick, setTick] = useState(0);
  latest.current = f;
  useEffect(() => {
    const controller = new AbortController(), asked = latest.current;
    Promise.all(sourcesOf(asked).map(s => page(s, asked, {signal:controller.signal}))).then(
      parts => setState(old => ({key, error:null, at:Date.now(), parts:parts.map(part => {
        const known = old.key === key ? old.parts.find(p => p.id === part.id) : null;
        // Without a line in common there is a hole between what came and what was loaded: start again from what came.
        if (!known || (part.lines.length && part.more && !part.lines.some(l => known.lines.some(k => k.id === l.id)))) return part;
        return {...known, providers:part.providers, stages:part.stages, total:part.total, lines:onTop(part.lines, known.lines)};
      })})),
      error => {if (error.name !== "AbortError") setState(old => ({...old, parts:old.key === key ? old.parts : [], key, error}));});
    return () => controller.abort();
  }, [key, tick]);
  const refresh = useCallback(() => setTick(n => n + 1), []);
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => {if (document.visibilityState === "visible") refresh();}, PACE);
    return () => clearInterval(timer);
  }, [live, refresh]);
  const parts = state.key === key ? state.parts : [], lines = useMemo(() => {const all = merge(parts);return f.ate ? all.filter(l => l.at < f.ate) : all;}, [parts, f.ate]);
  const older = async () => {
    setBusy(true);
    try {
      const want = nextSources(parts), came = await Promise.all(want.map(id => {const part = parts.find(p => p.id === id);return page(id, f, id === "chamadas" ? {before:part.lines.at(-1).raw} : {number:part.page + 1});}));
      setState(old => old.key !== key ? old : {...old, error:null, parts:old.parts.map(p => {const next = came.find(c => c.id === p.id);
        return next ? {...p, more:next.more, page:next.page, lines:[...p.lines, ...next.lines.filter(l => !p.lines.some(k => k.id === l.id))]} : p;})});
    } catch (error) {setState(old => ({...old, error}));} finally {setBusy(false);}
  };
  return {lines, loading:state.key !== key, error:state.error, at:state.at, refresh, older, busy, more:parts.some(p => p.more), total:parts.length === 1 ? parts[0].total ?? null : null, providers:parts.find(p => p.id === "chamadas")?.providers ?? [], stages:parts.find(p => p.id === "chamadas")?.stages ?? []};
}
