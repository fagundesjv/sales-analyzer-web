// The rules of the Users of the Central: the address, the question each tab asks of the API, and the words. Pure, no page in sight.
import {plural, whenAgo} from "./staff-rules.mjs";

export const tabs = [{id:"panorama", label:"Panorama"}, {id:"uso", label:"Uso e foco"}, {id:"empresas", label:"Empresas"}, {id:"lista", label:"Usuários"}, {id:"acessos", label:"Acessos"}];
export const personTabs = [{id:"resumo", label:"Resumo"}, {id:"acessos", label:"Acessos"}, {id:"empresas", label:"Empresas e Zoe"}, {id:"seguranca", label:"Segurança"}];
export const periods = [{value:"1", label:"Hoje"}, {value:"7", label:"Últimos 7 dias"}, {value:"14", label:"Últimos 14 dias"}, {value:"30", label:"Últimos 30 dias"}, {value:"90", label:"Últimos 90 dias"}, {value:"all", label:"Todo o período"}, {value:"custom", label:"Personalizado"}];
export const sorts = [{value:"last_access_desc", label:"Acesso mais recente"}, {value:"last_access_asc", label:"Acesso mais antigo"}, {value:"created_desc", label:"Cadastro mais recente"}, {value:"created_asc", label:"Cadastro mais antigo"}];
export const roleCuts = [{value:"", label:"Todos os papéis"}, {value:"manager", label:"Gestor"}, {value:"seller", label:"Vendedor"}];
export const accountWords = {confirmed:"Acesso ativo", pending:"Confirmação pendente", blocked:"Bloqueado"};
export const zoeWords = {ligado:"Ligada", pausado:"Pausada", desligado:"Desligada"};
export const filterOptions = {
  account:[{value:"", label:"Todas"}, {value:"confirmed", label:"Acesso ativo"}, {value:"pending", label:"Confirmação pendente"}, {value:"blocked", label:"Bloqueado"}],
  connection:[{value:"", label:"Todas"}, {value:"connected", label:"Com WhatsApp conectado"}, {value:"other", label:"Sem WhatsApp conectado"}],
  zoe:[{value:"", label:"Todas"}, {value:"active", label:"Com Zoe ligada"}, {value:"inactive", label:"Sem Zoe ligada"}],
  signup:[{value:"", label:"Qualquer cadastro"}, {value:"today", label:"Cadastrados hoje"}, {value:"period", label:"Cadastrados no período"}],
  activity:[{value:"", label:"Qualquer uso"}, {value:"period", label:"Usaram no período"}, {value:"inactive", label:"Sem uso no período"}, {value:"never", label:"Nunca acessaram"}, {value:"unmeasured", label:"Histórico insuficiente"}],
  focus:[{value:"", label:"Todas as Zoes"}, {value:"zoe_review", label:"Zoe para revisar"}],
};
export const usageSorts = [{value:"focus", label:"Mais foco"}, {value:"completed", label:"Mais rodadas concluídas"}, {value:"name", label:"Nome"}];
export const empty = {tab:"panorama", period:"30", from:"", to:"", q:"", role:"", sort:"last_access_desc", page:1, account:"", connection:"", zoe:"", companyId:"", signup:"", activity:"", focus:"", zoeCut:"", series:"cadastros", usort:"focus", cpage:1, who:""};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, day = /^\d{4}-\d\d-\d\d$/;
const pick = (value, list, fallback = "") => list.includes(value) ? value : fallback;

/** What the address says: the tab or the person, and the question of the page. Anything the page does not know is ignored. */
export function usersFromHash(hash) {
  const [path, query = ""] = String(hash).split("?"), [, first = "", second = ""] = path.split("/"), params = new URLSearchParams(query), person = uuid.test(first) ? first : "";
  const state = {...empty, tab:person ? "lista" : pick(first, tabs.map(x => x.id), "panorama")};
  state.period = pick(params.get("periodo"), periods.map(x => x.value), "30");
  if (state.period === "custom") {state.from = day.test(params.get("de") ?? "") ? params.get("de") : "";state.to = day.test(params.get("ate") ?? "") ? params.get("ate") : "";}
  state.q = (params.get("q") ?? "").slice(0, 80);
  state.role = pick(params.get("papel"), ["manager", "seller"]);
  state.sort = pick(params.get("ordem"), sorts.map(x => x.value), "last_access_desc");
  state.page = /^[1-9][0-9]{0,4}$/.test(params.get("pagina") ?? "") ? Number(params.get("pagina")) : 1;
  for (const [key, name] of [["account", "situacao"], ["connection", "conexao"], ["zoe", "zoe"], ["signup", "cadastro"], ["activity", "uso"], ["focus", "foco"]]) state[key] = pick(params.get(name), filterOptions[key].map(x => x.value));
  state.companyId = uuid.test(params.get("empresa") ?? "") ? params.get("empresa") : "";
  state.zoeCut = pick(params.get("zoecorte"), ["ligado", "review", "pausado", "desligado"]);
  state.series = pick(params.get("serie"), ["cadastros", "acessos"], "cadastros");
  state.usort = pick(params.get("uordem"), usageSorts.map(x => x.value), "focus");
  state.cpage = /^[1-9][0-9]{0,4}$/.test(params.get("cpagina") ?? "") ? Number(params.get("cpagina")) : 1;
  state.who = uuid.test(params.get("quem") ?? "") ? params.get("quem") : "";
  return {state, person, personTab:pick(second, personTabs.map(x => x.id), "resumo")};
}

