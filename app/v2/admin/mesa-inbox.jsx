"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar, Button, SearchField} from "@content-ventures/design-system/v3";
import {ArrowLeft, ChevronDown, ChevronRight, Eye, MessageCircle, ShieldAlert, Sparkles, Star} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {IconAction} from "../../../src/ui/os/icon-action";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {deskInitials, deskWait, fullMoney, nextActorWords, readingLabels, riskCauseWords} from "../../../lib/desk-rules.mjs";
import {isNotCommercial, listTemperatures, replyView, saleWords, stageWords, stepKindWords, stepPriorityWords, temperatureWords} from "../../../lib/analysis-rules.mjs";
import css from "./mesa.module.css";
import {ExampleDot, Failed, Loading, MoreMenu} from "./parts";
import {ConversationHistory, ConversationMessage} from "../conversation-chat";

const hour = at => new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"});
const stamp = at => new Date(at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
/** When it last moved: the hour for today, the weekday for before. */
const dayShort = at => !at ? "" : new Date(at).toDateString() === new Date().toDateString() ? hour(at) : new Date(at).toLocaleDateString("pt-BR", {weekday:"short"}).replace(".", "");
const outcomeWords = {won:"Venda", lost:"Perdida", resolved:"Resolvida"};

/** How the Zoe read it: what it is about, who speaks next, the value and what it stands on, and the words that carry it. */
function Reading({detail, close}) {
  const {conversation, reading, risk} = detail, quotes = reading.evidence;
  return <ResponsiveDialog open size="md" title="Leitura da Zoe" description={conversation.contact} onClose={close}>
    <div className={css.reading}>
      <p>{reading.summary}</p>
      <p><b>Sobre:</b> {reading.label ? readingLabels[reading.label] : "a leitura não classificou"}.{reading.nextActor ? " Quem fala agora: " + nextActorWords[reading.nextActor] + "." : ""}{reading.intent ? " Com intenção de compra." : ""}</p>
      {reading.temperature && <p><b>Temperatura:</b> {temperatureWords[reading.temperature]}{reading.interest?.reason ? ". " + reading.interest.reason : ""}{isNotCommercial(reading.interest) ? " Não comercial." : ""}</p>}
      {reading.interest && <p><b>Etapa:</b> {reading.interest.stage !== "non_commercial" && stageWords[reading.interest.stage] ? stageWords[reading.interest.stage] : "fora do comercial"}.{reading.interest.sale && ["confirmed", "probable", "cancelled"].includes(reading.interest.sale.status) ? " " + saleWords[reading.interest.sale.status] + " (só vira ganho quando uma pessoa registra)." : ""}</p>}
      {reading.interest?.commitment && <p><b>O cliente disse:</b> “{reading.interest.commitment.text}”</p>}
      {reading.nextStep && <p><b>Próximo passo:</b> {reading.nextStep.title}. {reading.nextStep.action} <small>{stepKindWords[reading.nextStep.kind]} · {stepPriorityWords[reading.nextStep.priority]}</small></p>}
      {risk && <p><b>Risco:</b> {risk.cause ? risk.cause.name : "sem causa"}. {risk.explanation} Está esperando há {deskWait(risk.waitMinutes)}.</p>}
      <p><b>Valor:</b> {reading.valueCents === null ? "sem valor informado na conversa." : fullMoney(reading.valueCents) + " · " + (reading.valueBasis === "quoted" ? "orçado na conversa." : "calculado pela leitura.")}</p>
      {quotes.length > 0 && <><b>Trechos que sustentam a leitura</b>{quotes.map(msg => <blockquote key={msg.id}>{msg.text}<small>{msg.from === "customer" ? "Cliente" : "Empresa"} · {stamp(msg.at)}</small></blockquote>)}</>}
      {reading.lineReadAt && <small>Lida {whenAgo(reading.lineReadAt)}.</small>}
    </div>
  </ResponsiveDialog>;
}

/**
 * One conversation, whole, read inside the desk with no entry into the account: who, the risk with its cause, the result, the messages that are stored (the last sixty, older ones on request)
 * and what the Zoe suggests. Every conversation delivered here is a record of who saw it, and the page says so. Nothing is sent or changed from here but the star.
 */
function Thread({id, row, canStar, suggestion, onStarred, onEnter, onBack}) {
  const detail = useStaffRead("desk/conversations/" + id), messages = useStaffRead("desk/conversations/" + id + "/messages"), [reading, setReading] = useState(false), [copied, setCopied] = useState(null);
  const [older, setOlder] = useState({items:[], cursor:undefined, loading:false, error:null}), [starring, setStarring] = useState(false), [starError, setStarError] = useState(null);
  const log = useRef(null), opened = useRef(false), scrollAnchor = useRef(null);
  useEffect(() => setCopied(null), [id]);
  useEffect(() => {
    if (messages.data && log.current && !opened.current) {log.current.scrollTop = log.current.scrollHeight;opened.current = true;}
  }, [messages.data, detail.data]);
  useEffect(() => {
    if (scrollAnchor.current && log.current) {
      log.current.scrollTop = scrollAnchor.current.top + log.current.scrollHeight - scrollAnchor.current.height;
      scrollAnchor.current = null;
    }
  }, [older.items]);
  if (detail.error && !detail.data) return <div className={css.gate}><button type="button" className={css.threadBack} aria-label="Voltar à lista de conversas" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /></button><h3>Não foi possível abrir a conversa</h3><p>{detail.error.message}</p><Button size="sm" variant="secondary" onClick={detail.retry}>Tentar de novo</Button></div>;
  if (!detail.data) return <div className={css.gate}><p role="status">Carregando a conversa…</p></div>;
  const d = detail.data, conversation = d.conversation, name = conversation.contact, cursor = older.cursor === undefined ? messages.data?.older ?? null : older.cursor, shown = [...older.items, ...(messages.data?.items ?? [])];
  // The message the reading wrote (a state, a text only when ready) wins over the example of the preview, which only fills what the V2 does not record.
  const written = replyView({reply:d.reading.suggestion}), shownText = written.kind === "ready" ? written.text : suggestion, isExample = written.kind !== "ready" && !!suggestion;
  const copy = async () => {try {await navigator.clipboard.writeText(shownText);setCopied("Mensagem copiada.");} catch {setCopied("Não foi possível copiar agora.");}};
  async function loadOlder() {
    if (log.current) scrollAnchor.current = {top:log.current.scrollTop, height:log.current.scrollHeight};
    setOlder(old => ({...old, loading:true, error:null}));
    try {const page = await staffRequest("desk/conversations/" + id + "/messages?before=" + encodeURIComponent(cursor));setOlder(old => ({items:[...page.items, ...old.items], cursor:page.older, loading:false, error:null}));}
    catch (error) {scrollAnchor.current = null;setOlder(old => ({...old, loading:false, error}));}
  }
  async function toggleStar() {
    setStarring(true);setStarError(null);
    try {await staffRequest("desk/conversations/" + id + "/favorite", {method:conversation.favorite ? "DELETE" : "PUT"});detail.retry();onStarred();}
    catch (error) {setStarError(error.message);}
    finally {setStarring(false);}
  }
  const risk = d.risk, outcome = d.outcome, value = risk?.valueCents ?? null;
  return <article className={css.thread} aria-label={"Conversa com " + name}>
    <header className={css.threadHead}>
      <button type="button" className={css.threadBack} aria-label="Voltar à lista de conversas" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /></button>
      <Avatar name={name} size="lg" decorative />
      <div className={css.threadWho}><h3>{name}</h3><small>{conversation.line + " · " + conversation.seller}</small></div>
      <div className={css.threadTools}>
        <IconAction type="button" className={css.barIcon} style={{border:0}} aria-label={conversation.favorite ? "Tirar dos favoritos" : "Marcar como favorita"} aria-pressed={conversation.favorite} disabled={!canStar || starring} title={canStar ? "A estrela é da equipe: todos veem" : "O seu papel só visualiza"} onClick={toggleStar}><Star size={16} fill={conversation.favorite ? "currentColor" : "none"} /></IconAction>
        <button type="button" className={css.action} disabled title="Só olhando: quem atende resolve a conversa">Resolver</button>
        <button type="button" className={css.action} onClick={() => setReading(true)}><Sparkles size={14} aria-hidden="true" />Leitura da Zoe</button>
        <MoreMenu label="Mais ações da conversa" sections={[{items:[{label:"Entrar como cliente nesta conversa", onSelect:() => onEnter({id, contact:name})}]}]} />
      </div>
    </header>
    <p className={css.watch}><Eye size={13} aria-hidden="true" />Você está vendo sem entrar. Fica registrado quem viu.{conversation.clientFavorite && <span> · A empresa marcou como favorita.</span>}</p>
    {starError && <p className={css.watch} data-bad="" role="alert">{starError}</p>}
    {risk && <div className={css.risk} role="status"><span><ShieldAlert size={14} aria-hidden="true" /><b>{value === null ? "Sem valor" : fullMoney(value) + " em risco"}</b> · {risk.cause ? riskCauseWords[risk.cause.id] ?? risk.cause.name : "sem causa"}. {risk.explanation}</span><button type="button" onClick={() => setReading(true)}>Como a Zoe validou</button></div>}
    {outcome && <div className={css.outcome} role="status" data-outcome={outcome.status}><b>{outcomeWords[outcome.status]}{outcome.amountCents !== null && outcome.status === "won" ? " · " + fullMoney(outcome.amountCents) : ""}</b>
      <span>{outcome.status === "won" ? "Registrada por " + (outcome.recordedBy ?? "a empresa") + " em " + stamp(outcome.recordedAt) + (outcome.confirmedAt ? ", confirmada por " + (outcome.confirmedBy ?? "a empresa") + "." : ", ainda sem confirmação.") : outcome.lossReason ? "Motivo: " + outcome.lossReason + "." : "Registrada em " + stamp(outcome.recordedAt) + "."}</span></div>}
    <ConversationHistory logRef={log}>
      {messages.error && !messages.data ? <Failed error={messages.error} retry={messages.retry} /> : !messages.data ? <Loading label="Carregando as mensagens…" /> : <>
        {cursor && <div className={css.moreMessages}><Button size="sm" variant="secondary" loading={older.loading} onClick={loadOlder}>Carregar anteriores</Button>{older.error && <small role="alert">{older.error.message}</small>}</div>}
        {shown.length === 0 ? <p className={css.emptyNote}>Nada guardado desta conversa.</p> : shown.map(msg => {
          const out = msg.from === "company";
          return <ConversationMessage key={msg.id} message={msg} outbound={out}
            meta={<>{out ? msg.author ?? conversation.seller : name} · {stamp(msg.at)}{msg.fromPortal && " · pelo portal"}</>}
            citation={msg.cited ? msg.value ? "Sustenta o valor da leitura" : "Citada na leitura" : null} />;
        })}</>}
    </ConversationHistory>
    {written.kind === "note" && !shownText && <p className={css.watch} role="status" aria-label="Mensagem sugerida pela Zoe">{written.text}</p>}
    {shownText && <section className={css.suggest} aria-label="Mensagem sugerida pela Zoe">
      <div className={css.suggestText}><strong>Mensagem sugerida pela Zoe{isExample && <ExampleDot />}</strong><small>Não enviada</small><small>Resposta de apoio. Revise antes de usar.</small><p>{shownText}</p></div>
      <div className={css.suggestActions}>
        <Button size="sm" variant="primary" onClick={() => onEnter({id, contact:name})}>Ativar atendimento</Button>
        <Button size="sm" variant="secondary" onClick={copy}>Copiar mensagem</Button>
        {copied && <small role="status">{copied}</small>}
      </div>
    </section>}
    {reading && <Reading detail={d} close={() => setReading(false)} />}
  </article>;
}

function Group({tone, title, count, hint, children}) {
  const [open, setOpen] = useState(true);
  return <section className={css.group} aria-label={title}>
    <button type="button" className={css.groupHead} data-group={tone} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}<i aria-hidden="true" />{title}<b>{count}</b></button>
    {open && (count === 0 && hint ? <p className={css.groupHint}>{hint}</p> : children)}
  </section>;
}
function Row({item, selected, onSelect}) {
  const from = item.preview ? (item.preview.from === "company" ? "Empresa: " : "") + item.preview.text : item.why ?? "";
  return <button type="button" className={css.convRow} aria-current={selected} onClick={() => onSelect(item.id)}>
    <span className={css.convFace} aria-hidden="true">{deskInitials(item.contact)}</span>
    <span className={css.convText}><span className={css.convTop}><strong>{item.contact}</strong>
      <span className={css.convMeta}>{item.atRisk && <ShieldAlert size={13} data-risk="true" aria-label="Em risco" />}{listTemperatures.includes(item.temperature) && !item.outcome && <i className={css.tempTag} data-warmth={item.temperature}>{temperatureWords[item.temperature]}</i>}{item.outcome && <i className={css.outcomeTag} data-outcome={item.outcome}>{outcomeWords[item.outcome]}</i>}{item.favorite && <Star size={12} fill="currentColor" aria-label="Favorita" />}{dayShort(item.state === "waiting" ? item.waitingSince : item.activityAt)}</span></span>
      <small>{from}</small></span>
  </button>;
}

