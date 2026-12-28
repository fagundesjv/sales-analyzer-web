"use client";
import {useEffect, useRef, useState} from "react";
import {track} from "./onboarding-events";
import {useNarrow} from "./onboarding-view";
import {canCreateWhatsApp, isWhatsAppLine} from "./v2-capabilities";
import {createReasons, useFreshLines, useLineCode, useLines} from "./v2-lines";
import {useV2Read, v2Request} from "./v2-client";

const isQr = value => typeof value === "string" && value.length < 500000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(value);
// The code is good for this long when the API says when it renews.
const renewal = 60;
export const qrSteps = [
  ["Abra o ","WhatsApp"," no celular que vai conectar."],
  ["Vá em ","Configurações"," e toque em ","Aparelhos conectados","."],
  ["Toque em ","Conectar aparelho"," e aponte para o código."],
];
export const readsOnly = "A Zoe só lê. Nenhuma mensagem sai sem alguém da equipe apertar enviar.";
export const devicesFull = {title:"Apareceu “Não é possível conectar novos dispositivos”?",text:"O WhatsApp chegou ao limite de aparelhos ou está pedindo uma pausa.",
  steps:[["Em ","Aparelhos conectados",", remova um aparelho que não usa."],["Se nada mudar, espere alguns minutos e tente de novo."]],action:"Gerar outro código"};
export const stops = {
  failed:{tone:"danger",title:"Não foi possível conectar",text:"A conexão caiu antes de terminar. O que você já preencheu está salvo.",action:"Tentar de novo"},
  // Nothing went wrong: without a reading, the code ends by itself after a while and the line stays where it was.
  paused:{tone:"info",title:"O código expirou",text:"Ninguém escaneou a tempo. O que você preencheu está guardado.",action:"Gerar outro código"},
  left:{tone:"info",title:"O WhatsApp está desconectado",text:"As conversas já lidas estão guardadas. Leia um código novo para continuar.",action:"Gerar código"},
  off:{tone:"info",title:"WhatsApp ainda não disponível",text:"A conexão do WhatsApp ainda não está disponível para a sua empresa."},
};
// The service came back and the line is on its way. Nothing is asked again while it does not say so.
export const reconnecting = {title:"Reconectando",text:"Aguarde nesta tela. Ela se atualiza sozinha."};
export function modeChoices(seller, open, create) {
  return seller ? [
    {value:"own",title:"Conectar meu WhatsApp",disabled:create?.available !== true,description:create?.available === true ? "O número que você já usa com os clientes." : createReasons[create?.reason] || "A conexão ainda não está disponível."},
    {value:"shared",title:"Usar um número da empresa",disabled:!open.length,
      description:open.length ? "Números que o gestor liberou para a equipe." : "Nenhum número liberado para a equipe ainda."},
  ] : [
    {value:"shared",title:"Um número da empresa",description:"Todo mundo atende pelo mesmo WhatsApp."},
    {value:"own",title:"Cada vendedor usa o seu",description:"Você convida a equipe e cada um conecta o próprio."},
  ];
}
export const numberText = "O WhatsApp não confirmou o número. Se for outro, as conversas do anterior saem do Radar e não aceitam resposta.";
export const setupLink = () => window.location.origin + "/#configurar/whatsapp";

/** Seconds until the code changes, only when the API says when. */
export function useRenewal(until) {
  const [now,setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()),500);
    return () => clearInterval(timer);
  },[until]);
  if (!until) return null;
  const left = Math.ceil(Math.max(0,Math.min(renewal * 1000,Date.parse(until) - now)) / 1000);
  return Math.floor(left / 60) + ":" + String(left % 60).padStart(2,"0");
}

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const keptKey = context => "sa2/linha/" + context;
function keptLine(context) {
  try {
    const value = JSON.parse(sessionStorage.getItem(keptKey(context)));
    if (value && typeof value === "object") return value;
  } catch {}
  return {};
}
function keepLine(context, value) {
  try {sessionStorage.setItem(keptKey(context),JSON.stringify(value));} catch {}
}
/** The next visit to the step starts another line instead of the one that is there. */
export const anotherLine = context => keepLine(context,{...keptLine(context),id:null,key:null,other:true});
// The name the line has in WhatsApps. It only takes what the API accepts in a name.
function lineName(mode, person, taken) {
  const first = person.split(" ")[0].normalize("NFC").replace(/[^\p{L}\p{N}]/gu,"");
  const base = mode === "own" && first.length > 1 ? "WhatsApp de " + first.slice(0,40) : "WhatsApp da empresa";
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = base + " " + n;
  return name;
}
// A shown code is changed for a new one before it stops working, and stops by itself when nobody is there.
const renewEvery = 20_000, renewals = 15, askEvery = 3000;
const lost = error => error.code === "network_error" || error.code === "upstream_timeout" || !error.status || error.status >= 500;

