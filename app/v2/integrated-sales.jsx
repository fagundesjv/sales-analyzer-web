"use client";
import {useEffect, useState} from "react";
import dynamic from "next/dynamic";
import {Alert, Button, ButtonLink, Field, Input, PasswordField, Section, Select, ThemeV3} from "@content-ventures/design-system/v3";
import {Building2, ChartColumn, MailOpen, Sparkles, Users} from "lucide-react";
import {zoeChatOpen} from "../../lib/v2-capabilities";
import {SalesFrame} from "../sales-frame";
import {settingsSections} from "../settings-home";
import {DetailPage, DetailRows, DetailText} from "../../src/ui/os/detail";
import {EmptyState, FirstAccess} from "../../src/ui/os/empty-state";
import {useV2Action, useV2Page, useV2Read} from "../../lib/v2-client";
import {OverviewDashboard} from "./overview-dashboard";
import {ZoeVisao} from "./zoe-visao";
import zoeTokens from "./zoe-tokens.module.css";
import zoeSkin from "./zoe-skin.module.css";
import {CutPointCard, hasCutPoint} from "./cut-point";
import {PerformanceView} from "./performance-view";
import {MemberSheet} from "./member-sheet";
import {LineSheet} from "./line-sheet";
import skin from "../../src/ui/os/os-theme.module.css";
import gate from "../portal.module.css";
import forms from "./settings-forms.module.css";
import {CursorNav, LoadingSurface, ReadState} from "./read-state";
import {ReadOnlyTeamDirectory} from "../team-directory";
import {ConnectedDashboard, ConnectedRadar} from "./work-queue";
import {ConnectedConnectors} from "./connectors";
import {ConnectedChannels} from "./channels";
import {ConnectedInbox} from "./inbox";
import {ConnectedZoe, ZoeHistory} from "./zoe";
import {BudgetUsage,MonthlySales} from "./budget-usage";
import {AcceptInvitation, InviteSeller} from "./invitations";
import {CustomerHelp} from "./customer-help";
import {PersonalProfile} from "./personal-profile";
import {CompanyProfile} from "./company-profile";
import {ZoeConfig} from "./zoe-config";
import {ConnectedCatalog} from "./catalog";
import {ConnectedPipeline} from "./pipeline";
import {ConnectedAlerts} from "./alerts";
import {ConnectedCredits} from "./credits";
import {PasswordRecovery} from "./password-recovery";
import {isSignupPath} from "../../lib/onboarding-experience";
import {isStaffPath, staffAddress, supportTab} from "../../lib/support-mode";
import {SupportBar, SupportEnded, leaveSupport} from "./support-bar";
import {SupportHistory} from "./support-history";
import {AccessPage} from "./onboarding/access-page";
import {ConnectedLines} from "./lines";
import {takeEntry} from "../../lib/onboarding";
import {askSignupStatus} from "../../lib/onboarding-signup";
import {sellerConnects} from "../../lib/onboarding-whatsapp";
import {useLines} from "../../lib/v2-lines";
import {SignUp} from "./onboarding/sign-up";
import {Setup} from "./onboarding/setup";
import {SetupPending, useOnboarding} from "./onboarding/pending";
import {ResultTour} from "./onboarding/tour";
import {AccountNotice, AccountStop, BlockedPage, BlockedShell, ContractAccess, accountStops, useAccount} from "./onboarding/account";
import {TeamAccess} from "./onboarding/team-access";
import {TermsGate} from "./onboarding/terms-gate";
import {useUsagePulse} from "../../lib/usage-pulse";
import access from "./onboarding/access.module.css";
import {CentralAi} from "./central-ai";
import {CommercialSettings} from "./commercial-settings";
import {ReadingSettings} from "./reading-settings-panel";
import {MemoryContext} from "./memory-context";
import {IntegratedTheme, useIntegratedTheme} from "./integrated-theme";
import {LineAlert} from "./line-alert";
import {ReadingBanner} from "./reading-banner";
import {CommercialInbox} from "./commercial-inbox";
import {CommercialReport} from "./commercial-report";
import {CommercialSales} from "./commercial-sales";

