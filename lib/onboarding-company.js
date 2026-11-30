"use client";
import {useEffect, useRef, useState} from "react";
import {focusField} from "@content-ventures/design-system/v3";
import {formatCnpj} from "./official/cnpj";
import {format, limits, profileIssue} from "./company-profile.mjs";
import {keepDraft, keptDraft} from "./onboarding-drafts";
import {track} from "./onboarding-events";
import {presence, tooLong} from "./onboarding-names.mjs";
import {segmentLabel, segmentOf, segments} from "./onboarding-segments.mjs";

export {segments};
export const cnpjMask = {format:formatCnpj, characters:/[a-z0-9]/i, limit:14};
export const companyLabels = {name:"Nome da empresa",segment:"Segmento",presence:"Site ou Instagram",cnpj:"CNPJ"};
const ids = {name:"setup-nome",segment:"setup-segmento",presence:"setup-presenca",cnpj:"setup-cnpj"};
// One field for both: the Instagram comes first when the profile has the two.
const placeOf = online => online?.instagram || (online?.website ?? "").replace(/^https?:\/\//,"").replace(/\/$/,"");

/** What is saved of the company. */
export function savedCompany(session, {profile, data}) {
  return {name:profile?.contact?.name || session.workspace.name,segment:segmentLabel(data.segment),presence:placeOf(profile?.online),cnpj:format("cnpj",profile?.contact?.cnpj ?? "")};
}

export function useCompany({session, setup, next, summary = true}) {
  const {context} = setup;
  const [form,setForm] = useState(() => ({...savedCompany(session,setup),...keptDraft(context,"company")}));
  const [sent,setSent] = useState(0);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [focus,setFocus] = useState(null);
  const cnpj = form.cnpj ? profileIssue("contact",{name:form.name || "x",cnpj:form.cnpj,phone:"",email:""}) : null;
  const over = {name:tooLong(form.name,limits.name),presence:tooLong(form.presence,limits.website)};
  const problems = {name:form.name.trim().length < 2 ? "Informe o nome da empresa." : over.name,presence:presence(form.presence).error || over.presence,
    cnpj:cnpj?.field === "cnpj" ? cnpj.message : ""};
  const invalid = Object.keys(problems).filter(key => problems[key]).map(key => ({id:ids[key],label:companyLabels[key],message:problems[key]}));
  function change(key, value) {
    const after = {...form,[key]:value};
    setForm(after);setError("");
    keepDraft(context,"company",after);
  }
  const size = [...form.name.trim()].length;
  const field = key => ({id:ids[key],label:companyLabels[key],value:form[key],set:value => change(key,value),
    error:(sent > 0 ? problems[key] : over[key]) || undefined,
    hint:key === "name" && !over.name && size > limits.name - 10 ? size + " de " + limits.name : undefined,
    focus:{onFocus:() => setFocus(key),onBlur:() => setFocus(null)}});
  async function write() {
    const before = savedCompany(session,setup), named = form.name.trim(), done = setup.data.steps.find(step => step.id === "company")?.state === "done";
    // The name alone already says the company was seen: it is written even when nothing changed, until the step is done.
    if (!done || named !== before.name || form.cnpj !== before.cnpj)
      await setup.saveProfile("contact",({contact}) => ({name:named,cnpj:format("cnpj",form.cnpj),phone:format("phone",contact.phone ?? ""),email:contact.email ?? ""}));
    if (form.presence.trim() !== before.presence) await setup.saveProfile("online",({online}) => {
      const {error:none,...typed} = presence(form.presence);
      const rest = {website:online.website ?? "",instagram:online.instagram ?? "",facebook:online.facebook ?? "",linkedin:online.linkedin ?? ""};
      return {...rest,[rest.instagram ? "instagram" : "website"]:"",...typed};
    });
    if (form.segment !== before.segment) await setup.change({segment:segmentOf(form.segment)});
    else await setup.refresh();
    keepDraft(context,"company",null);
  }
  // Leaving for later keeps what is right. What is wrong stays in this tab.
  const last = useRef(null);
  last.current = async () => {if (keptDraft(context,"company") && !invalid.length) await write();};
  useEffect(() => {
    setup.onLeave(() => last.current());
    return () => setup.onLeave(null);
  },[]);
  async function submit(event) {
    event?.preventDefault();
    if (pending) return;
    setSent(n => n + 1);setError("");
    if (invalid.length) {track("step_error","company");if (invalid.length === 1 || !summary) focusField(invalid[0].id);return;}
    setPending(true);
    try {
      await write();
      track("step_completed","company");
      next();
    } catch (failure) {track("step_error","company");setError(failure.message);setPending(false);}
  }
  return {form,field,focus,sent,summary:summary && sent > 0 && invalid.length > 1 ? invalid : null,submit,pending,error};
}
