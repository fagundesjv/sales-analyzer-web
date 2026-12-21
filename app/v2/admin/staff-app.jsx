"use client";
import {useIntegratedTheme} from "../integrated-theme";
import {Results} from "./mesa-results";
import {ClientInvoices} from "./client-invoices";
import {useEffect, useState} from "react";
import {Alert, Button, Field, Input, PasswordField, ThemeV3} from "@content-ventures/design-system/v3";
import skin from "../../../src/ui/os/os-theme.module.css";
import {staffChanged, staffRequest, useStaffAction} from "../../../lib/staff-client";
import {factorStep, routeOf} from "../../../lib/staff-rules.mjs";
import {forgetReasons, leaveSupportTab} from "../../../lib/support-mode";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Hammer} from "lucide-react";
import {AccessPage} from "../onboarding/access-page";
import access from "../onboarding/access.module.css";
import css from "./staff.module.css";
import {Failed, Loading, NoPermission, NotFound, TextAction} from "./parts";
import {StaffFrame, soonTitles} from "./frame";
import {Overview} from "./overview";
import {Accounts} from "./accounts";
import {Settings} from "./settings";
import {SecondFactor} from "./factor";
import {Users} from "./users";
import {Engine, Processing} from "./engine";
import {Runs} from "./runs";
import {InternalCrm} from "./internal-crm";
import {InternalFinance} from "./internal-finance";
import {mayOpen, sessionAs} from "../../../lib/staff-roles.mjs";
import {NoSeller, useViewAs} from "./view-as";
import {Motor} from "./motor";

/** The team shares the access layout, with its own credentials and activation flow. */
function Door({onSession}) {
  const [step, setStep] = useState("entrar"), [done, setDone] = useState(false);
  const action = useStaffAction(), [password, setPassword] = useState("");
  const code = step === "codigo";
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget), email = String(form.get("email")).trim().toLowerCase();
    if (code) action.run("auth/activation", "POST", {email, code:String(form.get("code")).trim().toLowerCase(), password}, () => {setPassword("");setDone(true);setStep("entrar");});
    else action.run("auth/session", "POST", {email, password}, onSession);
  }
  return <AccessPage audience="team">
    <form className={access.form} onSubmit={submit}>
      <div className={access.head}><h1>{code ? "Ativar o seu acesso" : "Equipe"}</h1>
        {code ? <p>Use o código que quem criou o seu acesso entregou e escolha uma senha de 12 caracteres ou mais.</p> : done ? <p className={css.notice2b} role="status">Senha criada. Entre com o seu e-mail e a nova senha.</p> : <p>Use seu e-mail e senha da equipe. Na próxima etapa, confirme o código do aplicativo.</p>}</div>
      <div className={access.fields}>
        <Field id="staff-email" label="E-mail">{() => <Input id="staff-email" placeholder="voce@empresa.com" name="email" type="email" inputMode="email" required maxLength={70} autoComplete="username" autoCapitalize="none" spellCheck={false} />}</Field>
        {code && <Field id="staff-code" label="Código">{() => <Input id="staff-code" name="code" required maxLength={48} minLength={48} autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} />}</Field>}
        <Field id="staff-password" label={code ? "Senha nova" : "Senha"}>{() => <PasswordField id="staff-password" placeholder={code ? "Pelo menos 12 caracteres" : "Digite sua senha"} name="password" required minLength={code ? 12 : 1} maxLength={256} value={password} onValueChange={setPassword}
          autoComplete={code ? "new-password" : "current-password"} />}</Field>
      </div>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Button type="submit" variant="primary" size="lg" className={access.submit} loading={action.pending}>{code ? "Ativar acesso" : "Entrar"}</Button>
      <div className={access.links}><TextAction onClick={() => {action.clear();setDone(false);setStep(code ? "entrar" : "codigo");}}>{code ? "Voltar para entrar" : "Tenho um código"}</TextAction></div>
    </form>
  </AccessPage>;
}

