// What the desk of accounts decides without a screen: the faces, their badges, the four waves and their words, as the V1's desk has them,
// from what the V2 records. What the V2 does not record (null in the contract) is never a zero: it stays null and the screen says so.
import {plural} from "./staff-rules.mjs";

/** The letters of a face: the first of the first two words. */
export const deskInitials = name => String(name ?? "").split(/\s+/).filter(word => /^[\p{L}\p{N}]/u.test(word)).slice(0, 2).map(word => word[0]).join("").toLocaleUpperCase("pt-BR") || "?";
/** Money in few characters, as the V1's desk says it: "R$ 540", "R$ 35,4 mil", "R$ 1,2 mi". */
export function compactMoney(cents) {
  if (cents === null || cents === undefined) return null;
  const reais = Number(cents) / 100, one = value => value.toLocaleString("pt-BR", {minimumFractionDigits:0, maximumFractionDigits:1});
  return reais >= 1e6 ? "R$ " + one(reais / 1e6) + " mi" : reais >= 1e3 ? "R$ " + one(reais / 1e3) + " mil" : "R$ " + Math.round(reais).toLocaleString("pt-BR");
}
export const fullMoney = cents => cents === null || cents === undefined ? null : "R$ " + Math.round(Number(cents) / 100).toLocaleString("pt-BR");

/** A wait, as the V1's desk says it: minutes, then hours up to four days ("42 h"), then days. */
export const deskWait = minutes => minutes < 60 ? minutes + " min" : minutes < 96 * 60 ? Math.floor(minutes / 60) + " h" : Math.floor(minutes / 1440) + " d";
/** What is broken, in two or three words. */
export const issueTag = {
  whatsapp_desconectado:"WhatsApp caiu", leitura_falhando:"Zoe com falha", leitura_atrasada:"Leitura atrasada", zoe_desligada:"Zoe desligada",
  zoe_pausada:"Zoe pausada", plano_vencendo:"Plano vencendo", dono_ausente:"Cliente sumido", sem_gerente:"Sem responsável",
};
const high = row => row.issues.find(issue => issue.severity === "alta");
/** A client in a line, for the tooltip and the name of the face. */
export function summaryOf(row) {
  const n = row.account.numbers, issue = high(row);
  if (row.account.operational === false) return [row.account.name, ...(issue ? [issueTag[issue.kind]] : []), "Fora de operação"].join(" · ");
  return [row.account.name, ...(issue ? [issueTag[issue.kind]] : row.online ? [] : ["Sem WhatsApp"]), ...(n ? [(n.leadsEmRisco ?? 0) + " em risco", (n.esperando ?? 0) + " esperando"] : ["sem leitura da Zoe"])].join(" · ");
}
/** The number under a client's face: the conversations at risk, a "!" for a client without numbers, a check when calm. */
export function badgeOf(row) {
  const n = row.account.numbers;
  if (row.account.operational === false || !n) return {text:"!", tone:"alert"};
  if ((n.leadsEmRisco ?? 0) > 0) return {text:String(n.leadsEmRisco), tone:high(row) ? "alert" : "risk"};
  if ((n.esperando ?? 0) > 0) return {text:String(n.esperando), tone:"wait"};
  return {text:"✓", tone:"calm"};
}
export const tierOrder = ["agir", "acompanhar", "em_dia"];

/** The scopes of the desk, as the V1's tabs: mine, the team, the ones in operation, then the two pages. */
export const scopeTitle = {minha:"Minha carteira", todas:"Carteira da equipe", operacao:"Clientes em operação", resultados:"Resultados", carteiras:"Carteiras", pendencias:"Pendências"};
export const scopePages = ["resultados", "carteiras", "pendencias"];
export const scopeOf = (here, view) => scopePages.includes(here.id) ? here.id : view;

/**
 * The filters of the conversations, as the contract names them: the four of the waves, "all", and the ones the V1 keeps under "Mais filtros".
 * Each count is the API's, of the same search, line and seller; null is what the V2 does not count, and a filter without a count is not asked.
 */
