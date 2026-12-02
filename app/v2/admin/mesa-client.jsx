"use client";
import {useEffect, useMemo, useState} from "react";
import {AlertTriangle, ArrowDownUp, Check, ChevronDown, ClipboardCopy, Clock3, FolderCog, Hourglass, LogIn, Phone, SlidersHorizontal, Star, Target, UserRoundSearch} from "lucide-react";
import {Menu} from "../../../src/ui/os/menu";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can, plural, tierWords, whenAgo} from "../../../lib/staff-rules.mjs";
import {conversationsText, deskInitials, deskWait, inboxOrders, inboxTabs, issueTag, moreFilters, riskCauseWords, wavesOf} from "../../../lib/desk-rules.mjs";
import css from "./mesa.module.css";
import {ExampleDot, Failed, Loading} from "./parts";
import {SupportDialog} from "./account-dialogs";
import {RhythmPane} from "./account-panes";
import {Ring, WavePanels} from "./waves";
import {Inbox} from "./mesa-inbox";

const icons = {risco:AlertTriangle, esperando:Clock3, mais30:Hourglass, intencao:Target};
const tones = {risco:"danger", esperando:"warning", mais30:"warning", intencao:"warning"};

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
    if (top) return <span className={css.note}><span className={css.noteText}>Maior causa: <b>{riskCauseWords[top.id] ?? top.name}</b> · {plural(top.conversations, "conversa", "conversas")}</span></span>;
    return <span className={css.note}>{(numbers.leadsEmRisco ?? 0) === 0 ? "Nenhuma conversa em risco." : numbers.semValor ? plural(numbers.semValor, "sem valor informado", "sem valor informado") : ""}</span>;
  }
  if (id === "esperando") return waiting.length ? <Faces leads={waiting} selectedId={selectedId} onOpen={onOpen} /> : <span className={css.note}>Ninguém esperando.</span>;
  if (id === "mais30") {
    const oldest = waiting[0];
    return oldest && oldest.waitMinutes > 30 ? <button type="button" className={css.noteLink} onClick={() => onOpen(oldest)}>Mais antigo: <b>{oldest.contact}</b> · {deskWait(oldest.waitMinutes)}</button> : <span className={css.note}>Ninguém há mais de 30 min.</span>;
  }
  return <span className={css.note}>{numbers.comIntencao === null ? "A V2 ainda não mede a intenção de compra." : "Sem separar quente de morno."}</span>;
}

/**
 * The top of a client: the wave panels, the risk first, each the share of the conversations it covers with its number and, under it, the one thing that explains it.
 * A panel opens its conversations, a face opens that one. Beside them: how many got an answer, how many conversations there are, how fast the first reply comes and who holds the waits.
 */
