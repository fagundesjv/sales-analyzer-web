"use client";
import {useState} from "react";
import {Alert, Button, ButtonLink, Checkbox, ChoiceCard, ErrorSummary, Field, Input, LinkButton, Meter, SaveIndicator, Select, StepMarker, TimeField, ToggleGroup} from "@content-ventures/design-system/v3";
import {Check, ChevronRight, Clock3, Copy, RefreshCw, Smartphone} from "lucide-react";
import {RowGroup, TileRow} from "../../../../src/ui/os/rows";
import {zoneLabel, zones} from "../../../../lib/company-profile.mjs";
import {codeRead, keptText} from "../../../../lib/onboarding";
import {cnpjMask, segments, useCompany} from "../../../../lib/onboarding-company";
import {useHours} from "../../../../lib/onboarding-hours";
import {ReadingLines} from "../../reading-banner";
import {useReading, useReadingRequest} from "../../../../lib/onboarding-reading";
import {useResult} from "../../../../lib/onboarding-result";
import {segmentSaid} from "../../../../lib/onboarding-segments.mjs";
import {useMedia} from "../../../../lib/onboarding-view";
import {hoursLine, shortDays} from "../../../../lib/onboarding-week.mjs";
import {numberText, qrSteps, readsOnly, reconnecting, useWhatsApp} from "../../../../lib/onboarding-whatsapp";
import {useV2Read} from "../../../../lib/v2-client";
import {cadenceSaid, skipWords, windowSaid} from "../../../../lib/reading-settings.mjs";
import {AnalysisScene, ReadingChoice} from "../../reading-settings";
import {maskedInput} from "../../../operation-fields";
import {SupportPlace} from "../account";
import {ReadState} from "../../read-state";
import {startTour} from "../tour";
import {DevicesFull, InternalNumbers, Mark, Rich, Title, WeekEditor} from "../shared";
import {CompanyCard, QrCard, QrScene, ResultWindow, Tree, WeekGrid} from "./scene";
import {ReadingWheel} from "./reading-wheel";
import {useReadingPercent} from "./reading-percent";
import {ResultContacts} from "./result-excerpt";
import s from "./setup.module.css";

const wideQuery = "(min-width: 960px)";

function answerOf(flow, step, line) {
  if (step.state === "skipped") return "Deixado para depois";
  if (step.state !== "done") return "";
  if (step.id === "company") return [flow.company.name,flow.company.segment && segmentSaid(flow.company.segment)].filter(Boolean).join(", ");
  if (step.id === "hours") return hoursLine(flow.hours);
  if (step.id === "analysis") return flow.analysis.data ? windowSaid(flow.analysis.data.windowDays) + ", " + cadenceSaid(flow.analysis.data.cadenceMinutes) : "";
  return step.id === "whatsapp" ? line || codeRead : "";
}
const stateOf = (flow, id) => flow.steps.find(step => step.id === id)?.state;
const CardOf = ({flow, line}) => <CompanyCard form={flow.company} hours={stateOf(flow,"hours") === "done" ? hoursLine(flow.hours) : ""} whatsapp={stateOf(flow,"whatsapp") === "done" ? line || codeRead : ""} />;
/** How many people can attend, only when the API has the accesses. Without it, the picture shows who exists. */
function useTree(flow) {
  const team = useV2Read(flow.manager && flow.session.capabilities?.teamAccess === true ? "access" : null,flow.context,0,"access");
  return {person:flow.session.user.name,role:flow.manager ? "Gestor" : "Vendedor",limit:flow.manager ? team.data?.accessLimit : 1};
}