// The team's pages are another app: they are only fetched where the team's address is opened.
const StaffApp = dynamic(() => import("./admin/staff-app").then(m => m.StaffApp), {ssr:false});
const titles = Object.fromEntries(settingsSections.map(x => [x.id, x.title]));
Object.assign(titles, {ajuda:"Ajuda e tour",perfil:"Meu perfil",performance:"Performance", dashboard:"Resultados", radar:"Radar", oportunidades:"Negociações",
  visao:"Visão geral", entrada:"Conversas", conversa:"Conversa", chat:"Chat da Zoe", zoe:"Chat da Zoe",
  resultados:"Ganhos", diagnosticos:"Configuração da Zoe", crm:"Pipeline comercial", alertas:"Alertas","raio-x":"Raio-X comercial",tv:"TV da operação"});
const jump = where => { window.location.hash = where; };
const resultsPages = new Set(["dashboard","resultados","oportunidades","performance"]);
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const sessionEvent = "sa2-session-changed";
let tabId;
function announceSessionChange() {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(sessionEvent);
    tabId ??= crypto.randomUUID();
    channel.postMessage(tabId);
    channel.close();
  }
}
function Login({onLogin}) {
  const action = useV2Action();
  const [password,setPassword] = useState("");
  // Who was sent here by the sign-up does not type the same e-mail again.
  const [known] = useState(takeEntry);
  return <AccessPage footer={<span>Ainda não tem conta? <a href="/criar-conta">Criar conta</a></span>}>
    <form className={access.form} onSubmit={e => {
      e.preventDefault();
      action.run("auth/session", "POST", {email:new FormData(e.currentTarget).get("email").trim(), password}, onLogin);
    }}>
      <div className={access.head}><h1>Entrar no Sales Analyzer</h1><p>Use seu e-mail e senha para continuar.</p></div>
      <div className={access.fields}>
        <Field id="login-email" label="E-mail">{() => <Input id="login-email" name="email" type="email" inputMode="email" required
          maxLength={254} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="voce@empresa.com" defaultValue={known} />}</Field>
        <Field id="login-senha" label="Senha" meta={<a href="#recuperar">Esqueci minha senha</a>}>{() => <PasswordField id="login-senha"
          name="password" placeholder="Digite sua senha" required maxLength={256} value={password} onValueChange={setPassword} />}</Field>
      </div>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <div className={access.actions}>
        <Button type="submit" variant="primary" size="lg" loading={action.pending}>Entrar</Button>
        <ButtonLink href="#convite" variant="secondary" size="lg" icon={MailOpen}>Tenho um convite</ButtonLink>
      </div>
    </form>
  </AccessPage>;
}

function Company({session, context, onSwitch}) {
  const action = useV2Action(context);
  return <DetailPage title="Empresa" icon={Building2}>
    {session.capabilities?.settings?.companyProfileRead===true && <CompanyProfile session={session} context={context}/>}
    <Section variant="panel" title="Conta e acesso"><div className={forms.account}>
      <DetailRows items={[{label:"Empresa", value:session.workspace.name},
        {label:"Conta", value:session.user.email},
        {label:"Acesso", value:session.workspace.role === "manager" ? "Gestor" : "Vendedor"}]} />
      {session.workspaces.length > 1 && <label>Alternar empresa<Select label="Alternar empresa"
        value={session.workspace.id} disabled={action.pending} searchable={session.workspaces.length > 8}
        options={session.workspaces.map(w => ({value:w.id,label:w.name}))} onChange={workspaceId => {
          if (workspaceId !== session.workspace.id) action.run("session/workspace", "PUT", {workspaceId}, onSwitch);
        }} /></label>}
      {action.error && <p role="alert">{action.error}</p>}
      <ButtonLink href="#convite" variant="secondary" size="sm">Aceitar convite de outra empresa</ButtonLink>
    </div></Section>
    {session.workspace.role === "manager" && <SupportHistory context={context} />}
    {session.capabilities?.commercialEngine === true && session.capabilities?.readingSettings === true && (!session.support || session.support.manage === true) && <ReadingSettings session={session} context={context} />}
    {session.capabilities?.commercialEngine === true && (!session.support || session.support.manage === true) && <CommercialSettings session={session} context={context} />}
    {session.capabilities?.memory === true && (!session.support || session.support.manage === true) && <MemoryContext session={session} context={context} />}
  </DetailPage>;
}

