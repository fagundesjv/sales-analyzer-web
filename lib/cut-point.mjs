// The cut point, drawn from what the API says. The rules are those of the V1 (inbox-pace.tsx, inbox-cutoff.ts, zoe-pace-credit.tsx); nothing is measured here.
const zone = "America/Sao_Paulo";
const clockFormat = new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:zone,hourCycle:"h23"});
const dayFormat = new Intl.DateTimeFormat("en-CA",{timeZone:zone});
const dateFormat = new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",timeZone:zone});
const whole = new Intl.NumberFormat("pt-BR");
const time = at => Date.parse(at);

export const clock = at => clockFormat.format(new Date(at));
/** "09:35" today, "ontem · 09:35", "03/11 · 09:35" before that. */
export function whenText(at, now) {
  const day = dayFormat.format(new Date(at)), today = dayFormat.format(new Date(now)), yesterday = dayFormat.format(new Date(time(now) - 86400000));
  return day === today ? clock(at) : day === yesterday ? "ontem · " + clock(at) : dateFormat.format(new Date(at)) + " · " + clock(at);
}
/** "45 min", "6 h", "1 h 30", "2 dias": the cut in the fewest words. */
export function shortDuration(minutes) {
  const total = Math.max(1,Math.round(minutes));
  if (total < 60) return total + " min";
  if (total < 1440) {
    const hours = Math.floor(total / 60), rest = total % 60;
    return rest ? hours + " h " + String(rest).padStart(2,"0") : hours + " h";
  }
  const days = Math.round(total / 1440);
  return days + (days === 1 ? " dia" : " dias");
}
/** "2026-11-03" is "03/11". */
export const shortDate = day => day.slice(5,10).split("-").reverse().join("/");
export const plural = (count, one, many) => whole.format(count) + " " + (count === 1 ? one : many);
/** Whole reais: the card is read at a glance. */
export const reais = cents => "R$ " + whole.format(Math.round(cents / 100));

/** The newest cycle that already began: where the conversation stands now. */
const cycleAt = (cycles, now) => [...cycles].reverse().find(cycle => time(cycle.start) <= time(now)) ?? null;

/**
 * Which cuts are drawn in the thread: where something happened after the cut, or at the end of a conversation still open.
 * A sale closed before its cut needs no line after it.
 */
export function paceMarks({cutPoint, messages, now}) {
  const minutes = cutPoint?.minutes, cycles = cutPoint?.cycles ?? [];
  if (!(minutes > 0) || !cycles.length) return {minutes:null,marks:[]};
  const current = cycleAt(cycles,now), sale = cutPoint.credit?.saleAt ?? null;
  const marks = cycles.filter((cycle, index) => {
    const cut = time(cycle.cutAt), until = time(cycles[index + 1]?.start ?? now);
    if (cut > Math.min(time(now),until)) return false;
    return messages.some(message => time(message.at) > cut && time(message.at) < until) || (cycle === current && !(sale && time(sale) >= time(cycle.start)));
  });
  return {minutes,marks};
}

/**
 * The thread with its lines. Each mark goes before the first message after it; one that nobody passed yet closes the thread.
 * The green line of the store's pace sits at its exact instant, and what came after it carries the impact.
 */
export function threadRows(messages, {marks = [], cutoff = null} = {}) {
  const markers = [...marks.map(cycle => ({kind:"corte",key:"corte-" + cycle.cutAt,at:cycle.cutAt,cycle})),
    ...(cutoff ? [{kind:"linha",key:"linha-" + cutoff.at,at:cutoff.at,cutoff}] : [])].sort((a, b) => time(a.at) - time(b.at));
  const rows = [];
  let next = 0;
  for (const entry of messages) {
    while (next < markers.length && time(entry.at) > time(markers[next].at)) rows.push(markers[next++]);
    rows.push({kind:"mensagem",key:entry.key,entry,impact:Boolean(cutoff) && time(entry.at) > time(cutoff.at)});
  }
  for (; next < markers.length; next += 1) rows.push(markers[next]);
  const line = rows.find(row => row.kind === "linha");
  if (line) line.empty = !messages.some(entry => time(entry.at) > time(cutoff.at));
  return rows;
}

