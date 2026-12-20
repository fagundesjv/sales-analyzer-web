"use client";
import {useEffect, useMemo, useState} from "react";
import {AlertTriangle, ArrowDownUp, Check, ChevronDown, ClipboardCopy, Clock3, Hourglass, SlidersHorizontal, Star, Target} from "lucide-react";
import {Menu} from "../../../src/ui/os/menu";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can, plural} from "../../../lib/staff-rules.mjs";
import {named} from "../../../lib/contact-name.mjs";
import {conversationsText, deskInitials, deskWait, inboxOrders, inboxTabs, moreFilters, riskCauseWords, wavesOf} from "../../../lib/desk-rules.mjs";
import css from "./mesa.module.css";
import {ExampleDot} from "./parts";
import {Ring, WavePanels} from "./waves";
import {Inbox} from "./mesa-inbox";
import {AccountAccess} from "./account-access";

const icons = {risco:AlertTriangle, esperando:Clock3, mais30:Hourglass, intencao:Target};
const tones = {risco:"danger", esperando:"warning", mais30:"warning", intencao:"success"};

/** The faces of some customers waiting: each opens its conversation. */
function Faces({leads, selectedId, onOpen}) {
  return <span className={css.faces}>
    {leads.slice(0, 5).map(lead => <button key={lead.id} type="button" className={css.faceBtn} data-selected={lead.id === selectedId}
      aria-label={"Abrir a conversa com " + lead.contact + ", esperando há " + deskWait(lead.waitMinutes)} title={lead.contact + " · " + deskWait(lead.waitMinutes)} onClick={() => onOpen(lead)}>{deskInitials(lead.contact)}</button>)}
    {leads.length > 5 && <i className={css.faceMore}>+{leads.length - 5}</i>}
  </span>;
}

/** Under each figure, the one thing that explains it: the biggest cause (the API's), who is waiting, who waits the longest, and what the intention counts. */
function Note({id, numbers, causes, waiting, selectedId, onOpen}) {
  if (id === "risco") {
    const top = [...(causes ?? [])].sort((a, b) => b.conversations - a.conversations || (b.valueCents ?? 0) - (a.valueCents ?? 0))[0];
    if (top) return <span className={css.note}><span className={css.noteText}>Maior causa: <b>{riskCauseWords[top.id] ?? top.name}</b></span></span>;
    return <span className={css.note}>{(numbers.leadsEmRisco ?? 0) === 0 ? "Nenhuma conversa em risco." : numbers.semValor ? plural(numbers.semValor, "sem valor informado", "sem valor informado") : ""}</span>;
  }
  if (id === "esperando") return waiting.length ? <Faces leads={waiting} selectedId={selectedId} onOpen={onOpen} /> : <span className={css.note}>Ninguém esperando.</span>;
  if (id === "mais30") {
    const oldest = waiting[0];
    return oldest && oldest.waitMinutes > 30 ? <button type="button" className={css.noteLink} onClick={() => onOpen(oldest)}>Mais antigo: <b>{oldest.contact}</b> · {deskWait(oldest.waitMinutes)}</button> : <span className={css.note}>Ninguém há mais de 30 min.</span>;
  }
  return <span className={css.note}>{numbers.comIntencao === null ? "A V2 ainda não mede a intenção de compra." : ""}</span>;
}

/**
 * The top of a client: the wave panels, the risk first, each the share of the conversations it covers with its number and, under it, the one thing that explains it.
 * A panel opens its conversations, a face opens that one. Beside them: how many got an answer, how many conversations there are, how fast the first reply comes and who holds the waits.
 */
