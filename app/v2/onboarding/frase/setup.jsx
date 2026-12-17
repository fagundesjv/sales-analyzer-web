"use client";
import {useState} from "react";
import {Alert, Button, ButtonLink, LinkButton, Select, ToggleGroup} from "@content-ventures/design-system/v3";
import {Check, Copy} from "lucide-react";
import {zoneLabel, zones} from "../../../../lib/company-profile.mjs";
import {keptText} from "../../../../lib/onboarding";
import {cnpjMask, segments, useCompany} from "../../../../lib/onboarding-company";
import {useHours} from "../../../../lib/onboarding-hours";
import {ReadingLines} from "../../reading-banner";
import {useReading} from "../../../../lib/onboarding-reading";
import {useResult} from "../../../../lib/onboarding-result";
import {contactName} from "../../../../lib/onboarding-result.mjs";
import {segmentSaid} from "../../../../lib/onboarding-segments.mjs";
import {hoursLine, shortDays} from "../../../../lib/onboarding-week.mjs";
import {numberText, readsOnly, reconnecting, useWhatsApp} from "../../../../lib/onboarding-whatsapp";
import {exactReais} from "../../work-queue";
import {maskedInput} from "../../../operation-fields";
import {ReadState} from "../../read-state";
import {SupportPlace} from "../account";
import {startTour} from "../tour";
import {DevicesFull, InternalNumbers, WeekEditor} from "../shared";
import {QrCard} from "../padrao/scene";
import {Blank, Count, Keep, Later, Lit, Pick, Problems, Said, Screen, lower} from "./sentence";
import s from "./sentence.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const stateOf = (flow, id) => flow.steps.find(step => step.id === id)?.state;
const settled = (flow, id) => ["done","skipped"].includes(stateOf(flow,id));
const uses = {shared:"um número da empresa",own:"um número por vendedor"};

function frameOf(flow) {
  return {phase:"paper",name:flow.name,save:flow.save,useForm:flow.useForm,
    corner:<LinkButton tone="inherit" size="md" disabled={flow.leaving} onClick={flow.later}>{flow.out}</LinkButton>,
    steps:flow.steps.map((step,i) => ({id:step.id,label:step.label,on:i <= flow.index || settled(flow,step.id),current:i === flow.index,onClick:i !== flow.index && settled(flow,step.id) ? () => flow.reach(step.id) : undefined}))};
}
function CompanySaid({flow}) {
  const form = flow.company, edit = () => flow.reach("company");
  return <>A <Said label={"Trocar a empresa " + form.name} onClick={edit}>{form.name}</Said>{form.segment && <> vende <Said label={"Trocar o segmento " + form.segment} onClick={edit}>{segmentSaid(form.segment)}</Said></>}
    {form.presence && <>{form.segment ? " e está em " : " está em "}<Said label={"Trocar o site ou Instagram " + form.presence} onClick={edit}>{form.presence}</Said></>}. </>;
}
function HoursSaid({flow}) {
  const line = hoursLine(flow.hours);
  if (stateOf(flow,"hours") !== "done" || !line) return <>O horário fica <Said label="Trocar o horário" onClick={() => flow.reach("hours")}>{stateOf(flow,"hours") === "done" ? "confirmado" : "para depois"}</Said>. </>;
  return <>Atende <Said lower label={"Trocar o horário " + line} onClick={() => flow.reach("hours")}>{line}</Said>. </>;
}

