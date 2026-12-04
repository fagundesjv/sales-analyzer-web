"use client";
import {Fragment, useEffect, useRef, useState} from "react";
import {SearchField} from "@content-ventures/design-system/v3";
import {Building2, Check, ChevronDown, ChevronLeft, ChevronRight, FolderCog, Search, WifiOff} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useShellFocus} from "../../../src/ui/os/shell/os-shell";
import {Menu} from "../../../src/ui/os/menu";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {IconAction} from "../../../src/ui/os/icon-action";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {accountsHash, deskQuery, plural, viewOf} from "../../../lib/staff-rules.mjs";
import {badgeOf, deskInitials, scopeOf, scopePages, scopeTitle, summaryOf, tierOrder} from "../../../lib/desk-rules.mjs";
import css from "./mesa.module.css";
import {Failed, Loading, NotFound} from "./parts";
import {useCounting, useEveryMinute} from "./desk";
import {Pendencias} from "./mesa-pendencias";
import {Results} from "./mesa-results";
import {Wallets} from "./mesa-wallets";
import {Client} from "./mesa-client";

/**
 * The desk of the clients, whole: the API gives at most a hundred companies a page, so the rest comes by page after the first and the rows are one list.
 * The first page shows at once; the others fill in when they arrive.
 */
export function useWholeDesk(query) {
  const first = useStaffRead(query + "&limit=100"), data = first.data, [more, setMore] = useState({key:"", items:[]}), key = data ? data.now : "";
  useEffect(() => {
    if (!data || data.total <= data.items.length) {setMore({key, items:[]});return;}
    let alive = true;
    (async () => {
      const items = [];
      for (let page = 2; page <= Math.ceil(data.total / data.limit); page++) items.push(...(await staffRequest(query + "&limit=100&page=" + page)).items);
      if (alive) setMore({key, items});
    })().catch(() => {});
    return () => {alive = false;};
  }, [key]);
  return {...first, data:data ? {...data, items:[...data.items, ...(more.key === key ? more.items : [])]} : data};
}
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const typing = target => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * The clients across the top, as the V1's: the scopes, one row of faces in a pill (the most urgent first, split by what they ask, the number under each
 * face is its conversations at risk), the ones without a WhatsApp in a menu, the totals, the search ("/") and the records of the accounts.
 */
