"use client";
import {useEffect, useState} from "react";
import {ButtonLink} from "@content-ventures/design-system/v3";
import {experienceFromPath, rememberExperience, rememberedExperience} from "../../../lib/onboarding-experience";
import {measureAs, track} from "../../../lib/onboarding-events";
import {closedText, useSignUp} from "../../../lib/onboarding-signup";
import {v2Request} from "../../../lib/v2-client";
import {AccessPage} from "./access-page";
import {ConversationSignUp} from "./conversa/sign-up";
import {SentenceSignUp} from "./frase/sign-up";
import {StandardSignUp} from "./padrao/sign-up";
import s from "./access.module.css";

const looks = {padrao:StandardSignUp,conversa:ConversationSignUp,frase:SentenceSignUp};

function Flow({onCreated}) {
  // The link chooses until the account exists. A change to the form stays for this tab, and the events keep the first look.
  const [{origin,form}] = useState(() => {
    const link = experienceFromPath(window.location.pathname), kept = rememberedExperience();
    return kept?.origin === link ? kept : {origin:link,form:false};
  });
  const [plain,setPlain] = useState(form);
  useState(() => measureAs(origin));
  useEffect(() => {rememberExperience({origin,form:plain});},[origin,plain]);
  // Who asked for the form before having an account: the account learns it as soon as it exists. The setup tries again if this does not arrive.
  async function created(session) {
    if (plain && origin !== "padrao") await Promise.race([new Promise(ok => setTimeout(ok,3000)),
      v2Request("onboarding/experience",{context:session.user.id + "/" + session.workspace.id,method:"PUT",key:crypto.randomUUID(),body:{experience:"padrao"}}).catch(() => {})]);
    onCreated(session);
  }
  const flow = useSignUp({experience:origin,onCreated:created,summary:plain || origin === "padrao"});
  if (!flow.ready) return <title>Criar conta · Sales Analyzer</title>;
  if (flow.closed) return <><title>Criar conta · Sales Analyzer</title><AccessPage><div className={s.done} data-step="closed"><div className={s.head}><h1>{closedText}</h1></div>
    <ButtonLink href="/" variant="primary" size="lg">Entrar</ButtonLink></div></AccessPage></>;
  const useForm = () => {track("switched_to_form");setPlain(true);};
  const Look = plain ? StandardSignUp : looks[origin] || StandardSignUp;
  return <><title>Criar conta · Sales Analyzer</title><div style={{display:"contents"}} data-look={plain ? "padrao" : origin} data-step={flow.step}><Look flow={flow} useForm={useForm} /></div></>;
}

export function SignUp({session, onCreated}) {
  if (session) return <AccessPage><div className={s.done}>
    <div className={s.head}><h1>Você já entrou</h1><p>Esta sessão é de <b>{session.user.email}</b>, na empresa {session.workspace.name}.</p></div>
    <ButtonLink href="/" variant="primary" size="lg">Abrir minha empresa</ButtonLink></div></AccessPage>;
  return <Flow onCreated={onCreated} />;
}
