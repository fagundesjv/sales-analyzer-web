"use client";
import {useState} from "react";
import {Badge, Button, LinkButton, NumberField} from "@content-ventures/design-system/v3";
import {RefreshCw} from "lucide-react";
import {finishedReading} from "../../../lib/onboarding-reading.mjs";
import {resultView} from "../../../lib/onboarding-result.mjs";
import {useMedia} from "../../../lib/onboarding-view";
import {useV2Action, useV2Read} from "../../../lib/v2-client";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {exactReais} from "../work-queue";
import {Zoe} from "./shared";
import a from "./paywall.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const day = new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",timeZone:"America/Sao_Paulo"});
const go = hash => {window.location.hash = hash;};
const past = at => Date.parse(at || "") <= Date.now();
/** The last day of what was paid, in Brasília: the instant the plan ends is already the next day. */
const lastDay = at => Number.isFinite(Date.parse(at || "")) ? day.format(new Date(Date.parse(at) - 60000)) : null;
const cents = value => typeof value === "string" && /^[1-9]\d*$/.test(value) ? value : null;
const some = value => Number.isSafeInteger(value) && value > 0;
const plural = (value, one, many) => integers.format(value) + " " + (value === 1 ? one : many);
const initials = name => (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0,1).map(word => [...word][0].toLocaleUpperCase("pt-BR")).join("");
const palette = [["#ffd36e","#ffb27a"],["#8db4ff","#b9a2ff"],["#c4a8ff","#ffb3d1"],["#ff9fb0","#ffc59f"]];
const features = ["Leitura das conversas","Radar de quem espera","Vendas em R$","Retornos da equipe"];

/** Why the account stopped and what each person is told, only as its dates and states prove. */
function wordsOf(account, quantity) {
  const state = account.state;
  if (state === "needs_manager") return {small:true,pill:"Acesso pausado",tone:"amber",title:"O acesso está pausado",
    sub:"O gestor da empresa precisa regularizar a conta. Suas conversas e seus retornos estão guardados.",action:"Verificar de novo",again:true};
  if (state === "suspended") return {small:true,pill:"Conta suspensa",tone:"amber",title:"A conta está suspensa",sub:"Nada foi apagado.",action:"Verificar de novo",again:true,support:true};
  if (state === "canceled") return {pill:"Conta cancelada",tone:"amber",title:"A conta está cancelada",sub:"O que a Zoe encontrou está guardado. Nada foi apagado.",action:"Reativar a conta"};
  if (past(account.paidThrough)) {
    const when = lastDay(account.paidThrough);
    return {pill:"Plano vencido",tone:"amber",title:"Volte agora, sem perder nada",sub:"O plano venceu" + (when ? " em " + when : "") + ". Nada foi apagado.",action:"Regularizar"};
  }
  if (past(account.trialEndsAt)) return {pill:"Teste encerrado",tone:"green",title:"Continue de onde a Zoe parou",sub:"O teste de 7 dias terminou. Nada foi apagado.",
    action:quantity ? "Continuar com " + plural(quantity,"acesso","acessos") : "Continuar com um plano",stepper:true};
  return {pill:"Acesso pausado",tone:"amber",title:"O acesso está pausado",sub:"O que a Zoe encontrou está guardado. Nada foi apagado.",action:"Continuar com um plano"};
}

/** What the account already has, only with what the API answers while it is blocked: the money to recover, else the confirmed sales, else what was read. */
function sceneOf(summary, onboarding) {
  const report = finishedReading(onboarding?.firstReadings)?.report ?? null, view = report ? resultView(report,[]) : null;
  const wave = label => view?.waves.find(item => item.label === label)?.value;
  const counters = list => list.filter(([,value]) => some(value)).map(([label,value]) => ({label,value}));
  if (view?.total && view.kind === "money") return {over:"Para recuperar agora",big:exactReais(view.total),line:view.under,
    counters:counters([["Lidas",wave("Conversas lidas")],["Queriam comprar",wave("Queriam comprar")],["Ainda abertas",wave("Ainda abertas")]]),
    chip:some(view.found) ? plural(view.found,"cliente","clientes") + " para recuperar" : null,header:"Para recuperar agora"};
  const won = cents(summary?.confirmedWins?.amountCents), count = summary?.confirmedWins?.count;
  if (won) return {over:"Vendas confirmadas",big:exactReais(won),line:count > 0 ? "em " + plural(count,"venda confirmada","vendas confirmadas") : "em vendas confirmadas",
    counters:counters([["Conversas lidas",summary.conversations],["Oportunidades",summary.opportunities]])};
  if (some(summary?.conversations)) return {over:"A Zoe leu",big:integers.format(summary.conversations),line:summary.conversations === 1 ? "conversa" : "conversas",
    counters:counters([["Oportunidades",summary.opportunities]])};
  return null;
}

const Check = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" className={a.checkBack} /><path d="M5.2 9.3l2.6 2.5 5-5.4" fill="none" className={a.checkMark} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** The waves of the result, at the foot of the green. */
const Waves = ({soft}) => <svg className={a.waves} viewBox="0 0 480 132" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 26C70 22 110 34 170 62S300 96 370 92s80 4 110 2V132H0Z" className={soft ? a.waveSoftBack : a.waveBack} />
  <path d="M0 40C70 36 112 48 172 74S300 106 372 102s78 4 108 2V132H0Z" className={soft ? a.waveSoftMid : a.waveMid} />
  <path d="M0 50C70 46 114 58 174 84S302 114 372 111s78 3 108 2V132H0Z" className={a.waveFront} /></svg>;
const Faces = ({people, plain}) => <span className={a.faces}>{people.map((name,n) => <i key={n} style={{background:"linear-gradient(140deg," + palette[n % palette.length].join(",") + ")"}}>{plain ? "" : initials(name)}</i>)}</span>;

