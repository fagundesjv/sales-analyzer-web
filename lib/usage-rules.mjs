// The rules of the three pages of "Uso" of the Central: what each chart draws and how a company stands with its access. Pure, no page in sight.
import {plural} from "./staff-rules.mjs";

const HOUR = 3600000, DAY = 24 * HOUR;
/** The marks of an axis: whole and round (1, 2, 5, 10…), up to the first one over the highest bar, so the drawing fills its box. */
export function marksOf(most, lines = 5) {
  const raw = Math.max(1, most) / lines, power = 10 ** Math.floor(Math.log10(Math.max(1, raw))), unit = [1, 2, 5, 10].map(x => x * power).find(x => x >= raw) ?? power * 10;
  return Array.from({length:Math.max(2, Math.ceil(Math.max(1, most) / unit) + 1)}, (_, i) => i * unit);
}
/** The base over the period: how many people there were at the end of each day. A range that ended before today cannot say the total of then, so it counts from zero. */
export function baseOf(insights, today) {
  const current = insights.to >= today, start = current ? insights.total - insights.signups : 0;
  let n = start;
  return {current, start, end:start + insights.signups, points:insights.timeline.map(x => {n += x.signups;return {day:x.day, value:n, made:x.signups};})};
}
/** The steps of the activation with what was lost from one to the next. */
export const lostOf = steps => steps.map((x, i) => ({...x, lost:i === 0 || x.value === null || steps[i - 1].value === null ? 0 : Math.max(0, steps[i - 1].value - x.value)}));

export const measures = [{value:"tempo", label:"Tempo"}, {value:"conversas", label:"Conversas"}, {value:"ganhos", label:"Ganhos"}];
/** What the chart of the use draws for a measure, money in reais: the focus is a part of the use; concluded is not a part of opened, so those two stand side by side. */
export function seriesOf(measure, daily) {
  if (measure === "conversas") return {mode:"side", series:[{key:"opened", label:"Abertas", tone:"opened"}, {key:"concluded", label:"Concluídas", tone:"concluded"}], items:daily.map(x => ({day:x.day, opened:x.opened, concluded:x.concluded}))};
  if (measure === "ganhos") return {mode:"stack", series:[{key:"won", label:"Ganhos", tone:"won"}], items:daily.map(x => ({day:x.day, won:Number(x.wonCents) / 100}))};
  return {mode:"stack", series:[{key:"focus", label:"Em foco", tone:"focus"}, {key:"rest", label:"Fora do foco", tone:"rest"}], items:daily.map(x => ({day:x.day, focus:x.focusMs, rest:x.usageMs === null ? null : Math.max(0, x.usageMs - (x.focusMs ?? 0)), total:x.usageMs}))};
}
/** Long times lose the minutes: "410 h" is read at a glance, "409 h 53 min" is not. */
export function hoursText(ms) {
  if (ms === null || ms === undefined) return "—";
  const minutes = Math.round(ms / 60000);
  if (ms > 0 && minutes < 1) return "menos de 1 min";
  if (minutes < 60) return minutes + " min";
  if (minutes >= 6000) return Math.round(minutes / 60).toLocaleString("pt-BR") + " h";
  return Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + String(minutes % 60).padStart(2, "0") : "");
}
/** The shade of a day in the map of use, from 0 (nothing) to 4 (the most of the company); null is a day nobody measured. */
export const shadeOf = (value, most) => value === null || value === undefined ? null : value <= 0 ? 0 : Math.max(1, Math.ceil(4 * value / Math.max(1, most)));

// ---- Who is in, and who went quiet ----
export const accessCuts = [{value:"todas", label:"Todas"}, {value:"online", label:"Online"}, {value:"quietas", label:"Sem acesso"}];
// The days since something, counted as `whenAgo` counts them: the same access says the same number on every page.
const daysOf = past => past < 23.5 * HOUR ? 0 : Math.round(Math.round(past / HOUR) / 24);
/**
 * How a company stands: someone is in now, someone came lately, or nobody for two days or more. Without any signal it is quiet only after two days of measuring;
 * before that nobody can say.
 */