function Hero({row, numbers, waiting, examples, active, selectedId, onPick, onOpen}) {
  const waves = wavesOf(numbers, row.account.longestWait), sellers = row.sellers.slice(0, 2), answered = numbers.respondidas;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return <section className={css.hero} aria-label={"Atenção em " + row.account.name}>
    <WavePanels className={css.waves} onSelect={id => {const wave = waves.find(item => item.id === id);if (wave) onPick(wave.filter);}}
      panels={waves.map(wave => {
        const Icon = icons[wave.id], percent = wave.share === null ? "—" : Math.round(wave.share * 100);
        return {
          id:wave.id, share:wave.share, label:wave.short, icon:<Icon size={13} />, tone:tones[wave.id], active:active === wave.filter, pulse:!reduced && wave.id === "risco" && (wave.value ?? 0) > 0,
          actionLabel:wave.label + ": " + conversationsText(wave.value) + (wave.share === null ? "" : ", " + percent + "% das conversas") + (wave.detail ? ", " + wave.detail : "") + ". Ver estas conversas",
          header:<span className={css.figure}><b>{percent}<small>%</small></b><span>{wave.value === null ? "ainda não medido" : plural(wave.value, "conversa", "conversas")}{wave.detail ? " · " + wave.detail : ""}</span></span>,
          note:<Note id={wave.id} numbers={numbers} causes={row.account.riskCauses} waiting={waiting} selectedId={selectedId} onOpen={onOpen} />,
        };
      })} />
    <div className={css.side}>
      <Ring value={answered} label={answered === null ? "Sem conversas" : Math.round(answered * 100) + "% das conversas respondidas"}>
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

/** "Entrar como cliente": the company is read when asked, then the dialog of the support session opens, with the place and the conversation already chosen. */
export function EnterDialog({id, role, preset, close}) {
  const read = useStaffRead("companies/" + id);
  if (read.data) return <SupportDialog key={preset?.place + (preset?.conversation?.id ?? "")} file={read.data} role={role} close={close} preset={preset} />;
  return <ResponsiveDialog open size="sm" title="Entrar como cliente" onClose={close}>{read.error ? <Failed error={read.error} retry={read.retry} /> : <Loading label="Carregando a empresa…" />}</ResponsiveDialog>;
}

/**
 * One client: who they are and what is broken, their numbers as the wave with what explains each one under it, then the conversations in the room left on the screen.
 * A number filters the list; the page opens on the risk.
 */
export function Client({row, examples, session, totals}) {
  const {account, issues, tier} = row, n = account.numbers, role = session.staff.role, id = account.id;
  const start = (n?.leadsEmRisco ?? 0) > 0 ? "em_risco" : (n?.esperando ?? 0) > 0 ? "esperando" : "todas";
  const [filter, setFilter] = useState(start), [request, setRequest] = useState({lineId:"", sellerId:"", favorites:false, q:"", order:"recentes"}), [selected, setSelected] = useState(null), [dialog, setDialog] = useState(null), [profile, setProfile] = useState(false), [notice, setNotice] = useState(null);
  const all = useStaffRead(n ? "desk/conversations?companyId=" + id + "&filter=todos&limit=50" : null), waiting = [...(all.data?.items ?? [])].sort((a, b) => b.waitMinutes - a.waitMinutes);
  // The conversations of the client, from the API with the filter, the line, the seller, the star, the name and the order; a new question keeps the last answer on the screen.
  const query = useMemo(() => {
    const params = new URLSearchParams({filter, order:request.order, limit:"60"});
    if (request.lineId) params.set("lineId", request.lineId);if (request.sellerId) params.set("sellerId", request.sellerId);if (request.favorites) params.set("favorites", "true");if (request.q) params.set("q", request.q);
    return params.toString();
  }, [filter, request]);
  const first = useStaffRead(n ? "companies/" + id + "/conversations?" + query : null), [last, setLast] = useState(null), [more, setMore] = useState({page:1, items:[], loading:false, error:null, query:""});
  useEffect(() => {if (first.data) setLast({query, data:first.data});}, [first.data]);
  useEffect(() => {setMore({page:1, items:[], loading:false, error:null, query});}, [query]);
  const data = first.data ?? last?.data ?? null, items = [...data?.items ?? [], ...(more.query === query ? more.items : [])];
  async function loadMore() {
    setMore(old => ({...old, loading:true, error:null}));
    try {const next = more.page + 1, page = await staffRequest("companies/" + id + "/conversations?" + query + "&page=" + next);setMore(old => ({...old, page:next, items:[...old.items, ...page.items], loading:false, error:null}));}
    catch (error) {setMore(old => ({...old, loading:false, error}));}
  }
  const inbox = {data, items:data ? items : [], error:first.error, loading:first.loading, retry:first.retry, more};
  useEffect(() => {if (!notice) return;const timer = setTimeout(() => setNotice(null), 7000);return () => clearTimeout(timer);}, [notice]);
  const lead = waiting.find(item => item.id === selected) ?? null, counts = data?.counts ?? null;
  const pick = next => setFilter(next);
  const owner = account.owner, zoeOk = ["acompanhando", "parcial"].includes(account.zoe.state);
  const copyNote = async () => {
    if (!lead) return;
    const first = owner.name.split(" ")[0], text = "Oi " + first + ", a conversa com " + lead.contact + " está esperando resposta há " + deskWait(lead.waitMinutes) + " na " + account.name + ". Dá uma olhada?";
    try {await navigator.clipboard.writeText(text);setNotice("Aviso para " + first + " copiado. Cole onde você fala com o cliente: a plataforma não envia nada.");}
    catch {setNotice("Não foi possível copiar agora.");}
  };
  // A problem leads where it is settled: the portal's places in the support dialog, the release in the file of the account, the wallets for who looks after it.
  const fix = issue => {
    if (["whatsapps", "zoe"].includes(issue.destination)) return setDialog({place:issue.destination});
    if (issue.destination === "carteira") {window.location.hash = "contas/carteiras";return;}
    window.location.hash = "contas/" + id + "/resumo";
  };
  const checks = value => value ? Check : undefined;
  const moreOn = moreFilters.find(item => item.filter === filter) ?? null, orderOn = inboxOrders.find(item => item.value === request.order);
  const countOf = tab => counts ? tab.count(counts) : null, lines = data?.lines ?? [], sellers = data?.sellers ?? [];
  return <section className={css.workspace} aria-label={account.name}>
    <header className={css.clientBar}>
      <div className={css.clientTitle}><h2>{account.name}</h2><span className={css.tier} data-tier={tier}><i aria-hidden="true" />{tierWords[tier]}</span></div>
      <p className={css.clientFacts}>
        <span>{owner.name}</span>
        {owner.phone && <a href={"tel:" + owner.phone.replace(/[^\d+]/g, "")} className={css.phone}><Phone size={11} aria-hidden="true" />{owner.phone}</a>}
        <span data-warn={issues.some(issue => issue.kind === "dono_ausente")}>{owner.lastSignInAt ? "entrou " + whenAgo(owner.lastSignInAt) : "nunca entrou"}</span>
        {account.whatsapps.map(item => <span key={item.name} className={css.dot} data-on={item.connected}><i aria-hidden="true" />{item.name}</span>)}
        <span className={css.dot} data-on={zoeOk}><i aria-hidden="true" />{account.zoe.readingAt ? "Zoe " + whenAgo(account.zoe.readingAt) : "Zoe sem leitura"}</span>
      </p>
      <div className={css.clientActions}>
        <button type="button" className={css.action} onClick={() => setProfile(true)}><UserRoundSearch size={14} aria-hidden="true" />Perfil de atendimento</button>
        <button type="button" className={css.action} onClick={() => {window.location.hash = "contas/" + id + "/resumo";}}><FolderCog size={14} aria-hidden="true" />Cadastro</button>
        {lead && <button type="button" className={css.action} onClick={copyNote}><ClipboardCopy size={14} aria-hidden="true" />Avisar o cliente</button>}
        <button type="button" className={css.action} data-main="" onClick={() => setDialog(lead ? {place:"conversa", conversation:{id:lead.id, contact:lead.contact}} : {place:"inicio"})}><LogIn size={14} aria-hidden="true" />Entrar como cliente</button>
      </div>
    </header>
    {notice && <p className={css.groupHint} role="status" style={{padding:"0 var(--sp-4)"}}>{notice}</p>}
    {issues.length > 0 && <ul className={css.issueLine} aria-label="Pendências">
      {issues.map(issue => <li key={issue.id} data-severity={issue.severity}><AlertTriangle size={13} aria-hidden="true" /><span title={issueTag[issue.kind]}>{issue.title}</span>
        <button type="button" className={css.issueAction} onClick={() => fix(issue)}>{issue.actionLabel}</button></li>)}
    </ul>}
    {n && <Hero row={row} numbers={n} waiting={waiting} examples={examples} active={filter} selectedId={selected} onPick={pick} onOpen={target => {pick("esperando");setSelected(target.id);}} />}
    <div className={css.inboxFrame}>
      {n && <div className={css.notch} role="group" aria-label="Filtrar as conversas">
        {inboxTabs.map(tab => {
          const count = countOf(tab);
          return <button key={tab.filter} type="button" className={css.notchTab} data-active={filter === tab.filter} aria-pressed={filter === tab.filter} onClick={() => pick(tab.filter)}>{tab.label}<span>{count ?? "—"}</span></button>;
        })}
        <i className={css.notchRule} aria-hidden="true" />
        <button type="button" className={css.notchTab} data-active={request.favorites || undefined} aria-pressed={request.favorites} onClick={() => {setRequest(old => ({...old, favorites:!old.favorites}));if (!request.favorites) pick("todas");}}>
          <Star size={13} fill={request.favorites ? "currentColor" : "none"} aria-hidden="true" />Favoritas{counts && <span>{counts.favoritas}</span>}</button>
        <Menu label="Mais filtros" side="bottom" width={280} sections={[{items:moreFilters.map(item => {
          const value = counts ? item.count(counts) : null;
          return {label:item.label + (value === null ? " (ainda não medido)" : " (" + value + ")"), icon:checks(filter === item.filter), disabled:value === null, onSelect:() => pick(item.filter)};
        })}]} trigger={trigger => <button type="button" className={css.notchTab} data-active={Boolean(moreOn)} {...trigger}><SlidersHorizontal size={13} aria-hidden="true" />{moreOn ? moreOn.label : "Mais filtros"}<ChevronDown size={13} aria-hidden="true" /></button>} />
        {lines.length > 1 && <Menu label="WhatsApp" side="bottom" width={260} sections={[{items:[{label:"Todos os WhatsApps", icon:checks(!request.lineId), onSelect:() => setRequest(old => ({...old, lineId:""}))},
          ...lines.map(line => ({label:line.name + " (" + line.conversations + ")", icon:checks(request.lineId === line.id), onSelect:() => setRequest(old => ({...old, lineId:line.id}))}))]}]}
          trigger={trigger => <button type="button" className={css.notchTab} data-active={Boolean(request.lineId)} {...trigger}>{lines.find(line => line.id === request.lineId)?.name ?? "WhatsApp"}<ChevronDown size={13} aria-hidden="true" /></button>} />}
        {sellers.length > 0 && <Menu label="Vendedor" side="bottom" width={260} sections={[{items:[{label:"Todos os vendedores", icon:checks(!request.sellerId), onSelect:() => setRequest(old => ({...old, sellerId:""}))},
          ...sellers.map(seller => ({label:seller.name + " (" + seller.conversations + ")", icon:checks(request.sellerId === seller.id), onSelect:() => setRequest(old => ({...old, sellerId:seller.id}))}))]}]}
          trigger={trigger => <button type="button" className={css.notchTab} data-active={Boolean(request.sellerId)} {...trigger}>{sellers.find(seller => seller.id === request.sellerId)?.name ?? "Vendedor"}<ChevronDown size={13} aria-hidden="true" /></button>} />}
        <Menu label="Ordenar" side="bottom" width={240} sections={[{items:inboxOrders.map(item => ({label:item.label, icon:checks(request.order === item.value), onSelect:() => setRequest(old => ({...old, order:item.value}))}))}]}
          trigger={trigger => <button type="button" className={css.notchTab} data-active={request.order !== "recentes"} {...trigger}><ArrowDownUp size={13} aria-hidden="true" />{orderOn.label}<ChevronDown size={13} aria-hidden="true" /></button>} />
      </div>}
      <Inbox row={row} filter={filter} inbox={inbox} selected={selected} onSelect={setSelected} onQuery={q => setRequest(old => old.q === q ? old : {...old, q})} onMore={loadMore} canStar={can(role, "operate")}
        onStarred={first.retry} examples={examples} onEnter={conversation => setDialog(conversation ? {place:"conversa", conversation} : {place:"inicio"})} />
    </div>
    {profile && <ResponsiveDialog open size="lg" title="Perfil de atendimento" description={account.name} onClose={() => setProfile(false)}><RhythmPane file={{company:{id}}} /></ResponsiveDialog>}
    {dialog && <EnterDialog id={id} role={role} preset={dialog} close={() => setDialog(null)} />}
  </section>;
}
