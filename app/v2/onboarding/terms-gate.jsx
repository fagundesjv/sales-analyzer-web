"use client";
import {useState} from "react";
import {Alert, Button, Checkbox} from "@content-ventures/design-system/v3";
import {AccessPage} from "./access-page";
import access from "./access.module.css";
import {useDocuments} from "./shared";
import {useV2Action, useV2Read, v2Request} from "../../../lib/v2-client";

/**
 * A company opened by the team begins with the terms pending: the only screen is this one, in the pattern of the sign up.
 * The manager reads and accepts; a seller reads that the manager has to. When the terms changed meanwhile, the new version is shown and asked again.
 */
export function TermsGate({session, context, onSession, signOut, leaving}) {
  const [agreed, setAgreed] = useState(false), [changed, setChanged] = useState(false), action = useV2Action(context), [link, dialog] = useDocuments();
  // The text of the version comes from the API, for whoever has the terms pending. Until the operator registers it there is nothing to accept: the page says so and asks for nothing.
  const terms = useV2Read("terms", context, session.terms.version), written = terms.data?.text ?? null, missing = terms.data && written === null;
  const manager = session.terms.canAccept, again = async () => onSession(await v2Request("session"));
  const accept = event => {
    event.preventDefault();
    action.run("terms", "POST", {version:session.terms.version}, () => again().catch(() => {}), {onFailure:cause => {if (cause.code === "signup_terms_changed") {setChanged(true);setAgreed(false);again().catch(() => {});}}});
  };
  return <AccessPage footer={<Button variant="ghost" size="sm" loading={leaving} onClick={signOut}>Sair</Button>}>
    <form className={access.form} onSubmit={accept}>
      <div className={access.head}><h1>Termos de uso</h1>
        <p>{manager ? "A " + session.workspace.name + " foi aberta pela equipe do Sales Analyzer. Para entrar, leia e aceite os termos." : "O gestor precisa aceitar os termos da empresa."}</p></div>
      {terms.error && <Alert tone="danger" role="alert" compact>{terms.error.message} <button type="button" className={access.textLink} onClick={terms.retry}>Tentar de novo</button></Alert>}
      {!terms.data && !terms.error && <p className={access.note} role="status">Carregando os termos…</p>}
      {written !== null && <div className={access.termsText} role="region" aria-label="Texto dos termos" tabIndex={0}><small>Versão {terms.data.version}</small><p>{written}</p></div>}
      {missing && <Alert tone="attention" role="status" compact>O texto dos termos ainda não está disponível.</Alert>}
      {manager && written !== null && <>
        <Checkbox id="terms-accept" checked={agreed} onChange={event => setAgreed(event.target.checked)} label={<>Aceito os {link("termos")} e a {link("privacidade")}</>} />
        {changed && <Alert tone="attention" role="alert" compact>Os termos mudaram. Leia e aceite de novo para entrar.</Alert>}
        {action.error && !changed && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
        <Button type="submit" variant="primary" size="lg" className={access.submit} loading={action.pending} disabled={!agreed}>Aceitar e entrar</Button></>}
      {dialog}
    </form>
  </AccessPage>;
}