/** The line of the company and its code, on the same routes of WhatsApps. The API owns the state; this asks again and never guesses. */
function useConnectionWhatsApp({session, context, onConnected}) {
  const read = useV2Read("connections?limit=25",context,0,"connections");
  const narrow = useNarrow();
  const [kept,setKept] = useState(() => keptLine(context));
  const keep = part => setKept(old => {const value = {...old,...part};keepLine(context,value);return value;});
  const data = read.data || read.previousData;
  const lines = (data?.items ?? []).filter(isWhatsAppLine);
  const usable = lines.filter(item => item.status !== "unavailable");
  const line = kept.other && !kept.id ? null : lines.find(item => item.id === kept.id) ?? (kept.id ? {id:kept.id,name:kept.name,status:"provisioning"} : usable.find(item => item.status === "connected") ?? usable[0] ?? lines[0] ?? null);
  const mode = "shared";
  const screen = "pairing";
  const [here,setHere] = useState(false);
  const [copied,setCopied] = useState("");
  const [failure,setFailure] = useState(null);
  const [pending,setPending] = useState(false);
  const [code,setCode] = useState(null);
  const [stopped,setStopped] = useState(null);
  // The phone read the code and is finishing the connection: the provider answers "connecting" with no new code (owner, 01/12/2026).
  const [scanned,setScanned] = useState(false);
  const busy = useRef(false), asks = useRef(0), blanks = useRef(0), scanning = useRef(false);
  scanning.current = scanned;
  const path = line ? "connections/" + line.id : null;
  const state = useV2Read(screen === "pairing" && path ? path + "/status" : null,context,0,path);
  const seen = state.data || state.previousData;
  const status = seen && line && seen.connectionId === line.id ? seen.status : line?.status ?? null;
  const connected = screen === "pairing" && status === "connected";
  const cut = screen === "pairing" && !!state.error && lost(state.error);
  const preparing = status === "provisioning";
  const showing = screen === "pairing" && !connected && !stopped && !(narrow && !here);
  const latest = useRef({});
  latest.current = {state,read};
  useEffect(() => {
    if (screen !== "pairing" || !path || connected || stopped || state.loading) return;
    const timer = setTimeout(() => latest.current.state.retry(),askEvery);
    return () => clearTimeout(timer);
  },[screen,path,connected,stopped,state.loading,state.data,state.error]);
  useEffect(() => {
    const ask = () => {if (document.visibilityState === "visible") latest.current.state.retry();};
    document.addEventListener("visibilitychange",ask);
    return () => document.removeEventListener("visibilitychange",ask);
  },[]);
  async function ask() {
    if (busy.current || !path) return;
    busy.current = true;
    try {
      const result = await v2Request(path + "/pairing",{method:"POST",context,body:{}});
      if (result?.connectionId !== line.id) return;
      setFailure(null);
      if (isQr(result.qrDataUrl)) {blanks.current = 0;setScanned(false);setCode({id:line.id,url:result.qrDataUrl,at:Date.now()});}
      // After a code was shown, "connecting" with no code is the phone finishing: wait up to two minutes, never "expired".
      else if (result.status === "connecting" && (code || scanned)) {setScanned(true);setCode(null);if (++blanks.current > 40) {setScanned(false);setStopped("paused");}}
      else if (result.status !== "connected" && ++blanks.current > 2) {setCode(null);setStopped("paused");}
      if (result.status === "connected") latest.current.state.retry();
    } catch (error) {
      // Still being prepared is not a failure: the next turn asks again.
      if (error.code !== "whatsapp_provisioning" && !lost(error)) {track("step_error","whatsapp");setFailure(error);}
    } finally {busy.current = false;}
  }
  const asking = useRef(ask);
  asking.current = ask;
  // The code is asked for once the line can give one, and again before it stops working.
  useEffect(() => {
    if (!showing || preparing || cut || status === null || status === "unavailable") return;
    if (!code || code.id !== line.id) asking.current();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // While the phone finishes, the two-minute wait above is the limit, not the renewals of the code.
      if (!scanning.current && ++asks.current > renewals) {setCode(null);setStopped("paused");return;}
      asking.current();
    },code ? renewEvery : askEvery);
    return () => clearInterval(timer);
  },[showing,preparing,cut,status,code?.id,code?.at,line?.id]);
  const told = useRef(false);
  useEffect(() => {if (connected && !told.current) {told.current = true;setCode(null);onConnected?.();}},[connected,onConnected]);
  const ended = screen === "pairing" && !connected && (status === "unavailable" ? "failed" : stopped);
  useEffect(() => {if (ended === "failed") track("step_error","whatsapp");},[ended]);
  function reset() {asks.current = 0;blanks.current = 0;setScanned(false);setStopped(null);setCode(null);setFailure(null);setCopied("");}
  async function create(picked, fresh) {
    if (pending) return;
    setPending(true);setFailure(null);
    const before = fresh ? {} : kept;
    const intent = before.key ? before : {key:crypto.randomUUID(),name:lineName(picked,session.user.name,lines.map(item => item.name))};
    keep({mode:picked,other:true,id:null,key:intent.key,name:intent.name});
    try {
      const result = await v2Request("connections",{method:"POST",context,key:intent.key,body:{name:intent.name}});
      if (!uuid.test(result?.connectionId ?? "")) throw new Error("Ainda não foi possível confirmar a linha. Tente novamente.");
      keep({id:result.connectionId,key:null,other:false,name:result.name});
      reset();read.retry();
    } catch (error) {
      track("step_error","whatsapp");setFailure(error);
      // A refusal ends the intent. A lost answer keeps it, so trying again finds the same line.
      if (error.status && !lost(error)) keep({key:null});
    } finally {setPending(false);}
  }
  async function resume() {
    if (pending) return;
    setPending(true);setFailure(null);
    try {await v2Request(path + "/provision",{method:"POST",context,key:crypto.randomUUID(),body:{}});}
    catch (error) {setFailure(error);}
    finally {setPending(false);state.retry();}
  }
  const again = () => {reset();if (preparing) resume();else asking.current();};
  const choose = () => {setFailure(null);setHere(false);if (status === "connected") keep({id:null,key:null,other:true});};
  const allowed = canCreateWhatsApp(true,data);
  const off = !!data && !line && !allowed;
  // Nothing to choose and nothing to press: the line is asked for when its code is about to be shown.
  const starting = useRef(false);
  useEffect(() => {
    if (!data || read.loading || line || !allowed || pending || failure || starting.current || (narrow && !here)) return;
    starting.current = true;
    create("shared",false).finally(() => {starting.current = false;});
  },[data,read.loading,!!line,allowed,pending,failure,narrow,here]);
  const view = !data ? "loading" : off ? "stopped" : connected ? "connected" : ended ? "stopped" : cut ? "reconnecting" : narrow && !here ? "elsewhere" : "qr";
  const qr = !connected && code && line && code.id === line.id ? code.url : null;
  return {read:!data ? read : {...read,error:null},view,seller:false,narrow,data:{mode},asks:false,said:connected ? "Conectado" : view === "reconnecting" ? "Reconectando" : "",pairing:{state:connected ? "connected" : qr ? "qr" : "preparing"},number:null,lineName:line?.name ?? null,qr,stop:off ? stops.off : ended ? stops[ended] : undefined,
    connectionId:line?.id,choices:[],mode,setMode:() => {},released:[],line:null,setLine:() => {},picking:false,
    ready:false,next:() => {},decide:() => {},again,choose:undefined,pending,error:failure?.message,
    recover:() => ended === "failed" || (!line && failure) ? create("shared",true) : again(),
    here:() => setHere(true),notHere:() => setHere(false),
    link:{value:typeof window === "undefined" ? "" : setupLink(),state:copied,copy:() => navigator.clipboard.writeText(setupLink()).then(() => setCopied("done"),() => setCopied("failed"))},
    title:"Conecte o número da empresa",
    status:qr ? "Esperando a leitura" : scanned ? "Código lido. Conectando o seu WhatsApp…" : "Preparando o código…"};
}

