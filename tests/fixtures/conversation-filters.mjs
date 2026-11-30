// Copy of sales-analyzer-backend src/conversation-filters.mjs (branch claude/conversas-filtros), for the local preview only. Keep equal.
// The filters of Conversas, as the V1 has them (lib/radar/inbox-filters.ts): one rule per filter, the same rule for the
// list and for its count. Pure: it reads the rows the list already builds (analysis, wait, outcome, cut) plus four facts
// of the conversation's messages (first and last message, a PDF or an image sent by the customer).

export const FILTERS = [
  "todas", "precisam", "esperando", "quentes_esperando", "esperando_30", "em_risco", "passou_do_corte", "follow_up",
  "hoje", "novos_hoje", "vendas_hoje", "vendas", "quentes", "mornos", "frios", "sem_temperatura",
  "ganhos", "perdidos", "resolvidos", "anexos_cliente", "pdf_cliente", "imagem_cliente",
];
export const PERIODS = { "24h": 24, "48h": 48, "7d": 7 * 24, "30d": 30 * 24 };
const LATE_MINUTES = 30;
const ZONE = "America/Sao_Paulo";

const dayOf = (iso) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: ZONE }) : null);
const status = (row) => row.outcome?.status ?? "open";
const open = (row) => status(row) === "open";
const temperature = (row) => (row.analysis && row.analysis.commercial !== false ? row.analysis.temperature : null);
const waiting = (row) => open(row) && Boolean(row.waitingSince);
const waitMinutes = (row, now) => (row.waitingSince ? (now - Date.parse(row.waitingSince)) / 60000 : null);
const sold = (row) => status(row) === "won" || (open(row) && row.analysis?.sale?.status === "confirmed");
const followUp = (row) => open(row) && ["retomar", "acompanhar"].includes(row.analysis?.step?.kind) && ["agora", "hoje"].includes(row.analysis?.step?.priority);

/** One rule per filter. `now` is a number (ms); `today` the day in São Paulo. */
const RULES = {
  todas: () => true,
  // The Radar's queue: what the reading marked as high priority and is still open.
  precisam: (row) => open(row) && row.priority === "high",
  esperando: (row) => waiting(row),
  quentes_esperando: (row) => waiting(row) && temperature(row) === "quente",
  esperando_30: (row, c) => waiting(row) && waitMinutes(row, c.now) > LATE_MINUTES,
  em_risco: (row) => open(row) && Boolean(row.analysis?.risk),
  passou_do_corte: (row) => open(row) && row.passedCut === true,
  follow_up: (row) => followUp(row),
  hoje: (row, c) => dayOf(row.lastAt) === c.today,
  novos_hoje: (row, c) => dayOf(row.firstAt) === c.today,
  vendas_hoje: (row, c) => sold(row) && dayOf(row.lastAt) === c.today,
  vendas: (row) => sold(row),
  quentes: (row) => temperature(row) === "quente",
  mornos: (row) => temperature(row) === "morno",
  frios: (row) => temperature(row) === "frio",
  sem_temperatura: (row) => temperature(row) === "inconclusivo",
  ganhos: (row) => status(row) === "won",
  perdidos: (row) => status(row) === "lost",
  resolvidos: (row) => status(row) === "resolved",
  anexos_cliente: (row) => row.clientPdf === true || row.clientImage === true,
  pdf_cliente: (row) => row.clientPdf === true,
  imagem_cliente: (row) => row.clientImage === true,
};

/** Who waits comes in the order of the wait (the longest first); the rest, the newest message first. */
const URGENT = new Set(["precisam", "esperando", "quentes_esperando", "esperando_30", "em_risco", "follow_up", "passou_do_corte", "quentes", "mornos", "frios", "sem_temperatura"]);
const STEP = { agora: 0, hoje: 1 }, HEAT = { quente: 0, morno: 1, frio: 2 };
const newest = (a, b) => (Date.parse(b.lastAt ?? "") || 0) - (Date.parse(a.lastAt ?? "") || 0) || a.id.localeCompare(b.id);
const urgent = (a, b) => (STEP[a.analysis?.step?.priority] ?? 2) - (STEP[b.analysis?.step?.priority] ?? 2)
  || (HEAT[temperature(a)] ?? 3) - (HEAT[temperature(b)] ?? 3)
  || (Date.parse(a.waitingSince ?? "") || Infinity) - (Date.parse(b.waitingSince ?? "") || Infinity) || newest(a, b);

export function withinPeriod(row, period, now) {
  if (!period) return true;
  const at = Date.parse(row.lastAt ?? "");
  return Number.isFinite(at) && now - at <= PERIODS[period] * 3600000 && now >= at;
}

/** The list of a filter over the rows (already narrowed by line, search, favourite), its counts, and one page. */
export function filterConversations(rows, { filter = "todas", period = null, now = Date.now(), offset = 0, limit = 50 }) {
  const context = { now, today: dayOf(new Date(now).toISOString()) };
  const base = rows.filter((row) => withinPeriod(row, period, now));
  const counts = Object.fromEntries(FILTERS.map((id) => [id, base.filter((row) => RULES[id](row, context)).length]));
  const matching = base.filter((row) => RULES[filter](row, context)).sort(URGENT.has(filter) ? urgent : newest);
  const items = matching.slice(offset, offset + limit);
  return { items, counts, total: matching.length, nextCursor: offset + limit < matching.length ? String(offset + limit) : null };
}