function ConnectedTeam({session,context}) {
  const manager = session.workspace.role === "manager";
  const access = useV2Read(manager && session.capabilities?.teamAccess === true ? "access" : null,context,0,"access");
  const page = useV2Page(manager ? "team" : null,context);
  const seats = access.data || access.previousData;
  if (manager && session.capabilities?.teamAccess === true && access.loading && !seats) return <ReadState read={access} />;
  // An API without accesses keeps the directory as it was.
  if (manager && Array.isArray(seats?.people)) return <TeamAccess data={seats} session={session} context={context} refresh={access.retry} />;
  if (manager && !page.confirmed) return <ReadState read={page} />;
  if (manager && !page.previous && page.data?.items.length === 0)
    return <FirstAccess icon={Users} preview="team" title="Sua equipe começa aqui"
      description="Convide o primeiro vendedor para acompanhar as conversas da empresa."
      action={<InviteSeller workspace={session.workspace} context={context} />} />;
  return <DetailPage title="Equipe" icon={Users}
    actions={manager && page.data?.items.length > 0 && <InviteSeller compact workspace={session.workspace} context={context} />}>
    {manager ? <>
      <ReadState retain read={page}>{({items}) => items.length ? <ReadOnlyTeamDirectory members={items} /> :
        <EmptyState icon={Users} title="Esta página está vazia" description="Volte para conferir os integrantes anteriores."
          action={<Button size="sm" variant="secondary" onClick={page.previous}>Página anterior</Button>} />}</ReadState>
      <CursorNav page={page} label="Páginas da equipe" />
    </> : <EmptyState icon={Users} size="page" preview="team" title="Equipe disponível para gestores"
      description="O gestor da empresa administra convites e integrantes. Você pode consultar seus dados na página Empresa."
      action={<ButtonLink href="#empresa" variant="primary">Abrir empresa</ButtonLink>} />}
  </DetailPage>;
}
/** Where the account has a state, it answers before any page asks for something it would be refused. */
function Workspace(props) {
  const {session, onSession, route} = props;
  const context = session.user.id + "/" + session.workspace.id, page = route.split("/")[0];
  const logout = useV2Action(context);
  const account = useAccount(session.capabilities?.account === true,context);
  // The signal of use, only where the session turns it on (never in a support session): the server counts the time. Not while the terms wait, nor where the account is stopped: those screens ask for nothing but the account.
  useUsagePulse(session.capabilities?.usage === true && !session.support && !session.terms?.pending && !account.loading && !accountStops(account.data,page),context);
  // In a support session "Sair" is "Sair do suporte": it never ends anyone's login.
  const signOut = session.support ? leaveSupport : () => logout.run("auth/session", "DELETE", undefined, () => {
    announceSessionChange(); onSession(null); window.location.replace("#visao");
  });
  // A company opened by the team: before the panel, the terms. Nothing else is asked of the API meanwhile.
  if (session.terms?.pending) return <><title>Termos · Sales Analyzer</title><TermsGate session={session} context={context} onSession={onSession} signOut={signOut} leaving={logout.pending} /></>;
  if (account.loading) return <div className={gate.gate} data-sales-mode="integrated"><LoadingSurface full /></div>;
  // The block is a pop-up in front of the page the person was on. Behind it, the real shell and only the drawing of a page.
  if (accountStops(account.data,page)) return <><title>Sales Analyzer</title>
    <BlockedShell><SalesFrame route={route} area={page === "conversa" ? "entrada" : page === "oportunidades" ? "radar" : page === "zoe" ? "chat" : page} title={titles[page] || "Área da empresa"}
      live={{session, logout:signOut}} threads={{}} dark={props.dark} changeTheme={props.changeTheme} ask={() => {}}><BlockedPage /></SalesFrame></BlockedShell>
    <AccountStop account={account.data} session={session} context={context} signOut={signOut} leaving={logout.pending} retry={account.retry} /></>;
  if (page === "acesso" && session.workspace.role === "manager") return <><title>Acessos · Sales Analyzer</title><LineAlert key={context} context={context} page={page} session={session} /><ContractAccess session={session} context={context} account={account.data} signOut={signOut} initial={Number.parseInt(route.split("/")[1],10) || null}
    leaving={logout.pending} back={() => window.history.length > 1 ? window.history.back() : jump("dashboard")} /></>;
  if (page === "configurar" && (session.capabilities?.onboarding === true || sellerConnects(session))) return <><LineAlert key={context} context={context} page={page} session={session} /><Setup session={session} route={route} /></>;
  return <Pages {...props} context={context} account={account} logout={logout} signOut={signOut} />;
}
function Pages({session, onSession, route, dark, changeTheme, context, account, logout, signOut}) {
  const routePath = route.split("?")[0];
  const [page, detail, threadId, section, evidence] = routePath.split("/");
  const [revision, setRevision] = useState(0);
  const title = titles[page] || "Área da empresa";
  const isInbox = page === "entrada" || page === "conversa";
  const isRadar = page === "radar" || page === "oportunidades";
  const chatSoon = (page === "chat" || page === "zoe") && !zoeChatOpen;
  const isChat = (page === "chat" || page === "zoe") && zoeChatOpen;
  const chatHistory = useV2Page(isChat ? (session.capabilities?.zoeChat===true?"zoe/chat/history":"zoe/history") : null,context);
  const area = isInbox ? "entrada" : isRadar ? "radar" : page === "zoe" ? "chat" : page;
  const radar = useV2Page(page === "dashboard" ? "radar" : null, context, revision);
  const connections = useV2Page(["diagnosticos","conexao"].includes(page) || (page === "whatsapps" && session.capabilities?.lines !== true) ? "connections" : null, context);
  const detailId = isInbox ? (page === "conversa" ? detail : threadId) : undefined;
  const home = page === "dashboard" || page === "visao";
  const own = useLines(context,home && sellerConnects(session)), mine = sellerConnects(session) ? own : null;
  const onboarding = useOnboarding(home && session.capabilities?.onboarding === true,context);
  const isManager = session.workspace.role === "manager";
  const refresh = () => setRevision(x => x + 1);
  let content;
  if (session.capabilities?.commercialViews === true && ["dashboard","resultados","raio-x","tv"].includes(page))
    content = page === "resultados" ? <CommercialSales route={route} context={context} session={session} /> : <CommercialReport route={route} context={context} session={session} tv={page === "tv"} dashboard={page === "dashboard"} />;
  else if (page === "dashboard" || page === "resultados")
    content = page === "resultados" ? <ConnectedDashboard radar={radar} context={context} session={session} gains /> :
      <><AccountNotice account={account.data} manager={isManager} /><SetupPending onboarding={onboarding} account={account.data} session={session} lines={mine}><OverviewWithLines context={context} radar={radar} session={session} /></SetupPending></>;
  else if (isRadar) content = <ConnectedRadar key={page} context={context} session={session} title={title} />;
  else if (chatSoon) content = <EmptyState icon={Sparkles} size="page" title="Chat da Zoe em breve"
    description="Logo você vai poder perguntar à Zoe sobre suas conversas e resultados." action={<ButtonLink href="#visao" variant="secondary">Ver a Visão geral</ButtonLink>} />;
  else if (isChat) content = <ConnectedZoe route={route} session={session} context={context} history={chatHistory} />;
  else if (isInbox) {const Inbox=session.capabilities?.commercialViews===true?CommercialInbox:ConnectedInbox;content = <Inbox route={route} revision={revision} id={detailId}
    validId={uuid.test(detailId || "")} context={context} session={session} refresh={refresh}
    initialOpportunityId={page==="conversa"&&threadId==="pedido"&&uuid.test(section||"")?section:undefined}
    evidence={section === "evidencia" ? evidence : undefined} />;}
  else if (page === "visao") content = <><AccountNotice account={account.data} manager={isManager} /><SetupPending onboarding={onboarding} account={account.data} session={session} lines={mine}><ZoeVisao context={context} /></SetupPending></>;
  else if (page === "conexao") content = <ConnectedConnectors connections={connections} manager={session.workspace.role === "manager"} session={session} context={context} />;
  else if (page === "whatsapps" && uuid.test(detail || "")) content = <LineSheet id={detail} context={context} session={session} />;
  else if (page === "whatsapps" && session.capabilities?.lines === true) content = <ConnectedLines key={page} session={session} context={context} />;
  else if (page === "whatsapps") content = <ConnectedChannels key={page}
    session={session} context={context} connections={connections} />;
  else if (page === "ajuda" && !session.support) content = <CustomerHelp context={context} manager={isManager}/>;
  else if (page === "perfil" && session.capabilities?.personalProfile && !session.support) content = <PersonalProfile context={context}
    onSaved={({name,email})=>{announceSessionChange();onSession({...session,user:{...session.user,name,email}});}}
    onRecover={()=>logout.run("auth/session","DELETE",undefined,()=>{announceSessionChange();jump("recuperar");onSession(null);})}/>;
  else if (page === "empresa" || page === "ajustes") content = <Company session={session} context={context}
    onSwitch={value => {announceSessionChange(); jump("empresa"); onSession(value);}} />;
  else if ((page === "config-zoe" || page === "diagnosticos") && session.capabilities?.readingSettings === true) content = <ZoeConfig session={session} context={context} />;
  else if (page === "uso" && (isManager || detail==="empresa" || !session.capabilities?.settings?.sellerUsage)) content = <BudgetUsage session={session} context={context} />;
  else if (page === "performance" || page === "uso") content = <DetailPage icon={ChartColumn} title={isManager?"Performance":"Minha performance"}
    actions={isManager&&<ButtonLink variant="secondary" href="#uso">Uso de análises</ButtonLink>}>
    <PerformanceView context={context} />
    {session.capabilities?.settings?.sellerUsage && <MonthlySales session={session} context={context}/>}
  </DetailPage>;
  else if (page === "equipe") content = isManager && uuid.test(detail || "") ? <MemberSheet id={detail} context={context} /> : <ConnectedTeam session={session} context={context} />;
  else if (page === "crm") content = <ConnectedPipeline session={session} context={context} />;
  else if (page === "alertas") content = <ConnectedAlerts session={session} context={context} />;
  else if (page === "catalogo") content = <ConnectedCatalog session={session} context={context} />;
  else if (page === "plano") content = <ConnectedCredits session={session} context={context} />;
  else content = <DetailPage title={title}><DetailText>Esta área ainda não está disponível.</DetailText>
    <ButtonLink href="#entrada">Abrir conversas</ButtonLink></DetailPage>;
  // Resultados com o visual da Visão geral (o dono, 21/12); as visões comerciais de parceiro ficam como estão.
  if (resultsPages.has(page) && session.capabilities?.commercialViews !== true)
    content = <div className={zoeTokens.zoe + " " + zoeSkin.skin}>{content}</div>;
  return <SalesFrame route={routePath} area={area} title={title} live={{session, logout:signOut}} threads={{}}
    chatHistory={isChat && <ZoeHistory history={chatHistory} route={route} />}
    dark={dark} changeTheme={changeTheme} ask={() => jump("chat")}>
    <title>{title + " · Sales Analyzer"}</title>
    {logout.error && <p role="alert">{logout.error}</p>}<LineAlert key={context} context={context} page={page} session={session} />
    <ReadingBanner key={"reading/"+context} context={context} page={page} />{content}
    {!session.support && <ResultTour page={page} context={context} record={session.capabilities?.onboarding===true} />}
  </SalesFrame>;
}

