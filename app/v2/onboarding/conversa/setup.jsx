"use client";
import {useState} from "react";
import {Alert, Button, ButtonLink, Checkbox, Field, Input, LinkButton, Meter, Select, TimeField, ToggleGroup} from "@content-ventures/design-system/v3";
import {Check, Copy} from "lucide-react";
import {zoneLabel, zones} from "../../../../lib/company-profile.mjs";
import {codeRead, keptText} from "../../../../lib/onboarding";
import {cnpjMask, segments, useCompany} from "../../../../lib/onboarding-company";
import {useHours} from "../../../../lib/onboarding-hours";
import {ReadingLines} from "../../reading-banner";
import {useReading} from "../../../../lib/onboarding-reading";
import {useResult} from "../../../../lib/onboarding-result";
import {contactName} from "../../../../lib/onboarding-result.mjs";
import {hoursLine, shortDays} from "../../../../lib/onboarding-week.mjs";
import {numberText, qrSteps, readsOnly, reconnecting, useWhatsApp} from "../../../../lib/onboarding-whatsapp";
import {exactReais} from "../../work-queue";
import {maskedInput} from "../../../operation-fields";
import {ReadState} from "../../read-state";
import {SupportPlace} from "../account";
import {startTour} from "../tour";
import {DevicesFull, InternalNumbers, Rich, WeekEditor} from "../shared";
import {QrCard} from "../padrao/scene";
import {Answer, Chat, Chip, Choice, Choices, Composer, Quote, Say, Slot} from "./chat";
import s from "./chat.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const stateOf = (flow, id) => flow.steps.find(step => step.id === id)?.state;
const settled = (flow, id) => ["done","skipped"].includes(stateOf(flow,id));

/** The sheet of the company: every answer, and the way to change it from anywhere. */
function frameOf(flow, useForm, line) {
  const form = flow.company, company = () => flow.reach("company");
  const open = id => stateOf(flow,id) ? () => flow.reach(id) : undefined;
  const hours = stateOf(flow,"hours") === "skipped" ? "Deixado para depois" : stateOf(flow,"hours") === "done" ? hoursLine(flow.hours) || "Confirmado" : "";
  const whatsapp = line ? line : stateOf(flow,"whatsapp") === "done" ? codeRead : stateOf(flow,"whatsapp") === "skipped" ? "Deixado para depois" : "";
  return {useForm:useForm,recordTitle:flow.name,save:flow.save,
    record:[{label:"Responsável",value:flow.session.user.name},{label:"Empresa",value:form.name,change:company},{label:"O que vende",value:form.segment,change:company},
      {label:"Site ou Instagram",value:form.presence,change:company},{label:"CNPJ",value:form.cnpj,change:company},{label:"Horário",value:hours,change:open("hours")},{label:"WhatsApp",value:whatsapp,change:open("whatsapp")}],
    corner:<LinkButton tone="text" size="md" disabled={flow.leaving} onClick={flow.later}>{flow.out}</LinkButton>,
    foot:<LinkButton tone="text" size="md" disabled={flow.leaving} onClick={flow.later}>{flow.out}</LinkButton>};
}
const hoursAsk = flow => <Say>Boa. E quando vocês atendem? {flow.claims.hours ? "Fora desse horário eu não conto demora." : keptText}</Say>;
/** The conversation goes on after the sign-up. Without this it would look like it started over. */
const Created = ({flow}) => <Say>Conta criada, {flow.session.user.name.split(" ")[0]}.</Say>;
/** What was already said, told again from what is saved. */
function Told({flow, before}) {
  const order = ["company","hours","whatsapp"], upto = order.indexOf(before), form = flow.company;
  const shown = id => order.indexOf(id) < (upto < 0 ? order.length : upto) && settled(flow,id);
  return <><Created flow={flow} />
    {shown("company") && <><Say>O que a {form.name} vende? Se tiver site ou Instagram, manda junto.</Say><Answer>{[form.segment,form.presence].filter(Boolean).join(", ") || form.name}</Answer></>}
    {shown("hours") && <>{hoursAsk(flow)}<Answer>{stateOf(flow,"hours") === "skipped" ? "Vejo depois" : hoursLine(flow.hours) || "Horário confirmado"}</Answer></>}
    {shown("whatsapp") && <Chip>{stateOf(flow,"whatsapp") === "done" ? "WhatsApp conectado" : "WhatsApp deixado para depois"}</Chip>}
  </>;
}

