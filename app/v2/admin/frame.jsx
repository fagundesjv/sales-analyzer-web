"use client";
import {useEffect, useState} from "react";
import {Building2, Check, ChevronsUpDown, LogOut, Moon, Search, ShieldCheck, Sun} from "lucide-react";
import {Avatar} from "@content-ventures/design-system/v3";
import {Menu} from "../../../src/ui/os/menu";
import {BarTitle, OsShell, SheetPage} from "../../../src/ui/os/shell/os-shell";
import {AccountButton} from "../../../src/ui/os/shell/column";
import {useStaffRead} from "../../../lib/staff-client";
import {clock, reserveWarning, roles, routeOf} from "../../../lib/staff-rules.mjs";
import {crumbsOf, movedTo, placeOf} from "../../../lib/central-menu.mjs";
import {clientAccountSearch} from "../../../lib/client-account-search.mjs";
import css from "./staff.module.css";
import menu from "./central.module.css";
import {ExampleDot, TextAction} from "./parts";
import {AccountAccess} from "./account-access";
import {ClientAccountSearch} from "./account-search";
import {AreaStrip, CentralMenu, hasStrip, railAreas, settingsArea} from "./central-menu";
import {useWaiting} from "./hoje-data";
import {StaffSession} from "./staff-session";
import {useWalletOf, Wallet} from "./scope";
import {ViewAs, ViewAsStrip, viewAsItems} from "./view-as";

const mark = <svg viewBox="0 0 64 64" aria-hidden="true"><use href="/assets/sales-mark.svg#mark" /></svg>;

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
/** The screens of the V1 that the V2 does not have yet, by the first part of their address. */
export const soonTitles = {relatorios:"Relatórios"};

/** What the team must not miss, in a strip at the top of the page: a support session left open, and the few reserve codes. */
function Strips({session, onEnd, ending, examples}) {
  const spare = reserveWarning(session), support = session.support;
  if (!spare && !support && !examples) return null;
  return <>
    {examples && <div className={css.strip} role="note">Prévia com dados de exemplo. Onde há um ponto <ExampleDot /> o dado é de exemplo e ainda não vem da API.</div>}
    {support && <div className={css.strip} role="status">
      <span>Suporte aberto {support.mode === "inspect" ? "só olhando" : "operando"}, até as {clock(support.expiresAt)}.</span>
      <a href={"#contas/" + support.workspaceId}>Ver o cliente</a>
      <TextAction disabled={ending.pending} onClick={onEnd}>Encerrar suporte</TextAction>
      {ending.error && <span className={css.error} role="alert">{ending.error}</span>}</div>}
    {spare && <div className={css.strip} data-tone="warn" role="status">{spare}</div>}
  </>;
}

/** The person at the foot of the menu, as the V1's: who is in, the role, and the way out. */
function AccountRow({session, dark, changeTheme, signOut}) {
  const name = session.staff.name;
  return <Menu label={"Conta de " + name} side="top" width={240} sections={[
    {label:name, items:[{label:roles[session.staff.role], icon:ShieldCheck, disabled:true}, {label:"Sair", icon:LogOut, onSelect:signOut}]},
    {label:"Aparência", items:[{label:dark ? "Usar tema claro" : "Usar tema escuro", icon:dark ? Sun : Moon, onSelect:changeTheme}]},
  ]} trigger={trigger => <button type="button" className={css.accountRow} aria-label={"Conta de " + name} {...trigger}>
    <Avatar name={name} size="sm" decorative /><span className={css.accountText}><b>{name}</b><small>{roles[session.staff.role]}</small></span><ChevronsUpDown size={14} aria-hidden="true" /></button>} />;
}

/**
 * The customer's own frame for the team's pages, with one menu where every page is in sight: open, the column carries the place the person is in, the pages by subject and the person;
 * put away, it becomes the rail of icons, one for each subject, and the pages of the open subject go to a strip over the page.
 */