function CompanyStep({flow}) {
  const company = useCompany({session:flow.session,setup:flow.setup,next:() => flow.after("company"),summary:false});
  const name = company.field("name"), segment = company.field("segment"), online = company.field("presence"), cnpj = company.field("cnpj");
  const mask = maskedInput({...cnpjMask,value:cnpj.value,onValueChange:cnpj.set});
  const said = segments.map(({value}) => ({value,label:segmentSaid(value)}));
  return <Screen {...frameOf(flow)} title="Sua empresa" onSubmit={company.submit} pending={company.pending}
    problems={<Problems items={[name,online,cnpj].filter(field => field.error).map(field => ({id:field.id,label:field.label,message:field.error}))} text={company.error} />} below={name.hint && <Count field={name} />}
    actions={<Button type="submit" variant="primary" size="lg" loading={company.pending}>Continuar</Button>} sub={"Só o nome é obrigatório. " + (flow.claims.profile ? "A Zoe usa o resto para entender as conversas." : keptText)}>
    A <Blank wrap id={name.id} label={name.label} value={name.value} onValue={name.set} error={name.error} hint="empresa" autoComplete="organization" /> vende{" "}
    <Pick id={segment.id} label={segment.label} value={segment.value} onChange={segment.set} options={said} hint="escolha o ramo" searchable /> e está em{" "}
    <Keep><Blank wrap id={online.id} label={online.label + ", opcional"} value={online.value} onValue={online.set} error={online.error} hint="@empresa ou site" inputMode="url" autoCapitalize="none" spellCheck={false} />.</Keep> O CNPJ é{" "}
    <Keep><Blank id={cnpj.id} label={cnpj.label + ", opcional"} value={mask.value} onChange={mask.onChange} error={cnpj.error} hint="00.000.000/0000-00" autoCapitalize="characters" spellCheck={false} />.</Keep>{" "}
    <Later>Atende de segunda a sexta, das 8h às 18h.{flow.asks ? " A equipe usa um número da empresa no WhatsApp." : ""}</Later></Screen>;
}

const presets = [["de segunda a sexta",5],["de segunda a sábado",6],["todos os dias",7]];
const daysOf = n => shortDays.map((_,i) => i < n);
const same = (a, b) => a.every((value,i) => value === b[i]);
const hourLabel = text => Number(text.slice(0,2)) + "h" + (text.endsWith(":00") ? "" : text.slice(3));
const times = Array.from({length:48},(_,i) => String(Math.floor(i / 2)).padStart(2,"0") + ":" + (i % 2 ? "30" : "00"));
const timeOptions = value => [...new Set([...times,...(value ? [value] : [])])].sort().map(time => ({value:time,label:hourLabel(time)}));
const dayItems = shortDays.map((label,i) => ({value:String(i),label}));
function HoursStep({flow}) {
  const hours = useHours({setup:flow.setup,next:() => flow.after("hours")});
  const [choosing,setChoosing] = useState(false);
  const [zone,setZone] = useState(false);
  const {simple,issue} = hours;
  const preset = simple && presets.find(([,n]) => same(simple.days,daysOf(n)));
  const custom = simple && shortDays.filter((_,i) => simple.days[i]).join(", ");
  const options = [...presets.map(([label]) => ({value:label,label})),...(preset ? [] : [{value:"custom",label:custom || "nenhum dia"}]),{value:"choose",label:"escolher os dias"}];
  const pickDays = value => {
    if (value === "choose") {setChoosing(true);return;}
    const found = presets.find(([label]) => label === value);
    if (found) {setChoosing(false);hours.changeSimple({days:daysOf(found[1])});}
  };
  const zoneOptions = (zones.some(([id]) => id === hours.draft.timezone) ? zones : [...zones,[hours.draft.timezone,hours.draft.timezone]]).map(([value,label]) => ({value,label}));
  return <Screen {...frameOf(flow)} title="Quando vocês atendem?" onSubmit={hours.submit} pending={!!hours.pending}
    problems={<Problems items={!hours.detailed && hours.order ? [{id:"setup-fecha",label:"Fecha",message:hours.order}] : []} text={(!hours.detailed && !hours.order && issue?.message) || hours.error} />}
    below={<>{hours.detailed ? <div className={s.panel}><WeekEditor hours={hours} /></div> : choosing && <div className={s.days}><ToggleGroup type="multiple" label="Dias de atendimento" size="md" items={dayItems}
        value={simple.days.flatMap((open,i) => open ? [String(i)] : [])} onChange={value => hours.changeSimple({days:simple.days.map((_,i) => value.includes(String(i)))})} /></div>}
      {!hours.detailed && hours.turns && <p className={s.line}>{hours.turns}</p>}
      <p className={s.line}>{!hours.detailed && <LinkButton tone="inherit" size="md" aria-pressed={hours.whole} onClick={() => hours.setWhole(!hours.whole)}>{hours.whole ? "Escolher o horário" : "24 horas"}</LinkButton>}{hours.detailed ? hours.closeDetailed && <LinkButton tone="inherit" size="md" onClick={hours.closeDetailed}>Mesmo horário todos os dias</LinkButton> : <LinkButton tone="inherit" size="md" onClick={hours.openDetailed}>Horários diferentes por dia</LinkButton>}
        {!hours.detailed && (zone ? <span className={s.zone}><Select id="setup-fuso" label="Fuso horário" size="sm" value={hours.draft.timezone} options={zoneOptions} onChange={value => hours.change("timezone",value)} /></span> :
          <span>Horário de {zoneLabel(hours.draft.timezone)}. <LinkButton tone="inherit" size="md" onClick={() => setZone(true)}>Trocar</LinkButton></span>)}</p></>}
    actions={<Button type="submit" variant="primary" size="lg" loading={hours.pending === "save"}>Está certo</Button>}
    sub={<><LinkButton tone="inherit" size="md" disabled={!!hours.pending} onClick={hours.skip}>Pular</LinkButton><span>{flow.claims.hours ? "Fora desse horário, demora não conta." : keptText}</span></>}>
    <CompanySaid flow={flow} />{hours.detailed ? <>Atende em <Lit>horários diferentes</Lit> na semana. </> : <>Atende <Keep><Pick id="setup-dias" label="Dias de atendimento" value={preset ? preset[0] : "custom"} onChange={pickDays} options={options} invalid={!!issue} />{hours.whole ? "," : ""}</Keep>{hours.whole ? <> <Keep><Lit>24 horas</Lit>.</Keep> </> : <>, das{" "}
      <Pick id="setup-abre" label="Abre" value={simple.start} onChange={start => hours.changeSimple({start})} options={timeOptions(simple.start)} invalid={!!issue} /> às{" "}
      <Keep><Pick id="setup-fecha" label="Fecha" value={simple.end} onChange={end => hours.changeSimple({end})} options={timeOptions(simple.end)} invalid={!!issue || !!hours.order} describedBy={hours.order ? "setup-fecha-erro" : undefined} />.</Keep> </>}</>}
    {flow.asks && <Later>A equipe usa um número da empresa no WhatsApp.</Later>}</Screen>;
}

