// "Logs" of the Zoe's engine: the AI calls and the readings as lines of one log, newest first, in the manner of a database's log explorer. Pure.
import {callStateWords, laneWords, ms, stageWords as callStages} from "./motor-rules.mjs";
import {plural} from "./staff-rules.mjs";
import {runProgress} from "./run-progress-rules.mjs";
import {count, durationText, runKindWords, runStatusWords, stageWords as runStages} from "./panels-rules.mjs";

export const sources = [{value:"tudo", label:"Tudo"}, {value:"chamadas", label:"Chamadas de IA"}, {value:"leituras", label:"Leituras"}];
export const levels = {erro:"ERRO", aviso:"AVISO", ok:"OK", rodando:"RODANDO", info:"NA FILA"};
const callLevel = {settled:"ok", refused:"erro", indeterminate:"aviso", reserved:"rodando"};
const runLevel = {completed:"ok", failed:"erro", stalled:"aviso", running:"rodando", queued:"info"};

/** The "Tempo" of a line: a call in ms or seconds, a reading in minutes and hours. */
export const tookText = took => took === null || took === undefined ? "" : took < 60000 ? ms(took) : durationText(Math.round(took / 1000));
/** One AI call as a line. */
export function callLine(c) {
  const tags = [c.lane !== "principal" && laneWords[c.lane].toLowerCase(), c.retry && "segunda tentativa"].filter(Boolean);
  return {id:"c:" + c.id, source:"chamadas", at:c.createdAt, level:callLevel[c.state], warnLane:c.lane === "reserve", step:callStages[c.stage] ?? c.stage, company:c.company, companyId:c.companyId, took:c.latencyMs,
    cost:c.costMicros, text:c.error ? c.error : [c.provider + " / " + c.model, ...tags].join(" · "), raw:c};
}
/** One reading of a WhatsApp as a line. */
export function runLine(r) {
  // An end before the start is a wrong clock, not a time: it stays unmeasured.
  const from = r.startedAt ?? r.createdAt, span = r.finishedAt ? Date.parse(r.finishedAt) - Date.parse(from) : null, took = span !== null && span >= 0 ? span : null;
  const doing = r.status === "completed" ? (r.conversations ? plural(r.conversations, "conversa lida", "conversas lidas") : "sem conversas contabilizadas") : r.status === "queued" ? "esperando a vez" : runProgress(r).finalizing ? "finalizando" : (runStages[r.stage] ?? r.stage) + (r.percent === null ? "" : " · " + r.percent + "%");
  return {id:"l:" + r.id, source:"leituras", at:r.createdAt, level:runLevel[r.status], warnLane:false, step:runKindWords(r.daily), company:r.company, companyId:r.companyId, took, cost:null,
    text:r.error ? r.error : r.line + " · " + doing, raw:r};
}

/**
 * Two pages become one list without a hole: while a source still has older lines to bring, nothing older than its last line is shown,
 * because what is missing would belong between them.
 */
export function merge(parts) {
  const open = parts.filter(p => p.more && p.lines.length).map(p => p.lines.at(-1).at), floor = open.length ? open.reduce((a, b) => (a > b ? a : b)) : null;
  return parts.flatMap(p => p.lines).filter(l => floor === null || l.at >= floor).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : -1));
}
/** Which sources must bring more for the list to go on: the ones that stop it. */
export function nextSources(parts) {
  const open = parts.filter(p => p.more && p.lines.length), floor = open.map(p => p.lines.at(-1).at).sort().at(-1);
  return open.filter(p => p.lines.at(-1).at === floor).map(p => p.id);
}