/** Where each address leads: the overview with its results, the accounts in two columns, the users, the Zoe's engine and the settings. */
function Pages({session, route, onSession}) {
  const here = routeOf(route);
  if (session.viewing && !session.staff.id) return <NoSeller />;
  if (!mayOpen(session.staff.role, route)) return <NoPermission what="Esta área interna da Sales Analyzer" />;
  switch (here.area) {
    case "geral": return here.id === "" ? <Overview session={session} route={route} /> : <NotFound />;
    case "resultados": return <Results session={session} />;
    case "faturas": return <ClientInvoices key={route} session={session} route={route} />;
    case "crm": return <InternalCrm session={session} />;
    case "financeiro": return <InternalFinance />;
    case "contas": return <Accounts session={session} route={route} />;
    case "usuarios": return <Users session={session} route={route} />;
    case "zoe": return here.id === "" ? <Engine session={session} route={route} /> : here.id === "processamentos" ? <Processing route={route} /> : here.id === "motor" ? <Motor route={route} /> : <NotFound />;
    case "erros": return here.id === "" ? <Runs route={route} base="erros" attentionOnly /> : <NotFound />;
    case "ajustes": return <Settings session={session} route={route} />;
    // A screen of the V1's menu that the V2 does not have yet: only the preview lists it, and it says so.
    default: return soonTitles[here.area] ? <div className={css.soonPage}><EmptyState icon={Hammer} size="page" title={soonTitles[here.area]} description="Esta tela da V1 ainda não tem dados na V2. Ela fica no menu só nesta prévia, para você ver onde vai entrar; no produto, só aparece quando a API trouxer os dados." /></div> : <NotFound />;
  }
}

export function StaffApp() {
  const [session, setSession] = useState(undefined), [route, setRoute] = useState("");
  const [dark, changeTheme] = useIntegratedTheme(), [failed, setFailed] = useState(null), [tries, setTries] = useState(0);
  const out = useStaffAction(), ending = useStaffAction(), [seen, seeAs] = useViewAs(session), shown = sessionAs(session, seen);
  useEffect(() => {
    const change = () => setRoute(window.location.hash.slice(1));
    change();
    window.addEventListener("hashchange", change);
    // The session ended or lost its second factor: the page asks again what it has, and goes to the door or to the factor.
    const gone = () => {forgetReasons();setSession(undefined);setTries(x => x + 1);};
    window.addEventListener(staffChanged, gone);
    return () => {window.removeEventListener("hashchange", change);window.removeEventListener(staffChanged, gone);};
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(null);
    staffRequest("session", {signal:controller.signal}).then(setSession, error => {if (error.name !== "AbortError") error.status === 401 ? setSession(null) : setFailed(error);});
    return () => controller.abort();
  }, [tries]);
  return <ThemeV3 className={skin.brand} mode={dark ? "dark" : "light"}>
    <ThemeV3 className={skin.mono + " sales-surface " + css.staffSurface}>
      <title>Equipe · Sales Analyzer</title>
      {session === undefined ? <div className={css.door}>{failed ? <Failed error={failed} retry={() => setTries(x => x + 1)} /> : <Loading />}</div> :
        session === null ? <Door onSession={setSession} /> :
        factorStep(session) !== "done" ? <SecondFactor session={session} step={factorStep(session)} onSession={setSession} /> :
        <StaffFrame session={shown} seen={session.staff.role === "owner" ? {value:seen, change:seeAs} : null} route={route} dark={dark} changeTheme={changeTheme} ending={ending}
          signOut={() => out.run("session", "DELETE", undefined, () => {forgetReasons();seeAs(null);setSession(null);})}
          onEndSupport={() => ending.run("support", "DELETE", undefined, () => {leaveSupportTab();setSession({...session, support:null});})}>
          <Pages key={shown.staff.role + shown.staff.id} session={shown} route={route} onSession={setSession} /></StaffFrame>}
    </ThemeV3>
  </ThemeV3>;
}