/** The address of a state: what is not the default is not written. */
export function usersHash(state, {person = "", personTab = ""} = {}) {
  const params = new URLSearchParams(), put = (name, value, fallback = "") => {if (value && value !== fallback) params.set(name, String(value));};
  put("periodo", state.period, "30");
  if (state.period === "custom") {put("de", state.from);put("ate", state.to);}
  put("q", (state.q ?? "").trim());put("papel", state.role);put("ordem", state.sort, "last_access_desc");put("pagina", state.page, 1);
  put("situacao", state.account);put("conexao", state.connection);put("zoe", state.zoe);put("cadastro", state.signup);put("uso", state.activity);put("foco", state.focus);put("empresa", state.companyId);put("zoecorte", state.zoeCut);put("serie", state.series, "cadastros");put("uordem", state.usort, "focus");put("cpagina", state.cpage, 1);put("quem", state.who);
  const query = params.toString();
  return "usuarios" + (person ? "/" + person + (personTab && personTab !== "resumo" ? "/" + personTab : "") : state.tab !== "panorama" ? "/" + state.tab : "") + (query ? "?" + query : "");
}

/** The window of the question: the same words for the API in every tab. A custom range without both days is not asked yet. */
export function periodParams(state) {
  if (state.period === "all") return ["all=true"];
  if (state.period === "custom") return state.from && state.to && state.from <= state.to ? ["from=" + state.from, "to=" + state.to] : null;
  return ["days=" + state.period];
}

/** The read of the page: the whole of `users` for the period, with the cuts only where the tab has them. */
export function usersQuery(state) {
  const period = periodParams(state);
  if (!period) return null;
  const list = state.tab === "lista", params = [...period];
  if ((state.q ?? "").trim() && state.tab !== "panorama") params.push("q=" + encodeURIComponent(state.q.trim()));
  if (list) {
    for (const [key, name] of [["role", "role"], ["account", "account"], ["connection", "connection"], ["zoe", "zoe"], ["companyId", "companyId"], ["signup", "signup"], ["activity", "activity"], ["focus", "focus"]]) if (state[key]) params.push(name + "=" + state[key]);
    if (state.sort !== "last_access_desc") params.push("sort=" + state.sort);
    if (state.page > 1) params.push("page=" + state.page);
  }
  return "users?" + params.join("&");
}
export const gainsQuery = state => {const period = periodParams(state);return period ? "gains?" + period.join("&") : null;};
export const personQuery = (id, {days = 30, scope = "companies", companyId = "", page = 1} = {}) => "users/" + id + "?days=" + days + (scope === "platform" ? "&scope=platform" : "") + (companyId ? "&companyId=" + companyId : "") + (page > 1 ? "&page=" + page : "");

export const hasListCuts = state => Boolean(state.q.trim() || state.role || state.account || state.connection || state.zoe || state.companyId || state.signup || state.activity || state.focus);
export const countCuts = state => ["account", "connection", "zoe", "companyId", "signup", "activity", "focus"].filter(key => state[key]).length;