export function Hero({row, numbers, waiting, examples, active, selectedId, onPick, onOpen}) {
  const waves = wavesOf(numbers, row.account.longestWait), sellers = row.sellers.slice(0, 2), answered = numbers.respondidas;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return <section className={css.hero} aria-label={"Atenção em " + row.account.name}>
    <WavePanels className={css.waves} onSelect={id => {const wave = waves.find(item => item.id === id);if (wave) onPick(wave.filter);}}
      panels={waves.map(wave => {
        const Icon = icons[wave.id], percent = wave.share === null ? "—" : Math.round(wave.share * 100);
        return {
          id:wave.id, share:wave.share, tone:tones[wave.id], active:active === wave.filter, pulse:!reduced && wave.id === "risco" && (wave.value ?? 0) > 0,
          actionLabel:wave.label + ": " + conversationsText(wave.value) + (wave.share === null ? "" : ", " + percent + "% das conversas") + (wave.detail ? ", " + wave.detail : "") + ". Ver estas conversas",
          header:<span className={css.figure} data-wave={wave.id}><small><Icon size={14} aria-hidden="true" />{wave.short}</small><b>{wave.value ?? "—"}</b><span>{wave.value === null ? "ainda não medido" : wave.detail ?? ""}</span></span>,
          note:<Note id={wave.id} numbers={numbers} causes={row.account.riskCauses} waiting={waiting} selectedId={selectedId} onOpen={onOpen} />,
        };
      })} />
    <div className={css.side}>
      <Ring size={88} thickness={8} value={answered} label={answered === null ? "Sem conversas" : Math.round(answered * 100) + "% das conversas respondidas"}>
        <span className={css.ringText}><b>{answered === null ? "—" : Math.round(answered * 100)}<small>%</small></b><small>respondidas</small></span>
      </Ring>
      <button type="button" className={css.total} aria-pressed={active === "todas"} data-active={active === "todas"} onClick={() => onPick("todas")}>
        <b>{numbers.conversas}</b><span>conversas{numbers.novosHoje ? " · " + numbers.novosHoje + " novas hoje" : examples?.newToday ? " · " + examples.newToday + " novas hoje" : ""}{numbers.novosHoje === null && examples?.newToday ? <ExampleDot /> : null}</span>
      </button>
      <dl className={css.facts}>
        <div><dt>1ª resposta</dt><dd>{numbers.respostaMediana === null ? "—" : Math.round(numbers.respostaMediana) + " min"}</dd></div>
        {sellers.length > 0 && <div><dt>Quem segura</dt><dd title={sellers.map(seller => seller.name + ": " + seller.waiting + " esperando").join(", ")}>{sellers.map(seller => (seller.name ?? "—").split(" ")[0] + " " + seller.waiting).join(" · ")}</dd></div>}
      </dl>
    </div>
  </section>;
}

/** The customers of an account waiting for an answer, who waits the longest first. */
export function useWaitingList(id, on = true) {
  const read = useStaffRead(on ? "desk/conversations?companyId=" + id + "&filter=todos&limit=50" : null);
  return (read.data?.items ?? []).map(named).sort((a, b) => b.waitMinutes - a.waitMinutes);
}
const known = [...inboxTabs, ...moreFilters].map(item => item.filter);
/**
 * The conversations of one client: the numbers as the wave with what explains each one under it, then the list and the open conversation in the room left on the screen.
 * A number filters the list; the page opens on the risk, or on what the address asks (`filtro`, and `conversa` for one of them).
 */
