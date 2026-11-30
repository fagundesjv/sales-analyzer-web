"use client";
import {useEffect, useRef, useState} from "react";
import {Alert, Avatar, Button, ButtonLink, SearchField} from "@content-ventures/design-system/v3";
import {ArrowLeft, AudioLines, CalendarClock, CheckCheck, ChevronRight, CircleMinus, FileText, Image as ImageIcon, MessageCircle, ScanText, SearchX, Star, Trophy, Video} from "lucide-react";
import {IconAction} from "../../src/ui/os/icon-action";
import {FocusBar, ScheduleReturn} from "./seller-work";
import {Pills} from "../../src/ui/os/pills";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {EmptyState, FirstAccess} from "../../src/ui/os/empty-state";
import {inboxHref} from "../../lib/inbox";
import {contactName} from "../../lib/contact-name.mjs";
import {money, parseMoney} from "../../lib/operation";
import {useV2Action, useV2Page, useV2Read} from "../../lib/v2-client";
import {connectionNextStep} from "./connection-next-step";
import {ReaisField} from "../operation-fields";
import {OutcomeCelebration} from "../outcome-celebration";
import {outcomes} from "./work-queue";
import q from "./queue.module.css";
import {CursorNav, ReadState} from "./read-state";
import {AttendanceComposer, conversationMessages, receiptLabel} from "./attendance";
import {ConversationOpportunities} from "./conversation-opportunities";
import css from "../customer-inbox.module.css";
import first from "./inbox-onboarding.module.css";
import {CutRule, PaceLine, PaceMark, PaceSummary, hasCutPoint, passedInUrl, rememberPassed} from "./cut-point";
import {paceMarks, spansDays, threadRows} from "../../lib/cut-point.mjs";
import cut from "./cut-point.module.css";
import view from "./conversation.module.css";
import {AnalysisCard, TemperaturePill} from "./analysis-card";

const choices = [
  {status:"won",label:"Venda ganha",icon:Trophy},
  {status:"lost",label:"Venda perdida",icon:CircleMinus},
  {status:"resolved",label:"Resolver conversa",icon:CheckCheck},
];