function CompanyStep({flow, useForm}) {
  const company = useCompany({session:flow.session,setup:flow.setup,next:() => flow.after("company"),summary:false});
  const {field} = company, name = field("name"), segment = field("segment"), online = field("presence"), cnpj = field("cnpj");
  return <Chat {...frameOf(flow,useForm)} title="Sua empresa" focusOn="setup-nome" messages={<><Created flow={flow} /><Say>O que a {flow.name} vende? Se tiver site ou Instagram, manda junto.</Say></>}
    composer={<Composer columns={2} onSubmit={company.submit} pending={company.pending} below={company.error && <Alert tone="danger" role="alert" compact>{company.error}</Alert>}>
      <Slot><Field id={name.id} label={name.label} error={name.error} hint={name.hint}>{({describedBy,invalid}) => <Input id={name.id} autoComplete="organization" value={name.value} invalid={invalid} aria-describedby={describedBy} onChange={event => name.set(event.target.value)} />}</Field></Slot>
      <Slot><Field id={segment.id} label={segment.label} optional>{({describedBy}) => <Select id={segment.id} searchable value={segment.value} options={segments} describedBy={describedBy} onChange={segment.set} />}</Field></Slot>
      <Slot><Field id={online.id} label={online.label} optional error={online.error}>{({describedBy,invalid}) => <Input id={online.id} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="@empresa ou empresa.com.br" value={online.value} invalid={invalid}
        aria-describedby={describedBy} onChange={event => online.set(event.target.value)} />}</Field></Slot>
      <Slot><Field id={cnpj.id} label={cnpj.label} optional error={cnpj.error}>{({describedBy,invalid}) => <Input id={cnpj.id} autoCapitalize="characters" spellCheck={false} placeholder="00.000.000/0000-00" invalid={invalid} aria-describedby={describedBy}
        {...maskedInput({...cnpjMask,value:cnpj.value,onValueChange:cnpj.set})} />}</Field></Slot>
    </Composer>} />;
}

const dayItems = shortDays.map((label,i) => ({value:String(i),label}));
const sixDays = {start:"09:00",end:"18:00",days:[true,true,true,true,true,true,false]};
function HoursStep({flow, useForm}) {
  const hours = useHours({setup:flow.setup,next:() => flow.after("hours")});
  const [writing,setWriting] = useState(hours.detailed);
  const {simple,issue} = hours;
  const options = (zones.some(([id]) => id === hours.draft.timezone) ? zones : [...zones,[hours.draft.timezone,hours.draft.timezone]]).map(([value,label]) => ({value,label}));
  const line = hoursLine(hours.draft), six = {...hours.draft,days:hours.draft.days.map((day,i) => ({...day,...sixDays,open:sixDays.days[i],pause:false}))};
  const sixLine = hoursLine(six);
  return <Chat {...frameOf(flow,useForm)} title="Quando vocês atendem?" messages={<><Told flow={flow} before="hours" />{hoursAsk(flow)}</>}
    choices={!writing && <><Choices label="Horário de atendimento">
      {line && <Choice loading={hours.pending === "save"} onClick={() => hours.submit()}>{line}</Choice>}
      {sixLine !== line && <Choice disabled={!!hours.pending} onClick={() => hours.confirm(six)}>{sixLine}</Choice>}
      <Choice disabled={!!hours.pending} onClick={() => setWriting(true)}>Escrever o horário</Choice>
      <Choice loading={hours.pending === "skip"} onClick={hours.skip}>Pular</Choice></Choices>
      {(issue || hours.error) && <Alert tone="danger" role="alert" compact>{issue?.message || hours.error}</Alert>}</>}
    composer={writing && <Composer onSubmit={hours.submit} pending={hours.pending === "save"} below={<>
        {!hours.detailed && issue && !hours.order && <Alert tone="danger" role="alert" compact>{issue.message}</Alert>}{hours.error && <Alert tone="danger" role="alert" compact>{hours.error}</Alert>}
        <span>{hours.detailed ? hours.closeDetailed && <LinkButton tone="text" size="md" onClick={hours.closeDetailed}>Mesmo horário todos os dias</LinkButton> : <LinkButton tone="text" size="md" onClick={hours.openDetailed}>Horários diferentes por dia</LinkButton>}
          <LinkButton tone="text" size="md" disabled={!!hours.pending} onClick={hours.skip}>Pular</LinkButton></span></>}>
      {hours.detailed ? <div className={s.week}><WeekEditor hours={hours} /></div> : <div className={s.hours}>
        {!hours.whole && <><Field id="setup-abre" label="Abre">{({id}) => <TimeField id={id} value={simple.start} step={30} invalid={!!issue} onChange={start => hours.changeSimple({start})} />}</Field>
        <Field id="setup-fecha" label="Fecha" error={hours.order} hint={hours.turns}>{({id}) => <TimeField id={id} value={simple.end} step={30} invalid={!!issue || !!hours.order} onChange={end => hours.changeSimple({end})} />}</Field></>}
        <div className={s.whole}><Checkbox label="24 horas" checked={hours.whole} onChange={event => hours.setWhole(event.target.checked)} /></div>
        <div className={s.days}><ToggleGroup type="multiple" label="Dias de atendimento" size="md" items={dayItems} value={simple.days.flatMap((open,i) => open ? [String(i)] : [])}
          onChange={value => hours.changeSimple({days:simple.days.map((_,i) => value.includes(String(i)))})} /></div>
        <Field id="setup-fuso" label="Fuso horário">{({id}) => <Select id={id} value={hours.draft.timezone} options={options} onChange={value => hours.change("timezone",value)} />}</Field></div>}
    </Composer>} />;
}

