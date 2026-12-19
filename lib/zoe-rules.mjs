// The words and the address of "Clientes da Zoe": the switch, the state of the readings, and the question of the page. Pure, no page in sight.
const pick = (value, list, fallback = "") => list.includes(value) ? value : fallback;
export const zoeSwitchWords = {ligado:"Ligada", pausado:"Pausada", desligado:"Desligada", bloqueado:"Bloqueada"};
export const zoeStateWords = {acompanhando:"Acompanhando", parcial:"Parcial", tentando:"Tentando de novo", atrasada:"Atrasada", sem_leitura:"Sem leitura", pausado:"Pausada", desligado:"Desligada", primeira_leitura:"Primeira leitura", bloqueado:"Bloqueada"};
export const zoeStates = [{value:"", label:"Todos"}, {value:"atencao", label:"Precisam de atenção"}, ...Object.entries(zoeStateWords).map(([value, label]) => ({value, label}))];
/** How often it reads: the API says the minutes, or null until the frequency of each company exists. */
export const cadenceText = minutes => minutes === null || minutes === undefined ? "—" : minutes === 1440 ? "Diária" : minutes % 60 === 0 ? "A cada " + minutes / 60 + " h" : "A cada " + minutes + " min";

/** When the next reading comes, said short; the moment that already passed is "agora", because the line is waiting its turn. */
export function nextText(at, now = Date.now()) {
  if (!at) return "sem próxima";
  const minutes = Math.round((Date.parse(at) - now) / 60000);
  if (minutes < 1) return "próxima agora";
  if (minutes < 60) return "próxima em " + minutes + " min";
  const hours = Math.round(minutes / 60);
  return "próxima em " + (hours < 24 ? hours + " h" : Math.round(hours / 24) + (Math.round(hours / 24) === 1 ? " dia" : " dias"));
}

export function zoeFromHash(hash) {
  const params = new URLSearchParams(String(hash).split("?")[1] ?? "");
  return {q:(params.get("busca") ?? "").slice(0, 80), state:pick(params.get("situacao"), zoeStates.map(x => x.value)), view:pick(params.get("ver"), ["pedidos"])};
}
export function zoeHash(state) {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("busca", state.q.trim());
  if (state.state) params.set("situacao", state.state);
  if (state.view) params.set("ver", state.view);
  const query = params.toString();
  return "zoe" + (query ? "?" + query : "");
}
export function zoeQuery(state) {
  const params = [];
  if (state.q.trim()) params.push("q=" + encodeURIComponent(state.q.trim()));
  if (state.state) params.push("state=" + state.state);
  if (state.view) params.push("view=" + state.view);
  return "zoe" + (params.length ? "?" + params.join("&") : "");
}