export function StaffFrame({session, seen, route, dark, changeTheme, signOut, onEndSupport, ending, children}) {
  const [accessCompany, setAccessCompany] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const open = () => setSearchOpen(true);
    const shortcut = event => {
      if (event.defaultPrevented || event.isComposing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();if (!document.querySelector("dialog[open]")) open();
    };
    window.addEventListener(clientAccountSearch, open);window.addEventListener("keydown", shortcut);
    return () => {window.removeEventListener(clientAccountSearch, open);window.removeEventListener("keydown", shortcut);};
  }, []);
  // The addresses of the old menu lead to where each thing lives now, with what they carried. The old page never mounts: it would write its own address back.
  const moved = movedTo(route);
  useEffect(() => {if (moved) window.location.replace("#" + moved);}, [moved]);
  const here = routeOf(route), place = placeOf(route), role = session.staff.role, settings = place.area === "ajustes";
  const preview = useStaffRead("preview/desk"), examples = Boolean(preview.data?.examples), wallet = useWalletOf(session), companies = useStaffRead(wallet.ids ? null : "companies");
  const waiting = useWaiting(session), search = () => setSearchOpen(true), crumbs = crumbsOf(route, role);
  const rail = railAreas(role, waiting), phoneAreas = [...rail, settingsArea].slice(0, 5);
  const docked = here.area === "contas" && uuid.test(here.id);
  const strips = (session.support ? 1 : 0) + (reserveWarning(session) ? 1 : 0) + (examples ? 1 : 0) + (seen?.value ? 1 : 0), clients = (wallet.items ?? companies.data?.items ?? []).slice(0, 8);
  const spaces = [
    {label:"Você está em", items:[{label:"Central ADM", icon:Check, disabled:true}]},
    {label:"Abrir a ficha de um cliente", items:[{label:"Buscar dono ou vendedor", icon:Search, onSelect:search}, ...clients.map(company => ({label:company.name, icon:Building2, onSelect:() => setAccessCompany(company.id)})), {label:"Ver todos os clientes", onSelect:() => {window.location.hash = "contas";}}]},
  ];
  const head = <div className={menu.head}><Menu label="Trocar de espaço" side="bottom" width={268} sections={spaces} trigger={trigger => <button type="button" className={menu.space} {...trigger}>
    <span className={menu.mark}>{mark}</span><span className={menu.spaceText}><b>Central ADM</b><small>Sales Analyzer</small></span><ChevronsUpDown size={15} aria-hidden="true" /></button>} /></div>;
  const sections = [
    {label:session.staff.name, items:[{label:roles[role], icon:ShieldCheck, disabled:true}, {label:"Sair", icon:LogOut, onSelect:signOut}]}, ...(seen ? [viewAsItems(seen.value, seen.change)] : []),
    {label:"Aparência", items:[{label:dark ? "Usar tema claro" : "Usar tema escuro", icon:dark ? Sun : Moon, onSelect:changeTheme}]},
  ];
  return <StaffSession.Provider value={session}><Wallet.Provider value={wallet}><OsShell product="Sales Analyzer" mark={mark} home="#geral" areas={rail} lower={[settingsArea]} phoneAreas={phoneAreas} active={place.area} location={route} foldRail
    column={settings ? undefined : <CentralMenu role={role} route={route} waiting={waiting} head={head} />} columnLabel="Menu da Central ADM"
    columnFoot={settings ? undefined : <>{seen && <ViewAs seen={seen.value} change={seen.change} />}<AccountRow session={session} dark={dark} changeTheme={changeTheme} signOut={signOut} /></>}
    onSearch={search} searchLabel="Buscar cliente, pessoa ou tela" onBack={() => window.history.back()} onForward={() => window.history.forward()}
    account={<AccountButton name={session.staff.name} sections={sections} />}>
    {!settings && <BarTitle><span className="sales-location" aria-label="Caminho">{crumbs.length > 1 && <><span className={css.crumb}>{crumbs[0]}</span><span className={css.crumbSep} aria-hidden="true">›</span></>}{crumbs.at(-1)}</span></BarTitle>}
    <SheetPage key={docked || settings ? here.area : route.split("?")[0]} docked={docked}>
      <div className={menu.body} data-strip={!docked && hasStrip(role, route) ? "" : undefined}>
        {!settings && !docked && <AreaStrip role={role} route={route} />}
        <div style={{display:"contents", "--staff-strips":strips * 52 + "px"}}>
          {seen?.value && <ViewAsStrip seen={seen.value} change={seen.change} />}
          <Strips session={session} onEnd={onEndSupport} ending={ending} examples={examples} />
          {moved ? null : children}
          {accessCompany && <AccountAccess companyId={accessCompany} role={role} close={() => setAccessCompany(null)} />}
          {searchOpen && <ClientAccountSearch role={role} close={() => setSearchOpen(false)} />}
        </div>
      </div>
    </SheetPage>
  </OsShell></Wallet.Provider></StaffSession.Provider>;
}