function InboxOnboarding({session, connections}) {
  const step = connectionNextStep(session.workspace.role === "manager", connections);
  return <FirstAccess icon={MessageCircle} preview="inbox" headingId="inbox-first-title"
      title={step.title} description={step.description}
      action={<ButtonLink variant="primary" shape="pill" href={step.href}>
        {step.href === "#whatsapps" ? <span className={first.whatsapp} aria-hidden="true" /> : <ScanText aria-hidden="true" />}
        {step.label}</ButtonLink>} />;
}
function OutcomeDialog({item, context, confirming, close, saved, reload}) {
  const [status, setStatus] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const action = useV2Action(context);
  const cents = parseMoney(amount);
  const ready = confirming || (status === "won" ? cents !== null : status === "lost" ? !!reason.trim() : status === "resolved");
  const choice = choices.find(x => x.status === status);
  const title = confirming ? "Confirmar ganho" : choice?.label || "Desfecho da conversa";
  return <ResponsiveDialog open onClose={() => {if (!action.pending) close();}} dismissible={!action.pending}
    size="sm" title={title} description={contactName(item)}>
    {!choice && !confirming ? <div className={css.outcomeChoices}>{choices.map(({status,label,icon:Icon}) =>
      <button key={status} onClick={() => setStatus(status)} data-tone={status}><Icon aria-hidden="true" />
        <strong>{label}</strong><ChevronRight aria-hidden="true" /></button>)}</div> :
      <form className="flow" onSubmit={e => {e.preventDefault(); if (!ready) return;
        const data = confirming ? {recordedAt:item.outcome.recordedAt} : status === "won" ? {status,amountCents:cents} :
          status === "lost" ? {status,lossReason:reason.trim()} : {status};
        action.run("conversations/" + item.id + "/outcome" + (confirming ? "/confirmation" : ""), "PUT", data, saved);
      }}>
        {confirming ? <p>Confirmar a venda de <strong>{money(item.outcome.amountCents)}</strong> registrada nesta conversa?</p> :
          status === "won" ? <label>Valor da venda <ReaisField required aria-label="Valor da venda" value={amount} onValueChange={setAmount} /></label> :
          status === "lost" ? <label>Motivo da perda <textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label> :
          <p>Registrar esta conversa como resolvida?</p>}
        {action.error && <div role="alert"><p>{action.error}</p>
          <Button variant="ghost" size="sm" type="button" onClick={reload}>Reler conversa</Button></div>}
        <Button type="submit" disabled={!ready || action.pending}>{action.pending ? "Salvando…" :
          confirming ? "Confirmar ganho" : status === "resolved" ? "Resolver" : "Registrar desfecho"}</Button>
      </form>}
  </ResponsiveDialog>;
}
// What is not text is named for what it is. The words under an audio or a picture are what was heard or seen, and say so.
const mediaKinds = {audio:["Áudio",AudioLines],image:["Imagem",ImageIcon],video:["Vídeo",Video],document:["Documento",FileText]};
const placeholders = {"[Áudio]":"audio","[Imagem]":"image","[Vídeo]":"video","[Documento]":"document","[Ligação]":"call"};
function MessageBody({msg}) {
  const kind = msg.media?.kind ?? placeholders[msg.text?.trim()];
  if (!kind) return <p>{msg.text}</p>;
  const [label,Icon] = mediaKinds[kind] ?? ["Mídia",FileText];
  const state = msg.media?.state, duration = Number.isFinite(msg.media?.seconds) ? " · " + Math.floor(msg.media.seconds / 60) + ":" + String(Math.round(msg.media.seconds) % 60).padStart(2,"0") : "";
  const heard = state === "completed" && msg.text && !placeholders[msg.text.trim()];
  return <><div className={view.media}><Icon size={18} aria-hidden="true" /><span><strong>{label}{duration}</strong>{!heard && <> · {state === "pending" ? "a Zoe ainda está ouvindo" : "ainda não dá para abrir aqui"}</>}</span></div>
    {heard && <p>{kind === "audio" ? "Transcrição: " : "O que a Zoe leu: "}{msg.text}</p>}</>;
}
function Thread({item, context, session, refresh, focus, evidence, initialOpportunityId, backHref="#entrada"}) {
  const cited = useRef(null);
  const log = useRef(null);
  const path = "conversations/"+item.id+"/attendance";
  const attendance = useV2Read(path,context);
  const [posted,setPosted] = useState([]);
  const info = attendance.data;
  const messages = conversationMessages(item.evidence,info?.messages ?? [],posted);
  // The lines of the cut point come with the API. Without them the thread is only its messages.
  const [now,setNow] = useState(() => new Date().toISOString());
  useEffect(() => {const timer = setInterval(() => setNow(new Date().toISOString()),60000);return () => clearInterval(timer);},[]);
  const pace = paceMarks({cutPoint:item.cutPoint,messages,now});
  const rows = threadRows(messages,{marks:pace.marks,cutoff:item.paceCutoff ?? null});
  // A conversation that goes from one day to the next also says the day of the cut.
  const manyDays = spansDays(messages);
  // A conversation opens at its end, as any chat does.
  useEffect(() => {if (!evidence && log.current) log.current.scrollTop = log.current.scrollHeight;}, [item.id]);
  useEffect(() => {
    if (posted.length && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [posted]);
  useEffect(() => {
    if (evidence && cited.current) {
      cited.current.scrollIntoView({block:"nearest"});
      cited.current.focus({preventScroll:true});
    }
  }, [item.id, evidence]);
  const favorite = useV2Action(context);
  const [schedule,setSchedule] = useState(false);
  const [scheduled,setScheduled] = useState(false);
  const [modal, setModal] = useState(null);
  // The suggested message of the analysis goes to the composer as a draft; the counter makes the same text count again when it is asked twice.
  const [suggestion,setSuggestion] = useState(null);
  const canUseReply = !item.previousNumber && !!info && info.available && ["real","simulated"].includes(info.mode) && Boolean(info.contactName && info.lineName && info.destination);
  const [pane,setPane] = useState("chat");
  // Opening a source shows the cited message: on a narrow screen that is the conversation pane, not the reading.
  useEffect(() => {if (evidence) setPane("chat");}, [evidence]);
  const outcome = item.outcome;
  const opportunities = session.capabilities?.opportunities === true && !session.support;
  const commercialEngine = opportunities && session.capabilities?.commercialEngine === true;
  const confirmable = session.workspace.role === "manager" && outcome?.status === "won" && !outcome.confirmedAt;
  return <article className={css.thread + " " + view.frame} aria-label={"Atendimento de " + contactName(item)}>
    <header className={css.threadHead}><a className={css.back} href={backHref} aria-label="Voltar à lista de conversas"><ArrowLeft size={19} /></a>
      <span className={css.headerMark}><i className={q.mark}><Avatar name={contactName(item)} size="lg" decorative /></i></span>
      <div className={css.identity}><div className={css.identityLine}><h2>{contactName(item)}</h2></div><small>{item.source === "synthetic" ? "Conversa de exemplo" : item.previousNumber ? "Número anterior" : item.source === "nowz" ? "Nowz" : "WhatsApp"}</small></div>
      <div className={css.threadUtilities}><IconAction className={css.headTool} disabled={favorite.pending}
        aria-label={item.favorite ? "Remover dos favoritos" : "Favoritar conversa"} aria-pressed={item.favorite}
        onClick={() => favorite.run("conversations/" + item.id + "/favorite","PUT",{favorite:!item.favorite},() => refresh())}>
        <Star size={16} fill={item.favorite ? "currentColor" : "none"} /></IconAction>
      {!commercialEngine && <IconAction className={css.headTool} aria-label="Agendar retorno" onClick={() => setSchedule(true)}><CalendarClock size={16} /></IconAction>}
      {!opportunities && <Button size="sm" onClick={() => setModal({item,confirming:false})}>Desfecho</Button>}</div>
    </header>
    {focus}
    {favorite.error && <p role="alert">{favorite.error}</p>}
    {scheduled && <p role="status">Retorno agendado. <a href="#tarefas">Ver agenda</a></p>}
    {schedule && <ScheduleReturn item={item} context={context} close={ok => {setSchedule(false);if (ok) setScheduled(true);}} />}
    <div className={view.switch}><button type="button" aria-pressed={pane === "chat"} onClick={() => setPane("chat")}>Conversa</button><button type="button" aria-pressed={pane === "reading"} onClick={() => setPane("reading")}>Leitura da Zoe</button></div>
    <div className={view.body} data-view={pane}><div className={view.chat}>
    <div className={css.dialogue}><div ref={log} className={css.log} role="region" aria-label="Mensagens da conversa">
      {evidence && !item.evidence.some(msg => encodeURIComponent(msg.externalId) === evidence) &&
        <p role="status">O trecho citado já não aparece na leitura atual.</p>}
      {rows.length ? rows.map(row => {
        if (row.kind === "corte") return <PaceLine key={row.key} cycle={row.cycle} minutes={pace.minutes} withDate={manyDays} />;
        if (row.kind === "linha") return <CutRule key={row.key} cutoff={row.cutoff} now={now} empty={row.empty} />;
        const entry = row.entry, msg = entry.evidence || entry.receipt;
        const outbound = Boolean(entry.receipt) || msg.direction === "outbound";
        const highlighted = entry.evidence && encodeURIComponent(msg.externalId) === evidence;
        return <div className={css.message + (row.impact ? " " + cut.impact : "")} data-out={outbound} key={entry.key}
          {...(highlighted ? {ref:cited,tabIndex:-1,"data-highlight":true,"aria-label":"Trecho citado pela Zoe",role:"group"} : {})}>
          <small>{outbound ? "Equipe" : "Cliente"} · {new Date(entry.at).toLocaleString("pt-BR")}
            {entry.receipt && " · "+receiptLabel(entry.receipt.status,info?.mode)}</small><MessageBody msg={msg} />
        </div>;
      }) : <EmptyState size="compact" icon={MessageCircle} preview="inbox" title="Sem mensagens nesta leitura"
        description="Os trechos de conversa disponíveis aparecerão aqui após a análise." />}
    </div></div>
    {item.previousNumber ? <div className={first.previous}><Alert tone="info" role="status" compact>Esta conversa é do número anterior e não aceita resposta.</Alert></div> : attendance.error ? <div role="status">Atendimento de texto indisponível. <Button variant="ghost" size="sm"
      onClick={attendance.retry}>Atualizar atendimento</Button></div> : info && <AttendanceComposer
      key={JSON.stringify([info.available,info.mode,info.contactName,info.lineName,info.destination])}
      path={path} context={context} info={info} refreshing={attendance.refreshing} reload={attendance.retry}
      received={msg => setPosted(previous => [...previous.filter(old => old.id !== msg.id),msg])} suggestion={suggestion} channelLabel={item.source === "nowz" ? "Nowz" : "WhatsApp"} />}
    </div><aside className={view.side} aria-label="Leitura da Zoe">
      <div><PaceSummary cutPoint={item.cutPoint} now={now} /><small>{item.pendingRevision ? "Atualização em andamento · Última leitura publicada" : "Leitura da conversa"}</small><h3>{item.summary}</h3></div>
      <AnalysisCard item={item} hideReply={commercialEngine} refresh={refresh} context={context} replyTitle={opportunities ? "Sugestão da conversa" : undefined} onUseReply={canUseReply ? text => {setSuggestion(previous => ({text,count:(previous?.count ?? 0) + 1}));setPane("chat");} : undefined} />
      {opportunities && <ConversationOpportunities conversationId={item.id} context={context} commercialEngine={commercialEngine} conversation={item} session={session} initialOpportunityId={initialOpportunityId} />}
      {!opportunities && outcome && <section className={css.brief} aria-label="Desfecho registrado"><h3>{outcomes[outcome.status]}</h3>
        {outcome.status === "won" && <p>{money(outcome.amountCents)} · {outcome.confirmedAt ? "Ganho confirmado" : "Aguardando confirmação do gestor"}</p>}
        {outcome.status === "lost" && <p>{outcome.lossReason}</p>}
        {confirmable && <Button size="sm" onClick={() => setModal({item,confirming:true})}>Revisar ganho</Button>}
      </section>}
    </aside></div>
    {modal && <OutcomeDialog item={modal.item} confirming={modal.confirming} context={context}
      close={() => setModal(null)} reload={() => {setModal(null);refresh();}}
      saved={value => {setModal(null);refresh(value);}} />}
  </article>;
}
export function ConnectedInbox({revision: listRevision, id, validId, context, session, refresh, evidence,commercialView,initialOpportunityId}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  // "Passou do tempo" is the third option of the row; it stays in the address and comes back when the page is read again.
  const cutOn = hasCutPoint(session);
  const [filter,setFilterNow] = useState(() => cutOn && passedInUrl() ? "passed" : "all");
  const setFilter = value => {setFilterNow(value);if (cutOn) rememberPassed(value === "passed");};
  const onlyPassed = cutOn && filter === "passed";
  const [mobile,setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width:700px), (max-width:860px) and (max-height:500px)");
    const update = () => setMobile(media.matches);
    update(); media.addEventListener("change",update);
    return () => media.removeEventListener("change",update);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 230);
    return () => clearTimeout(timer);
  }, [search]);
  const inbox = useV2Page(commercialView?.path || "conversations?q=" + encodeURIComponent(query) + (filter === "fav" ? "&favorite=true" : "") + (onlyPassed ? "&passedStorePace=true" : ""), context, listRevision);
  const [revision, setRevision] = useState(0);
  const [celebrate, setCelebrate] = useState(null);
  const detail = useV2Read(validId ? "conversations/" + id : null, context, revision);
  const pendingSearch = commercialView?commercialView.pending:search.trim() !== query;
  const filtered=commercialView?commercialView.filtered:!!query||filter!=="all";
  const firstAccess = !commercialView && !id && !search.trim() && !query && filter === "all" &&
    inbox.data?.items.length === 0 && !inbox.previous && !inbox.next;
  const connections = useV2Read(firstAccess ? "connections?limit=100" : null,context,listRevision);
  const focus = useV2Read(!firstAccess && (validId || inbox.confirmed) ? "focus" : null,context);
  const focusAction = useV2Action(context);
  const open = target => {location.hash = commercialView?commercialView.href(target):inboxHref(target);};
  const bar = <FocusBar read={focus} action={focusAction} currentId={validId ? id : null}
    candidate={detail.data?.id || (!pendingSearch && inbox.data?.items[0]?.id)} onOpen={open} />;
  const mobileThread = mobile && !!id;
  if (!id && !inbox.confirmed) return <ReadState read={inbox} />;
  if (firstAccess) return <ReadState full read={connections}>{data =>
    <InboxOnboarding session={session} connections={data} />}</ReadState>;
  return <div className={css.inbox} data-thread={!!id}>
    <section className={css.list} aria-label="Lista de atendimentos"><div className={css.listHead}>{!mobileThread && bar}
      {commercialView ? commercialView.tools(inbox) : <><SearchField label="Buscar conversas" value={search} maxLength={80} onValueChange={setSearch} placeholder="Buscar conversas…" /><Pills size="sm" label="Filtro da caixa" value={filter} onChange={setFilter}
        items={[{value:"all",label:"Todas"},{value:"fav",label:"Favoritas"},...(cutOn ? [{value:"passed",label:"Passou do tempo"}] : [])]} /></>}</div>
      <div className={css.rows}><ReadState retain pending={pendingSearch} read={inbox}>{({items:matches}) => {
        return matches.length ? matches.map(item => <a className={css.row} href={commercialView?commercialView.href(item.id):inboxHref(item.id)}
          key={item.id} aria-current={id === item.id || undefined} onClick={e => {
            const round = focus.data?.round;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || round?.status !== "running" || round.conversationId === item.id) return;
            e.preventDefault();
            focusAction.run("focus/" + round.id,"PATCH",{action:"open",version:round.version,conversationId:item.id},() => {focus.retry();open(item.id);});
          }}><span className={css.rowMark}>
            <i className={q.mark}><Avatar name={contactName(item)} decorative /></i></span><span className={css.rowText}>
            <span className={css.rowTitle}><strong>{contactName(item)}</strong>{item.favorite && <Star size={11} aria-label="Favorita" fill="currentColor" />}<TemperaturePill item={item} /></span><small>{item.previousNumber ? "Número anterior · " : ""}{item.summary}</small><PaceMark cutoff={item.paceCutoff} /></span></a>) :
          <EmptyState size="compact" icon={filtered ? SearchX : MessageCircle}
            title={filtered ? "Nenhuma conversa encontrada" : inbox.previous ? "Esta página está vazia" :
              "As conversas aparecerão aqui"}
            description={filtered ? "Tente outro nome ou mostre todas as conversas." :
              inbox.previous ? "Volte para a página anterior." : session.workspace.role === "manager" ?
              "Conecte um WhatsApp e analise as mensagens para começar." :
              "Peça ao gestor para atribuir uma linha à sua conta."}
            action={filtered ? <Button size="sm" variant="secondary"
              onClick={() => {if(commercialView)commercialView.clear();else{setSearch("");setQuery("");setFilter("all");}}}>Mostrar todas</Button> :
              inbox.previous ? <Button size="sm" variant="secondary" onClick={inbox.previous}>Página anterior</Button> :
              <ButtonLink href="#whatsapps" size="sm" variant="secondary">Ver WhatsApps</ButtonLink>} />;
      }}</ReadState><CursorNav page={inbox} pending={pendingSearch} label="Páginas da caixa de entrada" /></div>
    </section>
    <div className={css.read}>{!id ? <EmptyState icon={MessageCircle}
      title={inbox.data?.items.length === 0 && !query && filter === "all" ? "Sua caixa está pronta" : "Escolha uma conversa"}
      description={inbox.data?.items.length === 0 && !query && filter === "all" ?
        "Quando as mensagens forem analisadas, você verá aqui o histórico e os próximos passos." :
        "Selecione um contato da lista para ver as mensagens, o risco e o desfecho."} /> :
      !validId ? <p>Conversa inválida. <a href="#entrada">Voltar à lista</a></p> :
      <ReadState read={detail} notFound={<EmptyState size="compact" icon={MessageCircle} title="Conversa indisponível"
        description="Consulte as conversas disponíveis para sua conta."
        action={<ButtonLink href="#entrada" size="sm">Voltar às conversas</ButtonLink>} />}>{item => <Thread key={item.id} evidence={evidence} initialOpportunityId={initialOpportunityId} backHref={commercialView?.href()} focus={mobileThread ? bar : null} item={item} context={context} session={session} refresh={value => {
        setRevision(n => n + 1); refresh();
        if (value && !value.confirmedAt && ["won","resolved"].includes(value.status))
          setCelebrate({status:value.status,at:value.recordedAt});
      }} />}</ReadState>}</div>
    {celebrate && <OutcomeCelebration key={celebrate.at} outcome={celebrate.status} />}
  </div>;
}
