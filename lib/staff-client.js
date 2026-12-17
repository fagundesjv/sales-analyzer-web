"use client";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {refusalText} from "./staff-rules.mjs";

export const staffChanged = "sa-staff-changed";
function networkError() {
  return Object.assign(new Error("Não foi possível conectar. Confira a conexão e tente de novo."), {code:"network_error"});
}
/** One door for everything the team's pages ask: /api/admin, with the cookie of the team and no key in sight. */
export async function staffRequest(path, {method = "GET", body, signal} = {}) {
  let response;
  try {
    response = await fetch("/api/admin/" + path, {method, headers:{Accept:"application/json", ...(body === undefined ? {} : {"Content-Type":"application/json"})},
      credentials:"same-origin", cache:"no-store", signal, body:body === undefined ? undefined : JSON.stringify(body)});
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw networkError();
  }
  if (response.status === 204) return;
  const data = await response.json().catch(error => {
    if (signal?.aborted || error.name === "AbortError") throw error;
    return null;
  });
  if (!response.ok || !data) {
    // The session of the team ended: the page goes back to the door. The reading of the session itself says it, and does not announce it to itself.
    if (response.status === 401 && !["session", "auth/session", "auth/activation", "factor"].includes(path) && !signal?.aborted) window.dispatchEvent(new Event(staffChanged));
    if (response.status === 403 && data?.error?.code === "second_factor_required" && !signal?.aborted) window.dispatchEvent(new Event(staffChanged));
    const fail = {code:data?.error?.code, status:response.status, retryAfterSeconds:data?.error?.retryAfterSeconds, message:data?.error?.message};
    throw Object.assign(new Error(refusalText(fail)), {status:response.status, code:fail.code, retryAfterSeconds:fail.retryAfterSeconds});
  }
  return data;
}

/** A read that stays quiet while it loads and says plainly what went wrong. `revision` asks again. */
export function useStaffRead(path, revision = 0, load = staffRequest) {
  const [state, setState] = useState({loading:path !== null, data:null, error:null, path});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (path === null) {setState({loading:false, data:null, error:null, path});return;}
    const controller = new AbortController();
    setState(old => ({loading:true, data:old.path === path ? old.data : null, error:null, path}));
    load(path, {signal:controller.signal}).then(
      data => setState({loading:false, data, error:null, path}),
      error => {if (error.name !== "AbortError") setState(old => ({loading:false, data:old.path === path ? old.data : null, error, path}));});
    return () => controller.abort();
  }, [path, revision, tick, load]);
  const retry = useCallback(() => setTick(x => x + 1), []);
  return useMemo(() => ({...state, retry, ready:!state.loading && !state.error && state.data !== null && state.path === path}), [state, retry, path]);
}

/** An action of the team: one at a time, with its refusal in words. */
export function useStaffAction() {
  const [state, setState] = useState({pending:false, error:null});
  const busy = useRef(false);
  const run = useCallback(async (path, method, body, done) => {
    if (busy.current) return;
    busy.current = true;setState({pending:true, error:null});
    try {
      const data = await staffRequest(path, {method, body});
      busy.current = false;setState({pending:false, error:null});
      done?.(data);
    } catch (error) {
      busy.current = false;setState({pending:false, error:error.message, code:error.code, status:error.status, retryAfterSeconds:error.retryAfterSeconds});
    }
  }, []);
  const clear = useCallback(() => setState({pending:false, error:null}), []);
  return {...state, run, clear};
}