function WhatsAppStep({flow, go, useForm}) {
  const w = useWhatsApp({session:flow.session,context:flow.context,onConnected:flow.onConnected});
  const base = {...frameOf(flow,useForm,w.said),title:w.asks ? "Como a equipe usa o WhatsApp?" : w.title};
  const ask = <Say>{w.asks ? "Anotado. A equipe atende por um número só ou cada vendedor usa o próprio?" : "Anotado. Agora conecte o número da empresa."}</Say>;
  // Without the question there is no answer to show: nobody said it.
  const chosen = w.asks && w.choices.find(choice => choice.value === (w.data?.mode || w.mode));
  const told = <><Told flow={flow} before="whatsapp" />{ask}</>;
  const alert = (w.error || w.read.error) && <Alert tone="danger" role="alert" compact action={w.seats ? <ButtonLink size="sm" variant="secondary" href="#acesso">Contratar</ButtonLink> : w.read.error ? <Button size="sm" variant="secondary" onClick={w.read.retry}>Tentar de novo</Button> : undefined}>{w.error || w.read.error.message}</Alert>;
  const change = w.choose && <Choice onClick={w.choose}>Trocar a forma de uso</Choice>;
  if (w.view === "loading") return <Chat {...base} messages={told} choices={<ReadState read={w.read} />} />;
  if (w.view === "choose") return <Chat {...base} messages={told} choices={<><Choices label="Como a equipe usa o WhatsApp">
    {w.choices.map(choice => <Choice key={choice.value} aria-pressed={w.mode === choice.value} loading={w.pending && w.mode === choice.value} disabled={w.pending && w.mode !== choice.value} onClick={() => w.decide(choice.value)}>{choice.title}</Choice>)}</Choices>
    <p className={s.hint}>Dá para misturar os dois depois.</p>{alert}</>} />;
  const answered = <>{told}{chosen && <Answer>{chosen.title}</Answer>}</>;
  if (w.view === "number") return <Chat {...base} title="É o mesmo número de antes?" messages={<>{answered}<Chip>WhatsApp conectado</Chip><Say>É o mesmo número de antes? {numberText}</Say></>}
    choices={<><Choices label="É o mesmo número?"><Choice loading={w.pending} onClick={() => w.answer(true)}>É o mesmo número</Choice><Choice disabled={w.pending} onClick={() => w.answer(false)}>É outro número</Choice></Choices>{alert}</>} />;
  if (w.view === "connected") {
    return <Chat {...base} status="online" title="WhatsApp conectado" messages={<>{answered}<Chip>WhatsApp conectado</Chip>
      <Say>{w.number ? <>Conectei o número {w.number}.</> : "Conectei o WhatsApp."} {w.checking ? "Estou conferindo o número. A leitura começa em seguida." : "A primeira leitura começa sozinha."}</Say></>}
      choices={<Choices label="Próximo passo"><Choice onClick={() => go("configurar/leitura")}>Acompanhar a leitura</Choice></Choices>} />;
  }
  if (w.view === "stopped") return <Chat {...base} title={w.stop.title} messages={<>{answered}<Chip>{w.stop.title}</Chip><Say>{w.stop.text}</Say></>}
    choices={<>{w.stop.action && <Choices label="O que fazer agora"><Choice loading={w.pending} onClick={w.recover}>{w.stop.action}</Choice>{change}</Choices>}{alert}</>} />;
  if (w.view === "reconnecting") return <Chat {...base} status="reconectando" title={reconnecting.title} messages={<>{answered}<Chip>{reconnecting.title}</Chip><Say>{reconnecting.text}</Say></>} />;
  if (w.view === "elsewhere") return <Chat {...base} status="esperando a leitura" title="O código precisa estar em outra tela" messages={<>{answered}<Say>Como você está no celular, o código precisa aparecer em outra tela. Abra este endereço no computador e entre com o seu e‑mail.</Say>
      <Say><b>{window.location.host}</b><small>você volta neste mesmo passo</small></Say>{w.link.state === "failed" && <Say>Copie: <b>{w.link.value}</b></Say>}</>}
    choices={<Choices label="Como continuar"><Choice icon={w.link.state === "done" ? Check : Copy} onClick={w.link.copy}>{w.link.state === "done" ? "Link copiado" : "Copiar link"}</Choice>
      <Choice onClick={w.here}>O WhatsApp está em outro celular, mostrar o código aqui</Choice>{change}</Choices>} />;
  return <Chat {...base} status={w.status.toLocaleLowerCase("pt-BR")} title={w.title} messages={<>{answered}
      <Say><ol className={s.how}>{qrSteps.map((parts,i) => <li key={i}><Rich parts={parts} /></li>)}</ol></Say>
      <Say wide><QrCard compact whatsapp={w} /></Say><Say>{readsOnly}</Say></>}
    choices={<><div className={s.full}><DevicesFull onAgain={w.again} /></div><Choices label="Outras opções">{w.narrow ? <Choice onClick={w.notHere}>Abrir no computador</Choice> : change}</Choices>{alert}</>} />;
}

