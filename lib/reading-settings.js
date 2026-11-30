"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {choiceOf, sameChoice} from "./reading-settings.mjs";
import {v2Request} from "./v2-client";

/**
 * The analysis of the company (GET and PUT /reading-settings): what is chosen, what holds now, the draft being edited and the save with its version.
 * Another person saving first (409) is not an error of this one: the screen reads the current choice again and says so.
 */
export function useReadingSettings(context, enabled = true) {
  const [state, setState] = useState({data:null, error:null}), [draft, setDraft] = useState(null), [pending, setPending] = useState(false), [problem, setProblem] = useState(null), [notice, setNotice] = useState(null), [tick, setTick] = useState(0);
  const started = useRef(false), saving = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    v2Request("reading-settings", {context, signal:controller.signal}).then(value => {
      if (controller.signal.aborted) return;
      setState({data:value, error:null});
      // The first read starts the draft; a later read (after a conflict) starts it over from what is chosen now.
      const first = !started.current;started.current = true;
      setDraft(old => first || old === null ? choiceOf(value) : old);
    }, error => {if (!controller.signal.aborted) setState({data:null, error});});
    return () => controller.abort();
  }, [context, enabled, tick]);
  const reload = useCallback(() => {started.current = false;setTick(x => x + 1);}, []);
  const save = useCallback(async () => {
    if (saving.current || !state.data || !draft) return false;
    saving.current = true;setPending(true);setProblem(null);setNotice(null);
    try {
      const value = await v2Request("reading-settings", {context, method:"PUT", key:crypto.randomUUID(), body:{version:state.data.version, cadenceMinutes:draft.cadenceMinutes, dailyTime:draft.dailyTime, windowDays:draft.windowDays}});
      setState({data:value, error:null});setDraft(choiceOf(value));
      return true;
    } catch (error) {
      if (error.code === "reading_settings_conflict") {setNotice("Outra pessoa mudou a análise. Esta é a escolha de agora.");reload();}
      else setProblem(error.message);
      return false;
    } finally {saving.current = false;setPending(false);}
  }, [context, state.data, draft, reload]);
  const data = state.data;
  return {data, error:state.error, draft, setDraft, pending, problem, notice, save, reload, changed:Boolean(data && draft && !sameChoice(draft, choiceOf(data)))};
}