/** Resultados › Visão geral with the company's WhatsApp lines for its choice. */
function OverviewWithLines({context, radar, session}) {
  const lines = useV2Read("connections?limit=100", context), summary = useV2Read("summary", context);
  // Before the first reading there is nothing to measure: the page says how to start, as it always did.
  if (!summary.data) return <ReadState read={summary} />;
  if (summary.data.conversations === 0) return <ConnectedDashboard radar={radar} context={context} session={session} gains={false} />;
  return <DetailPage title="Resumo" icon={ChartColumn}>{hasCutPoint(session) && <CutPointCard context={context} />}<OverviewDashboard context={context} lines={(lines.data?.items ?? []).filter(x => x.status !== "archived").map(x => ({id:x.id, name:x.name || "WhatsApp"}))} /></DetailPage>;
}
function CustomerSales() {
  const [epoch, setEpoch] = useState(0);
  const [session, setSession] = useState(undefined);
  const [route, setRoute] = useState("visao");
  const [dark, changeTheme] = useIntegratedTheme();
  const [signingUp, setSigningUp] = useState(false);
  const initial = useV2Read(session === undefined ? "session" : null, undefined, epoch);
  useEffect(() => {
    function changeRoute() {
      const hash = window.location.hash.slice(1);
      // The Radar became the "Precisam de você" filter of Conversas, and the hand-made agenda of Retornos was removed
      // (owner, 22/12): old links land in Conversas.
      if (/^(?:radar|tarefas)(?:[?/]|$)/.test(hash)) {window.location.replace("#entrada");return;}
      setRoute(hash || "visao");
    }
    function resync() {setSession(undefined); setEpoch(v => v + 1);}
    changeRoute();
    const signing = isSignupPath(window.location.pathname);
    setSigningUp(signing);
    if (signing) askSignupStatus();
    window.addEventListener("hashchange", changeRoute);
    window.addEventListener(sessionEvent, resync);
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(sessionEvent) : null;
    if (channel) channel.onmessage = e => {if (e.data !== tabId) resync();};
    return () => {window.removeEventListener("hashchange", changeRoute);
      window.removeEventListener(sessionEvent, resync); channel?.close();};
  }, []);
  useEffect(() => {
    if (session !== undefined) return;
    if (initial.data) setSession(initial.data);
    else if (initial.error?.status === 401) setSession(null);
  }, [initial.data, initial.error, session]);
  return <ThemeV3 className={skin.brand + " " + skin.leaf} mode={dark ? "dark" : "light"}>
    <ThemeV3 className={skin.mono + " " + skin.leaf + " sales-surface"}>
      {route === "central-ia" ? <CentralAi /> : signingUp && session !== undefined ? <SignUp session={session} onCreated={() => {
          announceSessionChange();window.location.replace("/#configurar");
        }} /> : route === "convite" && session !== undefined ? <AcceptInvitation session={session} key={session?.user.id || "guest"}
        onSwitch={value => {announceSessionChange();setSession(value);jump("entrada");}}
        showCompanies={() => {setSession(undefined);setEpoch(v => v + 1);jump("empresa");}} /> :
        session ? (() => {
          const workspace = <Workspace key={[session.user.id,session.workspace.id,session.workspace.role].join("/")} session={session} onSession={setSession}
            route={route} dark={dark} changeTheme={changeTheme} />;
          return session.support ? <div style={{"--sales-support-bar":"36px"}}><SupportBar session={session} />{workspace}</div> : workspace;
        })() :
        session === null ? supportTab() ? <SupportEnded /> : route === "recuperar" ? <PasswordRecovery /> :
          <Login onLogin={value => {
            // Old entry points used the Results or Inbox tab. Keep specific links (a conversation, setup, etc.).
            if (["visao","dashboard","entrada"].includes(route)) {
              window.history.replaceState(window.history.state,"","#visao");
              setRoute("visao");
            }
            announceSessionChange(); setSession(value);
          }} /> :
        <div className={gate.gate} data-sales-mode="integrated">{initial.error && initial.error.status !== 401 ? <ReadState read={initial} /> : <LoadingSurface full />}</div>}
    </ThemeV3>
  </ThemeV3>;
}

export function IntegratedSales() {
  // Which app opens is decided by the address, once, in the browser.
  const [staff, setStaff] = useState(null);
  useEffect(() => {
    const moved = staffAddress(window.location);
    if (moved) window.history.replaceState(window.history.state, "", moved);
    setStaff(isStaffPath(window.location.pathname));
  }, []);
  if (staff === null) return <ThemeV3 className={skin.brand} mode="dark"><div className={gate.gate} data-sales-mode="integrated"><LoadingSurface full /></div></ThemeV3>;
  return <IntegratedTheme>{staff ? <StaffApp /> : <CustomerSales />}</IntegratedTheme>;
}