/** The form on the left, one step open at a time, and the scene of that step on the right. */
function Layout({flow, children, actions, scene, inline, quiet, line}) {
  const wide = useMedia(wideQuery);
  const {steps,index,session,save} = flow;
  const row = (step, i) => {
    const answer = answerOf(flow,step,line), settled = ["done","skipped"].includes(step.state);
    return <li key={step.id} data-state={step.state}><span className={s.number}>{settled ? <StepMarker state={step.state === "done" ? "done" : "warn"} index={i} size="sm" /> : i + 1}</span>
      <span><b>{step.label}</b>{answer && <small>{answer}</small>}</span>
      {settled && <LinkButton tone="text" size="md" onClick={() => flow.reach(step.id)} aria-label={"Editar " + step.label}>Editar</LinkButton>}</li>;
  };
  const back = flow.before(flow.open);
  return <div className={s.page}>
    <div className={s.panel}>
      <header className={s.head}><a className={s.brand} href="#dashboard" aria-label={flow.name + ", ir para o Dashboard"}><Mark /><b>{flow.name}</b></a>
        {save && <span className={s.saved} data-status={save.status}><SaveIndicator status={save.status} label={save.label} /></span>}
        <span className={s.outTop}><LinkButton tone="text" size="md" disabled={flow.leaving} onClick={flow.later}>{flow.out}</LinkButton></span></header>
      {steps.length > 1 && <p className={s.where}><span>{index + 1} de {steps.length}, {steps[index]?.label}</span>{back && <LinkButton tone="text" size="md" onClick={back}>Voltar</LinkButton>}</p>}
      {index > 0 && <ol className={s.steps} aria-label="Etapas anteriores">{steps.slice(0,index).map(row)}</ol>}
      <main className={s.open}>{children}{!wide && inline && <div className={s.inline}>{inline}</div>}{actions && <div className={s.actions}>{actions}</div>}</main>
      {index < steps.length - 1 && <ol className={s.steps} aria-label="Próximas etapas">{steps.slice(index + 1).map((step,i) => row(step,index + 1 + i))}</ol>}
      <footer className={s.foot}><LinkButton tone="text" size="md" disabled={flow.leaving} onClick={flow.later}>{flow.out}</LinkButton><span>{session.user.email}</span></footer>
    </div>
    {wide && <aside className={s.scene} aria-hidden={quiet || undefined} inert={quiet || undefined}>{scene}</aside>}
  </div>;
}

/** What the scene shows when there is room for it, in the middle of the step when there is not. */
const InlineOnly = ({children}) => useMedia(wideQuery) ? null : <div className={s.inline}>{children}</div>;

function CompanyStep({flow}) {
  const company = useCompany({session:flow.session,setup:flow.setup,next:() => flow.after("company")});
  const {form,field} = company;
  const name = field("name"), segment = field("segment"), online = field("presence"), cnpj = field("cnpj");
  const card = <CompanyCard form={form} focus={company.focus} claim={flow.claims.profile} hours={flow.steps.find(step => step.id === "hours")?.state === "done" ? hoursLine(flow.hours) : ""} whatsapp={flow.steps.find(step => step.id === "whatsapp")?.state === "done" ? codeRead : ""} />;
  return <form className={s.form} noValidate onSubmit={company.submit}><Layout flow={flow} quiet scene={card} inline={<CompanyCard compact form={form} focus={company.focus} />}
    actions={<Button type="submit" variant="primary" size="lg" loading={company.pending}>Continuar</Button>}>
    <Title className={s.title} lead={flow.claims.profile ? "A Zoe usa isso para entender as conversas." : keptText}>{"O que a " + flow.name + " vende?"}</Title>
    {company.summary && <ErrorSummary errors={company.summary} focusKey={company.sent} />}
    <div className={s.fields}>
      <Field id={name.id} label={name.label} error={name.error} hint={name.hint}>{({describedBy,invalid}) => <Input id={name.id} {...name.focus} autoComplete="organization" value={name.value} invalid={invalid}
        aria-describedby={describedBy} onChange={event => name.set(event.target.value)} />}</Field>
      <Field id={segment.id} label={segment.label} optional>{({describedBy}) => <span {...segment.focus}><Select id={segment.id} searchable value={segment.value} options={segments} describedBy={describedBy} onChange={segment.set} /></span>}</Field>
      <Field id={online.id} label={online.label} optional error={online.error}>{({describedBy,invalid}) => <Input id={online.id} {...online.focus} inputMode="url" autoCapitalize="none" spellCheck={false}
        placeholder="@empresa ou empresa.com.br" value={online.value} invalid={invalid} aria-describedby={describedBy} onChange={event => online.set(event.target.value)} />}</Field>
      <Field id={cnpj.id} label={cnpj.label} optional error={cnpj.error}>{({describedBy,invalid}) => <Input id={cnpj.id} autoCapitalize="characters" spellCheck={false} placeholder="00.000.000/0000-00" invalid={invalid}
        aria-describedby={describedBy} {...maskedInput({...cnpjMask,value:cnpj.value,onValueChange:cnpj.set})} />}</Field>
    </div>
    {company.error && <Alert tone="danger" role="alert" compact>{company.error}</Alert>}
  </Layout></form>;
}

