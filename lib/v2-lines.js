"use client";
import {useEffect, useRef, useState} from "react";
import {useV2Read, v2Request} from "./v2-client";

/** Every line the person sees and what can be done with each. The API says both. */
export function useLines(context, enabled, revision = 0) {
  const read = useV2Read(enabled ? "lines" : null,context,revision,"lines");
  const data = read.data || read.previousData;
  return {...read,data,lines:data?.lines ?? [],create:data?.create ?? null};
}
/**
 * A line that fell is only known when its phone is asked, and the list of lines is what the API knew last. Each connected one is
 * asked once for each time the page opens; when one of them is not connected any more, the list is read again.
 */
export function useFreshLines(read, context, enabled = true) {
  const asked = useRef(new Set()), here = useRef(true), again = useRef(read.retry);
  again.current = read.retry;
  useEffect(() => {here.current = true;return () => {here.current = false;};},[]);
  useEffect(() => {
    const list = enabled ? read.lines.filter(line => line.state === "connected" && !asked.current.has(line.connectionId)).slice(0,10) : [];
    if (!list.length) return;
    for (const line of list) asked.current.add(line.connectionId);
    (async () => {
      let fell = false;
      for (const line of list) {
        const answer = here.current ? await v2Request("connections/" + line.connectionId + "/status",{context}).catch(() => null) : null;
        fell ||= !!answer && answer.status !== "connected";
      }
      if (fell && here.current) again.current();
    })();
  },[enabled,read.lines,context]);
}
export const lineStates = {preparing:["gray","Preparando"],needs_code:["amber","Falta ler o código"],waiting_scan:["amber","Esperando a leitura"],code_expired:["amber","O código expirou"],
  connected:["green","Conectado"],disconnected:["orange","Desconectado"],failed:["orange","Precisa ser refeito"]};
export const lineHolds = {line_without_member:"Ninguém atende por este número. A leitura espera.",line_number_unknown:"A leitura espera saber se é o mesmo número de antes."};
export const createReasons = {own_line_exists:"Você já tem um número próprio.",line_limit:"O limite de números da empresa foi atingido.",account:"A conta não permite conectar agora.",
  unavailable:"A conexão ainda não está disponível.",not_released:"A conexão ainda não está disponível para a sua empresa.",not_manager:"Quem conecta é o gestor."};
export const canDo = (line, id) => line?.actions?.some(action => action.id === id && action.available) === true;
export const archiveText = "Arquivar desconecta este WhatsApp. Para usar de novo, será preciso ler um código novo. As conversas já lidas continuam guardadas.";
export const people = count => count === 1 ? "1 pessoa fica sem este número." : count + " pessoas ficam sem este número.";
const isQr = value => typeof value === "string" && value.length < 500000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(value);
const lost = error => error.code === "network_error" || error.code === "upstream_timeout" || !error.status || error.status >= 500;

/**
 * The code of one line. The API says how often to ask for it again and until when it is good.
 * Asked only while it is on the screen, and never after its time without someone asking for another.
 */
export function useLineCode({line, context, active, onLine}) {
  const [code,setCode] = useState(null);
  const [failure,setFailure] = useState(null);
  const [cut,setCut] = useState(false);
  // Each request of the person is one round, spent when the time of its code runs out.
  const [round,setRound] = useState(0);
  const [spent,setSpent] = useState(0);
  const busy = useRef(false), timer = useRef(null), told = useRef(onLine);
  told.current = onLine;
  const id = line?.connectionId ?? null, state = line?.state;
  // A line that left or whose time ran out only gives another code when someone asks for it.
  // On a phone the choice of which screen shows the code comes before the network request.
  const requested = round > spent && ["code_expired","disconnected"].includes(state);
  const wanted = active && id && (["needs_code","waiting_scan"].includes(state) || requested);
  useEffect(() => () => clearTimeout(timer.current),[]);
  useEffect(() => {if (state === "code_expired" && code) {setSpent(round);setCode(null);}},[state]);
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    const later = ms => {clearTimeout(timer.current);timer.current = setTimeout(ask,ms);};
    async function ask() {
      if (!alive) return;
      if (busy.current || document.visibilityState !== "visible") return later(1500);
      busy.current = true;
      try {
        const answer = await v2Request("lines/" + id + "/code",{method:"POST",context,key:crypto.randomUUID(),body:{}});
        if (!alive) return;
        setFailure(null);setCut(false);
        const good = Date.parse(answer.expiresAt || ""), every = Number.isSafeInteger(answer.refreshAfterSeconds) && answer.refreshAfterSeconds > 0 ? answer.refreshAfterSeconds : 20;
        // A code already shown and none now, not connected yet: the phone read it and is finishing (owner, 01/12/2026).
        setCode(previous => isQr(answer.codeDataUrl) ? {id,url:answer.codeDataUrl,renewsAt:new Date(Date.now() + every * 1000).toISOString()}
          : previous && answer.line?.state !== "connected" ? {id,scanned:true} : null);
        told.current?.(answer.line);
        if (answer.line?.state !== "connected" && (!Number.isFinite(good) || Date.now() < good)) later(isQr(answer.codeDataUrl) ? every * 1000 : 3000);
      } catch (error) {
        if (!alive) return;
        if (error.code === "line_preparing") later(2000);
        // The scan finished between one request and the next: the line is connected, nothing is wrong, and the state is read again (null) instead of shown as a failure.
        else if (error.code === "line_connected") {setFailure(null);setCode(null);told.current?.(null);}
        else if (lost(error)) {setCut(true);later(3000);}
        else {setFailure(error);setCode(null);told.current?.(null);}
      } finally {busy.current = false;}
    }
    ask();
    return () => {alive = false;clearTimeout(timer.current);};
  },[wanted,id,round,context]);
  const shown = wanted && code?.id === id ? code : null;
  return {requested,wanted:!!wanted,url:shown?.url ?? null,scanned:Boolean(shown?.scanned),renewsAt:shown?.renewsAt ?? null,failure,cut,another:() => {setFailure(null);setCode(null);setRound(n => n + 1);},clear:() => {setCode(null);setFailure(null);}};
}
/** A refusal that only needs to be confirmed, and for how many people it counts. */
export const asksConfirmation = error => error?.code === "line_shared" || error?.code === "last_member";