function WhatsAppStep({flow, go}) {
  const w = useWhatsApp({session:flow.session,context:flow.context,onConnected:flow.onConnected});
  const base = frameOf(flow);
  const alert = (w.error || w.read.error) && <Alert tone="danger" role="alert" compact action={w.seats ? <ButtonLink size="sm" variant="secondary" href="#acesso">Contratar</ButtonLink> : w.read.error ? <Button size="sm" variant="secondary" onClick={w.read.retry}>Tentar de novo</Button> : undefined}>{w.error || w.read.error.message}</Alert>;
  const change = w.choose && <LinkButton tone="inherit" size="md" onClick={w.choose}>Trocar a forma de uso</LinkButton>;
  if (w.view === "loading") return <Screen {...base} title="WhatsApp" below={<ReadState read={w.read} />}><CompanySaid flow={flow} /></Screen>;
  if (w.view === "choose") return <Screen {...base} title="Como a equipe usa o WhatsApp?" onSubmit={event => {event.preventDefault();w.next();}} pending={w.pending} below={alert}
    actions={<Button type="submit" variant="primary" size="lg" loading={w.pending} disabled={!w.ready}>Conectar o WhatsApp</Button>} sub="Dá para misturar os dois depois.">
    <CompanySaid flow={flow} /><HoursSaid flow={flow} />A equipe usa <Pick id="setup-uso" label="Uso do WhatsApp" value={w.mode || ""} onChange={w.setMode} hint="escolha como"
      options={w.choices.map(choice => ({value:choice.value,label:uses[choice.value],description:choice.description}))} /> no WhatsApp.</Screen>;
  if (w.view === "number") return <Screen {...base} title="É o mesmo número de antes?" below={alert} actions={<Button variant="primary" size="lg" loading={w.pending} onClick={() => w.answer(true)}>É o mesmo número</Button>}
    sub={<LinkButton tone="inherit" size="md" disabled={w.pending} onClick={() => w.answer(false)}>É outro número</LinkButton>}><span>É o mesmo número de antes?</span><span className={s.rest}>{numberText}</span></Screen>;
  if (w.view === "connected") {
    return <Screen {...base} title="WhatsApp conectado" actions={<Button variant="primary" size="lg" onClick={() => go("configurar/leitura")}>Acompanhar a leitura</Button>}>
      <span>WhatsApp conectado</span>. {w.number && <>O número é <Lit whole>{w.number}</Lit>. </>}{w.checking ? <>Estamos conferindo o número e a leitura <Lit>começa em seguida</Lit>.</> : <>A primeira leitura <Lit>começa sozinha</Lit>.</>}</Screen>;
  }
  if (w.view === "stopped") return <Screen {...base} title={w.stop.title} below={alert} actions={w.stop.action && <Button variant="primary" size="lg" loading={w.pending} onClick={w.recover}>{w.stop.action}</Button>} sub={w.stop.action && change}>
    <span>{w.stop.title}</span><span className={s.rest}>{w.stop.text}</span></Screen>;
  if (w.view === "reconnecting") return <Screen {...base} title={reconnecting.title}><span>{reconnecting.title}</span><span className={s.rest}>{reconnecting.text}</span></Screen>;
  if (w.view === "elsewhere") return <Screen {...base} title="O código precisa estar em outra tela"
    actions={<Button variant="primary" size="lg" icon={w.link.state === "done" ? Check : Copy} onClick={w.link.copy}>{w.link.state === "done" ? "Link copiado" : "Copiar link"}</Button>}
    sub={<>{w.link.state === "failed" && <span>Copie: <b>{w.link.value}</b></span>}<LinkButton tone="inherit" size="md" onClick={w.here}>O WhatsApp está em outro celular, mostrar o código aqui</LinkButton>{change}</>}>
    Este celular vai ler o código, então abra <Lit>{window.location.host}</Lit> no computador. Você volta neste mesmo passo.</Screen>;
  return <Screen {...base} title={w.title} aside={<QrCard whatsapp={w} compact />} below={<>{alert}<p className={s.line}>{readsOnly}</p><div className={s.panel}><DevicesFull onAgain={w.again} /></div></>}
    sub={w.narrow ? <LinkButton tone="inherit" size="md" onClick={w.notHere}>Abrir no computador</LinkButton> : change}>
    No celular que vai conectar, abra o <u>WhatsApp</u>, toque em <u>Aparelhos conectados</u> e aponte para <Lit>este código</Lit>.</Screen>;
}

