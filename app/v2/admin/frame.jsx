"use client";
import {Banknote, Building2, Check, ChevronsUpDown, Columns3, FilePen, FileText, LayoutDashboard, Link2, ListChecks, LogOut, Moon, Package, BookOpen, Settings2, ShieldCheck, Sparkles, Sun, TriangleAlert, Users, UsersRound, UserRoundCheck, ChartColumn} from "lucide-react";
import {Avatar} from "@content-ventures/design-system/v3";
import {Menu} from "../../../src/ui/os/menu";
import {BarActions, BarTitle, OsShell, SheetPage} from "../../../src/ui/os/shell/os-shell";
import {AccountButton, AreaMenu, FairSwitch} from "../../../src/ui/os/shell/column";
import {IconAction} from "../../../src/ui/os/icon-action";
import {useStaffRead} from "../../../lib/staff-client";
import {clock, reserveWarning, roles, routeOf} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {ExampleDot, TextAction} from "./parts";

const area = (id, label, icon) => ({id, label, icon, href:"#" + id});
const titles = {geral:"Visão geral", erros:"Erros e alertas", contas:"Contas de clientes", usuarios:"Usuários", zoe:"Zoe", ajustes:"Ajustes", propostas:"Propostas", playbook:"Playbook"};

/**
 * The menu of the V1's Central, in its groups: the overview and the alerts first, then Gestão, Inteligência and Comercial.
 * `soon`: the screen is not in the V2 yet; the menu lists it only on the preview (where the V1's whole menu is shown), never in the product.
 */
export const menu = [
  {id:"inicio", items:[{id:"geral", label:"Visão geral", icon:LayoutDashboard, href:"#geral"}, {id:"erros", label:"Erros e alertas", icon:TriangleAlert, href:"#erros"}]},
  {id:"gestao", label:"Gestão", items:[{id:"contas", label:"Contas de clientes", icon:Building2, href:"#contas"}, {id:"usuarios", label:"Usuários", icon:Users, href:"#usuarios"}, {id:"financeiro", label:"Financeiro", icon:Banknote, href:"#financeiro", soon:true}]},
  {id:"inteligencia", label:"Inteligência", items:[{id:"relatorios", label:"Relatórios", icon:FileText, href:"#relatorios", soon:true}, {id:"zoe", label:"Zoe", icon:Sparkles, href:"#zoe"}, {id:"processamentos", label:"Processamentos", icon:ChartColumn, href:"#zoe/processamentos"}]},
  {id:"comercial", label:"Comercial", items:[{id:"pipeline", label:"Pipeline", icon:Columns3, href:"#pipeline", soon:true}, {id:"playbook", label:"Playbook", icon:BookOpen, href:"#playbook"}, {id:"propostas", label:"Propostas", icon:FilePen, href:"#propostas"},
    {id:"tarefas", label:"Tarefas", icon:ListChecks, href:"#tarefas", soon:true}, {id:"equipe", label:"Equipe", icon:UsersRound, href:"#equipe", soon:true}, {id:"produtos", label:"Produtos", icon:Package, href:"#produtos", soon:true}, {id:"exemplos", label:"Clientes de exemplo", icon:UserRoundCheck, href:"#exemplos", soon:true}]},
];
/** The screens of the V1 that the V2 does not have yet, by the first part of their address. */
export const soonTitles = Object.fromEntries(menu.flatMap(group => group.items).filter(item => item.soon).map(item => [item.id, item.label]));
/** The group and the name of what is open, as the V1's breadcrumb. */
export function crumbOf(page, here) {
  const id = page === "zoe" && here.id === "processamentos" ? "processamentos" : page;
  for (const group of menu) {
    const item = group.items.find(x => x.id === id);
    if (item) return [group.label ?? "Central ADM", item.label];
  }
  return ["Central ADM", titles[page] ?? "Ajustes"];
}

