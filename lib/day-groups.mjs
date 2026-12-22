// The days of Resultados as they are drawn. Up to a month, one bar per day; longer periods (60 and 90 days) by week, since
// ninety pairs of bars cannot be read (owner 22/12). The weeks are blocks of seven days counted back from the last day, so
// the current one is always whole; only the oldest can be short.
const DAILY = 31;

export const byWeek = total => total > DAILY;

/** The days (oldest first) in the groups to draw: one each, or the weeks. */
export function groupDays(days) {
  if (!byWeek(days.length)) return days.map(day => [day]);
  const groups = [];
  for (let end = days.length; end > 0; end -= 7) groups.unshift(days.slice(Math.max(0, end - 7), end));
  return groups;
}

/** Which marks of the axis are written, counted back from the last so the ends never touch: "major" always, "minor" only
 *  where there is room (hidden on a phone), null for none. */
export function tickOf(index, total) {
  const step = Math.max(1, Math.ceil(total / 13)), back = total - 1 - index;
  if (back % step) return null;
  return total <= 8 || (back / step) % 2 === 0 ? "major" : "minor";
}

export const shortDay = day => day.slice(8, 10) + "/" + day.slice(5, 7);
/** "24/10", or "24/10 a 30/10" for a week. */
export const rangeWords = (first, last) => first === last ? shortDay(first) : shortDay(first) + " a " + shortDay(last);
