// The menu of the Central ADM: every page in sight, in five subjects, and where every old address leads now. Pure, so it is easy to prove.
import {internalAreaAllowed, routeOf} from "./staff-rules.mjs";

/** `gate`: the part of the address that says who may open the page (lib/staff-rules.mjs). `words`: what a person may call it when looking for it. */
export const areas = [
  {id:"hoje", label:"Hoje", pages:[{id:"hoje", label:"Hoje", href:"#geral", gate:"geral", words:"início visão geral pendências alertas fila"}]},
  {id:"clientes", label:"Clientes", pages:[
    {id:"contas", label:"Lista de clientes", href:"#contas", gate:"contas", words:"empresas clientes cadastro painel carteira ficha plano whatsapp conversas mesa"},
    {id:"resultados", label:"Resultados", href:"#resultados", gate:"resultados", words:"ganhos vendas risco desempenho"},
    {id:"uso", label:"Uso", href:"#usuarios", gate:"usuarios", words:"panorama adoção acessos online foco quem usa"}]},
  {id:"vendas", label:"Vendas", pages:[{id:"crm", label:"CRM", href:"#crm", gate:"crm", words:"vendas leads pipeline agenda demonstrações comercial"}]},
  {id:"financeiro", label:"Financeiro", pages:[
    {id:"faturas", label:"Cobranças", href:"#faturas", gate:"faturas", words:"faturas mensalidade adesão recebimento baixa meta 3x"},
    {id:"custos", label:"Custos e caixa", href:"#financeiro", gate:"financeiro", words:"gastos despesas serviços lançamentos planilha"}]},
  {id:"zoe", label:"Zoe", pages:[
    {id:"motor", label:"Motor", href:"#zoe/motor", gate:"zoe", words:"saúde inteligência ia custo fila"}, {id:"logs", label:"Logs", href:"#zoe/motor/logs", gate:"zoe", words:"erros falhas chamadas leituras"}]},
];
/** The pages inside a page, so the search finds them by name too. */
const inside = [
  {label:"Pessoas", href:"#contas/pessoas", gate:"pessoas", words:"usuários vendedores gestores logins lista"}, {label:"Carteiras", href:"#contas/carteiras", gate:"carteiras", words:"gerente responsável equipe"},
  {label:"Quem está online", href:"#usuarios/acessos", gate:"usuarios", words:"acessos agora presença"}, {label:"Zoe por cliente", href:"#zoe", gate:"zoe", words:"empresas leituras pedidos"},
  {label:"Volume da Zoe", href:"#zoe/motor/volume", gate:"zoe", words:"mensagens análises quantidade"}, {label:"Equipe", href:"#ajustes", gate:"ajustes", words:"ajustes configurações acesso interno"},
];
const flat = text => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** The pages whose name, or another word people use for them, has what was typed; by name first. */
export function pagesFound(typed, role, limit = 4) {
  const needle = flat(typed).trim();
  if (needle.length < 2) return [];
  const all = [...areas.flatMap(a => a.pages.map(p => ({...p, area:a.label}))), ...inside].filter(p => internalAreaAllowed(role, p.gate));
  const rank = p => flat(p.label).startsWith(needle) ? 0 : flat(p.label).includes(needle) ? 1 : flat(p.words).split(" ").some(w => w.startsWith(needle)) ? 2 : 3;
  return all.map(p => ({p, at:rank(p)})).filter(x => x.at < 3).sort((a, b) => a.at - b.at).slice(0, limit).map(x => ({label:x.p.label, href:x.p.href}));
}
/** The areas of a role, only with the pages it may open; an area with none is not listed, and one with a single page goes by the name of the page. */
export const areasFor = role => areas.map(a => ({...a, pages:a.pages.filter(p => internalAreaAllowed(role, p.gate))})).filter(a => a.pages.length)
  .map(a => ({...a, href:a.pages[0].href, label:["financeiro", "vendas"].includes(a.id) && a.pages.length === 1 ? a.pages[0].label : a.label}));

const ajustes = {area:"ajustes", page:"ajustes"}, uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
/** The area and the page an address belongs to. An address nobody knows stands under Hoje, as the page itself says it was not found. */
export function placeOf(route) {
  const here = routeOf(route), at = (area, page) => ({area, page});
  switch (here.area) {
    case "contas": return at("clientes", "contas");
    case "resultados": return here.id === "cobrancas" ? at("financeiro", "faturas") : at("clientes", "resultados");
    // The file of a person is of the accounts, as the list of people is; the rest of the old "Usuários" is how the platform is used.
    case "usuarios": return at("clientes", uuid.test(here.id) ? "contas" : "uso");
    case "crm": return at("vendas", "crm");
    case "faturas": return at("financeiro", "faturas");
    case "financeiro": return at("financeiro", "custos");
    case "zoe": return at("zoe", here.id === "motor" && here.tab === "logs" ? "logs" : "motor");
    case "ajustes": return ajustes;
    default: return at("hoje", "hoje");
  }
}
/** "Clientes › Resultados": the name of the area and, when the area has more than one page, of the page. */
export function crumbsOf(route, role) {
  const place = placeOf(route), area = (role ? areasFor(role) : areas).find(a => a.id === place.area);
  if (!area) return place.area === "ajustes" ? ["Ajustes"] : [areas.find(a => a.id === place.area).label];
  const page = area.pages.find(p => p.id === place.page);
  return !page ? [area.label] : area.pages.length > 1 ? [area.label, page.label] : [page.label];
}

/** Where an address of an older menu leads now, with what it carried; null when it did not move. */
export function movedTo(route) {
  const here = routeOf(route), q = new URLSearchParams(), logs = () => "zoe/motor/logs" + (q.size ? "?" + q : "");
  const keep = (from, to = from) => {const value = here.params.get(from);if (value) q.set(to, value);};
  if (here.area === "erros") {q.set("fonte", "leituras");q.set("nivel", "problema");keep("q", "busca");keep("abrir");return logs();}
  if (here.area === "zoe" && here.id === "processamentos") {q.set("fonte", "leituras");if (here.params.get("situacao") === "attention") q.set("nivel", "problema");keep("q", "busca");keep("abrir");return logs();}
  if (here.area === "zoe" && here.id === "motor" && here.tab === "chamadas") {
    q.set("fonte", "chamadas");if (here.params.get("failed") === "true") q.set("nivel", "problema");
    for (const key of ["stage", "provider", "lane", "companyId"]) keep(key);
    return logs();
  }
  const query = String(route).split("?")[1], carried = query ? "?" + query : "";
  if (here.area === "contas" && here.id === "pendencias") return "geral";
  // One list of accounts: the panel and the records were two addresses of it.
  if (here.area === "contas" && (here.id === "painel" || here.id === "cadastro")) return "contas" + carried;
  if (here.area === "usuarios" && here.id === "lista") return "contas/pessoas" + carried;
  if (here.area === "usuarios" && here.id === "empresas") {keep("q");return "contas" + (q.size ? "?" + q : "");}
  if (here.area === "contas" && here.id === "resultados") return "resultados";
  // The goals and the invoices were two pages of the same charge.
  if (here.area === "resultados" && here.id === "cobrancas") {q.set("ver", "meta");keep("empresa");return "faturas?" + q;}
  return null;
}