function ReadingStep({flow, go, useForm}) {
  const reading = useReading({setup:flow.setup,context:flow.context,go,leave:flow.later});
  const [numbers,setNumbers] = useState(false);
  const {action,progress,kind} = reading, busy = ["running","queued"].includes(kind);
  const act = () => action.leave ? flow.later() : action.href ? go(action.href) : reading.ask(action.ask);
  const stage = reading.trail?.length > 1 ? reading.trail.find(item => item.state === "current")?.label : "";
  return <><Chat {...frameOf(flow,useForm,reading.said)} title={reading.title} status={progress ? "lendo " + integers.format(progress.read) + " de " + integers.format(progress.total) : kind === "running" ? "lendo" : "online"}
    messages={<><Told flow={flow} /><Chip>{reading.title}</Chip>{reading.text && <Say>{reading.text}</Say>}{reading.note && <Say>{reading.note}</Say>}
      {flow.data.firstReadings?.length>1&&<Say wide><ReadingLines items={flow.data.firstReadings} /></Say>}
    {reading.finds.length > 0 && busy && reading.finds.map(item => <Quote key={item.id} who={contactName(item)} text={item.summary} />)}
      {progress && <Say wide><span className={s.progress}><b>{progress.label}</b><span>{progress.percent}%</span></span><Meter label="Progresso da leitura" value={progress.read} max={progress.total} />{stage && <small>Agora: {stage}</small>}</Say>}
      {busy && !progress && <Chip>{kind === "queued" ? "Na fila" : "Lendo as conversas"}</Chip>}
      {reading.internalNumbers > 0 && <Chip>{reading.internalNumbers === 1 ? "1 número" : reading.internalNumbers + " números"} fora da leitura.</Chip>}</>}
    choices={<>{reading.choices.length > 0 && <Choices label="O que fazer agora">{reading.choices.map(item => <Choice key={item.id} loading={reading.pending === item.id} onClick={() => reading.ask(item.id)}>{item.title}</Choice>)}</Choices>}
      {reading.support && <div className={s.full}><SupportPlace /></div>}
      <Choices label="Próximo passo">{action && <Choice loading={!!reading.pending} onClick={act}>{action.label}</Choice>}
        {busy && <>{reading.extras.has("products") && <Choice onClick={() => go("catalogo")}>Cadastrar produtos</Choice>}{reading.extras.has("team") && <Choice onClick={() => go("equipe")}>Convidar a equipe</Choice>}
          <Choice onClick={() => setNumbers(true)}>{reading.internalNumbers ? "Ver os números internos" : "Informar números internos"}</Choice></>}</Choices>
      {reading.error && <Alert tone="danger" role="alert" compact>{reading.error}</Alert>}</>} />
    {numbers && <InternalNumbers context={flow.context} saved={flow.setup.refresh} close={() => setNumbers(false)} />}</>;
}

