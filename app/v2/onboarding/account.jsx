"use client";
import {useEffect, useRef, useState} from "react";
import {Alert, Button, Field, LinkButton, NumberField} from "@content-ventures/design-system/v3";
import {ChartColumn, CreditCard, LifeBuoy, ReceiptText} from "lucide-react";
import {useMedia} from "../../../lib/onboarding-view";
import {useV2Read} from "../../../lib/v2-client";
import {DetailPage} from "../../../src/ui/os/detail";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {wavePath} from "../../../lib/onboarding-result.mjs";
import {PayDialog} from "./paywall";
import {Seats} from "./padrao/scene";
import p from "./padrao/setup.module.css";
import {Mark, Person, Title} from "./shared";
import a from "./account.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const day = new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"long"});
const go = hash => {window.location.hash = hash;};
const changed = "sa2-account-changed";
const stopped = ["paywall","canceled","suspended","needs_manager"];

/** The state of the account. The session says whether the API has it on: off, nothing is asked, changed or said. */
export function useAccount(enabled, context) {
  const read = useV2Read(enabled ? "account" : null,context,0,"account");
  useEffect(() => {
    const ask = () => read.retry();
    window.addEventListener(changed,ask);
    return () => window.removeEventListener(changed,ask);
  });
  const data = read.error?.code === "account_suspended" ? {state:"suspended"} : read.data || read.previousData || null;
  // Paying or being released happens somewhere else: while blocked, the account is asked again now and then, and the page stays where it is.
  const blocked = !!data && blocks(data), retry = useRef(read.retry);
  retry.current = read.retry;
  useEffect(() => {
    if (!blocked) return;
    const timer = setInterval(() => {if (document.visibilityState === "visible") retry.current();},30000);
    return () => clearInterval(timer);
  },[blocked]);
  return {data:typeof data?.state === "string" ? data : null,loading:enabled && read.loading && !data && !read.confirmed,retry:read.retry};
}
/** A notice is not a block: the API says which. An older one says only the state. */
const blocks = account => typeof account.blocked === "boolean" ? account.blocked || account.state === "suspended" : stopped.includes(account.state);
export const accountStops = (account, page) => !!account && blocks(account) &&
  (["suspended","needs_manager"].includes(account.state) || !["empresa","ajustes","acesso"].includes(page));


/** The support channel is not decided. Its place is kept, and nothing is promised in it. */
export const SupportPlace = () => <div className={a.place}><LifeBuoy size={20} aria-hidden="true" /><span><strong>Suporte</strong><small>Canal de atendimento</small></span></div>;

/** The panel of the sign-up family: the subject on the left, with its way out and its action, and one scene on the right. On a phone the bar opens the page, over the scene. */
function Panel({name, title, lead, out, leaving, children, start, action, back, scene, quiet}) {
  const wide = useMedia("(min-width: 960px)"), above = !wide && !quiet;
  const head = <header className={p.head}><span className={p.brand}><Mark /><b>{name}</b></span>{out && <span className={p.corner}><LinkButton tone={above ? "inherit" : "text"} size="md" disabled={leaving} onClick={out}>Sair</LinkButton></span>}</header>;
  return <div className={p.result} data-quiet={quiet || undefined}>{above && <div className={p.resultTop}>{head}</div>}<main className={p.resultPanel} data-head>
    {!above && head}
    <div className={p.resultBody}>{back && <span><LinkButton tone="text" size="md" onClick={back}>Voltar</LinkButton></span>}<Title className={p.resultTitle} lead={lead}>{title}</Title>{children}</div>
    <footer className={p.resultFoot}>{start || <span />}{action}</footer></main>
    {(wide || !quiet) && <aside className={p.resultScene} aria-label={quiet ? undefined : "O que a Zoe encontrou"} aria-hidden={quiet || undefined}>{scene}</aside>}</div>;
}
/** What stays behind the pop-up: the real shell, and the page as it is drawn, with the big numbers and the names as blocks. Nothing of the company is read, shown or reachable. */
export function BlockedShell({children}) {
  return <div className={a.shell} inert aria-hidden="true">{children}</div>;
}
const block = width => <i className={a.block} style={{width}} />;
const tones = ["amber","green","gray","red","green","amber"];
const faces = [["#ffd36e","#ffb27a"],["#8db4ff","#b9a2ff"],["#c4a8ff","#ffb3d1"],["#ff9fb0","#ffc59f"]];
export function BlockedPage() {
  return <DetailPage title="Panorama comercial" icon={ChartColumn}><div className={a.drawing}>
    <StatTiles label="Operação comercial" columns={4} items={[{id:"a",label:"Conversas",value:block("58%")},{id:"b",label:"Oportunidades",value:block("44%")},
      {id:"c",label:"A confirmar",value:block("72%")},{id:"d",label:"Valor confirmado",value:block("66%")}]} />
    <section className={a.funnel}>
      <svg viewBox="0 0 420 130" preserveAspectRatio="none" aria-hidden="true">
        <path className={a.waveBack} d={wavePath([9,7,5,3],420,130,{scale:.9}) + " V130 H0 Z"} />
        <path className={a.waveFront} d={wavePath([6,5,3,2],420,130,{scale:.7}) + " V130 H0 Z"} />
      </svg>
      <span className={a.ring} />
      <span className={a.legend}>{["green","amber","red","gray"].map(tone => <i key={tone} data-tone={tone}><em />{block("56px")}</i>)}</span>
    </section>
    <section className={a.list}>{tones.map((tone,n) => <span key={n}><i className={a.face} style={{background:"linear-gradient(140deg," + faces[n % faces.length].join(",") + ")"}} /><span>{block(n % 2 ? "34%" : "44%")}{block(n % 2 ? "62%" : "54%")}</span><b className={a.tag} data-tone={tone}>{block("44px")}</b></span>)}</section>
  </div></DetailPage>;
}

