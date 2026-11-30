"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {claims, setupSteps} from "./onboarding";
import {savedCompany} from "./onboarding-company";
import {experienceOf, rememberExperience, rememberedExperience} from "./onboarding-experience";
import {measureAs, standAt, track} from "./onboarding-events";
import {savedHours} from "./onboarding-hours";
import {currentReading, readingPace} from "./onboarding-reading.mjs";
import {sellerConnects} from "./onboarding-whatsapp";
import {useSetup} from "./onboarding-state";
import {useReadingSettings} from "./reading-settings";
import {v2Request} from "./v2-client";

const slugs = {empresa:"company",horario:"hours",analise:"analysis",whatsapp:"whatsapp",leitura:"first_reading",resultado:"result"};
const hashOf = Object.fromEntries(Object.entries(slugs).map(([slug,id]) => [id,"configurar/" + slug]));
const measured = {company:"company",hours:"hours",whatsapp:"whatsapp",first_reading:"first_reading",result:"result"};
export const go = hash => {window.location.hash = hash;};
const sellerSteps = [{id:"whatsapp",state:"current"}];
const unfinished = item => item.state !== "done";
const clock = new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"});

/** Where the person is, what is saved, how to leave and come back. The looks only draw it. */
export function useSetupFlow({session, route}) {
  const context = session.user.id + "/" + session.workspace.id;
  const manager = session.workspace.role === "manager";
  const asked = slugs[route.split("/")[1]];
  const [leaving,setLeaving] = useState(false);
  const [pace,setPace] = useState(null);
  const [form,setForm] = useState(() => rememberedExperience()?.form === true);
  const [switching,setSwitching] = useState(false);
  const setup = useSetup(context,manager,pace,session.capabilities?.onboarding === true);
  const {data,accept,retry} = setup;
  // A seller has no setup in the API: only the place to connect, where accesses and lines exist.
  const connects = sellerConnects(session);
  // The step of the analysis is drawn only by the standard look: the other two keep their own steps, and the API is told to take the default for them.
  const own = manager ? experienceOf(data?.experience) : "padrao", experience = form ? "padrao" : own, plain = experience === "padrao";
  const asksAnalysis = Boolean(manager && session.capabilities?.readingSettings === true && data?.steps?.some(item => item.id === "analysis"));
  const known = (data?.steps ?? (connects && data ? sellerSteps : [])).filter(item => item.id !== "analysis" || plain);
  const here = id => known.some(item => item.id === id);
  const open = asked === "result" && manager ? "result" : asked && here(asked) ? asked :
    data?.currentStep && here(data.currentStep) ? data.currentStep : known.find(unfinished)?.id ?? known.at(-1)?.id;
  const rhythm = data && open === "first_reading" ? readingPace(currentReading(data.firstReadings)) : null;
  if (rhythm !== pace) setPace(rhythm);
  // The step of WhatsApp changes on the server, by the line itself. Ask for the new state instead of guessing it.
  const onConnected = useCallback(() => retry(),[retry]);

  const analysis = useReadingSettings(context,asksAnalysis && plain);
  // The look that does not draw the analysis skips it once, with the default (7 days, every hour), and the setup goes on.
  const skipped = useRef(false);
  useEffect(() => {
    if (!asksAnalysis || plain || skipped.current || !data?.steps?.some(item => item.id === "analysis" && item.state !== "done" && item.state !== "skipped")) return;
    skipped.current = true;
    setup.change({skip:"analysis"}).catch(() => {skipped.current = false;});
  },[asksAnalysis,plain,data]);
  const origin = manager ? experienceOf(rememberedExperience()?.origin ?? data?.experience) : "padrao";
  const ready = !!data && setup.profile !== undefined;
  // A company from before the sign-up has nothing to set up here.
  const nothing = ready && !known.length;
  useEffect(() => {if (nothing) go("dashboard");},[nothing]);
  const company = ready ? savedCompany(session,setup) : null, hours = ready ? savedHours(setup) : null;
  // The name of the session is of the sign-in. Who changed it here asks for a new one on the way out.
  const renamed = useRef(false);
  renamed.current = !!company && company.name !== session.workspace.name;
  // The trial starts here, when the line connects: the pages ahead ask for the state of the account again.
  useEffect(() => () => {window.dispatchEvent(new Event(renamed.current ? "sa2-session-changed" : "sa2-account-changed"));},[]);
  useEffect(() => {if (ready) measureAs(origin);},[ready,origin]);
  // The address says the step, so the back button of the browser finds it again.
  const placed = useRef(false);
  useEffect(() => {
    if (!ready || !open || placed.current) return;
    placed.current = true;
    if (!asked) window.history.replaceState(window.history.state,"","#" + hashOf[open]);
  },[ready,open,asked]);
  const entered = useRef(false);
  useEffect(() => {
    if (!ready || !open) return;
    if (!entered.current && known.some(item => item.state === "done")) track("resumed",measured[open]);
    entered.current = true;
    track("step_viewed",measured[open]);
    standAt(measured[open]);
    return () => standAt(null);
  },[ready,open]);
  // Asked for the form before the account existed, or on a try that did not reach the server: the account learns it now.
  const told = useRef(false);
  useEffect(() => {
    if (!ready || !form || own === "padrao" || told.current) return;
    told.current = true;
    v2Request("onboarding/experience",{context,method:"PUT",key:crypto.randomUUID(),body:{experience:"padrao"}}).catch(() => {told.current = false;});
  },[ready,form,own,context]);
  async function useForm() {
    if (switching) return;
    setSwitching(true);
    await setup.settle();
    rememberExperience({origin,form:true});
    setForm(true);setSwitching(false);
  }

  const steps = setupSteps.filter(step => here(step.id)).map(step => ({...step,state:known.find(entry => entry.id === step.id).state}));
  const reach = id => go(hashOf[id]);
  async function later() {
    setLeaving(true);
    standAt(null);
    track("left",measured[open]);
    try {await setup.leave();} catch {
      // Leaving never depends on this write: what was not saved stays in this tab.
    }
    go("dashboard");
  }
  const index = steps.findIndex(step => step.id === open);
  const after = id => reach(steps[steps.findIndex(step => step.id === id) + 1]?.id ?? "whatsapp");
  const before = id => {const at = steps.findIndex(step => step.id === id);return at > 0 && here(steps[at - 1].id) && steps[at - 1].id !== "first_reading" ? () => reach(steps[at - 1].id) : undefined;};
  const savedAt = setup.savedAt ? clock.format(new Date(setup.savedAt)) : "";
  return {analysis,asks:session.capabilities?.lines === true && session.capabilities?.teamAccess === true,context,manager,session,setup,data:ready ? data : null,accept,company,hours,name:company?.name ?? session.workspace.name,claims:claims(session),steps,open,index,reach,after,before,later,leaving,onConnected,experience,origin,useForm,switching,
    // Said only about what went to the server. What is being typed is not saved yet, and a refusal is said beside its own button.
    save:["saving","saved"].includes(setup.save) ? {status:setup.save,label:setup.save === "saving" ? "Salvando…" : "Salvo às " + savedAt} : null,
    out:open === "first_reading" ? "Ir para o Dashboard" : "Continuar depois"};
}