const dayItems = shortDays.map((label,i) => ({value:String(i),label}));
function HoursStep({flow}) {
  const hours = useHours({setup:flow.setup,next:() => flow.after("hours")});
  const [zone,setZone] = useState(false);
  const {simple,issue} = hours;
  const options = (zones.some(([id]) => id === hours.draft.timezone) ? zones : [...zones,[hours.draft.timezone,hours.draft.timezone]]).map(([value,label]) => ({value,label}));
  const detailed = hours.detailed;
  return <form className={s.form} noValidate onSubmit={hours.submit}><Layout flow={flow} quiet scene={<WeekGrid days={hours.draft.days} claim={flow.claims.hours} />} inline={detailed ? null : <WeekGrid compact days={hours.draft.days} />}
    actions={<><Button type="submit" variant="primary" size="lg" loading={hours.pending === "save"}>Confirmar horário</Button>
      <LinkButton tone="text" size="md" disabled={!!hours.pending} onClick={hours.skip}>Pular</LinkButton></>}>
    <Title className={s.title} lead={flow.claims.hours ? "Fora desse horário, cliente esperando não conta como demora." : keptText}>Quando vocês atendem?</Title>
    {detailed ? <><WeekEditor hours={hours} />{hours.closeDetailed && <LinkButton tone="text" size="md" onClick={hours.closeDetailed}>Mesmo horário todos os dias</LinkButton>}</> : <div className={s.hours}>
      {!hours.whole && <div className={s.times}>
        <Field id="setup-abre" label="Abre" error={issue ? " " : undefined}>{({id,describedBy,invalid}) => <TimeField id={id} value={simple.start} step={30} invalid={invalid} describedBy={describedBy} onChange={start => hours.changeSimple({start})} />}</Field>
        <Field id="setup-fecha" label="Fecha" error={hours.order || (issue ? " " : undefined)} hint={hours.turns}>{({id,describedBy,invalid}) => <TimeField id={id} value={simple.end} step={30} invalid={invalid} describedBy={describedBy} onChange={end => hours.changeSimple({end})} />}</Field>
      </div>}
      <Checkbox label="24 horas" checked={hours.whole} onChange={event => hours.setWhole(event.target.checked)} />
      <div className={s.days}><ToggleGroup type="multiple" label="Dias de atendimento" items={dayItems} value={simple.days.flatMap((open,i) => open ? [String(i)] : [])}
        onChange={value => hours.changeSimple({days:simple.days.map((_,i) => value.includes(String(i)))})} size="md" /></div>
      {issue && !hours.order && <Alert tone="danger" role="alert" compact>{issue.message}</Alert>}
      {zone ? <Field id="setup-fuso" label="Fuso horário">{({id}) => <Select id={id} value={hours.draft.timezone} options={options} onChange={value => hours.change("timezone",value)} />}</Field> :
        <p className={s.small}>Horário de {zoneLabel(hours.draft.timezone)}. <LinkButton tone="text" size="md" onClick={() => setZone(true)}>Trocar</LinkButton></p>}
      <LinkButton tone="text" size="md" onClick={hours.openDetailed}>Horários diferentes por dia</LinkButton>
    </div>}
    {hours.error && <Alert tone="danger" role="alert" compact>{hours.error}</Alert>}
  </Layout></form>;
}

