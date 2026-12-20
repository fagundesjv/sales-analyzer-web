"use client";
import {useEffect, useState} from "react";
import {Button, Tabs} from "@content-ventures/design-system/v3";
import {LogIn, MessageCircle, MessageCircleMore, UserPlus} from "lucide-react";
import {whatsappLink} from "../../../lib/hoje-rules.mjs";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useShellFocus} from "../../../src/ui/os/shell/os-shell";
import {useStaffRead} from "../../../lib/staff-client";
import {useMedia} from "../../../lib/onboarding-view";
import {accountTab, accountTabs, accountsHash, can, dayText, deskQuery, newestFirst, plural, routeOf, tierWords, viewOf} from "../../../lib/staff-rules.mjs";
import {onlyMine} from "../../../lib/staff-roles.mjs";
import {tierOrder} from "../../../lib/desk-rules.mjs";
import {clientAccountSearch} from "../../../lib/client-account-search.mjs";
import {asksOf} from "../../../lib/conta-rules.mjs";
import desk from "./mesa.module.css";
import css from "./conta.module.css";
import {Failed, Loading, MoreMenu, NoPermission, NotFound, State, TextAction} from "./parts";
import {EditDialog, InviteDialog, ManagerDialog, ReasonDialog, ReleaseDialog, SupportDialog, statusWords} from "./account-dialogs";
import {HistoryPane, LinesPane, PeoplePane, PlanPane, RhythmPane, UsagePane} from "./account-panes";
import {Glance} from "./conta-resumo";
import {useCounting, useEveryMinute} from "./desk";
import {useDesk, useWallet} from "./scope";
import {Rail} from "./rail";
import {CompanyFace} from "./face";
import railCss from "./rail.module.css";
import {Client} from "./mesa-client";

const typing = target => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
/** The dialogs of an account, by the name the page opens them with. */
function Dialogs({dialog, file, role, close, done, reload, invited}) {
  const {company} = file, common = {file, close, done, reload}, asked = company.request?.state === "open" ? company.request : null, last = newestFirst(file.payments)[0], path = "companies/" + company.id;
  if (dialog.kind === "enter") return <SupportDialog key={(dialog.place ?? "") + (dialog.personId ?? "")} file={file} role={role} close={close} preset={dialog} />;
  if (dialog.kind === "release") return <ReleaseDialog {...common} />;
  if (dialog.kind === "invite") return <InviteDialog company={company} close={close} done={invited} />;
  if (dialog.kind === "manager") return <ManagerDialog {...common} />;
  if (dialog.kind === "edit") return <EditDialog file={file} close={close} done={done} />;
  if (dialog.kind === "decline" && asked) return <ReasonDialog title="Recusar pedido" intro={"O cliente pediu " + plural(asked.access, "acesso", "acessos") + ". Recusar fecha o pedido sem liberar."} submit="Recusar pedido" {...common}
    request={reason => ({path:path + "/requests/" + asked.id + "/decline", method:"POST", body:{reason}})} />;
  if (dialog.kind === "undo" && last) return <ReasonDialog title="Desfazer último pagamento" intro={"Até " + dayText(last.paidDay) + ", " + plural(last.access, "acesso", "acessos") + ". O cliente volta ao que valia antes."} submit="Desfazer" {...common}
    request={reason => ({path:path + "/payments/" + last.id + "/undo", method:"POST", body:{reason, version:company.version}})} />;
  if (dialog.kind === "status") return <ReasonDialog title={statusWords[dialog.change].title} intro={statusWords[dialog.change].intro} submit={statusWords[dialog.change].title} {...common}
    request={reason => ({path:path + "/status", method:"POST", body:{change:dialog.change, reason, version:company.version}})} />;
  return null;
}

/** The rare and the risky things of an account; the everyday ones are buttons in sight. */
function menuOf({company, role, undoable, open}) {
  const money = can(role, "money"), owner = can(role, "exempt"), hand = can(role, "manage"), status = change => () => open({kind:"status", change});
  return [{items:[money && {label:"Dados do cliente", onSelect:() => open({kind:"edit"})}, hand && {label:"Responsável", onSelect:() => open({kind:"manager"})}, money && undoable && {label:"Desfazer último pagamento", onSelect:() => open({kind:"undo"})},
    owner && (company.situation === "exempt" ? {label:"Tirar a isenção", onSelect:status("unexempt")} : {label:"Isentar", onSelect:status("exempt")})]},
  {items:[money && (company.situation === "suspended" ? {label:"Reativar", onSelect:status("unsuspend")} : {label:"Suspender", danger:true, onSelect:status("suspend")})]}];
}