export const AccountStop = PayDialog;

/** Contracting by access. Price and payment are not decided, so they keep their place and say nothing. */
export function ContractAccess({session, context, back, signOut, leaving, account, initial}) {
  const team = useV2Read(session.capabilities?.teamAccess === true ? "access" : null,context,0,"access");
  const narrow = !useMedia("(min-width: 960px)");
  const used = team.data ? team.data.inUse + team.data.reserved : undefined;
  const [quantity,setQuantity] = useState(null);
  const least = Math.max(1,used ?? 1);
  // The number chosen in the pop-up of a blocked account comes with the route and never goes under what is in use.
  const value = quantity ?? (initial ? Math.max(least,initial) : Math.max(1,team.data?.accessLimit ?? 0,used ?? 0));
  const seats = {used:used ?? 0,quantity:value || least};
  return <Panel quiet name={session.workspace.name} out={account && blocks(account) ? signOut : undefined} leaving={leaving} back={back} title="Quantos acessos?" lead="Cada pessoa que atende usa um acesso."
    scene={<Seats {...seats} />} action={<Button variant="primary" size="lg" disabled aria-describedby="contract-reason">Ir para o pagamento</Button>}>
    <div className={a.quantity}><Field id="contract-seats" label="Acessos" hint={used > 0 ? integers.format(used) + " em uso agora" : undefined}>
      {() => <NumberField id="contract-seats" value={value} onChange={setQuantity} min={least} max={999} stepper fit />}</Field></div>
    {narrow && <Seats compact {...seats} />}
    <div className={a.places}>
      <div className={a.place}><ReceiptText size={20} aria-hidden="true" /><span><strong>Valor</strong><small>Por acesso e total do mês</small></span></div>
      <div className={a.place}><CreditCard size={20} aria-hidden="true" /><span><strong>Pagamento</strong><small>Página segura do meio de pagamento</small></span></div>
    </div>
    <p className={p.small} id="contract-reason">O pagamento ainda não está disponível.</p>
  </Panel>;
}

/** One quiet line at the top of the Dashboard, and only for who can act on it. */
export function AccountNotice({account, manager}) {
  const [seen,setSeen] = useState(false);
  const key = account?.reactivatedAt ? "sa2/reativada/" + account.reactivatedAt : null;
  useEffect(() => {
    try {setSeen(!!key && localStorage.getItem(key) === "1");} catch {setSeen(false);}
  },[key]);
  if (!account) return null;
  const path = label => <LinkButton onClick={() => go("acesso")}>{label}</LinkButton>;
  const line = (tone, text, action) => <div className={a.notice}><Alert tone={tone} role="status" action={action}>{text}</Alert></div>;
  // Sellers see that the reading stopped and go on working. Why is for who can act on it.
  if (!manager) return account.notice === "reading_paused" ? line("info","A leitura está pausada. O que já foi lido continua disponível.") :
    account.notice === "setup" ? line("info","As leituras começam quando o primeiro WhatsApp da empresa for conectado.") : null;
  if (account.state === "trial_paused") return line("info","A leitura está pausada. O teste continua valendo.");
  if (account.state === "trial_limit") return line("attention","O teste chegou ao limite de leitura. O que já foi lido continua disponível.",path("Continuar com um plano"));
  if (account.state === "past_due") {
    const until = Date.parse(account.graceEndsAt || "");
    return line("warning","Pagamento em atraso." + (Number.isFinite(until) ? " Regularize até " + day.format(new Date(until)) + " para as leituras não pausarem." : " Regularize para as leituras não pausarem."),path("Regularizar"));
  }
  if (account.state === "active" && key && !seen) return <div className={a.notice}><Alert tone="success" role="status" onDismiss={() => {
    setSeen(true);
    try {localStorage.setItem(key,"1");} catch {}
  }}>A conta voltou. As leituras continuam de onde pararam.</Alert></div>;
  return null;
}
