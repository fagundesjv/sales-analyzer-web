"use client";
import {useState} from "react";
import {dayKeys, hoursData, isWholeDay, profileIssue, sameTimes, suggestedHours, wholeDay, zones} from "./company-profile.mjs";
import {keepDraft, keptDraft} from "./onboarding-drafts";
import {track} from "./onboarding-events";
import {simpleHours} from "./onboarding-week.mjs";

function localHours() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {...suggestedHours(),...(zones.some(([id]) => id === zone) ? {timezone:zone} : {})};
}
/** What is saved of the hours, in the shape the form edits. */
export function savedHours({profile}) {
  if (!profile?.hours || profile.hoursConfigured === false) return null;
  return {timezone:profile.hours.timezone ?? "America/Sao_Paulo",days:dayKeys.map(key => {
    const day = profile.hours.days[key];
    return {open:day.open,start:day.start ?? "",end:day.end ?? "",pause:day.pause === true,pauseStart:day.pauseStart ?? "",pauseEnd:day.pauseEnd ?? ""};
  })};
}
export const hoursDraft = setup => keptDraft(setup.context,"hours") || savedHours(setup) || localHours();

export function useHours({setup, next}) {
  const [draft,setDraft] = useState(() => hoursDraft(setup));
  const [detailed,setDetailed] = useState(() => !simpleHours(hoursDraft(setup)));
  const [issue,setIssue] = useState(null);
  const [pending,setPending] = useState("");
  const [error,setError] = useState("");
  function put(after) {
    setDraft(after);setIssue(null);setError("");
    keepDraft(setup.context,"hours",after);
  }
  const change = (key,value) => put({...draft,[key]:value});
  const simple = simpleHours(draft);
  const whole = !!simple && isWholeDay(simple);
  // Said at once, beside the field: waiting for the button would let a whole week be filled wrong.
  const order = simple && simple.days.some(Boolean) && simple.start && simple.start === simple.end ? sameTimes : undefined;
  const turns = simple && !whole && simple.start && simple.end && simple.end < simple.start ? "Fecha às " + simple.end + " do dia seguinte." : undefined;
  function changeSimple(part) {
    const value = {...simple,...part};
    put({...draft,days:draft.days.map((day,i) => ({...day,open:value.days[i],start:value.start,end:value.end,pause:false}))});
  }
  const setWhole = on => changeSimple(on ? {start:wholeDay.start,end:wholeDay.end} : {start:"08:00",end:"18:00"});
  // A ready-made week: it is written and confirmed in one go.
  const confirm = after => {setDraft(after);return finish("save",after);};
  async function finish(kind, value = draft) {
    if (pending) return;
    setError("");
    if (kind === "save") {
      const found = profileIssue("hours",hoursData(value),true);
      if (found) {track("step_error","hours");setIssue(found);return;}
    }
    setPending(kind);
    try {
      if (kind === "save") {
        await setup.saveProfile("hours",() => hoursData(value));
        await setup.refresh();
        keepDraft(setup.context,"hours",null);
        track("step_completed","hours");
      } else await setup.change({skip:"hours"});
      next();
    } catch (failure) {track("step_error","hours");setError(failure.message);setPending("");}
  }
  return {draft,change,simple,changeSimple,whole,setWhole,turns,detailed:detailed || !simple,openDetailed:() => setDetailed(true),closeDetailed:simple ? () => setDetailed(false) : undefined,
    order,issue,error,pending,confirm,submit:event => {event?.preventDefault();return finish("save");},skip:() => finish("skip")};
}
