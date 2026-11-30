"use client";
import {useState} from "react";
import {track} from "./onboarding-events";
import {anotherLine} from "./onboarding-whatsapp";
import {useV2Read, v2Request} from "./v2-client";
import {currentReading, readingView} from "./onboarding-reading.mjs";

/** The first reading: what the API says about it, the way out of every stop, and the real conversations it already has. */
export function useReading({setup, context, go, leave}) {
  const [pending,setPending] = useState("");
  const [error,setError] = useState("");
  const item = currentReading(setup.data.firstReadings);
  const view = readingView({reading:item});
  // The list and the finds are the same resources of the product. Nothing here is made up, and nothing shows before it exists.
  const tick = item?.read ?? 0;
  const shown = ["running","completed"].includes(view.kind);
  const list = useV2Read(shown ? "conversations?limit=9" : null,context,tick,"conversations?limit=9");
  const finds = useV2Read(shown ? "radar?limit=3" : null,context,tick,"radar?limit=3");
  const extras = new Map((setup.data.extras || []).map(extra => [extra.id,extra.state]));
  const numbers = useV2Read(extras.get("internal_numbers") === "done" ? "onboarding/internal-numbers" : null,context,setup.data.version,"onboarding/internal-numbers");
  async function ask(action) {
    if (pending) return;
    if (action === "wait_history") return leave();
    if (action === "other_line") {anotherLine(context);return go("configurar/whatsapp");}
    setPending(action);setError("");
    try {
      await v2Request("diagnostics",{context,method:"POST",key:crypto.randomUUID(),body:{connectionId:item.connectionId}});
      await setup.refresh();
    } catch (failure) {track("step_error","first_reading");setError(failure.message);}
    finally {setPending("");}
  }
  const items = read => read.data?.items ?? read.previousData?.items ?? [];
  return {choices:[],...view,pending,error,ask,conversations:items(list),finds:items(finds),now:null,extras,
    internalNumbers:(numbers.data ?? numbers.previousData)?.numbers?.length || 0};
}