/**
 * One account, whole, in one place: who it is and what one does about it at the top, and everything it has in the pages below (its conversations, people,
 * WhatsApps, plan, use and history). The accounts beside it lead to the same page of another account; "[" and "]" go to the one before and after, and "/" opens the search of everything.
 */
export function Conta({session, here}) {
  const role = session.staff.role, id = here.id, view = viewOf(here.params.get("vista"), role), tab = accountTab(here.tab), talks = tab === "conversas";
  // The conversations need the whole width of a small window: the menu steps aside for them, and the button of the bar brings it back.
  const tight = useMedia("(min-width: 861px) and (max-width: 1100px)");
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1279px)"), change = () => setNarrow(media.matches);
    change();media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useShellFocus(narrow && talks);
  const mine = onlyMine(role), wallet = useWallet(), theirs = mine && wallet.ready && !wallet.ids.has(id), read = useDesk(session, view), preview = useStaffRead("preview/desk"), items = read.data?.items ?? [];
  useEveryMinute(read);useCounting(read, read.data?.pending);
  const byTier = list => tierOrder.flatMap(tier => list.filter(row => row.tier === tier)), rows = byTier(items.filter(row => row.online)), offline = byTier(items.filter(row => !row.online));
  const known = items.find(row => row.account.id === id), lookup = useStaffRead(read.data && !known && !mine ? deskQuery({view:"todas", q:""}, role) + "&limit=100" : null);
  const row = known ?? lookup.data?.items.find(item => item.account.id === id) ?? null, looking = (!row && (!read.data || lookup.loading)) || (row && !row.account.numbers && read.data?.pending > 0);
  const [revision, setRevision] = useState(0), [override, setOverride] = useState(null), [dialog, setDialog] = useState(null), [note, setNote] = useState(null);
  const record = useStaffRead(mine && !(wallet.ready && !theirs) ? null : "companies/" + id, revision), file = override ?? record.data;
  useEffect(() => {if (record.data) setOverride(null);}, [record.data]);
  useEffect(() => {setDialog(null);setNote(null);setOverride(null);}, [id]);
  const to = (next, params) => accountsHash({id, tab:next === "resumo" ? "" : next, view}, role) + (params ? (view === viewOf("", role) ? "?" : "&") + params : "");
  const openAccount = other => {window.location.hash = accountsHash({id:other, tab:tab === "resumo" ? "" : tab, view}, role);};
  useEffect(() => {
    const press = event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || document.querySelector('[role="dialog"], [role="menu"], dialog[open]')) return;
      if (event.key === "/") {event.preventDefault();window.dispatchEvent(new Event(clientAccountSearch));return;}
      const step = event.key === "]" ? 1 : event.key === "[" ? -1 : 0;
      if (!step || !rows.length) return;
      // The address is already on the next account while the page still draws the last one, so two quick presses walk two.
      const at = routeOf(window.location.hash.replace(/^#/, "")).id || id;
      event.preventDefault();openAccount(rows[(Math.max(0, rows.findIndex(item => item.account.id === at)) + step + rows.length) % rows.length].account.id);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [rows, id, tab]);
  const rail = <Rail back={accountsHash({view}, role)} rows={rows} offline={offline} selectedId={id} onSelect={openAccount} />;
  const framed = inside => <div className={railCss.frame}>{rail}{inside}</div>;
  if (wallet.error) return framed(<div className={desk.desk}><div className={css.body}><Failed error={wallet.error} retry={wallet.retry} /></div></div>);
  if (theirs) return framed(<div className={desk.desk}><div className={css.body}><NoPermission what="Um cliente de outra pessoa da equipe" /></div></div>);
  if (record.error?.status === 404) return framed(<div className={desk.desk}><div className={css.body}><NotFound /></div></div>);
  if (!file) return framed(<div className={desk.desk}><div className={css.body}>{record.error ? <Failed error={record.error} retry={record.retry} /> : <Loading label="Carregando o cliente…" />}</div></div>);
  const {company} = file, money = can(role, "money"), operate = can(role, "operate"), suspended = company.situation === "suspended", last = newestFirst(file.payments)[0], owner = row?.account.owner;
  const reload = () => {setOverride(null);setRevision(x => x + 1);read.retry();}, done = value => {setOverride(value);setDialog(null);read.retry();}, open = next => {setNote(null);setDialog(next);};
  const enter = preset => open({kind:"enter", ...preset}), asks = asksOf(company, row), phone = file.contact?.phone ?? owner?.phone ?? (file.contact ? null : file.openingPhone);
  const counts = {conversas:row?.account.numbers?.conversas, pessoas:file.people.length, whatsapps:file.lines.length};
  return framed(<div className={desk.desk} data-tab={tab}>
    <header className={css.head}>
      <CompanyFace name={company.name} size="lg" />
      <div className={css.who}>
        <div className={css.name}><h1>{company.name}</h1><State company={company} />{row && <span className={desk.tier} data-tier={row.tier}><i aria-hidden="true" />{tierWords[row.tier]}</span>}</div>
        <p>{(owner?.name || file.contact?.name) && <span>{owner?.name ?? file.contact.name}</span>}
          {phone && <a href={whatsappLink(phone) ?? "tel:" + phone.replace(/[^\d+]/g, "")} target="_blank" rel="noreferrer" title="Chamar no WhatsApp" aria-label={"Chamar no WhatsApp: " + phone}><MessageCircle size={12} aria-hidden="true" />{phone}</a>}
          {mine ? null : can(role, "manage") ? <button type="button" onClick={() => open({kind:"manager"})}>{company.accountManager?.name ? "Responsável: " + company.accountManager.name : "Escolher responsável"}</button> : <span>{company.accountManager?.name ? "Responsável: " + company.accountManager.name : "Sem responsável"}</span>}</p>
      </div>
      <div className={css.ways}>
        {money && company.situation !== "exempt" && <Button size="sm" variant="secondary" onClick={() => open({kind:"release"})}>{company.paidDay ? "Renovar" : "Liberar"}</Button>}
        {operate && <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => open({kind:"invite"})}>Convidar</Button>}
        {suspended ? <span className={css.quiet}>Cliente suspenso: o suporte não entra.</span> : <Button size="sm" variant="primary" icon={LogIn} onClick={() => enter({place:"inicio"})}><span>Entrar<span className={css.long}> como cliente</span></span></Button>}
        <MoreMenu label={"Mais de " + company.name} sections={menuOf({company, role, undoable:last && !last.undoneAt, open})} />
      </div>
      <div className={css.tabs}><Tabs label="Páginas do cliente" size="sm" value={tab} onChange={value => {window.location.hash = to(value);}}
      items={accountTabs.map(x => ({value:x.id, label:tight || counts[x.id] === undefined || counts[x.id] === null ? x.label : x.label + " " + counts[x.id]}))} /></div>
    </header>
    {note && <p className={css.note} role="status">{note} <TextAction onClick={() => setNote(null)}>Fechar</TextAction></p>}
    {talks ? (row?.account.numbers ? <Client key={id + here.params} row={row} examples={preview.data?.desk?.[id] ?? null} session={session} params={here.params} /> : <div className={css.body}>{looking ? <Loading label="Carregando as conversas…" /> : <EmptyState size="compact" icon={MessageCircleMore} title="Sem conversas para mostrar" description="Elas aparecem quando um WhatsApp estiver conectado." />}</div>) :
      <div className={css.body} data-fill="" role="tabpanel" aria-label={accountTabs.find(x => x.id === tab).label}>
        {tab === "resumo" && <Glance file={file} row={row} looking={looking} role={role} asks={asks} examples={preview.data?.desk?.[id] ?? null} to={to} open={open} enter={enter} phone={phone} />}
        {tab === "pessoas" && <PeoplePane invite={false} file={file} role={role} revision={revision} reload={reload} onEnter={suspended ? null : person => enter({place:"inicio", personId:person.id})} />}
        {tab === "whatsapps" && <LinesPane file={file} onConnect={suspended ? null : () => enter({place:"whatsapps"})} />}
        {tab === "plano" && <PlanPane file={file} />}
        {tab === "uso" && <UsagePane file={file} />}
        {tab === "ritmo" && <RhythmPane file={file} />}
        {tab === "historico" && <HistoryPane file={file} revision={revision} />}
      </div>}
    {dialog && <Dialogs dialog={dialog} file={file} role={role} close={() => setDialog(null)} done={done} reload={reload} invited={() => {setDialog(null);setNote("Convite enviado.");setRevision(x => x + 1);}} />}
  </div>);
}