// ---- The words of the numbers ----
export const reais = cents => cents === null || cents === undefined ? "—" : "R$ " + (Number(cents) / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
export const reaisThousand = cents => (Number(cents) / 100000).toLocaleString("pt-BR", {maximumFractionDigits:1});
export const percent = (part, whole) => whole ? Math.round(part / whole * 100) + "%" : "—";
export const signed = value => value === null || value === undefined ? "—" : (value > 0 ? "+" : "") + value.toLocaleString("pt-BR", {maximumFractionDigits:1}) + "%";
export const dayShort = day => day.slice(8, 10) + "/" + day.slice(5, 7);
export const monthShort = day => ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(day.slice(5, 7)) - 1] + "/" + day.slice(2, 4);
export const stamp = at => at ? new Date(at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"}) : "";
export const measuredText = at => at ? new Date(at).toLocaleString("pt-BR", {day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"}).replace(",", " ·") + " · São Paulo" : null;
export const seen = at => at ? whenAgo(at) : "sem registro";

/** The change against the period before, in a line: what it was, and by how much it moved. */
export function signupLine(insights) {
  if (insights.previousSignups === null) return insights.signupsToday + " hoje · sem período anterior";
  return insights.signupsToday + " hoje · " + insights.previousSignups + " no período anterior";
}

/** The four steps of the activation funnel, each as a share of those who registered. Steps never grow: a step is at most the one before it. */
export function funnelOf(activation) {
  const steps = [["Cadastraram", activation.registered], ["Confirmaram", activation.confirmed], ["Primeiro acesso", activation.signedIn], ["Usaram a plataforma", activation.used]];
  let top = activation.registered;
  return steps.map(([label, value]) => {const shown = value === null ? null : Math.min(value, top);if (shown !== null) top = shown;return {label, value:shown, share:shown === null || !activation.registered ? null : Math.round(shown / activation.registered * 100)};});
}

/** The adoption ring: those who used, those who did not, those who never came in, and those the history cannot say. */
export function adoptionOf(insights) {
  const usage = insights.usage;
  return {total:insights.total, rows:[
    {id:"used", label:"Usaram no período", value:usage.active, tone:"green"}, {id:"idle", label:"Sem uso no período", value:usage.inactive, tone:"amber"},
    {id:"never", label:"Nunca acessaram", value:usage.never, tone:"grey"}, {id:"short", label:"Histórico insuficiente", value:usage.unmeasured, tone:"blue"}]};
}

/** The companies of the page cut by the state of the Zoe the way the V1 asks: all, on, to review, paused, off. */
export const zoeCuts = [{value:"", label:"Todas"}, {value:"ligado", label:"Ligada"}, {value:"review", label:"Para revisar"}, {value:"pausado", label:"Pausada"}, {value:"desligado", label:"Desligada"}];
export const cutCompanies = (companies, cut) => companies.filter(x => !cut || (cut === "review" ? x.review : x.zoe === cut));
export const loginsText = company => company.members === 1 ? "1 login" : company.members + " logins";
export const peopleText = company => plural(company.managers, "gestor", "gestores") + " · " + plural(company.sellers, "vendedor", "vendedores");

/** Ticks of an axis that ends in a round number: 0, a quarter, half, three quarters and the top. */
export function ticksOf(max, steps = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / steps, power = 10 ** Math.floor(Math.log10(raw)), unit = [1, 2, 2.5, 5, 10].map(x => x * power).find(x => x >= raw) ?? power * 10;
  return Array.from({length:steps + 1}, (_, i) => i * unit);
}
/** The labels of the days on the axis, no more than `room`, always the first and the last. */
export function spreadLabels(count, room) {
  if (count <= room) return Array.from({length:count}, (_, i) => i);
  const step = Math.ceil((count - 1) / (room - 1));
  const marks = Array.from({length:Math.ceil(count / step)}, (_, i) => i * step);
  if (count - 1 - marks.at(-1) < step * .8) marks.pop();
  return [...marks, count - 1];
}

// ---- Use and focus, and the accesses ----
/** The queries of the use panel (people and companies) and of the accesses of a company, with the same window as every tab. A half-chosen range is not asked. */
export function usageQuery(state) {
  const period = periodParams(state);if (!period) return null;
  const params = [...period, "sort=" + state.usort];if (state.q.trim()) params.push("q=" + encodeURIComponent(state.q.trim()));if (state.page > 1) params.push("page=" + state.page);if (state.who) params.push("personId=" + state.who);
  return "usage?" + params.join("&");
}
export function usageCompaniesQuery(state) {
  const period = periodParams(state);if (!period) return null;
  const params = [...period];if (state.q.trim()) params.push("q=" + encodeURIComponent(state.q.trim()));if (state.cpage > 1) params.push("page=" + state.cpage);
  return "usage/companies" + (params.length ? "?" + params.join("&") : "");
}
export function accessQuery(state, companyId) {
  const period = periodParams(state);if (!period || !companyId) return null;
  const params = [...period];if (state.role) params.push("role=" + state.role);if (state.page > 1) params.push("page=" + state.page);
  return "companies/" + companyId + "/accesses?" + params.join("&");
}
/** A time of use in words: nothing measured is a dash, never a zero; under a minute says so. */
export function usageText(ms) {
  if (ms === null || ms === undefined) return "—";
  const minutes = Math.round(ms / 60000);
  if (ms > 0 && minutes < 1) return "menos de 1 min";
  if (minutes < 60) return minutes + " min";
  return Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + String(minutes % 60).padStart(2, "0") + " min" : "");
}
/** The axis of a time per day: minutes, then hours. */
export const minutesAxis = value => value >= 60 ? (value / 60).toLocaleString("pt-BR", {maximumFractionDigits:1}) + " h" : value.toLocaleString("pt-BR") + " min";