const fold = text => String(text ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
/** The search reads what is loaded: the company, the step, the message, the ids, the model. */
export function searchLines(lines, q) {
  const needles = fold(q).split(/\s+/).filter(Boolean);
  if (!needles.length) return lines;
  return lines.filter(l => {const hay = fold([l.company, l.step, l.text, levels[l.level], l.raw.id, l.raw.requestId, l.raw.model, l.raw.provider, l.raw.line].join(" "));return needles.every(n => hay.includes(n));});
}

/** What only a reading has: it goes on, or it is done. "problema" is of both sources. */
export const readingCuts = [{value:"", label:"Todas as situações"}, {value:"andamento", label:"Em andamento"}, {value:"concluida", label:"Concluídas"}, {value:"problema", label:"Com problema"}];
const runStatus = {problema:"attention", andamento:"active", concluida:"completed"};
export const ofReading = nivel => nivel === "andamento" || nivel === "concluida";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i, pick = (value, list) => (list.includes(value) ? value : "");
/** The address keeps the cut, so a link opens the same lines. */
export function fromHash(params) {
  const at = params.get("ate") ?? "";
  const nivel = pick(params.get("nivel"), Object.keys(runStatus));
  return {fonte:ofReading(nivel) ? "leituras" : pick(params.get("fonte"), ["chamadas", "leituras"]) || "tudo", nivel, stage:pick(params.get("stage"), Object.keys(callStages)), provider:/^[a-z][a-z0-9_-]{0,39}$/.test(params.get("provider") ?? "") ? params.get("provider") : "",
    lane:pick(params.get("lane"), Object.keys(laneWords)), companyId:uuid.test(params.get("companyId") ?? "") ? params.get("companyId") : "", busca:(params.get("busca") ?? "").slice(0, 80), ate:at && !Number.isNaN(Date.parse(at)) ? at : "", abrir:uuid.test(params.get("abrir") ?? "") ? params.get("abrir") : ""};
}
export function toHash(f) {
  const q = new URLSearchParams();
  for (const key of ["fonte", "nivel", "stage", "provider", "lane", "companyId", "busca", "ate", "abrir"]) if (f[key] && f[key] !== "tudo") q.set(key, f[key]);
  return "zoe/motor/logs" + (q.size ? "?" + q : "");
}
/** A cut that only an AI call has leaves the readings out. */
export const showsRuns = f => f.fonte !== "chamadas" && !f.stage && !f.provider && !f.lane;
export const showsCalls = f => f.fonte !== "leituras";
export const emptyCut = {fonte:"tudo", nivel:"", stage:"", provider:"", lane:"", companyId:"", busca:"", ate:"", abrir:""};
/** The messages that repeat among the loaded problems, the most common first: what to look at before reading line by line. */
export function commonOf(lines, most = 4) {
  const by = new Map();
  for (const l of lines) if (l.raw.error) by.set(l.raw.error, (by.get(l.raw.error) ?? 0) + 1);
  return [...by].map(([text, n]) => ({text, n})).sort((a, b) => b.n - a.n || a.text.localeCompare(b.text, "pt-BR")).slice(0, most);
}
const LAST = "ffffffff-ffff-4fff-bfff-ffffffffffff";
export function callsPath(f, before) {
  const q = new URLSearchParams();
  for (const key of ["stage", "provider", "lane", "companyId"]) if (f[key]) q.set(key, f[key]);
  if (f.nivel === "problema") q.set("failed", "true");
  if (before) {q.set("beforeAt", before.createdAt);q.set("beforeId", before.id);}
  else if (f.ate) {q.set("beforeAt", f.ate);q.set("beforeId", LAST);}
  return "motor/calls" + (q.size ? "?" + q : "");
}
export function runsPath(f, page = 1) {
  const q = new URLSearchParams({days:"30", limit:"50", page:String(page)});
  if (f.nivel) q.set("status", runStatus[f.nivel]);
  if (f.companyId) q.set("companyId", f.companyId);
  return "runs?" + q;
}

/** The cost of one call is far below a cent: the dollars go with the digits that say something. */
export function callCost(micros) {
  const value = Number(micros ?? 0) / 1e6;
  if (!value) return "";
  return value < 0.00001 ? "< 0,00001" : value.toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:value < 0.01 ? 5 : 3});
}
/** The facts of a line for its detail, name and value; what does not exist is left out. */
export function factsOf(line) {
  const r = line.raw;
  if (line.source === "chamadas") return [["Fornecedor", r.provider], ["Modelo", r.confirmedModel && r.confirmedModel !== r.model ? r.model + " → " + r.confirmedModel : r.model], ["Via", laneWords[r.lane] + (r.retry ? " · segunda tentativa" : "")],
    ["Resposta", callStateWords[r.state] + (r.httpStatus ? " · HTTP " + r.httpStatus : "")], ["Tempo", r.latencyMs === null ? null : ms(r.latencyMs)], ["Custo", r.costMicros ? "US$ " + callCost(r.costMicros) : null],
    ["Tokens", r.inputTokens === null ? null : count(r.inputTokens) + " entrada · " + count(r.outputTokens ?? 0) + " saída"], ["Áudio", r.audioSeconds ? r.audioSeconds + " s" : null], ["Pedido", r.requestId], ["ID", r.id]].filter(([, v]) => v !== null && v !== undefined && v !== "");
  return [["WhatsApp", r.line], ["Situação", runStatusWords[r.status]], ["Etapa", runStages[r.stage] ?? r.stage], ["Progresso", r.percent === null ? null : r.percent + "%"],
    ["Conversas", r.conversationsTotal ? count(r.conversations) + " de " + count(r.conversationsTotal) : null], ["Mensagens", r.messages === null ? null : count(r.messages)], ["Tentativas", String(r.attempts)], ["Falhas", r.failures ? String(r.failures) : null],
    ["Duração", line.took === null ? null : durationText(Math.round(line.took / 1000))], ["ID", r.id]].filter(([, v]) => v !== null && v !== undefined && v !== "");
}
