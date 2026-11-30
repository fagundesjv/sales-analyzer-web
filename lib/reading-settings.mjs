// How the Zoe analyses (contracts/reading-settings-v2.md): the words of each choice, why the server tightens it, and the picture of what a choice means.
// The person's choice is never erased: when the server reads less often, the screen says so and why, and the choice comes back by itself.
export const cadences = [5, 10, 15, 30, 60, 120, 360, 720, 1440];
export const windows = [7, 15, 30, 60, 90];
/** What the SKIP of the step stands for: the same as the default of the API. */
export const defaultChoice = {cadenceMinutes:60, dailyTime:"08:00", windowDays:7};
export const skipWords = "Se pular, a Zoe lê 7 dias e volta de hora em hora.";
export const closedHoursWords = "Com a loja fechada, no máximo de hora em hora.";

export const cadenceLabel = minutes => ({5:"5 min", 10:"10 min", 15:"15 min", 30:"30 min", 60:"1 hora", 120:"2 horas", 360:"6 horas", 720:"12 horas", 1440:"1 vez por dia"}[minutes] ?? minutes + " min");
/** "a cada 2 horas", "uma vez por dia". */
export const cadenceSaid = minutes => minutes >= 1440 ? "uma vez por dia" : "a cada " + cadenceLabel(minutes).replace("1 hora", "1 hora");
export const windowLabel = days => days === 7 ? "7 dias" : String(days);
export const windowSaid = days => days + " dias";

/** Why the server reads less often than the choice, in words (never a number of dollars, never the provider's name). */
export const reasonWords = {
  account_size:"o tamanho da conta pede um intervalo maior", trial_limit:"o teste cabe no limite de leitura", off_hours:"fora do horário da loja, de hora em hora", server_capacity:"muita gente lendo agora",
};
// The API says why only when the floor tightens the choice; otherwise a frequency off is said by what can cause it (the size of the account, or the trial).
export const blockedWords = {
  unknown:"O tamanho da conta ou o teste pedem um intervalo maior.",
  account_size:"O tamanho da conta pede um intervalo maior.", trial_limit:"No teste, a leitura precisa de um intervalo maior.", off_hours:"Fora do horário da loja, a leitura é de hora em hora.", server_capacity:"Muita gente lendo agora.",
};
/** "Lendo a cada 2 horas: o teste cabe no limite de leitura." — only when what holds now differs from the choice. */
export function effectiveLine(data) {
  const {effective, cadenceMinutes} = data;
  if (!effective || effective.cadenceMinutes === cadenceMinutes) return null;
  return "Lendo " + cadenceSaid(effective.cadenceMinutes) + (effective.reason ? ": " + reasonWords[effective.reason] + "." : ".");
}
/** The choice as the draft of the screen starts: what the API says is chosen. */
export const choiceOf = data => ({cadenceMinutes:data.cadenceMinutes, dailyTime:data.dailyTime || defaultChoice.dailyTime, windowDays:data.windowDays});
export const sameChoice = (a, b) => a.cadenceMinutes === b.cadenceMinutes && a.windowDays === b.windowDays && (a.cadenceMinutes !== 1440 || a.dailyTime === b.dailyTime);
export const timeOk = text => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(text ?? "");

/** "120 de 300 conversas lidas": gone when there is no conversation yet. */
export const coverageLine = coverage => coverage?.total > 0 ? coverage.read + " de " + coverage.total + " conversas lidas" : null;
const months = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dayWords = date => date.getDate() + " de " + months[date.getMonth()];
export const sinceLine = (name, at) => at ? name + ": mensagens desde " + dayWords(new Date(at)) : null;

// ---- The picture: the days read and the hours of the day ----
const DAY = 86400000;
/** The weeks of the calendar, Monday first, thirteen of them ending this week: the days inside the period are `in`, today is `today`, the rest `out`; days to come do not exist. */
export function heatmap(windowDays, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), weekday = (today.getDay() + 6) % 7, monday = new Date(today.getTime() - weekday * DAY), weeks = 13;
  const first = new Date(today.getTime() - (windowDays - 1) * DAY);
  return Array.from({length:weeks}, (_, w) => Array.from({length:7}, (_, d) => {
    const date = new Date(monday.getTime() + ((w - (weeks - 1)) * 7 + d) * DAY);
    if (date > today) return null;
    return {date, state:date.getTime() === today.getTime() ? "today" : date >= first ? "in" : "out"};
  }));
}
export const heatmapTitle = (windowDays, now = new Date()) => ({title:"Últimos " + windowDays + " dias", from:"De " + dayWords(new Date(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - (windowDays - 1) * DAY)) + " até hoje"});
/** The hours of a typical open day (the first one open): which of the 24 cells are inside the opening. `null` when the store has no hours. */
export function openHoursOf(hours, daySpan) {
  const span = (hours?.days ?? []).map(day => daySpan(day)).find(Boolean);
  if (!span) return null;
  return Array.from({length:24}, (_, h) => {const a = h * 60, b = a + 60;return (span.start < b && span.end > a) || (span.end > 1440 && (span.end - 1440) > a);});
}
/** The 24 cells of the day: a dot where a reading happens in that hour, and whether the store is open then. With a daily reading, only at its own time. */
export function dayStrip(cadenceMinutes, dailyTime, open) {
  const time = timeOk(dailyTime) ? Number(dailyTime.slice(0, 2)) * 60 + Number(dailyTime.slice(3)) : 480;
  const cells = Array.from({length:24}, (_, h) => ({hour:h, open:open ? open[h] : null,
    dot:cadenceMinutes >= 1440 ? Math.floor(time / 60) === h : cadenceMinutes < 60 || (h * 60) % cadenceMinutes === 0}));
  const total = cadenceMinutes >= 1440 ? 1 : Math.floor(1440 / cadenceMinutes);
  // Inside the opening: a daily reading counts if its hour is open; below an hour, every reading of every open hour; from an hour on, the readings that fall on an open hour.
  const inside = open ? (cadenceMinutes >= 1440 ? (open[Math.floor(time / 60)] ? 1 : 0) : cadenceMinutes < 60 ? cells.filter(cell => cell.open).length * Math.floor(60 / cadenceMinutes) : cells.filter(cell => cell.dot && cell.open).length) : null;
  return {cells, total, inside};
}
export const perDayLine = ({total, inside}) => total + (total === 1 ? " leitura" : " leituras") + " por dia" + (inside === null ? "" : ", " + inside + " com a loja aberta");
