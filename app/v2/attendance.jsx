"use client";
import {useEffect, useRef, useState} from "react";
import {Badge, Button, VisuallyHidden} from "@content-ventures/design-system/v3";
import {MessageCircle} from "lucide-react";
import {DetailRows} from "../../src/ui/os/detail";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {Composer} from "../../src/ui/os/chat/composer";
import {useV2Action, v2Request} from "../../lib/v2-client";
import s from "./attendance.module.css";

const limit = 4000;
export function receiptLabel(status, mode) {
  if (status === "uncertain") return "Envio sem confirmação";
  if (status === "sending") return "Em processamento";
  if (mode === "simulated") return "Aceita na simulação";
  return mode === "real" ? "Aceita pelo provedor" : "Envio aceito";
}

export {conversationMessages} from "../../lib/conversation-messages.mjs";

export function AttendanceComposer({path, context, info, refreshing, reload, received, suggestion = null, channelLabel = "WhatsApp"}) {
  const [ticket,setTicket] = useState(null);
  const [dialog,setDialog] = useState(false);
  const [draft,setDraft] = useState("");
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [ambiguous,setAmbiguous] = useState(null);
  const [lastReceipt,setLastReceipt] = useState(null);
  // The composer opens straight from the Zoe's suggestion (owner, 30/11); the delivery is confirmed at the first send.
  const [composing,setComposing] = useState(false);
  const waiting = useRef(null);
  const busy = useRef(false);
  const intentKey = useRef(null);
  const input = useRef(null);
  const start = useV2Action(context);
  const canStart = info.available && ["real","simulated"].includes(info.mode) &&
    Boolean(info.contactName && info.lineName && info.destination);
  const simulated = info.mode === "simulated";
  const hasPending = info.messages.some(msg => msg.status === "sending" || msg.status === "uncertain");
  const lastStatus = info.messages.find(msg => msg.id === lastReceipt?.id)?.status ?? lastReceipt?.status;

  // A suggested message of the analysis comes as a draft, never sent: the text is put in the box, editable, and the person confirms the attendance first when it is not confirmed yet.
  const counted = useRef(0);
  useEffect(() => {
    if (!suggestion || suggestion.count === counted.current || !canStart) return;
    counted.current = suggestion.count;
    setDraft(suggestion.text.slice(0,limit));setError("");setComposing(true);
    setTimeout(() => input.current?.focus(),0);
  }, [suggestion]);
  useEffect(() => {
    if (!ticket) return;
    input.current?.focus();
    const timer = setTimeout(() => {
      setTicket(null);
      setError("A autorização expirou. Confirme o destino para continuar.");
    },Math.max(0,Date.parse(ticket.expiresAt)-Date.now()));
    return () => clearTimeout(timer);
  }, [ticket]);

  function confirm() {
    start.run(path,"POST",{confirm:true,mode:info.mode},value => {
      if (!value.ticket || !(Date.parse(value.expiresAt) > Date.now())) {
        setError("A autorização expirou. Confirme o destino novamente.");
        return;
      }
      setError("");
      setTicket(value);
      setDialog(false);
      // The send that asked for the confirmation goes out now, with the words the person had in the box.
      const text = waiting.current;waiting.current = null;
      if (text) {if (intentKey.current?.text !== text) intentKey.current = {text,key:crypto.randomUUID()};send({key:intentKey.current.key,body:{ticket:value.ticket,text}});}
    });
  }
  async function send(intent) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setLastReceipt(null);
    try {
      const receipt = await v2Request(path+"/messages",{method:"POST",context,key:intent.key,body:intent.body});
      if (!receipt.id || !["accepted","sending","uncertain"].includes(receipt.status)) throw new Error();
      received(receipt);
      intentKey.current = null;
      setDraft("");
      setAmbiguous(null);
      setLastReceipt(receipt);
      reload();
    } catch (cause) {
      if (!cause.status || cause.status >= 500 || cause.status === 408) {
        setAmbiguous(intent);
        setError("Não foi possível confirmar o envio. Confira o histórico antes de tentar novamente.");
      } else {
        setError(cause.message);
        if ([401,403,404,409,410].includes(cause.status)) {setTicket(null);reload();}
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  function submit(text) {
    if (!canStart || ambiguous || busy.current || !text.trim() || text.length > limit) return;
    if (!ticket || Date.parse(ticket.expiresAt) <= Date.now()) {waiting.current = text;setTicket(null);setError("");setDialog(true);return;}
    if (Date.parse(ticket.expiresAt) <= Date.now()) {setTicket(null);return;}
    if (intentKey.current?.text !== text) intentKey.current = {text,key:crypto.randomUUID()};
    send({key:intentKey.current.key,body:{ticket:ticket.ticket,text}});
  }

  // No channel bar under the conversation (owner, 30/11): the reply starts from the Zoe's suggestion ("Usar na resposta" or
  // "Escrever resposta"), which asks to confirm the attendance; only then the composer shows.
  const open = ticket || composing || ambiguous || hasPending || ["sending","uncertain"].includes(lastStatus) || error;
  return <section className={open ? s.panel : undefined} aria-label={"Envio pelo "+channelLabel} hidden={!open && !dialog}>
    {(ambiguous || hasPending || ["sending","uncertain"].includes(lastStatus)) && <div className={s.bar}><span />
      <Button variant="ghost" size="sm" disabled={refreshing} onClick={reload}>Atualizar histórico</Button></div>}
    {(ticket || composing) && canStart && !ambiguous && <Composer ref={input} value={draft} label="Mensagem de WhatsApp"
      formLabel="Compor mensagem de WhatsApp" placeholder={"Mensagem para "+info.contactName+"…"} minRows={1} maxRows={3}
      submitLabel={simulated ? "Simular envio" : "Enviar mensagem"} submitText={simulated ? "Simular envio" : "Enviar"}
      status={pending ? "submitting" : "idle"} onSubmit={submit}
      maxLength={limit} onChange={setDraft}
      strip={<div className={s.strip}><span>{info.lineName} · {info.destination}</span><span>{draft.length}/4000</span></div>} />}
    <VisuallyHidden><span role="status">{lastStatus && receiptLabel(lastStatus,info.mode)}</span></VisuallyHidden>
    {error && <p role="alert">{error}</p>}
    {ambiguous && <div className={s.actions}>
      {canStart && ticket && <Button size="sm" variant="secondary" disabled={pending} onClick={() => send(ambiguous)}>Tentar o mesmo envio</Button>}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => {
        intentKey.current = null;
        setAmbiguous(null);setDraft("");setTicket(null);setError("");
      }}>Fechar tentativa</Button>
    </div>}
    {dialog && canStart && <ResponsiveDialog open size="sm" title="Confirmar envio"
      onClose={() => {if (!start.pending) setDialog(false);}} dismissible={!start.pending}>
      <div className="flow"><p>{simulated ? "As mensagens deste atendimento serão simuladas." :
        "As mensagens que você enviar aqui irão para este WhatsApp."}</p>
        <DetailRows items={[{label:"Contato",value:info.contactName},{label:"Destino",value:info.destination},{label:"Linha",value:info.lineName}]} />
        {(start.error || error) && <p role="alert">{start.error || error}</p>}
        <Button disabled={start.pending} onClick={confirm}>{start.pending ? "Enviando…" : "Confirmar e enviar"}</Button>
      </div>
    </ResponsiveDialog>}
  </section>;
}