export function accessOf(company, presence, now) {
  const here = (presence?.online ?? []).filter(x => x.companyId === company.id), seen = [company.lastSeenAt, presence?.companies?.find(x => x.id === company.id)?.lastSeenAt].filter(Boolean).sort().at(-1) ?? null;
  if (here.length) return {kind:"online", people:here, seen, days:0, text:here.length === 1 ? here[0].name : plural(here.length, "pessoa online", "pessoas online")};
  const since = presence?.since ? Date.parse(presence.since) : null;
  if (!seen) {
    const days = since === null ? null : daysOf(now - since);
    return since !== null && now - since >= 2 * DAY ? {kind:"quiet", people:[], seen:null, days, text:"Nunca entrou"} : {kind:"unknown", people:[], seen:null, days:null, text:"Ainda sem medição"};
  }
  const past = Math.max(0, now - Date.parse(seen)), days = daysOf(past), quiet = past >= 2 * DAY;
  return {kind:quiet ? "quiet" : "lately", people:[], seen, days, text:quiet ? "Sem acesso há " + days + " dias" : days ? "Entrou há " + plural(days, "dia", "dias") : past < HOUR ? "Entrou há " + Math.max(1, Math.round(past / 60000)) + " min" : "Entrou há " + Math.round(past / HOUR) + " h"};
}
const order = {online:0, quiet:1, lately:2, unknown:3};
/** The companies in the order of who needs a look: those in now, then the longest quiet, then the rest by the last to come in. */
export function accessRows(companies, presence, now) {
  return companies.map(company => ({company, access:accessOf(company, presence, now)})).sort((a, b) => order[a.access.kind] - order[b.access.kind]
    || (a.access.kind === "online" ? b.access.people.length - a.access.people.length : a.access.kind === "quiet" ? b.access.days - a.access.days : String(b.access.seen ?? "").localeCompare(String(a.access.seen ?? ""))) || a.company.name.localeCompare(b.company.name, "pt-BR"));
}
export const inCut = (row, cut) => cut === "online" ? row.access.kind === "online" : cut === "quietas" ? row.access.kind === "quiet" : true;

const clock = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
/** The day and the hour (with its fraction) of a moment in São Paulo. */
export function dayHour(at) {
  const p = Object.fromEntries(clock.formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return {day:p.year + "-" + p.month + "-" + p.day, hour:Number(p.hour) + Number(p.minute) / 60, time:p.hour + ":" + p.minute};
}
/** The accesses drawn on a day of twenty-four hours: one line per person and day, with each time they came in. One that crosses midnight ends with its day. */
export function lanesOf(items) {
  const days = new Map();
  for (const x of items) {
    const from = dayHour(x.startedAt), to = dayHour(x.lastSeenAt), day = days.get(from.day) ?? new Map(), lane = day.get(x.personId) ?? {id:x.personId, name:x.name, email:x.email, role:x.role, spans:[]};
    const end = to.day > from.day ? 24 : Math.max(from.hour, to.hour);
    lane.spans.push({id:x.id, from:from.hour, to:end, text:from.time + " às " + to.time + (to.day > from.day ? " do dia seguinte" : "")});
    day.set(x.personId, lane);days.set(from.day, day);
  }
  return [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, lanes]) => ({day, lanes:[...lanes.values()].map(l => ({...l, spans:l.spans.sort((a, b) => a.from - b.from)}))}));
}
/** "Hoje", "Ontem" or the day of the week with its date. */
export function dayName(day, today) {
  const gap = Math.round((Date.parse(today) - Date.parse(day)) / DAY), date = day.slice(8, 10) + "/" + day.slice(5, 7);
  return gap === 0 ? "Hoje" : gap === 1 ? "Ontem" : new Date(day + "T12:00:00Z").toLocaleDateString("pt-BR", {weekday:"long", timeZone:"UTC"}).replace(/^./, x => x.toUpperCase()).replace("-feira", "") + ", " + date;
}
