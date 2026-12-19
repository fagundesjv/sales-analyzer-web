// The words of the desk's pending items and of what the team did with them. Pure, so it is easy to prove.

export const snoozes = [{hours:4, label:"Por 4 horas"}, {hours:24, label:"Até amanhã"}, {hours:72, label:"Por 3 dias"}, {hours:168, label:"Por 1 semana"}];
/** When a put-off item comes back, said the way people say it: "hoje 18:00", "amanhã 14:00", "sex 09:30". */
export function backAt(iso, now = Date.now()) {
  const at = new Date(iso), today = new Date(now), day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const time = at.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"}), days = Math.round((day(at) - day(today)) / 86400000);
  if (days <= 0) return "hoje " + time;
  if (days === 1) return "amanhã " + time;
  return at.toLocaleDateString("pt-BR", {weekday:"short"}).replace(".", "") + " " + at.toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit"}) + " " + time;
}
/** What the page says after the team marks an item. */
export function pendingWhen(item, entry, now = Date.now()) {
  if (entry.action === "avisado") return item.company + ": marcado como avisado.";
  if (entry.action === "adiado") return item.company + ": adiado, volta " + backAt(entry.until, now) + ".";
  if (entry.action === "retomado") return item.company + ": a pendência voltou para as abertas.";
  return "Anotação salva em " + item.company + ".";
}
