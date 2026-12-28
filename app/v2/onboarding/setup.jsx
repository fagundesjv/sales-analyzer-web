"use client";
import {go, useSetupFlow} from "../../../lib/onboarding-flow";
import {ReadState} from "../read-state";
import {ConversationSetup} from "./conversa/setup";
import {SentenceSetup} from "./frase/setup";
import {StandardSetup} from "./padrao/setup";
import s from "./setup.module.css";

const titles = {company:"Sua empresa",hours:"Horário",analysis:"Análise",whatsapp:"WhatsApp",first_reading:"Primeira leitura",result:"Resultado"};
const looks = {padrao:StandardSetup,conversa:ConversationSetup,frase:SentenceSetup};

export function Setup({session, route}) {
  const flow = useSetupFlow({session,route});
  if (!flow.data) return <div className={s.loading}><ReadState read={flow.setup} full /></div>;
  const Look = looks[flow.experience] || StandardSetup;
  return <><title>{titles[flow.open] + " · Sales Analyzer"}</title><div style={{display:"contents"}} data-look={flow.experience} data-step={flow.open}><Look flow={flow} go={go} /></div></>;
}