/** The line above the list: what the filter holds, in the V1's words. */
function Summary({filter, inbox}) {
  const total = inbox.total, risk = inbox.atRisk, sales = filter === "vendas_hoje" ? inbox.salesToday : inbox.sales;
  if (filter === "em_risco") return total === 0 ? "Nenhuma conversa em risco" : <>{plural(total, "conversa", "conversas")} em risco{risk?.valueCents ? <> · <b>{fullMoney(risk.valueCents)}</b></> : null}</>;
  if (filter === "esperando") return plural(total, "conversa esperando", "conversas esperando");
  if (filter === "esperando_30") return plural(total, "conversa", "conversas") + " há mais de 30 min";
  if (filter === "vendas" || filter === "vendas_hoje") return <>{plural(total, "venda", "vendas")}{sales.valueCents ? <> · <b>{fullMoney(sales.valueCents)}</b></> : null}</>;
  if (filter === "intencao") return plural(total, "conversa", "conversas") + " com intenção de compra";
  return plural(total, "conversa", "conversas");
}

/**
 * The conversations of the open client, as the V1's: the list in groups on the left (favorites, waiting, followed up, done) with its search and its total, the whole conversation
 * on the right. All of it is the API's: the groups and the counts, the order, the page of sixty, and the star of the team.
 */