/** What the team must not miss, in a strip at the top of the page: a support session left open, and the few reserve codes. */
function Strips({session, onEnd, ending, examples}) {
  const spare = reserveWarning(session), support = session.support;
  if (!spare && !support && !examples) return null;
  return <>
    {examples && <div className={css.strip} role="note">Prévia com dados de exemplo. Onde há um ponto <ExampleDot /> o dado é de exemplo e ainda não vem da API.</div>}
    {support && <div className={css.strip} role="status">
      <span>Suporte aberto {support.mode === "inspect" ? "só olhando" : "operando"}, até as {clock(support.expiresAt)}.</span>
      <a href={"#contas/" + support.workspaceId}>Ver a conta</a>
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
 * The customer's own frame for the team's pages, with one menu, not two: open, the column carries the brand, the place the person is in, the V1's menu in its
 * groups and the person; put away, it becomes the rail of icons, with the same areas. Open on a wide window, put away on a narrower one.
 */
export function StaffFrame({session, route, dark, changeTheme, signOut, onEndSupport, ending, children}) {
  const here = routeOf(route), page = titles[here.area] ? here.area : soonTitles[here.area] ? here.area : "geral";
  const preview = useStaffRead("preview/desk"), examples = Boolean(preview.data?.examples), companies = useStaffRead("companies");
  const search = () => {window.location.hash = "contas?buscar=1";};
  // The product lists only what has a screen; the preview lists the V1's whole menu, the missing ones with a quiet dot.
  const groups = menu.map(group => ({...group, items:group.items.filter(item => examples || !item.soon).map(item => ({id:item.id, label:item.label, icon:item.icon, href:item.href, example:item.soon}))})).filter(group => group.items.length);
  const icons = groups.flatMap(group => group.items).map(item => ({id:item.id, label:item.label, icon:item.icon, href:item.href, soon:item.example}));
  const phoneAreas = [area("geral", "Visão geral", LayoutDashboard), area("contas", "Contas", Building2), area("usuarios", "Usuários", Users), area("zoe", "Zoe", Sparkles), area("ajustes", "Ajustes", Settings2)];
  const lower = [area("ajustes", "Ajustes", Settings2)];
  const current = page === "zoe" && here.id === "processamentos" ? "processamentos" : page;
  const [group, label] = crumbOf(page, here);
  const docked = page === "contas";
  const strips = (session.support ? 1 : 0) + (reserveWarning(session) ? 1 : 0) + (examples ? 1 : 0), clients = (companies.data?.items ?? []).slice(0, 8);
  const spaces = [
    {label:"Espaços", items:[{label:"Central ADM · equipe interna", icon:Check, disabled:true}]},
    {label:"Entrar na conta de um cliente", items:[...clients.map(company => ({label:company.name, onSelect:() => {window.location.hash = "contas/" + company.id;}})), {label:"Ver todas as contas", onSelect:() => {window.location.hash = "contas";}}]},
  ];
  const top = <div className={css.menuHead}>
    <a className={css.brand} href="#geral"><span className={css.brandMark}><svg viewBox="0 0 64 64" aria-hidden="true"><use href="/assets/sales-mark.svg#mark" /></svg></span><span>Sales Analyzer</span></a>
    <FairSwitch side="bottom" name="Central ADM" detail="Sales Analyzer · Equipe interna" sections={spaces} />
  </div>;
  return <OsShell product="Sales Analyzer" mark={<svg viewBox="0 0 64 64" aria-hidden="true"><use href="/assets/sales-mark.svg#mark" /></svg>} home="#geral"
    areas={icons} lower={lower} phoneAreas={phoneAreas} active={current === "ajustes" ? "ajustes" : current} location={route} foldRail wide
    column={page === "ajustes" ? undefined : <AreaMenu title="Central ADM" groups={groups} active={current} head={top} />} columnLabel="Menu da Central ADM"
    columnFoot={page === "ajustes" ? undefined : <>
      {examples && <button type="button" className={css.footLink} disabled title="Exemplo da prévia: o link de vendas e o de cadastro ainda não têm API"><Link2 size={14} aria-hidden="true" />Meus links<ExampleDot /></button>}
      <AccountRow session={session} dark={dark} changeTheme={changeTheme} signOut={signOut} />
    </>}
    onSearch={search} onBack={() => window.history.back()} onForward={() => window.history.forward()}
    account={<AccountButton name={session.staff.name} sections={[
      {label:session.staff.name, items:[{label:roles[session.staff.role], icon:ShieldCheck, disabled:true}, {label:"Sair", icon:LogOut, onSelect:signOut}]},
      {label:"Aparência", items:[{label:dark ? "Usar tema claro" : "Usar tema escuro", icon:dark ? Sun : Moon, onSelect:changeTheme}]},
    ]} />}>
    {page !== "ajustes" && <BarTitle><span className="sales-location" aria-label="Caminho"><span className={css.crumb}>{group}</span><span className={css.crumbSep} aria-hidden="true">›</span>{label}</span></BarTitle>}
    <BarActions>
      <IconAction className="sales-theme-switch" type="button" role="switch" aria-label="Tema escuro" aria-checked={dark} title={dark ? "Usar tema claro" : "Usar tema escuro"} onClick={changeTheme}><Sun size={13} /><Moon size={13} /></IconAction>
    </BarActions>
    <SheetPage key={docked || page === "ajustes" ? page : route.split("?")[0]} docked={docked}>
      <div style={{display:"contents", "--staff-strips":strips * 52 + "px"}}>
        <Strips session={session} onEnd={onEndSupport} ending={ending} examples={examples} />
        {children}
      </div>
    </SheetPage>
  </OsShell>;
}