function ReadingStep({flow, go}) {
  const reading = useReading({setup:flow.setup,context:flow.context,go,leave:flow.later});
  const [numbers,setNumbers] = useState(false);
  const {action,progress,kind} = reading, busy = ["running","queued"].includes(kind);
  const act = () => action.leave ? flow.later() : action.href ? go(action.href) : reading.ask(action.ask);
  const stage = reading.trail?.length > 1 ? reading.trail.find(item => item.state === "current")?.label : "";
  const links = busy && <p className={s.line}>Enquanto isso, dá para {reading.extras.has("products") && <><a href="#catalogo">cadastrar produtos</a>, </>}{reading.extras.has("team") && <><a href="#equipe">convidar a equipe</a> ou </>}
    <LinkButton tone="inherit" size="md" onClick={() => setNumbers(true)}>{reading.internalNumbers ? "ver os números internos" : "informar números internos"}</LinkButton>.{reading.internalNumbers > 0 && <> {reading.internalNumbers === 1 ? "1 número" : reading.internalNumbers + " números"} fora da leitura.</>}</p>;
  return <><Screen {...frameOf(flow)} phase="night" title={reading.title}
    below={<><ReadingLines items={flow.data.firstReadings} />{reading.choices.length > 0 && <div className={s.options} role="group" aria-label="O que fazer agora">{reading.choices.map(item => <Button key={item.id} variant="secondary" size="lg" loading={reading.pending === item.id} onClick={() => reading.ask(item.id)}>{item.title}</Button>)}</div>}
      {reading.support && <div className={s.panel}><SupportPlace /></div>}{reading.note && <p className={s.line}>{reading.note}</p>}
      {stage && <p className={s.line}>Agora: <b>{stage}</b></p>}{links}{reading.error && <Alert tone="danger" role="alert" compact>{reading.error}</Alert>}</>}
    actions={action && <Button variant="primary" size="lg" loading={!!reading.pending} onClick={act}>{action.label}</Button>} sub={busy ? reading.text : undefined}>
    {busy && progress ? <><span className={s.eyebrow}>{reading.title}</span>A Zoe já leu <Lit whole>{integers.format(progress.read)} de {integers.format(progress.total)}</Lit> conversas.</> :
      <><span>{reading.title}</span>{!busy && reading.text && <span className={s.rest}>{reading.text}</span>}</>}
    {busy && reading.finds.map(item => <span key={item.id} className={s.find}> <u>{contactName(item)}</u>: {lower(item.summary)}.</span>)}</Screen>
    {numbers && <InternalNumbers context={flow.context} saved={flow.setup.refresh} close={() => setNumbers(false)} />}</>;
}