/** The lines of the API: how the team uses WhatsApp is kept in the line itself, and a seller has a place of their own. */
function useLineWhatsApp({session, context, onConnected}) {
  const seller = session.workspace.role === "seller", asks = session.capabilities?.teamAccess === true;
  const read = useLines(context,true), open = useV2Read(seller && asks ? "lines/open" : null,context,0,"lines/open");
  useFreshLines(read,context);
  const narrow = useNarrow();
  const [kept,setKept] = useState(() => keptLine(context));
  const keep = part => setKept(old => {const value = {...old,...part};keepLine(context,value);return value;});
  const released = (open.data ?? open.previousData)?.lines ?? [];
  // Of everything the manager sees, only their own line and the ones of the company are theirs to connect here.
  const own = read.lines.filter(item => seller ? item.type !== "shared" && item.canAct : item.type !== "own" || item.owner?.id === session.user.id);
  const mine = kept.other && !kept.id ? null : read.lines.find(item => item.connectionId === kept.id) ?? own.find(item => item.state === "connected") ?? own.find(item => item.state !== "failed") ?? own[0] ?? null;
  const joined = seller && !kept.other && !mine ? read.lines.find(item => item.type === "shared") ?? null : null;
  const [seen,setSeen] = useState(null);
  const line = seen && mine && seen.connectionId === mine.connectionId ? seen : mine;
  const [chosen,setMode] = useState(undefined);
  const mode = chosen ?? kept.mode ?? line?.type ?? (asks ? null : "shared");
  const [asked,setScreen] = useState(null);
  const screen = joined ? "joined" : asked ?? (line || !asks ? "pairing" : "choose");
  const [here,setHere] = useState(false);
  const [picked,setPicked] = useState(null);
  const [copied,setCopied] = useState("");
  const [failure,setFailure] = useState(null);
  const [pending,setPending] = useState(false);
  const state = line?.state ?? null, connected = screen === "pairing" && state === "connected";
  const showing = screen === "pairing" && !!line && !connected && !(narrow && !here);
  const code = useLineCode({line,context,active:showing,onLine:value => {if (value) setSeen(value);read.retry();}});
  const latest = useRef(read);
  latest.current = read;
  // The server sees the phone read the code with or without this page. Here it is asked while someone looks.
  useEffect(() => {
    if (screen !== "pairing" || !line || connected || read.loading) return;
    const timer = setTimeout(() => {setSeen(null);latest.current.retry();},askEvery);
    return () => clearTimeout(timer);
  },[screen,!!line,connected,read.loading,read.data,read.error]);
  useEffect(() => {
    const again = () => {if (document.visibilityState === "visible") latest.current.retry();};
    document.addEventListener("visibilitychange",again);
    return () => document.removeEventListener("visibilitychange",again);
  },[]);
  const told = useRef(false);
  useEffect(() => {if (connected && !told.current) {told.current = true;code.clear();onConnected?.();}},[connected,onConnected]);
  const refused = code.failure?.code === "line_missing";
  const ended = screen !== "pairing" || connected ? null : state === "failed" || refused ? "failed" : code.requested ? null : state === "code_expired" ? "paused" : state === "disconnected" ? "left" : null;
  useEffect(() => {if (ended === "failed") track("step_error","whatsapp");},[ended]);
  const work = async (call, after) => {
    if (pending) return;
    setPending(true);setFailure(null);setCopied("");
    try {after?.(await call());}
    catch (error) {track("step_error","whatsapp");setFailure(error);}
    finally {setPending(false);latest.current.retry();}
  };
  function create(picked, fresh) {
    const intent = !fresh && kept.key ? kept : {key:crypto.randomUUID(),name:lineName(seller ? "own" : picked,session.user.name,read.lines.map(item => item.name))};
    keep({mode:picked,other:true,id:null,key:intent.key,name:intent.name});
    return work(() => v2Request("connections",{method:"POST",context,key:intent.key,body:{name:intent.name,...(asks ? {type:seller ? "own" : picked,attend:true} : {})}}).catch(error => {
      if (error.status && !lost(error)) keep({key:null});
      throw error;
    }),result => {
      if (!uuid.test(result?.connectionId ?? "")) throw new Error("Ainda não foi possível confirmar a linha. Tente novamente.");
      keep({id:result.connectionId,key:null,other:false,name:result.name});setSeen(null);setScreen("pairing");
    });
  }
  function next(value = mode) {
    if (!value || pending) return;
    if (seller && value === "shared") {
      if (!picked) return;
      return work(() => v2Request("lines/" + picked + "/members/me",{method:"PUT",context,key:crypto.randomUUID(),body:{}}),() => {keep({mode:"shared",other:false,id:null});setScreen(null);});
    }
    if (!line || connected || state === "failed") return create(value,false);
    keep({mode:value});
    // The way the team uses it is kept in the line, so changing it changes the line.
    if (!seller && line.type && line.type !== value) return work(() => v2Request("lines/" + line.connectionId,{method:"PATCH",context,key:crypto.randomUUID(),body:{type:value}}),result => {setSeen(result);setScreen("pairing");});
    setScreen("pairing");
  }
  const rebuild = () => work(() => v2Request("lines/" + line.connectionId + "/recover",{method:"POST",context,key:crypto.randomUUID(),body:{}}),result => {setSeen(result);code.another();});
  // Reserved and still not confirmed: it goes on by itself, as the API offers.
  const resuming = useRef(0);
  useEffect(() => {
    if (!showing || state !== "preparing" || pending) return;
    const timer = setTimeout(() => {if (resuming.current++ < 5) rebuild();},6000);
    return () => clearTimeout(timer);
  },[showing,state,pending]);
  // Where there is nothing to choose, the line is asked for when its code is about to be shown.
  const starting = useRef(false), allowed = read.create?.available === true;
  useEffect(() => {
    if (asks || !read.data || read.loading || line || !allowed || pending || failure || starting.current || (narrow && !here)) return;
    starting.current = true;
    create("shared",false)?.finally(() => {starting.current = false;});
  },[asks,read.data,read.loading,!!line,allowed,pending,failure,narrow,here]);
  const off = !!read.data && !line && !joined && !seller && !allowed;
  const answer = same => work(() => v2Request("lines/" + line.connectionId + "/number",{method:"POST",context,key:crypto.randomUUID(),body:{same}}),setSeen);
  const unsure = connected && line.numberCheck === "unknown";
  const view = !read.data || (seller && asks && !open.data && !open.previousData && !open.error) ? "loading" : off ? "stopped" : screen === "joined" ? "joined" : screen === "choose" ? "choose" : unsure ? "number" : connected ? "connected" :
    ended ? "stopped" : code.cut ? "reconnecting" : narrow && !here ? "elsewhere" : "qr";
  const stop = off ? {...stops.off,text:createReasons[read.create?.reason] || stops.off.text} : ended ? stops[ended] : undefined;
  return {read:!read.data ? read : {...read,error:null},view,seller,narrow,asks,data:{mode,joined:joined && {name:joined.name}},said:connected ? "Conectado" : view === "reconnecting" ? "Reconectando" : ended === "left" ? "Desconectado" : "",pairing:{state:connected ? "connected" : code.url ? "qr" : "preparing",renewsAt:code.renewsAt},number:null,lineName:line?.name ?? null,qr:code.url,stop,
    connectionId:line?.connectionId,checking:connected && line.numberCheck === "checking",answer,
    choices:modeChoices(seller,released,read.create),mode,setMode:value => {setMode(value);setFailure(null);},released,line:picked,setLine:setPicked,picking:seller && mode === "shared",
    ready:!!mode && (!(seller && mode === "shared") || !!picked),next:() => next(),decide:value => {setMode(value);setFailure(null);next(value);},again:code.another,
    choose:asks ? () => {setFailure(null);setHere(false);setScreen("choose");if (connected) keep({id:null,key:null,other:true});} : undefined,pending,
    error:failure ? failure.code === "seat_unavailable" ? "Todos os acessos estão em uso." + (Number.isSafeInteger(failure.accessLimit) ? " São " + failure.accessLimit + " nesta empresa." : "") : failure.message : code.failure && !refused ? code.failure.message : undefined,seats:failure?.code === "seat_unavailable",
    recover:() => ended === "failed" ? (line ? rebuild() : create(mode || "shared",true)) : code.another(),
    here:() => setHere(true),notHere:() => setHere(false),
    link:{value:typeof window === "undefined" ? "" : setupLink(),state:copied,copy:() => navigator.clipboard.writeText(setupLink()).then(() => setCopied("done"),() => setCopied("failed"))},
    title:seller || mode === "own" ? "Conecte o seu WhatsApp" : "Conecte o número da empresa",
    status:code.url ? "Esperando a leitura" : code.scanned ? "Código lido. Conectando o seu WhatsApp…" : "Preparando o código…"};
}
/** What the API has does not change while the screen is open: another session is another screen. */
export const useWhatsApp = options => options.session.capabilities?.lines === true ? useLineWhatsApp(options) : useConnectionWhatsApp(options);
/** A seller only has a step of their own where the API has accesses and lines. */
export const sellerConnects = session => session.workspace.role === "seller" && session.capabilities?.lines === true && session.capabilities?.teamAccess === true;
