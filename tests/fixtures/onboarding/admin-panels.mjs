// The panels of the Central (adm5), in memory, in the shape of the package's contract (openapi-adm7.json): the overview, and the runs that serve both "Processamentos" and "Erros e alertas".
// Everything is made up from what the companies of admin.mjs have. What the V2 does not store (the kind of the messages that are not text) comes null, never zero. Test values only.
const DAY = 86400000, today = () => new Date().toISOString().slice(0, 10), dayOf = (iso, plus = 0) => new Date(Date.parse(iso.slice(0, 10) + "T00:00:00Z") + plus * DAY).toISOString().slice(0, 10);
const dateLabel = day => day.slice(8, 10) + "/" + day.slice(5, 7) + "/" + day.slice(0, 4);
const errors = ["A leitura do histórico não terminou.", "O WhatsApp pediu uma nova conexão no meio da leitura.", "Limite de chamadas atingido; a leitura foi retomada duas vezes."];

export function createPanels({companies, hashOf, ago, attention, audit, people}) {
  const periodOf = params => {
    const to = today(), all = params.get("all") === "true", range = params.get("from"), count = Number(params.get("days") ?? 30);
    const earliest = dayOf(to, -119), from = all ? earliest : range ? params.get("from") : dayOf(to, -(Math.min(count, 365) - 1)), end = range ? params.get("to") ?? to : to;
    const span = Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / DAY) + 1;
    return {kind:all ? "all" : range ? "range" : "days", from, to:end, days:span, label:all ? "Todo o período" : range ? dateLabel(from) + " a " + dateLabel(end) : count === 1 ? "Hoje" : "Últimos " + count + " dias", bucket:span > 180 ? "month" : "day"};
  };
  // The runs: for every line, a handful over the last weeks; the ones the desk already knows to be failing, the ones running now, the rest completed.
  let cached = null;
  const runs = () => {
    if (cached) return cached;
    const list = [];
    for (const c of companies.values()) for (const [li, line] of c.lines.entries()) {
      const seed = hashOf(c.name + line.name), count = 3 + seed % 4;
      for (let i = 0; i < count; i++) {
        const age = 6 + i * 70 + seed % 40, created = ago(age), total = 40 + (seed + i * 13) % 160, started = ago(age - .1), finished = ago(age - .6);
        list.push({id:hashId(line.id, i), companyId:c.id, company:c.name, lineId:line.id, line:line.name, status:"completed", stage:"analyze", percent:100, conversations:total, conversationsTotal:total, messages:total * (6 + (seed + i) % 9), failures:0, attempts:1, error:null, daily:i % 2 === 1,
          createdAt:created, startedAt:started, updatedAt:finished, finishedAt:finished});
      }
    }
    // The failing readings of the desk are failed runs; the others that are going on: one running, one waiting, one stalled.
    for (const item of attention) {
      const mine = list.filter(x => x.lineId === item.lineId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (mine) Object.assign(mine, {status:item.active ? "running" : "failed", stage:item.stage === "history" ? "ingest" : "analyze", percent:item.progress, conversations:Math.round(mine.conversationsTotal * item.progress / 100), failures:item.active ? 0 : item.attempts, attempts:item.attempts, error:item.active ? null : item.error ?? errors[0], finishedAt:item.active ? null : mine.finishedAt, createdAt:item.createdAt, startedAt:item.createdAt, updatedAt:item.active ? new Date().toISOString() : item.finishedAt});
    }
    const live = [["Aurora Casa", "running", 64, "analyze"], ["Casa Verde Móveis", "queued", 0, "ingest"], ["Decor Sul", "running", 38, "ingest"], ["Sala & Cia", "stalled", 22, "ingest"]];
    for (const [name, status, percent, stage] of live) {
      const c = [...companies.values()].find(x => x.name === name), line = c?.lines[0];if (!line) continue;
      const mine = list.filter(x => x.lineId === line.id && x.status === "completed").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (mine) Object.assign(mine, {status, stage, percent, conversations:Math.round(mine.conversationsTotal * percent / 100), messages:status === "queued" ? null : mine.messages, attempts:status === "stalled" ? 2 : 1, failures:status === "stalled" ? 1 : 0, error:status === "stalled" ? errors[2] : null, finishedAt:null, startedAt:status === "queued" ? null : mine.startedAt, createdAt:ago(status === "queued" ? .3 : .8), updatedAt:ago(status === "stalled" ? 3 : .05)});
    }
    cached = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    // Completed older readings may have no persisted conversation counters.
    const uncounted=cached.find(x=>x.status==='completed');if(uncounted)Object.assign(uncounted,{conversations:0,conversationsTotal:0,messages:0});
    return cached;
  };
  const hashId = (lineId, i) => lineId.slice(0, 24) + String(i + 1).padStart(12, "0");
  const isActive = x => ["queued", "running"].includes(x.status), needsAttention = x => ["failed", "stalled"].includes(x.status);

  function runsRoute(url) {
    const p = url.searchParams, q = (p.get("q") ?? "").toLowerCase(), status = p.get("status"), days = Number(p.get("days") ?? 30), since = Date.now() - days * DAY, by = p.get("companyId");
    const list = runs().filter(x => (!q || x.company.toLowerCase().includes(q) || x.line.toLowerCase().includes(q)) && (!by || x.companyId === by) && Date.parse(x.createdAt) >= since
      && (!status || (status === "active" ? isActive(x) || x.status === "stalled" : status === "completed" ? x.status === "completed" : needsAttention(x))));
    const page = Number(p.get("page") ?? 1), limit = Math.min(100, Number(p.get("limit") ?? 20));
    return {total:list.length, page, limit, items:list.slice((page - 1) * limit, page * limit)};
  }
  function runRoute(id) {
    const run = runs().find(x => x.id === id);if (!run) return null;
    const at = iso => iso ? new Date(iso).toISOString().slice(11, 19) : "—", lines = ["Empresa: " + run.company + " · linha: " + run.line, "Criada " + at(run.createdAt) + " UTC, " + (run.daily ? "leitura diária" : "leitura sob demanda"), run.startedAt ? "Começou " + at(run.startedAt) + " UTC" : "Ainda na fila",
      "Etapa " + run.stage + " · " + run.percent + "% · " + run.conversations + " de " + run.conversationsTotal + " conversas", "Tentativas " + run.attempts + " · falhas " + run.failures];
    if (run.error) lines.push("Erro: " + run.error);
    if (run.finishedAt) lines.push("Terminou " + at(run.finishedAt) + " UTC com status " + run.status);
    return {run, log:lines.join("\n")};
  }

  function overviewRoute(url) {
    const period = periodOf(url.searchParams), from = Date.parse(period.from + "T00:00:00Z"), to = Date.parse(period.to + "T23:59:59Z");
    const all = runs(), done = all.filter(x => x.status === "completed" && x.finishedAt && Date.parse(x.finishedAt) >= from && Date.parse(x.finishedAt) <= to);
    const days = [];for (let day = period.from; day <= period.to; day = dayOf(day, 1)) days.push(day);
    const key = day => period.bucket === "month" ? day.slice(0, 7) + "-01" : day, keys = [...new Set(days.map(key))];
    const bucketOf = run => key(run.finishedAt.slice(0, 10));
    const messagesTotal = done.reduce((sum, x) => sum + (x.messages ?? 0), 0), conversationsTotal = done.reduce((sum, x) => sum + x.conversations, 0);
    const lines = [...companies.values()].flatMap(c => c.lines), live = all.filter(x => isActive(x) || x.status === "stalled");
    const connection = lines.map(line => ({id:line.id, kind:"connection", company:[...companies.values()].find(c => c.lines.includes(line)).name, line:line.name, action:line.status === "connected" ? "first_connected" : "disconnected", at:line.checkedAt}));
    const events = [...all.filter(x => x.finishedAt || x.status === "running").slice(0, 8).map(x => ({kind:"analysis", id:x.id, company:x.company, status:x.status === "stalled" ? "running" : x.status, conversations:x.conversations, error:x.error, at:x.finishedAt ?? x.updatedAt})),
      ...connection.slice(0, 5), ...audit.filter(x => ["support_start", "support_end"].includes(x.action)).slice(0, 5).map(x => ({kind:"support", id:"00000000-0000-4000-8000-" + String(x.id).padStart(12, "0"), company:x.workspaceId ? [...companies.values()].find(c => c.id === x.workspaceId)?.name ?? null : null, staff:x.staff.name, action:x.action === "support_end" ? "support_ended" : "support_inspect", at:x.at}))].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
    return {period, overview:{totalUsers:people().size, totalCompanies:companies.size, activeRuns:live.length, attentionRuns:all.filter(needsAttention).length, connectedWhatsapps:lines.filter(x => x.status === "connected").length, connectedCompanies:[...companies.values()].filter(c => c.lines.some(x => x.status === "connected")).length},
      analytics:{completedRuns:done.length, conversationsAnalyzed:conversationsTotal, messagesAnalyzed:messagesTotal, averageProcessingSeconds:done.length ? Math.round(done.reduce((sum, x) => sum + (Date.parse(x.finishedAt) - Date.parse(x.startedAt)) / 1000, 0) / done.length) : null,
        content:{text:messagesTotal, audio:null, image:null, document:null, video:null, other:null},
        daily:keys.map(k => {const mine = done.filter(x => bucketOf(x) === k);return {day:k, completedRuns:mine.length, conversations:mine.reduce((sum, x) => sum + x.conversations, 0), messages:mine.reduce((sum, x) => sum + (x.messages ?? 0), 0)};})},
      ongoing:live.slice(0, 20), events};
  }
  // The Zoe of every company: the switch, the state of the readings, when it read and when it reads next, and how many readings and calls it made. Nothing here is about what it read.
  function zoeRoute(url) {
    const p = url.searchParams, q = (p.get("q") ?? "").toLowerCase(), state = p.get("state"), view = p.get("view");
    const items = [...companies.values()].map(c => {
      const seed = hashOf(c.name), failing = attention.find(x => x.companyId === c.id && !x.active), connected = c.lines.filter(x => x.status === "connected").length, reading = c.lastReadingAt;
      const sw = c.situation === "paused" ? "pausado" : c.situation === "setup" ? "desligado" : c.situation === "suspended" ? "bloqueado" : "ligado";
      const late = reading && Date.now() - Date.parse(reading) > 36 * 3600000;
      const st = failing ? "tentando" : sw === "pausado" ? "pausado" : sw === "desligado" ? "desligado" : sw === "bloqueado" ? "bloqueado" : !reading ? (connected ? "primeira_leitura" : "sem_leitura") : late ? "atrasada" : connected < c.lines.length ? "parcial" : "acompanhando";
      const readings24h = sw === "ligado" ? connected * (1 + seed % 3) : 0, days = Array.from({length:14}, (_, i) => ({day:dayOf(today(), -(13 - i)), readings:sw === "ligado" ? connected * (hashOf(c.name + i) % 3) : 0}));
      return {id:c.id, name:c.name, managerName:c.manager?.name ?? null, switch:sw, state:st, needsAttention:["tentando", "atrasada", "sem_leitura"].includes(st), plan:{kind:c.situation === "exempt" ? "gratuito" : "mensal", endsAt:c.paidDay ? new Date(Date.parse(c.paidDay)).toISOString() : null}, situation:c.situation,
        cadenceMinutes:sw === "ligado" ? 1440 : null, windowDays:30, whatsapps:c.lines.length, whatsappsConnected:connected, lastReadingAt:reading, nextReadingAt:sw === "ligado" ? ago(-(2 + seed % 20)) : null, failingSince:failing ? failing.createdAt : null,
        readings24h, readings30d:days.reduce((sum, x) => sum + x.readings, 0) * 2, ai24h:readings24h * 3, ai30d:days.reduce((sum, x) => sum + x.readings, 0) * 6, requestedAt:c.request?.state === "open" ? c.request.requestedAt : null, days};
    });
    const shown = items.filter(x => (!q || x.name.toLowerCase().includes(q) || (x.managerName ?? "").toLowerCase().includes(q)) && (!state || (state === "atencao" ? x.needsAttention : x.state === state)) && (view !== "pedidos" || x.requestedAt !== null))
      .sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention) || a.name.localeCompare(b.name, "pt-BR"));
    return {at:new Date().toISOString(), totals:{companies:items.length, on:items.filter(x => x.switch === "ligado").length, readings24h:items.reduce((sum, x) => sum + x.readings24h, 0), ai24h:items.reduce((sum, x) => sum + x.ai24h, 0), attention:items.filter(x => x.needsAttention).length, requests:items.filter(x => x.requestedAt).length}, items:shown};
  }
  return {runsRoute, runRoute, overviewRoute, zoeRoute, runs, periodOf, attentionCount:() => runs().filter(needsAttention).length};
}