function ResultStep({flow, go}) {
  const result = useResult({setup:flow.setup,context:flow.context,go,startTour});
  const name = flow.name, {kind,found,read} = result;
  const base = {...frameOf(flow),phase:"green",calm:true,steps:undefined,save:undefined,title:result.title,corner:<>{kind !== "read" && read !== null && <span>{integers.format(read)} {read === 1 ? "conversa lida" : "conversas lidas"}</span>}
    <LinkButton tone="inherit" size="md" onClick={() => go("dashboard")}>Agora não</LinkButton></>};
  if (kind === "none") return <Screen {...base} actions={<Button variant="primary" size="lg" onClick={result.open}>{result.action}</Button>}><span>{result.title}</span><span className={s.rest}>{result.note}</span></Screen>;
  const row = result.rows[0], big = result.total ? exactReais(result.total) : kind === "count" ? integers.format(found) : "";
  const stopped = found === 1 ? "conversa parada" : "conversas paradas";
  return <Screen {...base} actions={<Button variant="primary" size="lg" disabled={result.waiting} onClick={kind === "read" ? () => go("entrada") : result.open}>{result.action}</Button>}
    sub={found > 1 && <LinkButton tone="inherit" size="md" onClick={result.all}>Ver as {integers.format(found)}</LinkButton>}
    below={<>{result.under && <p className={s.line}>{result.under}</p>}{result.reply ? <p className={s.ready}>{result.reply}<i>pronta para enviar</i></p> :
        result.message && <p className={s.ready} data-from="customer"><b>{result.contact}<i>{result.message.when}</i></b>{result.message.text}</p>}
      {result.radar.error && <Alert tone="danger" role="alert" compact action={<Button size="sm" variant="secondary" onClick={result.radar.retry}>Tentar de novo</Button>}>{result.radar.error.message}</Alert>}</>}>
    {kind === "read" ? read === null ? <>{result.title} </> : <>A Zoe leu <Lit whole>{integers.format(read)}</Lit> {read === 1 ? "conversa" : "conversas"}. </> :
      <>A {name} tem <b className={s.big} style={{"--len":big.length}}>{big}</b> {result.total ? found === 1 ? "parados em 1 conversa. " : "parados em " + integers.format(found) + " conversas. " : stopped + ". "}</>}
    {row && <>Comece por <u>{row.title}</u>{row.value && <>, <u>{exactReais(row.value)}</u></>}: {lower(row.summary)}.</>}</Screen>;
}

const parts = {company:CompanyStep,hours:HoursStep,whatsapp:WhatsAppStep,first_reading:ReadingStep,result:ResultStep};
export function SentenceSetup({flow, go}) {
  const Step = parts[flow.open] || WhatsAppStep;
  return <Step key={flow.open} flow={flow} go={go} />;
}
