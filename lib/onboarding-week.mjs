import {daySpan, isWholeDay, weekdays} from "./company-profile.mjs";

export const shortDays = ["seg","ter","qua","qui","sex","sáb","dom"];
const hour = text => Number(text.slice(0,2)) + "h" + (text.endsWith(":00") ? "" : text.slice(3));
const said = day => isWholeDay(day) ? "24 horas" : hour(day.start) + " às " + hour(day.end);
const span = day => !day.open ? "Fechado" : isWholeDay(day) ? "24 horas" : day.start + " às " + day.end;
// Consecutive days with the same hours read as one line.
export function groupsOf(days) {
  const list = [];
  days.forEach((day,i) => {
    const text = span(day) + (day.open && day.pause ? ", intervalo " + day.pauseStart + " às " + day.pauseEnd : "");
    const last = list.at(-1);
    if (last?.text === text) last.to = i;
    else list.push({from:i,to:i,text,open:day.open});
  });
  return list.map(({from,to,text,open}) => ({text,open,days:from === to ? weekdays[from] : weekdays[from] + (to - from === 1 ? " e " : " a ") + weekdays[to].toLowerCase()}));
}
/** "Segunda a sexta, 8h às 18h": only what is open, in one short line. */
export function hoursLine(draft) {
  if (!draft) return "";
  const runs = [];
  draft.days.forEach((day,i) => {
    if (!daySpan(day)) return;
    const text = said(day);
    const last = runs.at(-1);
    if (last && last.text === text && last.to === i - 1) last.to = i;
    else runs.push({from:i,to:i,text});
  });
  const name = ({from,to}) => from === to ? weekdays[from] : weekdays[from] + (to - from === 1 ? " e " : " a ") + weekdays[to].toLowerCase();
  if (!runs.length) return "";
  if (runs.length > 2) return runs.length + " horários na semana";
  return runs.map(run => name(run) + ", " + run.text).join("; ");
}
/** The same hours for every open day, with no break: the case that fits in two fields and seven days. */
export function simpleHours(draft) {
  const open = draft.days.filter(day => day.open), base = open[0] || draft.days[0];
  const same = open.every(day => day.start === base.start && day.end === base.end && !day.pause);
  return same ? {start:base.start,end:base.end,days:draft.days.map(day => day.open)} : null;
}

// ---- The week as a picture
/** Open stretches of each day in minutes. What runs past midnight is painted on the day after, and what cannot be read is not painted. */
export function openStretches(days) {
  const week = days.map(() => []);
  const put = (i, a, b) => {
    if (a < 1440) week[i].push([a,Math.min(b,1440)]);
    if (b > 1440) week[(i + 1) % week.length].push([Math.max(a,1440) - 1440,b - 1440]);
  };
  days.forEach((day,i) => {
    const span = daySpan(day);
    if (!span) return;
    if (!span.pause) return put(i,span.start,span.end);
    if (span.pause[0] > span.start) put(i,span.start,span.pause[0]);
    if (span.end > span.pause[1]) put(i,span.pause[1],span.end);
  });
  // The night of one day can meet the morning of the next: what touches is one stretch.
  return week.map(list => list.sort((x,y) => x[0] - y[0]).reduce((all,[a,b]) => {
    const last = all.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1],b);
    else all.push([a,b]);
    return all;
  },[]));
}
/** One line per hour, from one before the first opening to four after the last closing, never less than twelve. */
export function hoursGrid(days) {
  const week = openStretches(days), all = week.flat();
  const first = all.length ? Math.min(...all.map(x => x[0])) : 480, last = all.length ? Math.max(...all.map(x => x[1])) : 1080;
  let from = Math.max(0,Math.floor(first / 60) - 1), to = Math.min(24,Math.ceil(last / 60) + 4);
  if (to - from < 12) to = Math.min(24,from + 12);
  if (to - from < 12) from = Math.max(0,to - 12);
  const rows = Array.from({length:to - from},(_,k) => {
    const at = (from + k) * 60;
    return {hour:from + k,cells:week.map(stretches => stretches.map(([a,b]) => [Math.max(a,at),Math.min(b,at + 60)]).filter(([a,b]) => b > a)
      .map(([a,b]) => [(a - at) / 60,(b - at) / 60]))};
  });
  return {from,to,rows,open:days.map(day => daySpan(day) !== null)};
}
/** A message on Saturday at 21:14: closed, and when the wait starts to count. Nothing is said when the store is open then. */
export function closedExample(days) {
  const at = 5 * 1440 + 21 * 60 + 14;
  const starts = [], week = openStretches(days);
  for (let turn = 0; turn < 2; turn++) week.forEach((stretches,i) => stretches.forEach(([a,b]) => starts.push([(turn * 7 + i) * 1440 + a,(turn * 7 + i) * 1440 + b])));
  if (!starts.length || starts.some(([a,b]) => a <= at && at < b)) return null;
  const next = starts.map(([a]) => a).filter(a => a > at).sort((a,b) => a - b)[0];
  if (next === undefined) return null;
  const day = Math.floor(next / 1440) % 7, h = Math.floor(next % 1440 / 60), m = next % 60;
  return {row:21,from:weekdays[day].toLowerCase() + ", às " + h + "h" + (m ? String(m).padStart(2,"0") : "")};
}