export function Client({row, examples, session, params}) {
  const {account} = row, n = account.numbers, role = session.staff.role, id = account.id, asked = params?.get("filtro");
  const start = known.includes(asked) ? asked : (n?.leadsEmRisco ?? 0) > 0 ? "em_risco" : (n?.esperando ?? 0) > 0 ? "esperando" : "todas";
  const [filter, setFilter] = useState(start), [request, setRequest] = useState({lineId:"", sellerId:"", favorites:false, q:"", order:"recentes"}), [selected, setSelected] = useState(params?.get("conversa") ?? null), [dialog, setDialog] = useState(null), [notice, setNotice] = useState(null);
  const waiting = useWaitingList(id, Boolean(n));
  // The conversations of the client, from the API with the filter, the line, the seller, the star, the name and the order; a new question keeps the last answer on the screen.
  const query = useMemo(() => {
    const params = new URLSearchParams({filter, order:request.order, limit:"60"});
    if (request.lineId) params.set("lineId", request.lineId);if (request.sellerId) params.set("sellerId", request.sellerId);if (request.favorites) params.set("favorites", "true");if (request.q) params.set("q", request.q);
    return params.toString();
  }, [filter, request]);
  const first = useStaffRead(n ? "companies/" + id + "/conversations?" + query : null), [last, setLast] = useState(null), [more, setMore] = useState({page:1, items:[], loading:false, error:null, query:""});
  useEffect(() => {if (first.data) setLast({query, data:first.data});}, [first.data]);
  useEffect(() => {setMore({page:1, items:[], loading:false, error:null, query});}, [query]);
  const data = first.data ?? last?.data ?? null, items = [...data?.items ?? [], ...(more.query === query ? more.items : [])].map(named);
  async function loadMore() {
    setMore(old => ({...old, loading:true, error:null}));
    try {const next = more.page + 1, page = await staffRequest("companies/" + id + "/conversations?" + query + "&page=" + next);setMore(old => ({...old, page:next, items:[...old.items, ...page.items], loading:false, error:null}));}
    catch (error) {setMore(old => ({...old, loading:false, error}));}
  }
  const inbox = {data, items:data ? items : [], error:first.error, loading:first.loading, retry:first.retry, more};
  useEffect(() => {if (!notice) return;const timer = setTimeout(() => setNotice(null), 7000);return () => clearTimeout(timer);}, [notice]);
  const lead = waiting.find(item => item.id === selected) ?? null, counts = data?.counts ?? null;
  const pick = next => setFilter(next);
  const owner = account.owner;
  const copyNote = async () => {
    if (!lead) return;
    const first = owner.name.split(" ")[0], text = "Oi " + first + ", a conversa com " + lead.contact + " está esperando resposta há " + deskWait(lead.waitMinutes) + " na " + account.name + ". Dá uma olhada?";
    try {await navigator.clipboard.writeText(text);setNotice("Aviso para " + first + " copiado. Cole onde você fala com o cliente: a plataforma não envia nada.");}
    catch {setNotice("Não foi possível copiar agora.");}
  };
  const checks = value => value ? Check : undefined;
  const moreOn = moreFilters.find(item => item.filter === filter) ?? null, orderOn = inboxOrders.find(item => item.value === request.order);
  const countOf = tab => counts ? tab.count(counts) : null, lines = data?.lines ?? [], sellers = data?.sellers ?? [];
  const chosen = [moreOn?.label, lines.find(line => line.id === request.lineId)?.name, sellers.find(seller => seller.id === request.sellerId)?.name].filter(Boolean);
  return <section className={css.workspace} aria-label={"Conversas de " + account.name}>
    {notice && <p className={css.groupHint} role="status" style={{padding:"0 var(--sp-4)"}}>{notice}</p>}
    {n && <Hero row={row} numbers={n} waiting={waiting} examples={examples} active={filter} selectedId={selected} onPick={pick} onOpen={target => {pick("esperando");setSelected(target.id);}} />}
    <div className={css.inboxFrame}>
      {n && <div className={css.notch} role="group" aria-label="Filtrar as conversas">
        <button type="button" className={css.notchTab} data-active={filter === "todas" && !request.favorites} aria-pressed={filter === "todas" && !request.favorites} onClick={() => {setRequest(old => ({...old, favorites:false}));pick("todas");}}>Todas<span>{countOf(inboxTabs.find(tab => tab.filter === "todas")) ?? "—"}</span></button>
        <button type="button" className={css.notchTab} data-active={request.favorites || undefined} aria-pressed={request.favorites} onClick={() => {setRequest(old => ({...old, favorites:!old.favorites}));if (!request.favorites) pick("todas");}}>
          <Star size={13} fill={request.favorites ? "currentColor" : "none"} aria-hidden="true" />Favoritas{counts && <span>{counts.favoritas}</span>}</button>
        <Menu label="Filtros" side="bottom" width={280} sections={[{items:moreFilters.map(item => {
          const value = counts ? item.count(counts) : null;
          return {label:item.label + (value === null ? " (ainda não medido)" : " (" + value + ")"), icon:checks(filter === item.filter), disabled:value === null, onSelect:() => pick(filter === item.filter ? "todas" : item.filter)};
        })}, ...(lines.length > 1 ? [{label:"WhatsApp", items:[{label:"Todos os WhatsApps", icon:checks(!request.lineId), onSelect:() => setRequest(old => ({...old, lineId:""}))},
          ...lines.map(line => ({label:line.name + " (" + line.conversations + ")", icon:checks(request.lineId === line.id), onSelect:() => setRequest(old => ({...old, lineId:line.id}))}))]}] : []),
        ...(sellers.length ? [{label:"Vendedor", items:[{label:"Todos os vendedores", icon:checks(!request.sellerId), onSelect:() => setRequest(old => ({...old, sellerId:""}))},
          ...sellers.map(seller => ({label:seller.name + " (" + seller.conversations + ")", icon:checks(request.sellerId === seller.id), onSelect:() => setRequest(old => ({...old, sellerId:seller.id}))}))]}] : [])]}
          trigger={trigger => <button type="button" className={css.notchTab} data-active={chosen.length > 0} {...trigger}><SlidersHorizontal size={13} aria-hidden="true" />{chosen.join(" · ") || "Filtros"}<ChevronDown size={13} aria-hidden="true" /></button>} />
        <Menu label="Ordenar" side="bottom" width={240} sections={[{items:inboxOrders.map(item => ({label:item.label, icon:checks(request.order === item.value), onSelect:() => setRequest(old => ({...old, order:item.value}))}))}]}
          trigger={trigger => <button type="button" className={css.notchTab} data-active={request.order !== "recentes"} {...trigger}><ArrowDownUp size={13} aria-hidden="true" />{orderOn.label}<ChevronDown size={13} aria-hidden="true" /></button>} />
        {lead && <button type="button" className={css.notchTab} onClick={copyNote}><ClipboardCopy size={13} aria-hidden="true" />Avisar o cliente</button>}
      </div>}
      <Inbox row={row} filter={filter} inbox={inbox} selected={selected} onSelect={setSelected} onQuery={q => setRequest(old => old.q === q ? old : {...old, q})} onMore={loadMore} canStar={can(role, "operate")}
        onStarred={first.retry} examples={examples} onEnter={conversation => setDialog(conversation ? {place:"conversa", conversation} : {place:"inicio"})} />
    </div>
    {dialog && <AccountAccess companyId={id} role={role} preset={dialog} close={() => setDialog(null)} />}
  </section>;
}