export function PayDialog({account, session, context, signOut, leaving, retry}) {
  const manager = session.workspace.role === "manager", paywall = !["needs_manager","suspended"].includes(account.state), mobile = useMedia("(max-width: 900px)");
  const caps = session.capabilities ?? {};
  const summary = useV2Read(paywall && manager ? "summary" : null,context);
  const onboarding = useV2Read(paywall && manager && caps.onboarding === true ? "onboarding" : null,context);
  const access = useV2Read(paywall && manager && caps.teamAccess === true ? "access" : null,context);
  const used = access.data ? access.data.inUse + access.data.reserved : null, floor = Math.max(1,used ?? 1);
  // The API offers a request for release when the account carries `request` (null or the open one). Without it, nothing of this exists.
  const offers = manager && paywall && Object.hasOwn(account,"request"), open = offers && account.request?.state === "open" ? account.request : null;
  const [asked,setAsked] = useState(null), [changing,setChanging] = useState(false), ask = useV2Action(context);
  const quantity = access.data ? Math.max(floor,asked ?? open?.access ?? floor) : null, words = wordsOf(account,quantity);
  const editing = offers ? !open || changing : words.stepper;
  const send = () => ask.run("account/payment-request","PUT",{access:quantity ?? floor},() => {setChanging(false);retry();});
  const scene = words.small ? null : sceneOf(summary.data,onboarding.data);
  const contracted = access.data ? (Number.isSafeInteger(access.data.accessLimit) ? access.data.accessLimit : used) : null;
  const team = (access.data?.people ?? []).filter(person => person.occupies).map(person => person.name).filter(name => initials(name)).slice(0,4);
  const act = () => words.again ? retry() : go(words.stepper && quantity ? "acesso/" + quantity : "acesso");
  const head = <><span className={a.pill} data-tone={words.tone}><i />{words.pill}</span>
    <h2 className={a.title} data-autofocus tabIndex={-1}>{words.title}</h2><p className={a.sub}>{words.sub}</p></>;
  const box = !words.small && (contracted !== null || offers) && <div className={a.plan}><div className={a.row}><div><b>{offers && editing ? "Quantos acessos a empresa precisa?" : "Acessos"}</b><small>Um por pessoa que atende</small></div>
      {editing ? <NumberField label="Acessos" value={quantity} onChange={value => setAsked(value ?? floor)} min={floor} max={999} stepper fit /> : <b className={a.count}>{integers.format(open ? open.access : contracted)}</b>}</div>
    {team.length > 0 && <div className={a.row}><Faces people={team} /><small>{plural(used,"acesso em uso","acessos em uso")}</small></div>}</div>;
  const end = <div className={a.end}>{offers && open && !changing ? <div className={a.sent} role="status"><b>Pedido enviado em {day.format(new Date(open.requestedAt))}, para {plural(open.access,"acesso","acessos")}.</b>
      <LinkButton tone="text" size="md" onClick={() => {setAsked(open.access);setChanging(true);}}>Mudar quantidade</LinkButton></div> :
    <><Button variant="primary" size="lg" className={a.cta} loading={offers && ask.pending} icon={words.again ? RefreshCw : undefined} onClick={offers ? send : act}>{offers ? open ? "Atualizar pedido" : "Pedir liberação" : words.action}</Button>
      {offers && ask.error && <p className={a.refused} role="alert">{ask.error}</p>}
      {offers && open && <div className={a.sent}><LinkButton tone="text" size="md" onClick={() => {setChanging(false);setAsked(null);}}>Cancelar</LinkButton></div>}</>}
    <div className={a.links}>{paywall && manager && <><LinkButton tone="text" size="md" onClick={() => go("empresa")}>Dados da empresa</LinkButton><i aria-hidden="true">·</i></>}
      <LinkButton tone="text" size="md" disabled={leaving} onClick={signOut}>Sair</LinkButton></div></div>;
  const left = <div className={a.left}>{head}{!words.small && <ul className={a.features}>{features.map(text => <li key={text}><Check />{text}</li>)}</ul>}{box}
    {words.support && <div className={a.support}><b>Suporte</b><small>Canal de atendimento</small></div>}{end}</div>;
  const right = <div className={a.right}>{scene && <div className={a.card} style={{"--len":scene.big.length}}><p>{scene.over}</p><div className={a.value}>{scene.big}</div><p className={a.line}>{scene.line}</p>
      {scene.counters.length > 0 && <div className={a.counters}>{scene.counters.map(item => <div key={item.label}><small>{item.label}</small><b>{integers.format(item.value)}</b></div>)}</div>}
      <Waves /></div>}
    {!scene && <Waves soft={!mobile && !words.small} />}
    {scene?.chip && <p className={a.chip}><Faces plain people={["a","b","c","d"]} />{scene.chip}</p>}</div>;
  const header = !words.small && mobile && scene ? <div className={a.moneyHeader} style={{"--len":scene.big.length}}><p>{scene.over}</p><div className={a.value}>{scene.big}</div><p className={a.line}>{scene.line}</p></div> : null;
  return <ResponsiveDialog open size="md" breakpoint={900} dismissible={false} onClose={() => {}} title={words.title} description={words.sub}>
    <div className={a.frame} data-pw={words.small ? "small" : "big"} data-mobile={mobile || undefined}>
      <span className={a.zoe}><Zoe size={148} /></span>
      <div className={a.pw}>{mobile || words.small ? <div className={a.green}>{header}<Waves soft={words.small} /></div> : null}
        {mobile || words.small ? left : <>{left}{right}</>}</div></div>
  </ResponsiveDialog>;
}