function Rail({title, scopes, rows, offline, totals, selectedId, onSelect, records, asked, onAsked}) {
  const list = useRef(null), [overflow, setOverflow] = useState(false), [searching, setSearching] = useState(false), [typed, setTyped] = useState("");
  const needle = typed.trim().toLocaleLowerCase("pt-BR"), everyone = [...rows, ...offline];
  const found = needle ? everyone.filter(row => (row.account.name + " " + row.account.owner.name).toLocaleLowerCase("pt-BR").includes(needle)) : everyone;
  const offlineOpen = offline.some(row => row.account.id === selectedId);
  // Arrows only when the faces do not fit.
  useEffect(() => {
    const node = list.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => setOverflow(node.scrollWidth > node.clientWidth + 2);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [rows.length]);
  // The chosen client stays in sight in the row.
  useEffect(() => {
    const node = list.current, face = selectedId ? node?.querySelector('[data-client="' + selectedId + '"]') : null;
    if (!node || !face) return;
    const left = face.offsetLeft - node.offsetLeft;
    if (left < node.scrollLeft || left + face.offsetWidth > node.scrollLeft + node.clientWidth) node.scrollTo({left:Math.max(0, left - 60), behavior:"smooth"});
  }, [selectedId]);
  // The search of the bar, from another page, leads here and opens it.
  useEffect(() => {if (asked) {setSearching(true);onAsked();}}, [asked]);
  // "/" opens the search of the clients, from anywhere on the page.
  useEffect(() => {
    const press = event => {
      if (event.defaultPrevented || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || document.querySelector('[role="dialog"], [role="menu"], dialog[open]')) return;
      event.preventDefault();setSearching(true);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  const scroll = direction => list.current?.scrollBy({left:direction * Math.max(200, list.current.clientWidth * 0.6), behavior:"smooth"});
  const groups = tierOrder.map(tier => rows.filter(row => row.tier === tier)).filter(group => group.length);
  const pick = id => {onSelect(id);setSearching(false);setTyped("");};
  return <nav className={css.bar} aria-label="Clientes">
    <div className={css.barLead}>
      <h1>{title}</h1>
      <div className={css.scope} role="group" aria-label="Quais clientes">
        {scopes.map(scope => <button key={scope.id} type="button" className={css.scopeTab} aria-pressed={scope.active} onClick={scope.go}>{scope.label}</button>)}
      </div>
    </div>
    <div className={css.people} data-overflow={overflow}>
      {overflow && <button type="button" className={css.arrow} aria-label="Clientes anteriores" onClick={() => scroll(-1)}><ChevronLeft size={15} /></button>}
      <div ref={list} className={css.peopleList} role="list">
        {groups.map((group, index) => <Fragment key={group[0].tier}>
          {index > 0 && <i className={css.peopleRule} aria-hidden="true" />}
          {group.map(row => {
            const mark = badgeOf(row), selected = row.account.id === selectedId, summary = summaryOf(row);
            return <span role="listitem" key={row.account.id}>
              <button type="button" className={css.person} data-client={row.account.id} data-selected={selected} aria-current={selected ? "page" : undefined} aria-label={summary} title={summary} onClick={() => onSelect(row.account.id)}>
                <span className={css.personFace} data-tier={row.tier}>{deskInitials(row.account.name)}</span>
                <span className={css.personBadge} data-tone={mark.tone}>{mark.text}</span>
              </button>
            </span>;
          })}
        </Fragment>)}
      </div>
      {overflow && <button type="button" className={css.arrow} aria-label="Próximos clientes" onClick={() => scroll(1)}><ChevronRight size={15} /></button>}
    </div>
    <div className={css.barTail}>
      {offline.length > 0 && <Menu label="Clientes sem WhatsApp conectado" side="bottom" width={300} sections={[{items:offline.map(row => ({
        label:row.account.name + " · " + (row.account.whatsapps.length ? "desconectado" : "nunca conectou"), icon:row.account.id === selectedId ? Check : WifiOff, onSelect:() => onSelect(row.account.id)}))}]}
        trigger={trigger => <button type="button" className={css.offline} data-active={offlineOpen} aria-label={plural(offline.length, "cliente", "clientes") + " sem WhatsApp conectado"} {...trigger}>
          <WifiOff size={13} aria-hidden="true" /><b>{offline.length}</b><span>sem WhatsApp</span><ChevronDown size={13} aria-hidden="true" /></button>} />}
      <span className={css.barTotal} data-tone="risk"><b>{totals?.leadsEmRisco ?? "—"}</b> em risco</span>
      <span className={css.barTotal} data-tone="wait"><b>{totals?.esperando ?? "—"}</b> esperando</span>
      <IconAction type="button" className={css.barIcon} aria-label="Buscar cliente (/)" onClick={() => setSearching(true)}><Search size={16} /></IconAction>
      <IconAction type="button" className={css.barIcon} aria-label="Cadastro de contas" onClick={records}><FolderCog size={16} /></IconAction>
    </div>
    {searching && <ResponsiveDialog open size="sm" title="Buscar cliente" description="Pelo nome da empresa ou do dono." onClose={() => {setSearching(false);setTyped("");}}>
      <div onKeyDown={event => {if (event.key === "Enter" && found[0] && event.target.closest("input")) {event.preventDefault();pick(found[0].account.id);}}}>
        <SearchField label="Cliente" placeholder="Ex.: Rota Azul, Marina" value={typed} onValueChange={setTyped} maxLength={80} autoFocus />
      </div>
      <div className={css.searchResults} role="list">
        {found.map(row => <span role="listitem" key={row.account.id}>
          <button type="button" className={css.searchResult} onClick={() => pick(row.account.id)}>
            <span className={css.personFace} data-tier={row.tier}>{deskInitials(row.account.name)}</span>
            <span><b>{row.account.name}</b><small>{summaryOf(row).split(" · ").slice(1).join(" · ")}</small></span>
          </button>
        </span>)}
        {!found.length && <p className={css.emptyNote}>Nenhum cliente com esse nome.</p>}
      </div>
    </ResponsiveDialog>}
  </nav>;
}

/**
 * "Contas de clientes": the V1's desk. The scopes and the clients across the top; below, the open client (its numbers, its filters and its conversations),
 * or the page of the scope (Resultados, Carteiras). The address says the scope (`?vista=`) and the client (`#contas/<id>`); "[" and "]" go to the previous and the next client.
 */
export function Mesa({session, here, onSession}) {
  const role = session.staff.role, view = viewOf(here.params.get("vista"), role), scope = scopeOf(here, view), chosen = uuid.test(here.id) ? here.id : null;
  // On a window that is not wide the menu steps aside for the desk (the button of the bar brings it back), as the customer's wide screens do.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1279px)"), change = () => setNarrow(media.matches);
    change();media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useShellFocus(narrow);
  const read = useWholeDesk(deskQuery({view, q:""}, role)), preview = useStaffRead("preview/desk");
  useEveryMinute(read);useCounting(read, read.data?.pending);
  const data = read.data, items = data?.items ?? [];
  // The faces go by how much they ask (act now, follow, calm), the API's order inside each: the first one is the open one.
  const byTier = list => tierOrder.flatMap(tier => list.filter(row => row.tier === tier)), rows = byTier(items.filter(row => row.online)), offline = byTier(items.filter(row => !row.online));
  const known = items.find(row => row.account.id === chosen);
  const lookup = useStaffRead(chosen && data && !known ? deskQuery({view:"todas", q:""}, role) + "&limit=100" : null);
  const current = known ?? (chosen ? lookup.data?.items.find(row => row.account.id === chosen) ?? null : rows[0] ?? items[0] ?? null);
  const go = (next = {}) => {window.location.hash = accountsHash({view, ...next}, role);};
  const open = id => {window.location.hash = accountsHash({id, view:scopePages.includes(scope) ? undefined : view}, role);};
  // "[" and "]" open the previous and the next client.
  const currentId = current?.account.id ?? null;
  useEffect(() => {
    const press = event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || document.querySelector('[role="dialog"], [role="menu"], dialog[open]')) return;
      const step = event.key === "]" ? 1 : event.key === "[" ? -1 : 0;
      if (!step || !rows.length || scopePages.includes(scope)) return;
      event.preventDefault();
      const index = rows.findIndex(row => row.account.id === currentId);
      open(rows[(Math.max(0, index) + step + rows.length) % rows.length].account.id);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [rows, currentId, scope]);
  const mine = data?.scopes.minha ?? 0, team = data?.scopes.equipe ?? 0, operation = data?.scopes.operacao ?? 0, first = (data?.me.name ?? session.staff.name).split(" ")[0];
  const scopes = [
    {id:"minha", label:first + " · " + mine, active:scope === "minha", go:() => go({view:"minha", id:chosen ?? ""})},
    {id:"todas", label:"Equipe · " + plural(team, "cliente", "clientes"), active:scope === "todas", go:() => go({view:"todas", id:chosen ?? ""})},
    {id:"operacao", label:"Em operação · " + operation, active:scope === "operacao", go:() => go({view:"operacao", id:chosen ?? ""})},
    {id:"pendencias", label:"Pendências" + (data?.totals?.contasComPendencia ? " · " + data.totals.contasComPendencia : ""), active:scope === "pendencias", go:() => {window.location.hash = "contas/pendencias";}},
    {id:"resultados", label:"Resultados", active:scope === "resultados", go:() => {window.location.hash = "contas/resultados";}},
    {id:"carteiras", label:"Carteiras", active:scope === "carteiras", go:() => {window.location.hash = "contas/carteiras";}},
  ];
  return <div className={css.desk} data-scope={scope}>
    <Rail title={scopeTitle[scope]} scopes={scopes} rows={rows} offline={offline} totals={data?.totals} selectedId={scopePages.includes(scope) ? null : currentId} onSelect={open}
      records={() => {window.location.hash = "contas/cadastro";}} asked={here.params.get("buscar") === "1" && !scopePages.includes(scope)}
      onAsked={() => window.history.replaceState(null, "", "#" + accountsHash({id:chosen ?? "", view}, role))} />
    {scope === "pendencias" ? <Pendencias session={session} /> : scope === "resultados" ? <Results session={session} /> : scope === "carteiras" ? <Wallets session={session} /> :
      read.error && !data ? <div className={css.inboxEmpty}><Failed error={read.error} retry={read.retry} /></div> : !data ? <div className={css.inboxEmpty}><Loading label="Carregando as contas…" /></div> :
      chosen && !current ? (lookup.data || lookup.error ? <NotFound /> : <div className={css.inboxEmpty}><Loading label="Carregando a conta…" /></div>) :
      current ? <Client key={current.account.id} row={current} examples={preview.data?.desk?.[current.account.id] ?? null} session={session} totals={data.totals} reload={read.retry} /> :
      <div className={css.inboxEmpty}><EmptyState icon={Building2} title={scope === "minha" ? "Nenhum cliente com você" : scope === "operacao" ? "Nenhum cliente em operação" : "Nenhum cliente cadastrado"}
        description={scope === "operacao" ? "Este recorte mostra clientes com WhatsApp conectado e leitura recente da Zoe." : "Confira as contas e quem cuida de cada uma no cadastro."} /></div>}
  </div>;
}
