"use client";
import {useEffect, useState} from "react";
import {Button, StepperCompact} from "@content-ventures/design-system/v3";
import {inboxHref} from "../../../lib/inbox";
import {resultTour} from "../../../lib/onboarding";
import {useV2Read, v2Request} from "../../../lib/v2-client";
import s from "./tour.module.css";

const key = context => "sa2/tour/" + context;
const changed = "sa2-tour";
function read(context) {
  try {
    const step = Number(sessionStorage.getItem(key(context)));
    return sessionStorage.getItem(key(context)) !== null && [0,1,2].includes(step) ? step : null;
  } catch {return null;}
}
function write(context, step) {
  try {
    if (step === null) sessionStorage.removeItem(key(context));
    else sessionStorage.setItem(key(context),String(step));
  } catch {}
  window.dispatchEvent(new Event(changed));
}
export const startTour = (context, step = 0) => write(context,step);

const steps = [{id:"radar",label:"Conversas"},{id:"conversa",label:"Conversa"},{id:"ganho",label:"Ganho"}];
const texts = [
  ["Escolha quem retomar","As conversas com venda em risco ficam aqui. Abra a primeira."],
  ["Leia o que travou a venda","Veja o que fazer agora e registre o desfecho."],
  ["Registre o ganho","Fechou? Use Desfecho e informe o valor. A venda entra em Ganhos depois que o gestor confirma."],
];

/** Radar, conversation, win: three steps beside the real screens, once per person and always possible to skip. */
export function ResultTour({page, context,record=true}) {
  const [step,setStep] = useState(() => read(context));
  useEffect(() => {
    const sync = () => setStep(read(context));
    window.addEventListener(changed,sync);
    return () => window.removeEventListener(changed,sync);
  },[context]);
  const here = {radar:["radar","oportunidades","entrada"],conversa:["entrada","conversa"],ganho:["entrada","conversa","resultados"]};
  const visible = step !== null && here[steps[step].id].includes(page);
  const first = useV2Read(visible && step === 0 ? "radar?order=result&limit=1" : null,context);
  if (!visible) return null;
  // The choice to leave is kept on the server, so it does not come back on another device.
  function finish() {
    write(context,null);
    if(record)v2Request("onboarding/tours/" + resultTour,{context,method:"POST",key:crypto.randomUUID(),body:{}}).catch(() => {});
  }
  const target = first.data?.items[0]?.id;
  const [title,text] = step===0&&!first.loading&&!target
    ? ["Conheça as conversas","Você pode acompanhar o tour mesmo sem abrir uma conversa."] : texts[step];
  return <aside className={s.tour} aria-label="Primeiros passos">
    <StepperCompact steps={steps} current={step} label="Primeiros passos" showNext={false} />
    <div role="status"><h2>{title}</h2><p>{text}</p></div>
    <div className={s.actions}><Button variant="ghost" size="sm" onClick={finish}>Pular</Button>
      {step === 0 ? <Button variant="primary" size="sm" disabled={first.loading} onClick={() => {write(context,1);if(target)window.location.hash = inboxHref(target).slice(1);}}>{target?"Abrir a primeira":"Próximo"}</Button> :
        step === 1 ? <Button variant="primary" size="sm" onClick={() => write(context,2)}>Próximo</Button> :
        <Button variant="primary" size="sm" onClick={() => {finish();window.location.hash = "resultados";}}>Ver Ganhos</Button>}</div>
  </aside>;
}