export const inboxTabs = [
  {filter:"em_risco", label:"Em risco", count:c => c.em_risco}, {filter:"esperando", label:"Esperando", count:c => c.esperando},
  {filter:"esperando_30", label:"Há +30 min", count:c => c.esperando_30}, {filter:"intencao", label:"Com intenção", count:c => c.intencao}, {filter:"todas", label:"Todas", count:c => c.todas},
];
export const moreFilters = [
  {filter:"hoje", label:"Conversas de hoje", count:c => c.hoje}, {filter:"novos_hoje", label:"Contatos novos hoje", count:c => c.novos_hoje}, {filter:"vendas_hoje", label:"Vendas de hoje", count:c => c.vendas_hoje},
  {filter:"vendas", label:"Vendas no período", count:c => c.vendas}, {filter:"resolvidos", label:"Resolvidas", count:c => c.resolvidos}, {filter:"perdidos", label:"Perdidas", count:c => c.perdidos},
  {filter:"atividade_24h", label:"Atividade nas últimas 24 h", count:c => c.atividade_24h}, {filter:"atividade_48h", label:"Atividade nas últimas 48 h", count:c => c.atividade_48h},
  {filter:"quentes_esperando", label:"Quentes esperando", count:c => c.quentes_esperando}, {filter:"quentes", label:"Quentes", count:c => c.quentes}, {filter:"mornos", label:"Mornos", count:c => c.mornos}, {filter:"frios", label:"Frios", count:c => c.frios}, {filter:"sem_temperatura", label:"Sem temperatura", count:c => c.sem_temperatura},
];
/** How the list is ordered, in the contract's words. */
export const inboxOrders = [{value:"recentes", label:"Mais recentes"}, {value:"urgencia", label:"Mais urgentes"}, {value:"valor_em_risco", label:"Maior valor em risco"}, {value:"valor_venda", label:"Maior venda"}];
/** What the V1 calls the cause of a risk, from the contract's id. */
export const riskCauseWords = {sem_resposta:"Sem resposta", aguardando_empresa:"Aguardando a empresa"};
/** What the Zoe's reading says the conversation is about, in words. */
export const readingLabels = {paid:"Pagamento combinado ou feito", declined:"O cliente recusou", buying_interest:"Intenção de compra", seller_pending:"À espera do vendedor", neutral:"Sem pendência"};
export const nextActorWords = {seller:"o vendedor", customer:"o cliente", none:"ninguém", unknown:"não identificado"};

/**
 * The four waves, as the V1's: each is the share of the conversations it covers (null when the V2 does not count it), with the words for its figure.
 * The risk goes first. The fourth is the buying intention the API counts: it does not tell hot from warm.
 */
export function wavesOf(n, longest) {
  const base = n.conversas > 0 ? n.conversas : null, share = value => value === null || value === undefined || base === null ? null : value / base;
  return [
    {id:"risco", filter:"em_risco", label:"Em risco", short:"Em risco", value:n.leadsEmRisco, share:share(n.leadsEmRisco), detail:compactMoney(n.valorEmRiscoCents)},
    {id:"esperando", filter:"esperando", label:"Esperando", short:"Esperando", value:n.esperando, share:share(n.esperando), detail:null},
    {id:"mais30", filter:"esperando_30", label:"Há mais de 30 minutos", short:"Há +30 min", value:n.esperandoMais30, share:share(n.esperandoMais30), detail:longest && n.esperandoMais30 ? "até " + deskWait(longest) : null},
    {id:"intencao", filter:"intencao", label:"Com intenção de compra", short:"Com intenção", value:n.comIntencao, share:share(n.comIntencao), detail:null},
  ];
}
export const conversationsText = (value, noun = "conversa") => value === null || value === undefined ? "ainda não medido" : plural(value, noun, noun === "conversa" ? "conversas" : noun + "s");
