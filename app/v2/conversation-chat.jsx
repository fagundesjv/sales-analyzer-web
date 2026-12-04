"use client";
import {AudioLines, FileText, Image as ImageIcon, Video} from "lucide-react";
import css from "../customer-inbox.module.css";
import media from "./conversation.module.css";
import shared from "./conversation-chat.module.css";

// Both the customer and the ADM use the customer's conversation surface and messages.
// The adapters keep their own authenticated requests, controls and delivery permissions.
export function ConversationHistory({children, logRef}) {
  return <div className={css.inbox + " " + shared.history} data-conversation-chat="">
    <div className={css.dialogue}><div ref={logRef} className={css.log} role="region" aria-label="Mensagens da conversa">{children}</div></div>
  </div>;
}

const kinds = {audio:["Áudio",AudioLines],image:["Imagem",ImageIcon],video:["Vídeo",Video],document:["Documento",FileText]};
const placeholders = {"[Áudio]":"audio","[Imagem]":"image","[Vídeo]":"video","[Documento]":"document","[Ligação]":"call"};
function MessageBody({message}) {
  const kind = message.media?.kind ?? placeholders[message.text?.trim()];
  if (!kind) return <p>{message.text}</p>;
  const [label,Icon] = kinds[kind] ?? ["Mídia",FileText];
  const state = message.media?.state, seconds = message.media?.seconds;
  const content = message.media?.text ?? message.text;
  const duration = Number.isFinite(seconds) ? " · " + Math.floor(seconds / 60) + ":" + String(Math.round(seconds) % 60).padStart(2,"0") : "";
  const heard = state === "completed" && content && !placeholders[content.trim()];
  return <><div className={media.media}><Icon size={18} aria-hidden="true" /><span><strong>{label}{duration}</strong>{!heard && <> · {state === "pending" ? "a Zoe ainda está ouvindo" : "ainda não dá para abrir aqui"}</>}</span></div>
    {heard && <p>{kind === "audio" ? "Transcrição: " : "O que a Zoe leu: "}{content}</p>}</>;
}

export function ConversationMessage({message, outbound, meta, citation, highlighted, citedRef, className = ""}) {
  return <div className={css.message + " " + className} data-out={outbound}
    {...(highlighted ? {ref:citedRef,tabIndex:-1,"data-highlight":true,"aria-label":"Trecho citado pela Zoe",role:"group"} : {})}>
    <small>{meta}</small><MessageBody message={message} />{citation && <small>{citation}</small>}
  </div>;
}
