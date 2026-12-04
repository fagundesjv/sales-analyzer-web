"use client";
import {AudioLines, FileText, Image as ImageIcon, Video} from "lucide-react";
import css from "../customer-inbox.module.css";
import media from "./conversation.module.css";
import shared from "./conversation-chat.module.css";
import {ConversationMedia} from "./conversation-media";

// Both the customer and the ADM use the customer's conversation surface and messages.
// The adapters keep their own authenticated requests, controls and delivery permissions.
export function ConversationHistory({children, logRef}) {
  return <div className={css.inbox + " " + shared.history} data-conversation-chat="">
    <div className={css.dialogue}><div ref={logRef} className={css.log} role="region" aria-label="Mensagens da conversa">{children}</div></div>
  </div>;
}

const kinds = {audio:["Áudio",AudioLines],image:["Imagem",ImageIcon],video:["Vídeo",Video],document:["Documento",FileText]};
const placeholders = {"[Áudio]":"audio","[Audio]":"audio","[Imagem]":"image","[Foto]":"image","[Figurinha]":"image","[Vídeo]":"video","[Video]":"video","[Documento]":"document","[Arquivo]":"document","[Ligação]":"call"};
function MessageBody({message, conversationId, context}) {
  const kind = message.media?.kind ?? placeholders[message.text?.trim()];
  if (!kind) return <p>{message.text}</p>;
  if (conversationId && context && message.externalId && kinds[kind])
    return <ConversationMedia key={JSON.stringify([conversationId,message.externalId,context])}
      msg={{...message,media:{...message.media,kind}}} conversationId={conversationId} context={context} />;
  const [label,Icon] = kinds[kind] ?? ["Mídia",FileText];
  const state = message.media?.state, seconds = message.media?.seconds;
  const content = message.media?.text ?? message.text;
  const duration = Number.isFinite(seconds) ? " · " + Math.floor(seconds / 60) + ":" + String(Math.round(seconds) % 60).padStart(2,"0") : "";
  const heard = state === "completed" && content && !placeholders[content.trim()];
  return <><div className={media.media}><Icon size={18} aria-hidden="true" /><span><strong>{label}{duration}</strong>{!heard && <> · {state === "pending" ? "a Zoe ainda está ouvindo" : "ainda não dá para abrir aqui"}</>}</span></div>
    {heard && <p>{kind === "audio" ? "Transcrição: " : "O que a Zoe leu: "}{content}</p>}</>;
}

export function ConversationMessage({message, conversationId, context, outbound, meta, citation, highlighted, citedRef, className = ""}) {
  return <div className={css.message + " " + className} data-out={outbound}
    {...(highlighted ? {ref:citedRef,tabIndex:-1,"data-highlight":true,"aria-label":"Trecho citado pela Zoe",role:"group"} : {})}>
    <small>{meta}</small><MessageBody message={message} conversationId={conversationId} context={context} />{citation && <small>{citation}</small>}
  </div>;
}