export function Inbox({row, filter, inbox, selected, onSelect, onQuery, onMore, canStar, onStarred, examples, onEnter}) {
  const [typed, setTyped] = useState(""), data = inbox.data, items = inbox.items;
  useEffect(() => {const wait = setTimeout(() => onQuery(typed.trim()), 300);return () => clearTimeout(wait);}, [typed]);
  const favorites = items.filter(item => item.favorite), plain = state => items.filter(item => !item.favorite && item.state === state), shownIds = items.map(item => item.id).join();
  // The page opens on the first conversation of the list, as the V1's does; one that left the list (another filter) gives way to the first one.
  // On a phone the list is the first screen and the conversation another one: nothing opens by itself.
  useEffect(() => {
    if (!items.length || (selected && items.some(item => item.id === selected))) return;
    if (!selected && window.matchMedia("(max-width: 760px)").matches) return;
    onSelect(items[0].id);
  }, [shownIds, selected]);
  const sales = filter === "vendas" || filter === "vendas_hoje", counts = data?.groups;
  return <div className={css.inbox}>
    {inbox.error && !data && <div className={css.stateBar} role="alert"><span>Não foi possível carregar as conversas.</span><button type="button" className={css.action} onClick={inbox.retry}>Tentar novamente</button></div>}
    <div className={css.inboxBody} data-thread={selected ? "" : undefined}>
      <section className={css.convList} aria-label="Conversas">
        <h3>Conversas</h3>
        <div className={css.convSearch}><SearchField label="Nome do contato" placeholder="Nome do contato" value={typed} onValueChange={setTyped} maxLength={80} /></div>
        <p className={css.convSum} aria-busy={inbox.loading ? "true" : undefined}>{data ? <Summary filter={filter} inbox={data} /> : "Carregando as conversas…"}</p>
        <div className={css.convScroll}>
          {data && <>
            {(counts.favorites > 0 || filter === "todas") && <Group tone="fav" title="Favoritas" count={counts.favorites} hint="Use a estrela para destacar conversas.">{favorites.map(item => <Row key={item.id} item={item} selected={item.id === selected} onSelect={onSelect} />)}</Group>}
            {counts.waiting > 0 && <Group tone="wait" title={filter === "em_risco" ? "Em risco" : "Aguardando"} count={counts.waiting}>{plain("waiting").map(item => <Row key={item.id} item={item} selected={item.id === selected} onSelect={onSelect} />)}</Group>}
            {counts.monitoring > 0 && <Group tone="follow" title="Em acompanhamento" count={counts.monitoring}>{plain("monitoring").map(item => <Row key={item.id} item={item} selected={item.id === selected} onSelect={onSelect} />)}</Group>}
            {counts.completed > 0 && <Group tone="follow" title={sales ? "Vendas" : "Concluídas"} count={counts.completed}>{plain("completed").map(item => <Row key={item.id} item={item} selected={item.id === selected} onSelect={onSelect} />)}</Group>}
            {data.total === 0 && <p className={css.emptyNote}>{typed.trim() ? "Nenhuma conversa com esse nome neste recorte." : "Nenhuma conversa neste recorte."}</p>}
            {items.length < data.total && <div className={css.moreMessages}><Button size="sm" variant="secondary" loading={inbox.more.loading} onClick={onMore}>Carregar mais conversas</Button>{inbox.more.error && <small role="alert">{inbox.more.error.message}</small>}</div>}
          </>}
          {!data && !inbox.error && <Loading label="Carregando as conversas…" />}
        </div>
      </section>
      <div className={css.thread}>
        {!selected ? <div className={css.inboxEmpty}><EmptyState icon={MessageCircle} title="Escolha uma conversa" description="Veja as mensagens, o risco e o que a Zoe leu." /></div> :
          <Thread key={selected} id={selected} row={row} canStar={canStar} suggestion={examples?.suggestions?.[selected] ?? null} onStarred={onStarred} onEnter={onEnter} onBack={() => onSelect(null)} />}
      </div>
    </div>
  </div>;
}
