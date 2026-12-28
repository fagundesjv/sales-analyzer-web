// A Visão geral da Zoe, igual à da V1 (components/radar: zoe-band.ts, zoe-copy.ts, zoe-model.ts), sobre o que /v1/overview
// já manda (cards.firstReply e zoe.*). Puro: palavras, ordem e frações, sem o relógio do navegador. Carregado pelos testes em Node.

/** Uma espera passa a ser atraso depois de 30 min, como na V1. */
export const LATE_MINUTES = 30;
/** Quantas linhas a fila mostra (a V1 mostra 5 e "Ver os N"). */
export const LANE_ROWS = 5;
const MAX_WAIT_DOTS = 40, MAX_HOT_DOTS = 24;

const count = value => (value ?? 0).toLocaleString("pt-BR");
const plural = (n, one, many) => `${count(n)} ${n === 1 ? one : many}`;
const reais = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL", maximumFractionDigits:0});

/** A espera como a V1 escreve ("17 min", "3 h 10 min", "37 h 16 min", "3 dias"). */
export function waitLabel(minutes) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "—";
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  if (total < 48 * 60) return total % 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${Math.floor(total / 60)} h`;
  return `${Math.round(total / 1440)} dias`;
}

/** Onde a espera termina na régua, de 0 a 1: 30 min num quarto, 2 h na metade, 1 dia em três quartos, 3 dias enchem. */
const STOPS = [[0, 0], [30, 0.25], [120, 0.5], [1440, 0.75], [4320, 1]];
export function trackFraction(minutes) {
  if (!(minutes > 0)) return 0;
  if (minutes >= 4320) return 1;
  if (minutes <= 30) return (minutes / 30) * 0.25;
  const index = STOPS.findIndex(([stop]) => stop >= minutes);
  const [fromMinutes, fromFraction] = STOPS[index - 1], [toMinutes, toFraction] = STOPS[index];
  return fromFraction + (toFraction - fromFraction) * (Math.log(minutes / fromMinutes) / Math.log(toMinutes / fromMinutes));
}

/** As iniciais do avatar ("Helena Prado" → "HP"); sem letras, os dois últimos dígitos. */
export function initials(name = "") {
  const words = name.trim().split(/\s+/).filter(word => /\p{L}/u.test(word));
  if (!words.length) return name.replace(/\D/g, "").slice(-2);
  return `${words[0][0] ?? ""}${words.length > 1 ? words[words.length - 1][0] ?? "" : ""}`.toLocaleUpperCase("pt-BR");
}

/** O anel do avatar: "quente", "morno", "frio" ou "none". */
export const ringOf = temperature => ["quente", "morno", "frio"].includes(temperature) ? temperature : "none";

const hot = item => item?.temperature === "quente";

/** Quem espera, na ordem da V1: os quentes primeiro, depois quem espera há mais tempo. */
export function laneOrder(queue = []) {
  return [...queue].sort((a, b) => Number(hot(b)) - Number(hot(a)) || (b.waitMinutes ?? 0) - (a.waitMinutes ?? 0));
}

/**
 * O alerta da tela (V1, D59): "Esperando resposta" pulsa em âmbar enquanto alguém espera, mais rápido depois de 30 min;
 * "Quentes esperando" pulsa em vermelho-alaranjado enquanto um quente espera. Um só ritmo; o ponto da Zoe bate junto.
 */
export function screenAlert(zoe) {
  const wait = (zoe?.waitingLate ?? 0) > 0 ? "atrasado" : (zoe?.waiting ?? 0) > 0 ? "esperando" : "nenhum";
  const heat = (zoe?.hotWaiting ?? 0) > 0 ? "quente" : "nenhum";
  const tempo = wait === "atrasado" || heat === "quente" ? "rapido" : wait === "esperando" ? "lento" : null;
  return {wait, hot:heat, tempo, dot:heat === "quente" ? "quente" : wait === "nenhum" ? null : wait};
}

/**
 * As faixas do palco: com dois WhatsApps na fila, uma faixa por WhatsApp (o nome à direita); senão, uma faixa só.
 * Os cartões vêm na ordem em que chegam à linha: o mais urgente por último, ao lado da Zoe.
 */
export function stageLanes(cards = [], names = new Map()) {
  const ids = [...new Set(cards.map(item => item.connectionId ?? null))];
  if (ids.length !== 2) return [{key:"solo", name:null, cards}];
  return ids.map(id => ({key:String(id), name:names.get(id) ?? null, cards:cards.filter(item => (item.connectionId ?? null) === id)}));
}

/** A lista de conversas inclui as que já tiveram resposta. Só uma espera real ganha um relógio. */
export function stageResult(item) {
  if (item.waitMinutes == null) {
    const labels = {won:"Venda ganha", lost:"Venda perdida", resolved:"Resolvida"};
    return {tag:labels[item.status] ?? "Lida",value:null,tone:"plain",wait:null,late:false};
  }
  const late = (item?.waitMinutes ?? 0) > LATE_MINUTES;
  const value = item?.valueCents ? reais(item.valueCents) : null;
  return {tag:value ? null : "esperando", value, tone:"plain", wait:waitLabel(item?.waitMinutes ?? 0), late};
}

// The overview carries only a sample of the queue. Use the inbox's scoped UUID cursor,
// keeping just the fields painted on the belt, without downloading chat transcripts.
export async function overviewCards(request, signal) {
  const cards = new Map(), cursors = new Set(), now = Date.now();
  let cursor = null;
  do {
    signal.throwIfAborted();
    const page = await request("conversations?limit=100" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
    for (const row of page.items) {
      const status = row.outcome?.status ?? "open";
      const since = status === "open" && row.waitingSince ? Date.parse(row.waitingSince) : NaN;
      cards.set(row.id, {
        id:row.id, title:row.displayName || row.title, connectionId:row.connectionId,
        summary:row.summary?.slice(0,180), status,
        waitMinutes:Number.isFinite(since) ? Math.max(0,Math.round((now - since)/60000)) : null,
        temperature:row.analysis?.commercial !== false ? row.analysis?.temperature ?? null : null,
        valueCents:row.value?.amountCents ?? row.analysis?.quoted?.amountCents ?? null,
      });
    }
    cursor = page.nextCursor;
    if (cursor && cursors.has(cursor)) throw new Error("Página repetida");
    cursors.add(cursor);
  } while (cursor);
  return [...cards.values()];
}

/** A frase da Zoe sobre a fila: quem é o mais urgente e há quanto tempo espera. */
export function urgentLine(lane = [], total = lane.length) {
  const first = lane[0];
  if (!first) return {text:total > 0 ? `${plural(total, "cliente espera", "clientes esperam")} resposta.` : "Ninguém esperando resposta agora.", name:null};
  const wait = waitLabel(first.waitMinutes ?? 0);
  return {name:first.title || "Contato sem nome", why:hot(first) ? "está quente" : "escreveu por último", wait, late:(first.waitMinutes ?? 0) > LATE_MINUTES};
}

/** O próximo da fila que a linha verde visita sozinha (volta ao primeiro no fim). */
export const nextPick = (index, length) => length > 0 ? (index + 1) % length : 0;

/** As palavras e os números da faixa de números (V1 bandCopy), com o que a V2 mede. */
export function bandCopy({cards, zoe}) {
  const alert = screenAlert(zoe);
  const atRisk = zoe.opportunitiesAtRisk ?? 0, value = zoe.valueAtRisk ?? 0;
  const risk = value > 0
    ? {label:"Valor em risco", figure:reais(value), tone:"danger", count:plural(atRisk, "oportunidade", "oportunidades")}
    : atRisk > 0 ? {label:"Em risco", figure:count(atRisk), tone:"danger", count:atRisk === 1 ? "conversa sem valor identificado" : "conversas sem valor identificado"}
    : {label:"Valor em risco", figure:reais(0), tone:"success", count:"nenhuma oportunidade em risco"};
  const reply = cards?.firstReply ?? {}, minutes = Number.isFinite(reply.minutes) ? reply.minutes : null, measured = reply.measured ?? 0;
  const hotWaits = (zoe.queue ?? []).filter(hot).map(item => item.waitMinutes ?? 0);
  const hottest = hotWaits.length ? Math.max(...hotWaits) : null;
  const temps = zoe.temperatures ?? {}, parts = [["quente", "quente", "quentes"], ["morno", "morno", "mornos"], ["frio", "frio", "frios"]]
    .map(([key, one, many]) => ({key, total:temps[key] ?? 0, text:`${count(temps[key] ?? 0)} ${(temps[key] ?? 0) === 1 ? one : many}`}));
  const total = parts.reduce((sum, part) => sum + part.total, 0);
  const late = zoe.waitingLate ?? 0, waiting = zoe.waiting ?? 0, hotWaiting = zoe.hotWaiting ?? 0;
  return {
    alert,
    risk:{...risk, name:`${risk.label}: ${risk.figure}, ${risk.count}`},
    response:{figure:waitLabel(minutes), late:(minutes ?? 0) > LATE_MINUTES, fraction:minutes === null ? null : trackFraction(minutes),
      line:minutes === null ? "ainda não medido" : plural(measured, "resposta medida", "respostas medidas")},
    waiting:{figure:count(waiting), late, line:late > 0 ? `há mais de ${LATE_MINUTES} min` : waiting > 0 ? `nenhum acima de ${LATE_MINUTES} min` : "ninguém esperando",
      dots:{shown:Math.min(waiting, MAX_WAIT_DOTS), amber:Math.min(late, MAX_WAIT_DOTS), more:Math.max(0, waiting - MAX_WAIT_DOTS)}},
    hot:{figure:count(hotWaiting), line:hotWaiting === 0 ? "nenhum quente esperando" : hottest === null ? "esperando resposta" : "maior espera",
      wait:hotWaiting && hottest !== null ? waitLabel(hottest) : null, late:(hottest ?? 0) > LATE_MINUTES,
      dots:{shown:Math.min(hotWaiting, MAX_HOT_DOTS), more:Math.max(0, hotWaiting - MAX_HOT_DOTS)}},
    favorites:{figure:count(zoe.favorites ?? 0), line:(zoe.favorites ?? 0) > 0 ? "prioridades da equipe" : "Marque conversas para priorizar"},
    temperature:{line:plural(total, "conversa de venda", "conversas de venda"), parts, total},
  };
}
