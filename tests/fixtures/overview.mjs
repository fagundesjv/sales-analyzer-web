// Copy of sales-analyzer-backend src/overview.mjs (branch claude/conversas-filtros), for the local preview only. Keep equal.
// Resultados › Visão geral, as the V1's portal home (portal-home.tsx) and Zoe's overview: the cards with their days, the
// funnel from interest to sale, the rhythm per day, per WhatsApp/seller, the products, the team's work and Zoe's panel
// (value at risk, first reply, who waits, hot ones waiting, temperatures, the queue with its wait). Pure: it reads the rows
// the list already builds plus each conversation's timeline (direction and time of each message) and products.

const ZONE = "America/Sao_Paulo";
export const DAYS = [7, 15, 30, 60, 90];
const dayOf = (iso) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: ZONE }) : null);
const status = (row) => row.outcome?.status ?? "open";
const open = (row) => status(row) === "open";
const commercial = (row) => row.analysis?.commercial !== false && Boolean(row.analysis);
const interested = (row) => commercial(row) && row.analysis?.intent !== false;
const quoted = (row) => interested(row) && (Boolean(row.analysis?.quoted) || ["price_or_proposal", "likely_conversion"].includes(row.analysis?.stage));
const sold = (row) => status(row) === "won" || (open(row) && row.analysis?.sale?.status === "confirmed");
const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Minutes from the customer's first message to the team's first answer after it; null when nobody answered. */
export function firstReplyMinutes(timeline) {
  const first = (timeline ?? []).findIndex(([direction]) => direction === "inbound");
  if (first < 0) return null;
  const reply = timeline.slice(first + 1).find(([direction]) => direction === "outbound");
  if (!reply) return null;
  const minutes = (Date.parse(reply[1]) - Date.parse(timeline[first][1])) / 60000;
  return Number.isFinite(minutes) && minutes >= 0 ? minutes : null;
}

/** The days of the period, oldest first, in São Paulo. */
function daysBack(now, days) {
  return Array.from({ length: days }, (_, i) => dayOf(new Date(now - (days - 1 - i) * 86400000).toISOString()));
}

export function overview(rows, { days = 7, now = Date.now(), lines = [] }) {
  const period = new Set(daysBack(now, days));
  const inPeriod = rows.filter((row) => period.has(dayOf(row.lastAt)));
  const timeline = daysBack(now, days).map((day) => ({ day, conversations: 0, interested: 0, sales: 0, replies: [] }));
  const byDay = new Map(timeline.map((x) => [x.day, x]));
  for (const row of inPeriod) {
    const slot = byDay.get(dayOf(row.lastAt));
    slot.conversations += 1;
    if (interested(row)) slot.interested += 1;
    if (sold(row)) slot.sales += 1;
    const reply = firstReplyMinutes(row.timeline);
    if (reply !== null) slot.replies.push(reply);
  }
  const replies = inPeriod.map((row) => firstReplyMinutes(row.timeline)).filter((x) => x !== null);
  const funnel = [
    { id: "conversas", label: "Conversas", value: inPeriod.length },
    { id: "interesse", label: "Interesse", value: inPeriod.filter(interested).length },
    { id: "cotacao", label: "Cotação", value: inPeriod.filter(quoted).length },
    { id: "vendas", label: "Vendas", value: inPeriod.filter(sold).length },
  ];
  // Per WhatsApp line, with the person responsible for it.
  const lineName = new Map(lines.map((x) => [x.id, x]));
  const perLine = new Map();
  for (const row of inPeriod) {
    const entry = perLine.get(row.connectionId) ?? { id: row.connectionId, name: lineName.get(row.connectionId)?.name ?? "WhatsApp", owner: lineName.get(row.connectionId)?.owner ?? null, conversations: 0, atRisk: 0, sales: 0 };
    entry.conversations += 1;
    if (open(row) && row.analysis?.risk) entry.atRisk += 1;
    if (sold(row)) entry.sales += 1;
    perLine.set(row.connectionId, entry);
  }
  // Products as the customers named them, with how many conversations and sales each one had.
  const products = new Map();
  for (const row of inPeriod) for (const [key, label] of new Map((row.products ?? []).map((x) => String(x).trim()).filter(Boolean).reverse().map((x) => [x.toLowerCase(), x]))) {
    const entry = products.get(key) ?? { label, conversations: 0, sales: 0 };
    entry.conversations += 1;
    if (sold(row)) entry.sales += 1;
    products.set(key, entry);
  }
  // Zoe's panel: over every open conversation, not only the period's (what waits now).
  const openRows = rows.filter(open);
  const waiting = openRows.filter((row) => row.waitingSince).sort((a, b) => Date.parse(a.waitingSince) - Date.parse(b.waitingSince));
  const risky = openRows.filter((row) => row.analysis?.risk);
  const valueOf = (row) => row.value?.amountCents ?? row.analysis?.quoted?.amountCents ?? null;
  const temps = { quente: 0, morno: 0, frio: 0 };
  for (const row of openRows) if (commercial(row) && Object.hasOwn(temps, row.analysis.temperature)) temps[row.analysis.temperature] += 1;
  const waitMinutes = (row) => Math.max(0, (now - Date.parse(row.waitingSince)) / 60000);
  return {
    days,
    cards: {
      conversations: { value: inPeriod.length, series: timeline.map((x) => x.conversations) },
      interested: { value: funnel[1].value, series: timeline.map((x) => x.interested) },
      sales: { value: funnel[3].value, series: timeline.map((x) => x.sales) },
      firstReply: { minutes: median(replies), measured: replies.length, series: timeline.map((x) => median(x.replies)) },
    },
    funnel,
    rhythm: timeline.map(({ day, conversations, sales, replies: r }) => ({ day, conversations, sales, firstReply: median(r) })),
    perLine: [...perLine.values()].sort((a, b) => b.conversations - a.conversations),
    products: [...products.values()].sort((a, b) => b.conversations - a.conversations || b.sales - a.sales).slice(0, 40),
    team: { handled: inPeriod.filter((row) => !open(row) || !row.waitingSince).length, total: inPeriod.length },
    act: {
      noReturn: openRows.filter((row) => ["retomar", "acompanhar"].includes(row.analysis?.step?.kind)).length,
      atRisk: risky.length,
    },
    zoe: {
      valueAtRisk: risky.reduce((sum, row) => sum + (valueOf(row) ?? 0), 0),
      opportunitiesAtRisk: risky.length,
      waiting: waiting.length,
      waitingLate: waiting.filter((row) => waitMinutes(row) > 30).length,
      hotWaiting: waiting.filter((row) => row.analysis?.temperature === "quente").length,
      favorites: openRows.filter((row) => row.favorite).length,
      temperatures: temps,
      queue: waiting.slice(0, 8).map((row) => ({ id: row.id, title: row.displayName || row.title, summary: row.summary, waitMinutes: Math.round(waitMinutes(row)),
        valueCents: valueOf(row), temperature: commercial(row) ? row.analysis.temperature : null, connectionId: row.connectionId })),
    },
  };
}
