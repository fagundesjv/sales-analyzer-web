import {fromWhatsApp} from "./whatsapp-names.mjs";

// The build flag permits a rollout. Only the authenticated API can declare readiness.
export function canCreateWhatsApp(manager, connections) {
  return manager === true && process.env.NEXT_PUBLIC_SALES_WHATSAPP_SELF_SERVE === "enabled" &&
    connections?.capabilities?.whatsappSelfServe === true;
}

export function isWhatsAppLine(line) {
  return line?.channel === "whatsapp" || fromWhatsApp(line?.source);
}

// Owner 21/12: the Zoe's chat spends on AI, so it shows "Em breve" and stays closed until a build turns it on, like the
// WhatsApp flag above (NEXT_PUBLIC_SALES_ZOE_CHAT=enabled).
export const zoeChatOpen = process.env.NEXT_PUBLIC_SALES_ZOE_CHAT === "enabled";
