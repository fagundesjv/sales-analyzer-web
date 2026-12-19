// The preview's "Motor da Zoe": a stable set of AI calls of the example companies, so the window, the alerts and the log have something to show.
const stages = ["classify", "draft", "transcribe", "image", "document", "chat", "link"];
const routes = {classify:["openai", "gpt-5.4-nano"], draft:["openai", "gpt-5.4-mini"], transcribe:["groq", "whisper-large-v3"], image:["gemini", "gemini-2.5-flash"], document:["gemini", "gemini-2.5-flash"], chat:["anthropic", "claude-sonnet-5-5"], link:["firecrawl", "scrape"]};
const weight = {classify:9, draft:4, transcribe:3, image:2, document:1, chat:1, link:1};

export function createMotor(companies) {
  const now = Date.now(), list = [...companies.values()], calls = [];
  let n = 0;
  for (let m = 0; m < 24 * 60; m += 1) for (const stage of stages) {
    const busy = m < 60 ? 1 : 0.15;
    if (((m * 7 + stage.length * 13) % 10) / 10 >= (weight[stage] / 10) * busy) continue;
    const c = list[(m + stage.length) % list.length], k = n++, lane = k % 23 === 0 ? "reserve" : k % 41 === 0 ? "shadow" : "principal";
    const state = k % 31 === 0 ? "refused" : k % 47 === 0 ? "indeterminate" : m === 0 && k % 3 === 0 ? "reserved" : "settled";
    const [provider, model] = lane === "reserve" ? ["anthropic", "claude-haiku-5-5"] : routes[stage], latency = state === "reserved" ? null : 400 + ((k * 397) % 5200) + (stage === "transcribe" ? 2500 : 0);
    const id = "00000000-0000-4000-8000-" + String(k).padStart(12, "0"), at = new Date(now - m * 60000 - (k % 50) * 1000).toISOString();
    calls.push({id, companyId:c.id, company:c.name, stage, detail:null, lane, provider, model, confirmedModel:state === "settled" ? model : null, state, retry:k % 37 === 0,
      inputTokens:state === "settled" ? 800 + (k * 53) % 3000 : null, outputTokens:state === "settled" ? 60 + (k * 17) % 400 : null, audioSeconds:stage === "transcribe" ? 12 + k % 90 : null,
      latencyMs:latency, httpStatus:state === "settled" ? 200 : state === "refused" ? 429 : null, error:state === "refused" ? "429: limite de requisições do fornecedor" : state === "indeterminate" ? "tempo esgotado sem resposta" : null,
      requestId:state === "settled" ? "req_" + k.toString(36) : null, costMicros:state === "settled" ? String(80 + (k * 31) % 2400) : null, reservedMicros:"3000", priceVersion:"catalog:2026-11", routeVersion:"4", valid:state === "settled" ? true : null,
      createdAt:at, resolvedAt:state === "reserved" ? null : new Date(Date.parse(at) + (latency ?? 0)).toISOString()});
  }
  // Newest first and, at the same time, the greater id first: the order the pages of the API follow.
  calls.sort((a, b) => a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1);
  const pct = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null;
  function now_(span, engine) {
    const since = Date.now() - {"15m":15, "1h":60, "24h":1440}[span] * 60000, w = calls.filter(c => Date.parse(c.createdAt) >= since), real = w.filter(c => c.lane !== "shadow");
    const lat = list_ => list_.map(c => c.latencyMs).filter(x => x !== null).sort((a, b) => a - b), sum = (l, f) => l.reduce((s, c) => s + f(c), 0);
    const groups = new Map();
    for (const c of w) {const key = [c.stage, c.provider, c.model, c.lane].join("|");groups.set(key, [...(groups.get(key) ?? []), c]);}
    const byRoute = [...groups.values()].map(g => ({stage:g[0].stage, provider:g[0].provider, model:g[0].model, lane:g[0].lane, calls:g.length, settled:g.filter(c => c.state === "settled").length,
      refused:g.filter(c => c.state === "refused").length, indeterminate:g.filter(c => c.state === "indeterminate").length, inFlight:g.filter(c => c.state === "reserved").length, retries:g.filter(c => c.retry).length,
      p50:pct(lat(g), .5), p95:pct(lat(g), .95), costMicros:String(sum(g, c => Number(c.costMicros ?? 0))), inputTokens:sum(g, c => c.inputTokens ?? 0), outputTokens:sum(g, c => c.outputTokens ?? 0), lastAt:g[0].createdAt}));
    const minute = Math.floor(Date.now() / 60000) * 60000;
    const series = Array.from({length:60}, (_, i) => {const at = minute - (59 - i) * 60000, inside = calls.filter(c => c.lane !== "shadow" && Date.parse(c.createdAt) >= at && Date.parse(c.createdAt) < at + 60000);
      return {at:new Date(at).toISOString(), calls:inside.length, failed:inside.filter(c => ["refused", "indeterminate"].includes(c.state)).length, reserve:inside.filter(c => c.lane === "reserve").length};});
    const totals = {calls:real.length, settled:real.filter(c => c.state === "settled").length, failed:real.filter(c => ["refused", "indeterminate"].includes(c.state)).length, inFlight:real.filter(c => c.state === "reserved").length,
      reserve:w.filter(c => c.lane === "reserve").length, shadow:w.filter(c => c.lane === "shadow").length, p50:pct(lat(real), .5), p95:pct(lat(real), .95), costMicros:String(sum(w, c => Number(c.costMicros ?? 0))), companies:new Set(w.map(c => c.companyId)).size};
    const alerts = [];
    if (engine.stalled > 0) alerts.push({kind:"leitura_travada", severity:"alta", title:engine.stalled + (engine.stalled === 1 ? " leitura travada" : " leituras travadas"), detail:"O processo parou de responder no meio. Ela volta para a fila sozinha; se repetir, abra em Processamentos.", place:"processamentos"});
    const resolved = totals.settled + totals.failed;
    if (resolved >= 10 && totals.failed / resolved >= .05) alerts.push({kind:"erros_ia", severity:totals.failed / resolved >= .2 ? "alta" : "media", title:Math.round(100 * totals.failed / resolved) + "% das chamadas de IA falharam", detail:totals.failed + " de " + resolved + " na janela. Veja quais etapas e fornecedores em Chamadas de IA.", place:"chamadas"});
    return {at:new Date().toISOString(), span, since:new Date(since).toISOString(), totals, byRoute, series, lastCallAt:calls[0].createdAt, lastSettledAt:calls.find(c => c.state === "settled").createdAt,
      queue:{queued:engine.queued, running:engine.running, stalled:engine.stalled, held:engine.held, oldestWaitingAt:engine.oldestWaitingAt}, alerts};
  }
  function log(params) {
    const f = Object.fromEntries(params.entries());
    let rows = calls.filter(c => (!f.stage || c.stage === f.stage) && (!f.provider || c.provider === f.provider) && (!f.state || c.state === f.state) && (!f.lane || c.lane === f.lane)
      && (!f.companyId || c.companyId === f.companyId) && (!f.failed || ["refused", "indeterminate"].includes(c.state)));
    // The lines before a moment, as the API compares them: the time first and, at the same time, the id.
    if (f.beforeAt) rows = rows.filter(c => c.createdAt < f.beforeAt || (c.createdAt === f.beforeAt && c.id < f.beforeId));
    return {items:rows.slice(0, 50), more:rows.length > 50, providers:[...new Set(calls.map(c => c.provider))].sort(), stages};
  }
  return {now:now_, log};
}
