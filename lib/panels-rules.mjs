// The words and the address of the panels of the Central (the overview, the runs): pure, no page in sight.
import {periodParams, periods} from "./users-rules.mjs";
import {whenAgo} from "./staff-rules.mjs";

const day = /^\d{4}-\d\d-\d\d$/, pick = (value, list, fallback) => list.includes(value) ? value : fallback;
export const emptyPanel = {period:"30", from:"", to:""};

/** The window of the panel from the address: the same words as the users', and anything unknown is the default. */
export function panelFromHash(hash) {
  const params = new URLSearchParams(String(hash).split("?")[1] ?? ""), period = pick(params.get("periodo"), periods.map(x => x.value), "30");
  return {period, from:period === "custom" && day.test(params.get("de") ?? "") ? params.get("de") : "", to:period === "custom" && day.test(params.get("ate") ?? "") ? params.get("ate") : ""};
}
export function panelHash(base, state) {
  const params = new URLSearchParams();
  if (state.period !== "30") params.set("periodo", state.period);
  if (state.period === "custom") {if (state.from) params.set("de", state.from);if (state.to) params.set("ate", state.to);}
  const query = params.toString();
  return base + (query ? "?" + query : "");
}
export const overviewQuery = state => {const period = periodParams(state);return period ? "overview?" + period.join("&") : null;};

export const runStatusWords = {queued:"Na fila", running:"Em andamento", stalled:"Parada", completed:"Concluída", failed:"Com falha"};
export const runStatusTone = {queued:"grey", running:"green", stalled:"amber", completed:"green", failed:"red"};
export const stageWords = {ingest:"Lendo as conversas", analyze:"Classificando"};
/** The API marks only the last reading of the rhythm of a line: the others may have been asked or automatic, and the name does not say which. */
export const runKindWords = daily => daily ? "Leitura diária" : "Leitura";

/** How long an analysis takes, in the words of the V1: seconds, minutes, then hours. */
export function durationText(seconds) {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 90) return seconds + " s";
  if (seconds < 5400) return Math.round(seconds / 60) + " min";
  return (Math.round(seconds / 360) / 10).toLocaleString("pt-BR") + " h";
}
export const count = value => value === null || value === undefined ? "—" : value.toLocaleString("pt-BR");
/** An average per day from a total and the days it covers, rounded: the V1's "2.267 por dia, em média". */
export const perDay = (total, days) => days > 0 ? Math.round(total / days) : 0;

const connectionWords = {first_connected:"WhatsApp conectado", disconnected:"WhatsApp desconectado", recovered:"WhatsApp reconectado", archived:"WhatsApp arquivado", disconnect_requested:"Desconexão pedida", number_changed:"Número trocado"};
const supportWords = {support_inspect:"Acesso de suporte iniciado, só olhando", support_operate:"Acesso de suporte iniciado, operando", support_ended:"Acesso de suporte encerrado", support_expired:"Acesso de suporte expirou"};
const analysisWords = {completed:"Diagnóstico concluído", failed:"Diagnóstico com falha", running:"Diagnóstico em andamento", queued:"Diagnóstico na fila"};
export const eventKinds = {analysis:"Análise", connection:"Conexão", support:"Suporte"};
/** One recent event, as two lines: what happened, and where. */
export function eventLines(event) {
  if (event.kind === "analysis") return {title:analysisWords[event.status], detail:event.company + " · " + (event.conversations === 1 ? "1 conversa" : event.conversations.toLocaleString("pt-BR") + " conversas") + (event.error ? " · " + event.error : ""), tone:event.status === "failed" ? "red" : "green"};
  if (event.kind === "connection") return {title:connectionWords[event.action], detail:event.company + " · " + event.line, tone:["disconnected", "disconnect_requested"].includes(event.action) ? "amber" : "green"};
  return {title:supportWords[event.action], detail:(event.company ?? "Sem empresa") + " · " + event.staff, tone:"grey"};
}
export const eventWhen = at => ({ago:whenAgo(at), date:new Date(at).toLocaleString("pt-BR", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"})});

// ---- The runs (Processamentos, and Erros e alertas with only the ones that need a person) ----
export const runCuts = [{value:"", label:"Todas as situações"}, {value:"active", label:"Em andamento"}, {value:"completed", label:"Concluídas"}, {value:"attention", label:"Precisam de atenção"}];
export const runPeriods = [{value:"7", label:"Últimos 7 dias"}, {value:"14", label:"Últimos 14 dias"}, {value:"30", label:"Últimos 30 dias"}];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The cut, the period, the search, the page and the open run, from the address; the page of errors is always the cut of attention. */
export function runsFromHash(hash, attentionOnly = false) {
  const params = new URLSearchParams(String(hash).split("?")[1] ?? ""), status = pick(params.get("situacao"), ["active", "completed", "attention"], ""), days = Number(pick(params.get("dias"), ["7", "14", "30"], "30"));
  return {q:(params.get("busca") ?? "").slice(0, 80), status:attentionOnly ? "attention" : status, days, page:/^[1-9][0-9]{0,4}$/.test(params.get("pagina") ?? "") ? Number(params.get("pagina")) : 1, open:uuid.test(params.get("abrir") ?? "") ? params.get("abrir") : ""};
}
export function runsHash(base, state, attentionOnly = false) {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("busca", state.q.trim());
  if (state.status && !attentionOnly) params.set("situacao", state.status);
  if (state.days !== 30) params.set("dias", String(state.days));
  if (state.page > 1) params.set("pagina", String(state.page));
  if (state.open) params.set("abrir", state.open);
  const query = params.toString();
  return base + (query ? "?" + query : "");
}
export function runsQuery(state) {
  const params = ["days=" + state.days, "limit=20"];
  if (state.q.trim()) params.push("q=" + encodeURIComponent(state.q.trim()));
  if (state.status) params.push("status=" + state.status);
  if (state.page > 1) params.push("page=" + state.page);
  return "runs?" + params.join("&");
}