export const emptyAfterCut = cutoff => cutoff.answered ? "Nada registrado depois do corte." : "Nada registrado depois do corte: o cliente segue esperando.";
/** The thread reads oldest first, so what the V1 says "above" the line is below it here. */
export const impactText = (cutoff, assistant = "Zoe") => cutoff.habit + " Depois desta linha é onde a " + assistant + " gera impacto.";
/** A conversation that goes from one day to the next says the day of the cut too, as the green line does. */
export const spansDays = messages => messages.length > 1 && dayFormat.format(new Date(messages[0].at ?? messages[0].occurredAt ?? messages[0].createdAt)) !== dayFormat.format(new Date(messages.at(-1).at ?? messages.at(-1).occurredAt ?? messages.at(-1).createdAt));
export const pillText = (cycle, withDate = false) => "Ponto de corte · " + (withDate ? dateFormat.format(new Date(cycle.cutAt)) + " · " : "") + clock(cycle.cutAt);
export const pillLabel = (cycle, minutes, assistant = "Zoe", withDate = false) => "Ponto de corte " + (withDate ? "em " + dateFormat.format(new Date(cycle.cutAt)) + " " : "") + "às " + clock(cycle.cutAt) + ": " + shortDuration(minutes) + " de conversa, quanto duravam as que não fechavam. A partir daqui, venda com a " + assistant + ".";

/** The words of the card, from what the API says; nothing is added up and nothing is guessed. */
export function cardText(snapshot) {
  const {cut, split, credit, period} = snapshot;
  if (!cut) return null;
  const {basis} = cut, usual = shortDuration(cut.minutes), neverBack = split?.abandoned ?? null;
  const how = "O ponto de corte é " + usual + ": é quanto durava, em média, uma conversa desta empresa que terminava sem venda (do primeiro contato à última mensagem do vendedor, até ficar " + basis.silenceHours + " h parada). Venda que fecha depois desse tempo foi recuperada: a conversa já tinha passado do ponto em que costuma se perder."
    + (basis.conversations > 0 ? " Medido em " + plural(basis.conversations,"conversa","conversas") + " de " + shortDate(basis.from) + " a " + shortDate(basis.to) + ", antes da Zoe" + (neverBack !== null ? "; " + neverBack + "% delas foram abandonadas: o vendedor não retomou e o cliente não voltou." : ".") : "");
  const tag = cut.status === "fixo" ? "fixado em " + shortDate(cut.fixedAt) : basis.conversations > 0 ? "provisório · " + plural(basis.conversations,"conversa","conversas") : "sem histórico antes da Zoe";
  return {usual,neverBack,how,tag,provisional:cut.status !== "fixo",
    period:credit ? "vendas de " + shortDate(period.from) + " a " + shortDate(period.to) : null,
    zoe:credit && {label:(credit.zoe.sales === 1 ? "1 venda recuperada" : plural(credit.zoe.sales,"venda","vendas") + " recuperadas") + " depois do corte",value:reais(credit.zoe.cents)},
    team:credit && {label:(credit.team.sales === 1 ? "1 venda fechada" : plural(credit.team.sales,"venda","vendas") + " fechadas") + " antes do corte",value:reais(credit.team.cents)},
    split:split && {title:"Das " + whole.format(split.conversations) + " conversas que pararam sem venda antes da Zoe:",abandoned:split.abandoned + "% abandonadas",seller:split.seller + "% o vendedor retomou",customer:split.customer + "% o cliente voltou sozinho"}};
}

/** On a row of a list: what passed and whether anyone answered, in two words that say it. */
export const markText = cutoff => "Passou do tempo · " + (cutoff.answered ? "respondida" : "esperando");

/** The periods of the card, as the V1 offers them. The API accepts exactly these. */
export const periods = [7, 15, 30, 60, 90];
export const periodLabel = days => days + " dias";

/**
 * The conversation in one line at the top of the reading (V1, inbox-pace.tsx PaceSummary): whose sale it was, or which side of the cut it is on, and the cut's time.
 * "Zoe 2/5", the count of the store's messages that left through the assistant, needs a mark on each message that the API does not send yet: it is not drawn.
 */
export function summaryText(cutPoint, now, assistant = "Zoe") {
  if (!cutPoint) return null;
  const credit = cutPoint.credit ?? null, current = [...(cutPoint.cycles ?? [])].reverse().find(cycle => time(cycle.start) <= time(now)) ?? null;
  const cycle = credit ? {start:credit.cycleStart, cutAt:credit.cutAt} : current;
  if (!cycle) return null;
  const by = credit?.by ?? null, sale = by && by !== "unknown", passed = time(now) > time(cycle.cutAt);
  return {
    by, tone:by === "zoe" || (!by && passed) ? "green" : "gray",
    title:by === "zoe" ? "Ganho com a " + assistant : by === "team" ? "Ganho da equipe" : passed ? "Depois do corte" : "Antes do corte",
    when:sale || passed ? "corte " + clock(cycle.cutAt) : "corte em " + shortDuration((time(cycle.cutAt) - time(now)) / 60000),
    explain:"Ponto de corte: " + shortDuration(cutPoint.minutes) + " de conversa. É quanto duravam, em média, as conversas desta empresa que não fecharam. Uma venda depois dele conta com a " + assistant + ", quem quer que tenha mandado a mensagem.",
  };
}
