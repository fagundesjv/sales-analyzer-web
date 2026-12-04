// "Motor da Zoe" of the Central ADM: the words of the stages, lanes and states of an AI call, the numbers of the window and the address of the call log. Pure.
export const motorTabs = [{id:"", label:"Agora"}, {id:"chamadas", label:"Chamadas de IA"}];
export const spans = [{value:"15m", label:"15 min"}, {value:"1h", label:"1 hora"}, {value:"24h", label:"24 horas"}];
export const stageWords = {classify:"Classificação", draft:"Sugestão de resposta", transcribe:"Transcrição de áudio", image:"Leitura de imagem", document:"Leitura de documento", chat:"Pergunte à Zoe", link:"Leitura de link"};
/** The short name of a stage, for its card. */
export const stageShort = {classify:"Classificação", draft:"Sugestão", transcribe:"Transcrição", image:"Imagem", document:"Documento", chat:"Pergunte à Zoe", link:"Links"};
export const laneWords = {principal:"Principal", reserve:"Reserva", shadow:"Teste paralelo"};
export const callStateWords = {settled:"Concluída", refused:"Recusada", indeterminate:"Sem resposta", reserved:"Em andamento"};
export const callTone = {settled:"green", refused:"red", indeterminate:"amber", reserved:"blue"};

export const percent = (part, whole) => whole ? Math.round((100 * part) / whole) + "%" : "—";
export function ms(value) {
  if (value === null || value === undefined) return "—";
  return value < 1000 ? value + " ms" : (value / 1000).toLocaleString("pt-BR", {maximumFractionDigits:value < 10000 ? 1 : 0}) + " s";
}
export const tokens = value => value === null || value === undefined ? "—" : Number(value).toLocaleString("pt-BR");
/** Small AI costs: below one cent the dollars would read "US$ 0,00", so they go in thousandths. */
export function smallDollars(micros) {
  if (micros === null || micros === undefined) return "—";
  const value = Number(micros) / 1e6;
  return "US$ " + value.toLocaleString("pt-BR", {minimumFractionDigits:value && value < 0.01 ? 3 : 2, maximumFractionDigits:value && value < 0.01 ? 3 : 2});
}

/** The routes of the window grouped by stage: the stage's totals first, then its provider × model × lane lines, the busiest first. */
export function byStage(routes) {
  const map = new Map();
  for (const r of routes) {
    const s = map.get(r.stage) ?? {stage:r.stage, calls:0, failed:0, reserve:0, costMicros:0, routes:[]};
    s.calls += r.calls;s.failed += r.refused + r.indeterminate;s.reserve += r.lane === "reserve" ? r.calls : 0;s.costMicros += Number(r.costMicros);s.routes.push(r);
    map.set(r.stage, s);
  }
  return [...map.values()].map(s => ({...s, costMicros:String(s.costMicros), routes:s.routes.sort((a, b) => b.calls - a.calls)})).sort((a, b) => b.calls - a.calls);
}

const filterKeys = ["stage", "provider", "state", "lane", "companyId", "failed"];
/** The address of the call log keeps its filters, so a link opens the same cut. */
export function callsFromHash(params) {
  return Object.fromEntries(filterKeys.map(k => [k, params.get(k) ?? ""]));
}
export function callsHash(f) {
  const q = new URLSearchParams(filterKeys.filter(k => f[k]).map(k => [k, f[k]])).toString();
  return "zoe/motor/chamadas" + (q ? "?" + q : "");
}
export function callsQuery(f, before) {
  const q = new URLSearchParams(filterKeys.filter(k => f[k]).map(k => [k, f[k]]));
  if (before) {q.set("beforeAt", before.createdAt);q.set("beforeId", before.id);}
  const s = q.toString();
  return "motor/calls" + (s ? "?" + s : "");
}

const MIN = 60000;
/**
 * "Saúde agora": the five limits of the engine (V1's thresholds, the same the server turns into alerts), each with its value and its state.
 * ok = inside the limit, warn = past the first, bad = past the second. Rates wait for 10 calls in the window.
 */
export function healthOf(data, now = Date.parse(data.at)) {
  const t = data.totals, q = data.queue, resolved = t.settled + t.failed;
  const rate = (part, whole, warn, bad) => whole < 10 ? "ok" : part / whole >= bad ? "bad" : part / whole >= warn ? "warn" : "ok";
  const oldest = q.oldestWaitingAt ? now - Date.parse(q.oldestWaitingAt) : 0, quiet = data.lastCallAt ? now - Date.parse(data.lastCallAt) : Infinity, waiting = q.queued + q.stalled;
  return [
    {id:"erros", label:"Erros de IA", value:resolved ? percent(t.failed, resolved) : "—", limit:"limite 5%", state:rate(t.failed, resolved, .05, .2)},
    {id:"reserva", label:"Modelo reserva", value:t.calls ? percent(t.reserve, t.calls) : "—", limit:"limite 20%", state:rate(t.reserve, t.calls, .2, .5)},
    {id:"tempo", label:"Tempo de resposta", value:ms(t.p95), limit:"95% até 60 s", state:t.p95 === null ? "ok" : t.p95 >= 120000 ? "bad" : t.p95 >= 60000 ? "warn" : "ok"},
    {id:"fila", label:"Fila de leituras", value:q.stalled ? q.stalled + (q.stalled === 1 ? " travada" : " travadas") : oldest ? Math.round(oldest / MIN) + " min" : "em dia", limit:"espera até 10 min",
      state:q.stalled > 0 || oldest >= 30 * MIN ? "bad" : oldest >= 10 * MIN ? "warn" : "ok"},
    {id:"atividade", label:"Atividade da Zoe", value:data.lastCallAt ? (quiet < MIN ? "agora" : Math.round(quiet / MIN) + " min") : "nenhuma", limit:"calada até 30 min com fila",
      state:waiting > 0 && quiet >= 30 * MIN ? "bad" : "ok"},
  ];
}
/** The word of the whole engine, from its worst limit. */
export function verdictOf(health) {
  const bad = health.filter(h => h.state === "bad").length, warn = health.filter(h => h.state === "warn").length;
  if (bad) return {tone:"red", word:"Com problema", detail:bad + warn === 1 ? "1 limite estourado" : bad + warn + " limites fora do normal"};
  if (warn) return {tone:"amber", word:"Atenção", detail:warn === 1 ? "1 limite perto do teto" : warn + " limites perto do teto"};
  return {tone:"green", word:"Saudável", detail:"todos os limites dentro do normal"};
}
/** The axis of the last hour: a label every 15 minutes, the rest blank. */
export const minuteLabel = (at, i) => i % 15 === 0 || i === 59 ? new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"}) : "";
