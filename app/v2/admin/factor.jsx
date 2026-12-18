"use client";
import {useEffect, useMemo, useState} from "react";
import qrcode from "qrcode-generator";
import {Alert, Button, Field, Input} from "@content-ventures/design-system/v3";
import {AccessPage} from "../onboarding/access-page";
import access from "../onboarding/access.module.css";
import {staffRequest, useStaffAction} from "../../../lib/staff-client";
import {factorRefusal, secretGroups} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Failed, Loading, TextAction} from "./parts";

/** The QR is drawn here, from the address the API gave: it never goes to a service outside, and nothing of it is kept anywhere. */
function Qr({uri}) {
  const cells = useMemo(() => {
    const code = qrcode(0, "M");code.addData(uri);code.make();
    const size = code.getModuleCount(), rows = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) rows.push("M" + x + " " + y + "h1v1h-1z");
    return {size, path:rows.join("")};
  }, [uri]);
  return <svg className={css.qr} viewBox={`-2 -2 ${cells.size + 4} ${cells.size + 4}`} role="img" aria-label="QR para o aplicativo de autenticação" shapeRendering="crispEdges">
    <rect x="-2" y="-2" width={cells.size + 4} height={cells.size + 4} fill="#fff" /><path d={cells.path} fill="#000" /></svg>;
}

function Frame({title, lead, children, out}) {
  return <AccessPage audience="team" footer={<TextAction onClick={out}>Sair</TextAction>}>
    <div className={access.form}>
      <div className={access.head}><h1>{title}</h1>{lead && <p>{lead}</p>}</div>
      {children}
    </div>
  </AccessPage>;
}

/** The ten reserve codes: once, and the person says they kept them before going on. */
function ReserveCodes({codes, onKept}) {
  const [kept, setKept] = useState(false), [copied, setCopied] = useState(false);
  return <>
    <p><b>Guarde agora.</b> Eles não aparecem de novo.</p>
    <ul className={css.reserve} aria-label="Códigos de reserva">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
    <div className={css.buttons}><Button variant="secondary" onClick={() => navigator.clipboard?.writeText(codes.join("\n")).then(() => setCopied(true), () => {})}>{copied ? "Copiados" : "Copiar códigos"}</Button></div>
    <label className={css.choice}><input type="checkbox" checked={kept} onChange={event => setKept(event.target.checked)} /><span>Guardei os códigos num lugar seguro</span></label>
    <Button variant="primary" size="lg" className={access.submit} disabled={!kept} onClick={onKept}>Continuar</Button>
  </>;
}

function Enroll({session, onDone, out}) {
  const [secret, setSecret] = useState(null), [failed, setFailed] = useState(null), [tries, setTries] = useState(0);
  const [result, setResult] = useState(null), action = useStaffAction(), [code, setCode] = useState("");
  useEffect(() => {
    let alive = true;
    setFailed(null);
    staffRequest("factor/secret", {method:"POST"}).then(data => alive && setSecret(data), error => alive && setFailed(error));
    return () => {alive = false;};
  }, [tries]);
  if (result) return <Frame title="Códigos de reserva" lead="Cada um vale uma vez. Use um deles se perder o aplicativo." out={out}><ReserveCodes codes={result.reserveCodes} onKept={() => onDone(result.session)} /></Frame>;
  return <Frame title="Cadastre o segundo fator" lead="Em toda entrada, depois da senha, a equipe usa um código do aplicativo de autenticação." out={out}>
    {failed ? <Failed error={failed} retry={() => setTries(x => x + 1)} /> : !secret ? <Loading label="Preparando o cadastro…" /> :
      <form className={access.form} onSubmit={event => {event.preventDefault();action.run("factor", "POST", {code:code.trim()}, data => data.reserveCodes ? setResult(data) : onDone(data.session));}}>
        <ol className={css.steps}>
          <li>Abra o aplicativo de autenticação e escaneie o QR.<Qr uri={secret.uri} /></li>
          <li>Se não puder escanear, digite a chave: <code className={css.code} aria-label="Chave">{secretGroups(secret.secret)}</code></li>
          <li>Digite o código de seis números que o aplicativo mostra.</li>
        </ol>
        <Field id="factor-code" label="Código do aplicativo">{() => <Input id="factor-code" name="code" value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} pattern="[0-9]{6}" />}</Field>
        {action.error && <Alert tone="danger" role="alert" compact>{factorRefusal({status:action.status, code:action.code, retryAfterSeconds:action.retryAfterSeconds, message:action.error}) }</Alert>}
        <Button type="submit" variant="primary" size="lg" className={access.submit} loading={action.pending} disabled={code.trim().length !== 6}>Confirmar</Button>
      </form>}
  </Frame>;
}

function Code({onDone, out}) {
  const [reserve, setReserve] = useState(false), [code, setCode] = useState(""), action = useStaffAction();
  const wrong = action.error ? factorRefusal({status:action.status, code:action.code, retryAfterSeconds:action.retryAfterSeconds, message:action.error}) : null;
  return <Frame title="Segundo fator" lead={reserve ? "Use um dos códigos de reserva que guardou. Cada um vale uma vez." : "Digite o código que o aplicativo de autenticação mostra agora."} out={out}>
    <form className={access.form} onSubmit={event => {event.preventDefault();action.run("factor", "POST", {code:code.trim()}, data => onDone(data.session));}}>
      <Field id="factor-code" label={reserve ? "Código de reserva" : "Código do aplicativo"}>{() => reserve ?
        <Input id="factor-code" name="code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} required minLength={14} maxLength={14} /> :
        <Input id="factor-code" name="code" value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} pattern="[0-9]{6}" />}</Field>
      {wrong && <Alert tone="danger" role="alert" compact>{wrong}</Alert>}
      <Button type="submit" variant="primary" size="lg" className={access.submit} loading={action.pending} disabled={code.trim().length < (reserve ? 14 : 6)}>Entrar</Button>
      <div className={access.links}><TextAction onClick={() => {setReserve(x => !x);setCode("");action.clear();}}>{reserve ? "Usar o código do aplicativo" : "Usar código de reserva"}</TextAction></div>
    </form>
  </Frame>;
}

/** Right after the password: enrol the factor the first time, give its code in the others. Nothing of the Central opens before. */
export function SecondFactor({session, step, onSession}) {
  const out = useStaffAction(), leave = () => out.run("session", "DELETE", undefined, () => onSession(null));
  return step === "enroll" ? <Enroll session={session} onDone={onSession} out={leave} /> : <Code onDone={onSession} out={leave} />;
}
