"use client";
// The first reading, said on every screen while it runs (owner, 01/12/2026: "precisei ficar buscando onde está"). When it ends,
// the same strip opens Conversas. Only the first reading of each number: later readings run quietly every hour.
import {useEffect, useRef, useState} from "react";
import {ButtonLink} from "@content-ventures/design-system/v3";
import {Loader2, CheckCircle2} from "lucide-react";
import {useV2Read} from "../../lib/v2-client";
import {currentReading, readingView} from "../../lib/onboarding-reading.mjs";
import css from "./reading-banner.module.css";

export function ReadingBanner({context, page}) {
  const [tick, setTick] = useState(0);
  const read = useV2Read(context ? "onboarding" : null, context, tick);
  const reading = currentReading(read.data?.firstReadings);
  const view = reading ? readingView({reading}) : null;
  const running = Boolean(view && ["running", "queued"].includes(view.kind));
  const wasRunning = useRef(false), [finished, setFinished] = useState(false);
  useEffect(() => {const timer = setInterval(() => setTick(n => n + 1), running ? 5000 : 60000);return () => clearInterval(timer);}, [running]);
  useEffect(() => {
    if (running) wasRunning.current = true;
    else if (wasRunning.current && view?.kind === "completed") {wasRunning.current = false;setFinished(true);}
  }, [running, view?.kind]);
  // Waiting on Resultados for the reading to end: Conversas opens by itself, it is where the work is.
  useEffect(() => {if (finished && page === "dashboard") window.location.hash = "entrada";}, [finished, page]);
  if (finished) return page === "entrada" ? null : <div className={css.banner} data-tone="done" role="status"><CheckCircle2 size={16} aria-hidden="true" />
    <span><strong>Leitura concluída.</strong> {view?.text}</span><ButtonLink size="sm" variant="primary" href="#entrada">Abrir conversas</ButtonLink></div>;
  if (!running) return null;
  return <div className={css.banner} role="status"><Loader2 size={16} className={css.spin} aria-hidden="true" />
    <span><strong>{view.title}.</strong> {view.progress ? view.progress.label + (view.progress.read ? " (" + view.progress.percent + "%)" : "") : view.text}</span></div>;
}