function CopyLink({link}) {
  return <>{link.state === "failed" && <span className={s.small} role="status">Copie: <b>{link.value}</b></span>}
    <Button variant="primary" size="lg" icon={link.state === "done" ? Check : Copy} onClick={link.copy}>{link.state === "done" ? "Link copiado" : "Copiar link"}</Button></>;
}
function WhatsAppStep({flow, go}) {
  const w = useWhatsApp({session:flow.session,context:flow.context,onConnected:flow.onConnected});
  const request = useReadingRequest(flow.setup,flow.context,w.connectionId);
  const tree = useTree(flow), mode = w.mode;
  const number = w.pairing?.state === "connected" ? {name:w.number || w.lineName,text:"conectado"} : w.said && w.lineName ? {name:w.lineName,text:w.said.toLocaleLowerCase("pt-BR")} : w.data?.joined ? {name:w.data.joined.name,text:"você atende por ele"} : undefined;
  const treeScene = compact => <Tree {...tree} mode={w.seller ? (mode || w.data?.joined ? "own" : null) : !w.asks || w.view === "connected" ? mode || "shared" : mode} number={number} compact={compact} />;
  const quiet = {flow,quiet:true,scene:treeScene(false)};
  if (w.view === "loading") return <Layout {...quiet}><ReadState read={w.read} /></Layout>;
  if (w.view === "choose") return <form className={s.form} onSubmit={event => {event.preventDefault();w.next();}}><Layout {...quiet} inline={treeScene(true)}
    actions={<Button type="submit" variant="primary" size="lg" loading={w.pending} disabled={!w.ready}>{w.picking ? "Usar este número" : "Continuar"}</Button>}>
    <Title className={s.title} lead={w.seller ? undefined : "Dá para misturar os dois depois."}>{w.seller ? "Como você atende?" : "Como a equipe usa o WhatsApp?"}</Title>
    <div className={s.choices} role="radiogroup" aria-label={w.seller ? "Como você atende" : "Como a equipe usa o WhatsApp"}>
      {w.choices.map(choice => <ChoiceCard key={choice.value} name="whatsapp" checked={mode === choice.value} onChange={w.setMode} {...choice} />)}</div>
    {w.picking && <><div className={s.choices} role="radiogroup" aria-label="Números liberados">{w.released.map(item => <ChoiceCard key={item.id} name="linha" value={item.id} checked={w.line === item.id} onChange={w.setLine} title={item.name} />)}</div>
      <p className={s.small}>Você passa a ver todas as conversas do número escolhido.</p></>}
    {w.seller && !w.released.length && <p className={s.small}>Para usar um número da empresa, peça ao gestor para liberar em WhatsApps.</p>}
    {w.error && <Alert tone="danger" role="alert" compact action={w.seats ? <ButtonLink size="sm" variant="secondary" href="#acesso">Contratar</ButtonLink> : undefined}>{w.error}</Alert>}
  </Layout></form>;
  if (w.view === "joined") return <Layout {...quiet} actions={<Button variant="primary" size="lg" onClick={() => go("entrada")}>Abrir minhas conversas</Button>}>
    <Title className={s.title} lead={"Você atende pelo número " + w.data.joined.name + "."}>Tudo certo</Title></Layout>;
  if (w.view === "number") return <Layout {...quiet} inline={treeScene(true)} actions={<><Button variant="primary" size="lg" loading={w.pending} onClick={() => w.answer(true)}>É o mesmo número</Button>
    <Button variant="secondary" size="lg" disabled={w.pending} onClick={() => w.answer(false)}>É outro número</Button></>}>
    <Title className={s.title} lead={numberText}>É o mesmo número de antes?</Title>{w.error && <Alert tone="danger" role="alert" compact>{w.error}</Alert>}</Layout>;
  if (w.view === "connected") {
    const readings = flow.data.firstReadings ?? [];
    const previous = flow.manager && !w.checking && w.connectionId && readings.length === 1 &&
      readings[0].connectionId === w.connectionId && readings[0].stage === "radar";
    const follow = () => go(w.seller ? "entrada" : "configurar/leitura");
    const update = async () => {if (await request.start("refresh")) follow();};
    return <Layout {...quiet} inline={treeScene(true)} actions={previous ? <>
      <Button variant="primary" size="lg" loading={!!request.pending} onClick={update}>Iniciar nova leitura</Button>
      <LinkButton tone="text" size="md" disabled={!!request.pending} onClick={follow}>Ver última leitura</LinkButton></> :
      <Button variant="primary" size="lg" onClick={follow}>{w.seller ? "Abrir minhas conversas" : "Acompanhar a leitura"}</Button>}>
      <Title className={s.title} lead={w.number || w.lineName}>WhatsApp conectado</Title>
      {request.error && <Alert tone="danger" role="alert" compact>{request.error}</Alert>}
      {w.checking && <p className={s.small} role="status">Conferindo o número. A leitura começa em seguida.</p>}</Layout>;
  }
  if (w.view === "stopped") return <Layout {...quiet} actions={w.stop.action && <><Button variant="primary" size="lg" loading={w.pending} onClick={w.recover}>{w.stop.action}</Button>
    {w.choose && <LinkButton tone="text" size="md" onClick={w.choose}>Trocar a forma de uso</LinkButton>}</>}>
    <Title className={s.title} lead={w.stop.text}>{w.stop.title}</Title>{w.error && <Alert tone="danger" role="alert" compact>{w.error}</Alert>}</Layout>;
  if (w.view === "reconnecting") return <Layout {...quiet} inline={treeScene(true)}><Title className={s.title} lead={reconnecting.text}>{reconnecting.title}</Title></Layout>;
  if (w.view === "elsewhere") return <Layout {...quiet} actions={<CopyLink link={w.link} />}>
    <Title className={s.title} lead="Este celular vai ler o código, então abra a página no computador. Você volta neste mesmo passo.">O código precisa estar em outra tela</Title>
    <dl className={s.address}><dt>Endereço</dt><dd>{window.location.host}</dd><dt>Entre com</dt><dd>{flow.session.user.email}</dd></dl>
    <div className={s.links}><LinkButton tone="text" size="md" onClick={w.here}>O WhatsApp está em outro celular, mostrar o código aqui</LinkButton>
      {w.choose && <LinkButton tone="text" size="md" onClick={w.choose}>Trocar a forma de uso</LinkButton>}</div></Layout>;
  return <Layout flow={flow} scene={<QrScene whatsapp={w} />}>
    <Title className={s.title}>{w.title}</Title>
    <InlineOnly><QrCard compact whatsapp={w} /></InlineOnly>
    <ol className={s.how}>{qrSteps.map((parts,i) => <li key={i}><span aria-hidden="true">{i + 1}</span><span><Rich parts={parts} /></span></li>)}</ol>
    <p className={s.promise}>{readsOnly}</p>
    {(w.narrow || w.choose) && <div className={s.links}><LinkButton tone="text" size="md" onClick={w.narrow ? w.notHere : w.choose}>{w.narrow ? "Abrir no computador" : "Trocar a forma de uso"}</LinkButton></div>}
    <DevicesFull onAgain={w.again} />
    {(w.error || w.read.error) && <Alert tone="danger" role="alert" compact action={w.read.error ? <Button size="sm" variant="secondary" onClick={w.read.retry}>Tentar de novo</Button> : undefined}>{w.error || w.read.error.message}</Alert>}
  </Layout>;
}

