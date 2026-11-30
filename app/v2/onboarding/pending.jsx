"use client";
import {useState} from "react";
import {Badge, ButtonLink, Disclosure, StepList} from "@content-ventures/design-system/v3";
import {ArrowRight, Check, ChevronRight, ListChecks, Package, Smartphone, Sparkles, Users} from "lucide-react";
import {EmptyPreview} from "../../../src/ui/os/empty-preview";
import {FirstAccess} from "../../../src/ui/os/empty-state";
import {RowGroup, TileRow} from "../../../src/ui/os/rows";
import {resultTour} from "../../../lib/onboarding";
import {currentReading, finishedReading} from "../../../lib/onboarding-reading.mjs";
import {useV2Read} from "../../../lib/v2-client";
import {LoadingSurface} from "../read-state";
import s from "./pending.module.css";

const places = {
  company:{label:"Empresa",href:"#configurar/empresa",action:"Completar a empresa"},
  hours:{label:"Horário de atendimento",href:"#configurar/horario",action:"Definir o horário"},
  whatsapp:{label:"WhatsApp",href:"#configurar/whatsapp",action:"Conectar WhatsApp"},
  first_reading:{label:"Primeira leitura",href:"#configurar/leitura",action:"Acompanhar a leitura"},
  products:{label:"Produtos e serviços",href:"#catalogo",action:"Adicionar produtos",icon:Package},
  team:{label:"Equipe",href:"#equipe",action:"Convidar a equipe",icon:Users},
};
const required = ["whatsapp","first_reading"];
// "2026-11-30" is a day, not an instant: it is written as it came.
const trialDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value.slice(8) + "/" + value.slice(5,7) : null;

export function useOnboarding(enabled, context) {
  const read = useV2Read(enabled ? "onboarding" : null,context,0,"onboarding");
  const data = read.data || read.previousData;
  // An API without guided setup simply has nothing pending.
  return {data:data && Array.isArray(data.steps) ? data : null,loading:enabled && !data && !read.error};
}

function describe(item) {
  if (item.state === "skipped") return "Deixado para depois";
  if (item.id === "first_reading" && item.active) return "Em andamento. Pode fechar esta página.";
  return undefined;
}
const stepOf = item => ({id:item.id,label:places[item.id].label,description:describe(item),
  state:item.state === "done" ? "done" : item.state === "skipped" ? "warn" : item.id === "first_reading" && item.active ? "active" : "upcoming"});

function Steps({items, label}) {
  const open = items.findIndex(item => item.state === "current");
  return <StepList label={label} tone="plain" current={open} steps={items.map(stepOf)} canSelect={index => items[index].state !== "done" && (items[index].id !== "first_reading" || items[index].state === "current")}
    onStepSelect={index => {window.location.hash = places[items[index].id].href;}} />;
}

export function TrialNotice({account, manager}) {
  // The day and how many come after it are of the API. Nothing is counted here, and nothing shows before the first connection.
  if (!account || !(manager ? account.state === "trial" : account.state === "active")) return null;
  const last = account.daysLeft === 0, until = trialDay(account.trialLastDay);
  if (!until) return null;
  return <span className={s.trial} role="status">{last && manager && <a href="#acesso">Continuar com um plano</a>}<Badge variant="text" tone={last ? "orange" : "gray"}>
    {last ? "Último dia de teste" : "Teste até " + until}</Badge></span>;
}

/** Before the first reading the setup is the page. After it, a quiet line that leaves when nothing is missing. */
export function SetupPending({onboarding, account, session, lines, children}) {
  const [open,setOpen] = useState(false);
  if (onboarding.loading) return <LoadingSurface full />;
  const {data} = onboarding, manager = session.workspace.role === "manager";
  if (lines?.loading && !lines.data) return <LoadingSurface full />;
  const notice = <TrialNotice account={account} manager={manager} />;
  const alone = account?.trialLastDay ? <div className={s.alone}>{notice}</div> : null;
  if (lines?.data && !lines.lines.length) return <>{alone}<FirstAccess icon={Smartphone} preview="channels" title="Falta conectar o seu WhatsApp" description="Use o seu número ou um da empresa que o gestor liberou."
    action={<ButtonLink variant="primary" href={places.whatsapp.href}>Conectar WhatsApp</ButtonLink>} /></>;
  if (!data) return <>{alone}{children}</>;
  const reading = currentReading(data.firstReadings), moving = !!reading && ["waiting","history","reading"].includes(reading.stage) && !reading.hold;
  const steps = data.steps.filter(item => places[item.id]).map(item => item.id === "first_reading" ? {...item,active:item.state !== "done" && moving} : item);
  const extras = (data.extras || []).filter(item => places[item.id]);
  const all = [...steps,...extras], missing = all.filter(item => item.state !== "done");
  if (steps.some(item => required.includes(item.id) && item.state !== "done")) {
    const next = steps.find(item => item.state === "current") || steps.find(item => item.state === "skipped");
    return <div className={s.first}>
      {notice}
      <section className={s.card} aria-labelledby="setup-title">
        <div className={s.art}><EmptyPreview kind="dashboard" /></div>
        <h1 id="setup-title">{moving && next?.id === "first_reading" ? "A Zoe está lendo suas conversas" : "Termine a configuração"}</h1>
        {account?.state === "setup" && <p className={s.note}>O teste ainda não começou. Os 7 dias contam de quando o WhatsApp conectar.</p>}
        <div className={s.list}><Steps items={steps} label="Configuração" /></div>
        {next && <ButtonLink className={s.cta} variant="primary" href={places[next.id].href} trailingIcon={ArrowRight}>{places[next.id].action}</ButtonLink>}
      </section>
      {extras.some(item => item.state !== "done") && <div className={s.extras}>
        <RowGroup title={moving ? "Enquanto isso" : "Quando quiser"} label={moving ? "Enquanto isso" : "Quando quiser"} columns={1}>
          {extras.filter(item => places[item.id]?.icon).map(item => <TileRow key={item.id} icon={places[item.id].icon} title={places[item.id].action}
            href={places[item.id].href} end={item.state === "done" ? <Check size={16} aria-label="Concluído" /> : <ChevronRight size={16} aria-hidden="true" />} />)}
        </RowGroup></div>}
    </div>;
  }
  const report = finishedReading(data.firstReadings)?.report, found = report?.recoverable, read = report?.conversations;
  const result = report && !data.tours?.includes(resultTour) && <div className={s.result}><Sparkles size={18} aria-hidden="true" />
    <p>{found > 0 ? <>A primeira leitura terminou: <b>{found === 1 ? "1 venda" : found + " vendas"} para recuperar</b>.</> : read > 0 ? <>A Zoe leu <b>{read === 1 ? "1 conversa" : read + " conversas"}</b>.</> : "A primeira leitura terminou."}</p>
    <ButtonLink size="sm" variant="primary" href="#configurar/resultado">Ver o resultado</ButtonLink></div>;
  if (!missing.length) return <>{alone}{result}{children}</>;
  return <><div className={s.strip}><Disclosure variant="panel" headingLevel="h2" open={open} onOpenChange={setOpen}
    summary={<span className={s.summary}><ListChecks size={16} aria-hidden="true" />{missing.length === 1 ? "Falta 1 item" : "Faltam " + missing.length + " itens"}<span className={s.hidden}> da configuração</span></span>}
    meta={notice}><div className={s.list}><Steps items={all} label="Configuração" /></div></Disclosure></div>{result}{children}</>;
}
