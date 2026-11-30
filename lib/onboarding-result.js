"use client";
import {useEffect} from "react";
import {inboxHref} from "./inbox";
import {track} from "./onboarding-events";
import {lastMessages, resultView, waitsForAnswer, when} from "./onboarding-result.mjs";
import {finishedReading} from "./onboarding-reading.mjs";
import {useV2Read} from "./v2-client";

/** The result, the conversation it starts with and where its button goes. */
export function useResult({setup, context, go, startTour}) {
  // The seller's turn first, then the highest value, then who waits for longer: the API sorts, nothing is sorted here.
  const radar = useV2Read("radar?order=result&limit=3",context);
  useEffect(() => {track("result_opened");},[]);
  const reading = finishedReading(setup.data.firstReadings);
  const view = resultView(reading?.report ?? {},radar.data?.items ?? []);
  // What comes next is only read alone where someone turned the schedule on.
  const schedule = useV2Read(view.kind === "none" && reading ? "connections/" + reading.connectionId + "/diagnostic-schedule" : null,context);
  // Without a ready answer, the place is for what the customer wrote last.
  const path = view.first && !view.reply && view.kind !== "none" ? "conversations/" + view.first.id : null;
  const detail = useV2Read(path,context), attendance = useV2Read(view.first && view.kind !== "none" ? "conversations/" + view.first.id + "/attendance" : null,context);
  // What was read is enough to show. What was sent from here joins it when the route answers.
  const thread = detail.data && !attendance.loading ? lastMessages(detail.data,attendance.data?.messages).map(message => ({...message,when:when(message.at)})) : [];
  const message = thread.find(item => item.mark) ?? null;
  function open() {
    if (view.kind === "none") {go("entrada");return;}
    if (!view.first) {startTour(context);go("radar");return;}
    startTour(context,1);
    go(inboxHref(view.first.id).slice(1));
  }
  const asking = !!path && (detail.loading || attendance.loading);
  return {radar,...view,action:attendance.data?.available === true && view.answer ? view.answer : view.action,message,thread,sub:view.kind === "read" || !view.sub ? view.sub : asking ? undefined : waitsForAnswer(view.first,thread) ? "Comece por quem está esperando resposta." : view.sub,
    note:view.kind !== "none" || schedule.loading ? undefined : schedule.data?.enabled === true ? "As próximas conversas entram na leitura sozinhas." : "Para ler as próximas, peça uma nova leitura quando quiser.",looking:asking,open,all:() => {startTour(context);go("radar");},waiting:radar.loading && !view.first && view.kind !== "none"};
}
