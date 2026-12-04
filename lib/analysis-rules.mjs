// What the full reading says of a conversation (`analysis`, contracts/reading-full-v2.md), in the words of the page. Pure, no page in sight.
// Three states are told apart on purpose: the field is absent (the key is off: nothing is shown), it is null (an earlier reading: "not measured yet", never a zero), and it is there.

export const temperatureWords = {quente:"Quente", morno:"Morno", frio:"Frio", inconclusivo:"Inconclusivo", nao_aplicavel:"Não se aplica"};
export const temperatureTones = {quente:"red", morno:"amber", frio:"blue", inconclusivo:"gray", nao_aplicavel:"gray"};
/** The three that a row of a list carries; the other two are said in the card of the conversation. */
export const listTemperatures = ["quente", "morno", "frio"];
export const stageWords = {
  initial_contact:"Primeiro contato", service_started:"Atendimento iniciado", commercial_interest:"Interesse comercial", product_discussed:"Produto em conversa", price_or_proposal:"Preço ou proposta",
  objection_identified:"Objeção identificada", follow_up_promised:"Retorno combinado", waiting_business:"Esperando a empresa", waiting_customer:"Esperando o cliente", likely_conversion:"Compra provável", likely_loss:"Perda provável",
  unknown_outcome:"Desfecho incerto",
};
export const stepKindWords = {responder:"Responder", retomar:"Retomar a conversa", avancar:"Avançar a venda", tratar_objecao:"Tratar a objeção", sondar:"Sondar a necessidade", confirmar:"Confirmar", acompanhar:"Acompanhar", encerrar:"Encerrar", revisar:"Revisar"};
export const stepPriorityWords = {agora:"Agora", hoje:"Hoje", acompanhar:"Acompanhar", concluido:"Concluído", sem_acao:"Sem ação", revisar:"Revisar"};
export const quotedWords = {price_quoted:"Preço informado", proposal_total:"Total da proposta", monthly_fee:"Mensalidade"};
export const saleWords = {confirmed:"Venda confirmada na conversa", probable:"Venda provável", not_detected:"Nenhuma venda detectada", cancelled:"Venda cancelada", unknown:"Venda incerta"};

/** Where the field stands: "off" (absent: the key is off), "pending" (null: an earlier reading) or "ready". */
export const analysisState = item => !item || !("analysis" in item) ? "off" : item.analysis === null ? "pending" : "ready";
/** The temperature of the row of a list: only the three that have a colour; anything else, or no analysis, is nothing. */
export const rowTemperature = item => analysisState(item) === "ready" && listTemperatures.includes(item.analysis.temperature) ? item.analysis.temperature : null;
/** "Not commercial" only when the reading says so (`commercial === false`): null is "not known", and is never shown as not commercial. */
export const isNotCommercial = analysis => analysis?.commercial === false;
/** The wait, in the page's words, only when the API says a number: null is a risk without a wait, and says nothing. */
export const waitWords = minutes => !Number.isInteger(minutes) || minutes < 0 ? null : minutes < 60 ? minutes + " min" : minutes < 96 * 60 ? Math.floor(minutes / 60) + " h" : Math.floor(minutes / 1440) + " d";
/** The risk now: its explanation and its cause as the API wrote them. A null risk is "no risk now". */
export function riskView(analysis) {
  if (!analysis) return null;
  if (analysis.risk === null) return {has:false, text:"Sem risco agora.", cause:null, wait:null};
  // A reading that does not carry the risk (the Codex engine's shape) says nothing about it, never "no risk".
  if (!analysis.risk || typeof analysis.risk !== "object") return null;
  return {has:true, text:analysis.risk.explanation ?? "", cause:analysis.risk.cause?.name ?? null, wait:waitWords(analysis.waitMinutes)};
}
/**
 * The suggested message. Only `ready` has a text and a button; `writing` and `no_quota` say it in a line; `unavailable`, or no reply at all, is no card.
 * The text is only ever a draft: it goes to the composer, editable, and the person confirms the sending as for any message.
 */
export function replyView(analysis) {
  const reply = analysis?.reply;
  if (!reply) return {kind:"none"};
  if (reply.state === "ready" && typeof reply.text === "string" && reply.text.trim()) return {kind:"ready", text:reply.text};
  if (reply.state === "writing") return {kind:"note", text:"A Zoe está escrevendo a sugestão desta conversa. Ela aparece aqui sozinha em instantes."};
  if (reply.state === "no_quota") return {kind:"note", text:"Limite do mês atingido"};
  return {kind:"none"};
}
/** The messages a statement is built on, by the `externalId` of the evidence: the ones the page does not have are left out, never invented. */
export function citedMessages(ids, evidence) {
  const byId = new Map((evidence ?? []).map(message => [message.externalId, message]));
  return [...new Set(ids ?? [])].map(id => byId.get(id)).filter(Boolean);
}