function ResultStep({flow, go, useForm}) {
  const result = useResult({setup:flow.setup,context:flow.context,go,startTour});
  const first = flow.session.user.name.split(" ")[0], {kind,found,rows} = result;
  const leave = <LinkButton tone="text" size="md" onClick={() => go("dashboard")}>Agora não</LinkButton>;
  const base = {...frameOf(flow,useForm),title:result.title,corner:leave,foot:leave};
  const done = <Say>Terminei, {first}.{result.read !== null && <> Li {integers.format(result.read)} {result.read === 1 ? "conversa" : "conversas"}.</>}</Say>;
  if (kind === "none") return <Chat {...base} messages={<>{done}<Say>{result.title}. {result.note}</Say></>} choices={<Choices label="Próximo passo"><Choice onClick={result.open}>{result.action}</Choice></Choices>} />;
  const rest = found === null ? 0 : found - rows.length;
  const list = rows.length > 0 && <ul className={s.sumRows}>{rows.map(row => <li key={row.id}><span><b>{row.title}</b><small>{row.summary}</small></span>{row.value && <b>{exactReais(row.value)}</b>}</li>)}
    {rest > 0 && <li><span>mais {integers.format(rest)}</span></li>}</ul>;
  return <Chat {...base} messages={<>{done}
      {kind === "read" ? list && <><Say>{result.sub}</Say><Say wide>{list}</Say></> :
        <Say wide><span className={s.sum}><small>{result.over}</small><b>{result.total ? exactReais(result.total) : integers.format(found)}</b><small>{result.under || (found === 1 ? "conversa parada" : "conversas paradas")}</small></span>{list}</Say>}
      {result.reply ? <><Say>Começa por aqui? Deixei escrito:</Say><Answer note="pronta para enviar">{result.reply}</Answer></> :
        result.message && <Quote who={result.contact + ", " + result.message.when} text={result.message.text}>Começa por aqui?</Quote>}</>}
    choices={<><Choices label="Próximo passo"><Choice disabled={result.waiting} onClick={kind === "read" ? () => go("entrada") : result.open}>{result.action}</Choice>{found > 1 && <Choice onClick={result.all}>Ver as {integers.format(found)}</Choice>}</Choices>
      {result.radar.error && <Alert tone="danger" role="alert" compact action={<Button size="sm" variant="secondary" onClick={result.radar.retry}>Tentar de novo</Button>}>{result.radar.error.message}</Alert>}</>} />;
}

const parts = {company:CompanyStep,hours:HoursStep,whatsapp:WhatsAppStep,first_reading:ReadingStep,result:ResultStep};
export function ConversationSetup({flow, go}) {
  const Step = parts[flow.open] || WhatsAppStep;
  return <Step key={flow.open} flow={flow} go={go} useForm={flow.useForm} />;
}