const choiceIcons = {wait_history:Clock3,retry:RefreshCw,other_line:Smartphone};
function Meanwhile({flow, reading}) {
  const [open,setOpen] = useState(false);
  const {extras} = reading;
  const link = (href, label) => <a href={href}>{label}</a>;
  const parts = [extras.has("products") && link("#catalogo","cadastrar produtos"),extras.has("team") && link("#equipe","convidar a equipe"),
    <LinkButton key="n" tone="text" size="md" onClick={() => setOpen(true)}>{reading.internalNumbers ? "ver os números internos" : "informar números internos"}</LinkButton>].filter(Boolean);
  return <><p className={s.meanwhile}>Enquanto isso, dá para {parts.map((part,i) => <span key={i}>{i === 0 ? "" : i === parts.length - 1 ? " ou " : ", "}{part}</span>)}.{reading.internalNumbers > 0 && <> {reading.internalNumbers === 1 ? "1 número" : reading.internalNumbers + " números"} fora da leitura.</>}</p>
    {open && <InternalNumbers context={flow.context} saved={flow.setup.refresh} close={() => setOpen(false)} />}</>;
}
function ReadingStep({flow, go}) {
  const reading = useReading({setup:flow.setup,context:flow.context,go,leave:flow.later});
  return <ReadingPanel key={[reading.line,reading.diagnostic].join(":")} flow={flow} go={go} reading={reading} />;
}
function ReadingPanel({flow, go, reading}) {
  const act = action => action.leave ? flow.later() : action.href ? go(action.href) : reading.ask(action.ask);
  const {action,progress} = reading;
  const percent = useReadingPercent(progress,reading.kind === "completed");
  const busy = ["running","queued"].includes(reading.kind);
  const wheel = (busy || reading.kind === "completed") && <ReadingWheel reading={reading} percent={percent} context={flow.context} />;
  return <Layout flow={flow} line={reading.said} quiet={!wheel} scene={wheel || <CardOf flow={flow} line={reading.said} />}
    actions={action && <><Button variant="primary" size="lg" loading={!!reading.pending && reading.pending !== "refresh"} disabled={reading.pending === "refresh"} onClick={() => act(action)}>{action.label}</Button>
      {reading.kind === "completed" && flow.manager && flow.data.firstReadings.length === 1 &&
        <LinkButton tone="text" size="md" disabled={!!reading.pending} onClick={() => reading.ask("refresh")}>{reading.pending ? "Atualizando…" : "Atualizar leitura"}</LinkButton>}</>}>
    <Title className={wheel ? s.title+" "+s.readingTitle : s.title} lead={reading.text}>{reading.title}</Title>
    {wheel && <InlineOnly>{wheel}</InlineOnly>}
    <ReadingLines items={flow.data.firstReadings} />
    {progress && <div className={s.progress}><p><b role="status">{progress.label}</b><span aria-hidden="true">{percent}%</span></p><Meter label="Progresso da leitura" value={percent} /></div>}
    {reading.note && <p className={s.small}>{reading.note}</p>}
    {reading.support && <SupportPlace />}
    {reading.choices.length > 0 && <RowGroup label="O que fazer agora" columns={1}>{reading.choices.map(({id,...row}) => <TileRow key={id} icon={choiceIcons[id]} {...row} onOpen={() => reading.ask(id)} end={<ChevronRight size={16} aria-hidden="true" />} />)}</RowGroup>}
    {["running","queued"].includes(reading.kind) && <Meanwhile flow={flow} reading={reading} />}
    {reading.error && <Alert tone="danger" role="alert" compact>{reading.error}</Alert>}
  </Layout>;
}

