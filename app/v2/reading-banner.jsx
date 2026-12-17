"use client";
// The first reading, said on every screen while it runs (owner, 01/12/2026: "precisei ficar buscando onde está"). When it ends,
// the same strip opens Conversas. Only the first reading of each number: later readings run quietly every hour.
import {useEffect, useState} from "react";
import {ButtonLink} from "@content-ventures/design-system/v3";
import {Loader2, CheckCircle2} from "lucide-react";
import {useV2Read} from "../../lib/v2-client";
import {currentReading, readingLines, readingView} from "../../lib/onboarding-reading.mjs";
import css from "./reading-banner.module.css";

import {DetailRows} from "../../src/ui/os/detail";
export function ReadingLines({items}){
  const rows=readingLines(items);
  return rows.length?<div role="group" aria-label="Análise por WhatsApp"><DetailRows items={rows}/></div>:null;
}

export function ReadingBanner({context, page}) {
  const [tick, setTick] = useState(0);
  const read = useV2Read(context ? "onboarding" : null, context, tick,"onboarding");
  const lines=(read.data??read.previousData)?.firstReadings;
  const reading = currentReading(lines);
  const view = reading ? readingView({reading}) : null;
  const multiple=lines?.length>1;
  const running = Boolean(view && (["running","queued"].includes(view.kind)||(multiple&&reading.stage==="empty"&&reading.resumesAt)));
  const [started, setStarted] = useState(false);
  useEffect(() => {const timer = setInterval(() => setTick(n => n + 1), running ? 5000 : 60000);return () => clearInterval(timer);}, [running]);
  useEffect(()=>{if(running)setStarted(true);},[running]);
  const finished=started&&view?.kind==="completed";
  const problem=multiple&&["hold","failed"].includes(view?.kind);
  useEffect(() => {if (finished && page === "dashboard") window.location.hash = "entrada";}, [finished, page]);
  if(!running&&!problem&&(!finished||page==="entrada"))return null;
  if(multiple)return <div role="status" className={css.banner} data-tone={finished?"done":undefined}>
    <div className={css.lines}>
      <strong>{finished?"Análise concluída":problem?"Uma linha precisa de atenção":"Análise dos WhatsApps"}</strong>
      <ReadingLines items={lines}/>
      <ButtonLink size="sm" variant="primary" href={finished?"#entrada":"#configurar/leitura"}>{finished?"Abrir conversas":"Ver análise por linha"}</ButtonLink>
    </div>
  </div>;
  if (finished) return <div className={css.banner} data-tone="done" role="status"><CheckCircle2 size={16} aria-hidden="true" />
    <span><strong>Leitura concluída.</strong> {view?.text}</span><ButtonLink size="sm" variant="primary" href="#entrada">Abrir conversas</ButtonLink></div>;
  return <div className={css.banner} role="status"><Loader2 size={16} className={css.spin} aria-hidden="true" />
    <span><strong>{view.title}.</strong> {view.progress ? view.progress.label + (view.progress.read ? " (" + view.progress.percent + "%)" : "") : view.text}</span></div>;
}
