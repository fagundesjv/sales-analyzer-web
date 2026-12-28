"use client";
import {useRef, useState} from "react";
import {track} from "./onboarding-events";
import {anotherLine} from "./onboarding-whatsapp";
import {useV2Read, v2Request} from "./v2-client";
import {currentReading, readingView} from "./onboarding-reading.mjs";

// A paired line can already have a report. Opening it must never spend another
// reading. Only an explicit action starts a job, and a concurrent job is reused.
export function useReadingRequest(setup,context,connectionId) {
  const [pending,setPending] = useState("");
  const [error,setError] = useState("");
  const intent = useRef(null);
  async function start(action) {
    if (pending || !connectionId) return false;
    setPending(action);setError("");
    if (intent.current?.line !== connectionId) intent.current = {line:connectionId,key:crypto.randomUUID()};
    const request = intent.current;
    try {
      if (!request.accepted) {
        try {
          await v2Request("diagnostics",{context,method:"POST",key:request.key,body:{connectionId}});
        } catch (failure) {
          if (failure.code !== "diagnostic_already_active") {
            if (failure.status >= 400 && failure.status < 500) intent.current = null;
            throw failure;
          }
        }
        request.accepted = true;
      }
      await setup.refresh();
      intent.current = null;
      return true;
    } catch (failure) {
      track("step_error","first_reading");setError(failure.message);
      return false;
    } finally {setPending("");}
  }
  return {start,pending,error};
}

/** The first reading: what the API says about it, the way out of every stop, and the real conversations it already has. */
export function useReading({setup, context, go, leave}) {
  const item = currentReading(setup.data.firstReadings);
  const {start,pending,error} = useReadingRequest(setup,context,item?.connectionId);
  const view = readingView({reading:item});
  const tick = item?.read ?? 0;
  const shown = ["running","completed"].includes(view.kind);
  const finds = useV2Read(shown ? "radar?limit=3" : null,context,tick,"radar?limit=3");
  const extras = new Map((setup.data.extras || []).map(extra => [extra.id,extra.state]));
  const numbers = useV2Read(extras.get("internal_numbers") === "done" ? "onboarding/internal-numbers" : null,context,setup.data.version,"onboarding/internal-numbers");
  async function ask(action) {
    if (pending) return;
    if (action === "wait_history") return leave();
    if (action === "other_line") {anotherLine(context);return go("configurar/whatsapp");}
    return start(action);
  }
  const items = read => read.data?.items ?? read.previousData?.items ?? [];
  return {choices:[],...view,pending,error,ask,line:item?.connectionId,diagnostic:item?.diagnosticId,finds:items(finds),extras,
    internalNumbers:(numbers.data ?? numbers.previousData)?.numbers?.length || 0};
}