function ResultStep({flow, go}) {
  const result = useResult({setup:flow.setup,context:flow.context,go,startTour});
  return <div className={s.result}><main className={s.resultPanel}>
    <header className={s.head}><span className={s.brand}><Mark /><b>{flow.name}</b><small>leitura concluída</small></span></header>
    <div className={s.resultBody}>
      <Title className={s.resultTitle} lead={result.kind === "none" ? result.note : result.sub}>{result.title}</Title>
      {result.kind !== "none" && <ReadState read={result.radar}>{() => <ResultContacts rows={result.rows} />}</ReadState>}
    </div>
    <footer className={s.resultFoot}><LinkButton tone="text" size="md" onClick={() => go("dashboard")}>Agora não</LinkButton>
      <Button variant="primary" size="lg" disabled={result.waiting} onClick={result.kind === "read" ? () => go("entrada") : result.open}>{result.action}</Button></footer></main>
    <aside className={s.resultScene} aria-label="O que a Zoe encontrou"><ResultWindow result={result} /></aside></div>;
}

/** How the Zoe analyses: how much history and how often; the picture beside it says what the choice means. Skipping keeps the default, and says so. */
function AnalysisStep({flow}) {
  const {analysis} = flow, [pending, setPending] = useState(""), [failed, setFailed] = useState("");
  const data = analysis.data, draft = analysis.draft;
  const go = async kind => {
    if (pending) return;
    setPending(kind);setFailed("");
    try {
      if (kind === "save") {if (!(await analysis.save())) {setPending("");return;}await flow.setup.refresh();}
      else await flow.setup.change({skip:"analysis"});
      flow.after("analysis");
    } catch (error) {setFailed(error.message);setPending("");}
  };
  const ready = data && draft, hours = flow.hours;
  return <form className={s.form} noValidate onSubmit={event => {event.preventDefault();go("save");}}><Layout flow={flow} quiet scene={ready ? <AnalysisScene data={data} draft={draft} hours={hours} /> : null} inline={ready ? <AnalysisScene compact data={data} draft={draft} hours={hours} /> : null}
    actions={<><Button type="submit" variant="primary" size="lg" loading={pending === "save"} disabled={!ready}>Continuar</Button>
      <LinkButton tone="text" size="md" disabled={!!pending || !data} onClick={() => go("skip")}>Pular</LinkButton></>}>
    <Title className={s.title} lead="Você muda quando quiser.">Como a Zoe analisa?</Title>
    {analysis.error && !data ? <Alert tone="danger" role="alert" compact>{analysis.error.message} <LinkButton tone="text" size="md" onClick={analysis.reload}>Tentar de novo</LinkButton></Alert> : !ready ? <p className={s.small} role="status">Carregando…</p> :
      <ReadingChoice data={data} draft={draft} setDraft={analysis.setDraft} />}
    {ready && <p className={s.small}>{skipWords}</p>}
    {analysis.notice && <Alert tone="info" role="status" compact>{analysis.notice}</Alert>}
    {(analysis.problem || failed) && <Alert tone="danger" role="alert" compact>{analysis.problem || failed}</Alert>}
  </Layout></form>;
}

const parts = {company:CompanyStep,hours:HoursStep,analysis:AnalysisStep,whatsapp:WhatsAppStep,first_reading:ReadingStep,result:ResultStep};
export function StandardSetup({flow, go}) {
  const Step = parts[flow.open] || WhatsAppStep;
  return <Step key={flow.open} flow={flow} go={go} />;
}
