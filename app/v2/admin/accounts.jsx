"use client";
import {useEffect, useRef, useState} from "react";
import {Alert, Avatar, Button, Field, Input, SearchField, Select, Tabs} from "@content-ventures/design-system/v3";
import {ArrowLeft, Building2, SearchX} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {staffRequest, useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {cadastroHash, accountTab, accountTabs, can, companiesQuery, dayText, deskQuery, defaultView, deskViews, issueTone, newestFirst, plural, routeOf, tierWords, viewOf, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Buttons, Failed, Loading, MoreMenu, NotFound, State, TextAction} from "./parts";
import {EditDialog, ManagerDialog, ReasonDialog, ReleaseDialog, SupportDialog, statusWords} from "./account-dialogs";
import {HistoryPane, LinesPane, PeoplePane, PlanPane, RhythmPane, SummaryPane, UsagePane} from "./account-panes";
import {useCounting, useEveryMinute} from "./desk";
import {Mesa} from "./mesa";
import {Painel} from "./painel";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** A company opened by the team: its name, the e-mail of the first manager (who gets the invitation) and who looks after it. */
export function NewCompany({close}) {
  const action = useStaffAction(), managers = useStaffRead("team/managers"), [name, setName] = useState(""), [email, setEmail] = useState(""), [by, setBy] = useState("");
  const options = [{value:"", label:"Ninguém por enquanto"}, ...(managers.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <ResponsiveDialog open size="sm" title="Nova empresa" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("companies", "POST", {name:name.trim(), managerEmail:email.trim().toLowerCase(), ...(by ? {accountManagerId:by} : {})}, data => {close();window.location.hash = "contas/" + data.companyId + "/resumo";});}}>
      <Field id="new-co-name" label="Nome da empresa">{() => <Input id="new-co-name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={160} autoComplete="off" />}</Field>
      <Field id="new-co-email" label="E-mail do primeiro gestor">{() => <Input id="new-co-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="off" autoCapitalize="none" spellCheck={false} />}</Field>
      <label>Quem cuida<Select label="Quem cuida" value={by} options={options} onChange={setBy} /></label>
      <p className={css.muted}>O gestor recebe o convite no e-mail. O código vai só para ele; você não o vê.</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={name.trim().length < 2 || !email.includes("@")} submit="Abrir a empresa" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** Release or renew from a row that asks for it, without opening the account. */
export function QuickRelease({id, close, done}) {
  const read = useStaffRead("companies/" + id);
  return read.data ? <ReleaseDialog file={read.data} close={close} done={done} reload={read.retry} /> : read.error ? <ResponsiveDialog open size="sm" title="Liberar" onClose={close}><Failed error={read.error} retry={read.retry} /></ResponsiveDialog> : null;
}

/** One account, as one conversation is read on the right of Conversas: who, how it stands, the main action, and the tabs. */
function AccountRead({id, tab, session, list}) {
  const [revision, setRevision] = useState(0), [override, setOverride] = useState(null), [dialog, setDialog] = useState(null), [preset, setPreset] = useState(null);
  const read = useStaffRead(uuid.test(id) ? "companies/" + id : null, revision);
  const reload = () => {setOverride(null);setRevision(x => x + 1);list.refresh?.();};
  useEffect(() => {if (read.data) setOverride(null);}, [read.data]);
  if (!uuid.test(id) || read.error?.status === 404) return <div className={css.readBody}><NotFound /></div>;
  const file = override ?? read.data;
  if (!file) return <div className={css.readBody}>{read.error ? <Failed error={read.error} retry={read.retry} /> : <Loading label="Carregando a conta…" />}</div>;
  const {company} = file, role = session.staff.role, money = can(role, "money"), owner = can(role, "exempt"), current = accountTab(tab);
  const asked = company.request?.state === "open" ? company.request : null, last = newestFirst(file.payments)[0], undoable = last && !last.undoneAt;
  const done = value => {setOverride(value);setDialog(null);list.refresh?.();}, close = () => setDialog(null), common = {close, done, reload};
  const status = dialog?.startsWith("status:") ? dialog.slice(7) : null, suspended = company.situation === "suspended";
  const enter = how => {setPreset(how ?? null);setDialog("support");};
  const menu = [
    {items:[money && company.situation !== "exempt" && {label:company.paidDay ? "Renovar" : "Liberar", onSelect:() => setDialog("release")},
      money && asked && {label:"Recusar pedido", onSelect:() => setDialog("decline")},
      money && undoable && {label:"Desfazer último", onSelect:() => setDialog("undo")},
      money && {label:"Quem cuida", onSelect:() => setDialog("manager")},
      money && {label:"Dados da empresa", onSelect:() => setDialog("edit")},
      owner && (company.situation === "exempt" ? {label:"Tirar a isenção", onSelect:() => setDialog("status:unexempt")} : {label:"Isentar", onSelect:() => setDialog("status:exempt")})]},
    {items:[money && (suspended ? {label:"Reativar", onSelect:() => setDialog("status:unsuspend")} : {label:"Suspender", danger:true, onSelect:() => setDialog("status:suspend")})]},
  ];
  const panes = {
    resumo:<SummaryPane file={file} role={role} onRelease={() => setDialog("release")} onEnter={enter} onManager={() => setDialog("manager")} />,
    pessoas:<PeoplePane file={file} role={role} revision={revision} reload={reload} />,
    plano:<PlanPane file={file} />, whatsapps:<LinesPane file={file} />, uso:<UsagePane file={file} />, ritmo:<RhythmPane file={file} />, historico:<HistoryPane file={file} revision={revision} />,
  };
  return <>
    <a className={css.back + " " + css.link} href={"#" + cadastroHash({view:list.view, q:list.q, order:list.order}, role)}><ArrowLeft size={15} aria-hidden="true" /> Cadastro de contas</a>
    <header className={css.readHead}>
      <Avatar name={company.name} decorative />
      <div className={css.grow}><h1>{company.name}</h1>
        <span className={css.sub}><State company={company} /><span>{company.accountManager?.name ? "Cuida: " + company.accountManager.name : "Ninguém cuida"}</span></span></div>
      <span className={css.inline}>
        <a className={css.link} href={"#contas/" + company.id}>Ver na mesa</a>
        {suspended ? <span className={css.muted}>Conta suspensa: o suporte não entra.</span> : <Button size="sm" variant="primary" onClick={() => enter()}>Entrar na conta</Button>}
        <MoreMenu label="Mais ações" sections={menu} /></span>
    </header>
    <div className={css.readTabs}><Tabs label="Páginas da conta" size="sm" value={current} items={accountTabs.map(x => ({value:x.id, label:x.label}))}
      onChange={value => {window.location.hash = cadastroHash({id:company.id, tab:value, view:list.view, q:list.q, order:list.order}, role);}} /></div>
    <div className={css.readBody} role="tabpanel" aria-label={accountTabs.find(x => x.id === current).label}>
      {asked && current === "resumo" && <div className={css.banner} role="status"><span><b>Pediu liberação de {plural(asked.access, "acesso", "acessos")}</b>, {whenAgo(asked.requestedAt)}.</span>
        {money && <span className={css.inline + " " + css.buttons}><Button size="sm" variant="secondary" onClick={() => setDialog("release")}>Liberar</Button><Button size="sm" variant="ghost" onClick={() => setDialog("decline")}>Recusar pedido</Button></span>}</div>}
      {panes[current]}
    </div>
    {dialog === "release" && <ReleaseDialog file={file} {...common} />}
    {dialog === "decline" && <ReasonDialog title="Recusar pedido" intro={"A empresa pediu " + plural(asked.access, "acesso", "acessos") + ". Recusar fecha o pedido sem liberar."} submit="Recusar pedido" {...common}
      request={reason => ({path:"companies/" + company.id + "/requests/" + asked.id + "/decline", method:"POST", body:{reason}})} />}
    {dialog === "undo" && <ReasonDialog title="Desfazer último pagamento" intro={"Até " + dayText(last.paidDay) + ", " + plural(last.access, "acesso", "acessos") + ". A empresa volta ao que valia antes."} submit="Desfazer" {...common}
      request={reason => ({path:"companies/" + company.id + "/payments/" + last.id + "/undo", method:"POST", body:{reason, version:company.version}})} />}
    {status && <ReasonDialog title={statusWords[status].title} intro={statusWords[status].intro} submit={statusWords[status].title} {...common}
      request={reason => ({path:"companies/" + company.id + "/status", method:"POST", body:{change:status, reason, version:company.version}})} />}
    {dialog === "manager" && <ManagerDialog file={file} {...common} />}
    {dialog === "edit" && <EditDialog file={file} close={close} done={done} />}
    {dialog === "support" && <SupportDialog key={preset?.place + (preset?.conversation?.id ?? "")} file={file} role={role} close={close} preset={preset} />}
  </>;
}

/** The desk of accounts: the list on the left (search, each account with its worst problem, the first one is the one that needs someone most), the account on the right. One column at a time on a phone. */
function Cadastro({session, here}) {
  const role = session.staff.role, paramsKey = here.params.toString(), view = viewOf(here.params.get("vista"), role);
  const [typed, setTyped] = useState(here.params.get("q") ?? ""), [q, setQ] = useState(typed.trim()), [page, setPage] = useState(1), [more, setMore] = useState([]);
  const [order, setOrder] = useState(() => here.params.get("ordem") === "az" ? "az" : "gravidade"), [creating, setCreating] = useState(false), list = useRef(null);
  const base = deskQuery({view, q}, role), read = useStaffRead(deskQuery({view, q, page:1}, role)), asking = useStaffRead(companiesQuery({requests:true}, session.staff.id));
  useEveryMinute(read);useCounting(read, read.data?.pending);
  // An address that comes from outside (a number of the overview leads here) moves the list.
  useEffect(() => {const next = here.params.get("q") ?? "";setTyped(next);setQ(next.trim());setOrder(here.params.get("ordem") === "az" ? "az" : "gravidade");}, [paramsKey]);
  useEffect(() => {const wait = setTimeout(() => setQ(typed.trim()), 250);return () => clearTimeout(wait);}, [typed]);
  useEffect(() => {setPage(1);setMore([]);}, [base]);
  // The address keeps the view, the search and the order, so a reload or a link comes back to the same list.
  useEffect(() => {
    const target = "#" + cadastroHash({id:here.id, tab:here.tab || (here.id && here.id !== "cadastro" ? "resumo" : ""), view, q, order}, role);
    if (target !== window.location.hash) window.history.replaceState(null, "", target);
  }, [view, q, order]);
  // "/" goes to the search, as the shortcut of the bar does.
  useEffect(() => {
    const press = event => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target?.closest?.('input, textarea, select, [contenteditable="true"], dialog, [role="dialog"]')) return;
      event.preventDefault();list.current?.querySelector("input")?.focus();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  const requests = new Map((asking.data?.items ?? []).filter(x => x.request?.state === "open").map(x => [x.id, x.request]));
  const rows = [...(read.data?.items ?? []), ...more], items = order === "az" ? [...rows].sort((a, b) => a.account.name.localeCompare(b.account.name, "pt-BR")) : rows, total = read.data?.total ?? 0;
  // Wide, with no account open, the list opens on the first one: the one that needs someone most. On a phone the list is the first screen.
  useEffect(() => {
    if (here.id || !read.data || !items.length || !window.matchMedia("(min-width: 821px)").matches) return;
    window.location.replace("#" + cadastroHash({id:items[0].account.id, view, q, order}, role));
  }, [here.id, read.data, items[0]?.account.id]);
  async function next() {
    try {const result = await staffRequest(deskQuery({view, q, page:page + 1}, role));setMore(old => [...old, ...result.items]);setPage(x => x + 1);}
    catch {/* the next try is the same button */}
  }
  // The arrows go down and up the list, from the search to the first account; Enter opens the one in focus, as a link does.
  const arrows = event => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const found = [...list.current.querySelectorAll("[data-row]")], at = found.indexOf(document.activeElement), onSearch = !!event.target.closest("input");
    if (!found.length || (at < 0 && !(onSearch && event.key === "ArrowDown"))) return;
    event.preventDefault();
    const to = event.key === "Home" ? 0 : event.key === "End" ? found.length - 1 : event.key === "ArrowDown" ? Math.min(at + 1, found.length - 1) : at - 1;
    (to < 0 ? list.current.querySelector("input") : found[to])?.focus();
  };
  const listState = {view, q, order, refresh:() => {read.retry();asking.retry();}}, filtered = q || view !== defaultView(role);
  return <div className={css.accounts} data-open={here.id ? "" : undefined}>
    <section className={css.list} aria-label="Lista de contas" ref={list} onKeyDown={arrows}>
      <div className={css.listHead}>
        <div className={css.listTitle}><h1>Cadastro de contas</h1>{can(role, "operate") && <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>Nova empresa</Button>}</div>
        <SearchField label="Buscar conta, pessoa ou e-mail" placeholder="Buscar conta, pessoa ou e-mail" value={typed} onValueChange={setTyped} maxLength={80} />
        <span className={css.pillsScroll}><Pills size="sm" label="Vistas da lista" value={view} onChange={value => {window.location.hash = cadastroHash({id:here.id, tab:here.tab || (here.id ? "resumo" : ""), view:value, q, order}, role);}} items={deskViews.map(x => ({value:x.id, label:x.label}))} /></span>
        <span className={css.pillsScroll}><Pills size="sm" label="Ordem da lista" value={order} onChange={setOrder} items={[{value:"gravidade", label:"Mais grave"}, {value:"az", label:"A a Z"}]} /></span>
        {read.data?.pending > 0 && <p className={css.muted} role="status">Contando {plural(read.data.pending, "cliente", "clientes")}…</p>}
      </div>
      <div className={css.listRows}>
        {read.error && !read.data ? <Failed error={read.error} retry={read.retry} /> : !read.data ? <Loading label="Carregando as contas…" /> :
          items.length === 0 ? <EmptyState size="compact" icon={filtered ? SearchX : Building2} title={filtered ? "Nenhuma conta encontrada" : "As contas aparecerão aqui"}
            description={filtered ? "Tente outra busca ou outra vista." : "Quando uma empresa for aberta, ela entra nesta lista."}
            action={filtered ? <Button size="sm" variant="secondary" onClick={() => {setTyped("");window.location.hash = "contas/cadastro?vista=todas";}}>Mostrar todas</Button> : undefined} /> :
          <nav aria-label="Contas">{items.map(({account, worst, tier}) => {
            const request = requests.get(account.id);
            return <a key={account.id} className={css.listRow} data-row="" href={"#" + cadastroHash({id:account.id, tab:here.tab, view, q, order}, role)} aria-current={account.id === here.id ? "page" : undefined}>
              <Avatar name={account.name} decorative />
              <span className={css.listText}><strong>{account.name}</strong>
                <small data-tone={request ? "amber" : worst ? issueTone(worst) : undefined}>{request ? "Pediu liberação de " + plural(request.access, "acesso", "acessos") : worst ? worst.title : tierWords[tier]}</small></span></a>;
          })}</nav>}
        {rows.length < total && <div className={css.listFoot}><TextAction onClick={next}>Ver mais</TextAction></div>}
      </div>
    </section>
    <section className={css.read} aria-label="Conta">
      {here.id ? <AccountRead key={here.id} id={here.id} tab={here.tab} session={session} list={listState} /> :
        <div className={css.readEmpty}><EmptyState icon={Building2} title="Escolha uma conta" description="Veja o estado, as pessoas, os WhatsApps e o uso da empresa, e entre na conta quando precisar." /></div>}
    </section>
    {creating && <NewCompany close={() => setCreating(false)} />}
  </div>;
}

/** The accounts: the desk (my wallet, the operation, all) in two columns, and the pages Resultados and Carteiras. */
export function Accounts({session, route, onSession}) {
  const here = routeOf(route);
  if (here.id === "painel") return <Painel session={session} here={here} />;
  if (here.id === "cadastro") return <Cadastro session={session} here={{...here, id:""}} />;
  // An account with a page of its file (`contas/<id>/resumo`, `/pessoas`, …) opens the records; the account alone opens the desk.
  if (uuid.test(here.id) && here.tab) return <Cadastro session={session} here={here} />;
  return <Mesa session={session} here={here} onSession={onSession} />;
}
