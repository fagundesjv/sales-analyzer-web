// Both portfolio and drawer must ask for the exact same civil dates in Brasília.
export const deskToday = (now = new Date()) => new Intl.DateTimeFormat("sv-SE", {
  timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit"
}).format(now);

export function deskPeriod(value, today = deskToday()) {
  if (value === "all") return {query:"all=true", label:"Todo o período", short:"Histórico"};
  if (["7", "30", "90"].includes(String(value))) return {query:"days="+value, label:"Últimos "+value+" dias", short:value+" dias"};
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(value) || value > today.slice(0, 7)) throw new RangeError("Mês inválido");
  const [year, month] = value.split("-");
  const end = new Date(Date.UTC(Number(year), Number(month), 0)).toISOString().slice(0, 10);
  const to = end > today ? today : end;
  const label = new Date(value+"-01T12:00Z").toLocaleString("pt-BR", {timeZone:"UTC", month:"long", year:"numeric"});
  return {query:"from="+value+"-01&to="+to, label:label[0].toUpperCase()+label.slice(1), short:month+"/"+year};
}
