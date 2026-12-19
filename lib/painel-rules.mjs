// "Painel da carteira" of the Central ADM: the accounts of the desk read for the team that watches them. What each account needs, grouped so a person
// knows at a glance where to act (WhatsApp, Zoe, plan, relationship), and the words of each column. Pure.
export const groups = [
  {id:"whatsapp", label:"WhatsApp desconectado", short:"WhatsApp", kinds:["whatsapp_desconectado"], tone:"red"},
  {id:"zoe", label:"Zoe parada ou falhando", short:"Zoe", kinds:["leitura_falhando", "leitura_atrasada", "zoe_desligada", "zoe_pausada"], tone:"red"},
  {id:"plano", label:"Plano e liberações", short:"Plano", kinds:["plano_vencido", "plano_vencendo", "pedido_liberacao"], tone:"amber"},
  {id:"relacao", label:"Sumido ou sem responsável", short:"Relacionamento", kinds:["dono_ausente", "sem_gerente"], tone:"amber"},
];
/** The short word of each kind of problem, for the breakdown of its card. */
export const kindWords = {whatsapp_desconectado:"caiu", leitura_falhando:"com falha", leitura_atrasada:"atrasada", zoe_desligada:"desligada", zoe_pausada:"pausada",
  plano_vencido:"vencido", plano_vencendo:"vencendo", pedido_liberacao:"pediu liberação", dono_ausente:"cliente sumido", sem_gerente:"sem responsável"};
/** The name of each kind of problem in a few words, for the health column (the long title stays in the tooltip). */
export const kindTitle = {whatsapp_desconectado:"WhatsApp caiu", leitura_falhando:"Zoe com falha", leitura_atrasada:"Leitura atrasada", zoe_desligada:"Zoe desligada", zoe_pausada:"Zoe pausada",
  plano_vencido:"Plano vencido", plano_vencendo:"Plano vencendo", pedido_liberacao:"Pediu liberação", dono_ausente:"Cliente sumido", sem_gerente:"Sem responsável"};
/** The health of an account in a line: its worst problem, or why it is followed, or calm. */
export function healthOf(row) {
  const worst = row.issues[0];
  if (worst) return {word:kindTitle[worst.kind] ?? worst.title, detail:row.issues.length > 1 ? "+ " + (row.issues.length - 1) + (row.issues.length === 2 ? " outro ponto" : " outros pontos") : tierWords[row.tier],
    tone:worst.severity === "alta" ? "red" : "amber", title:row.issues.map(i => i.title).join(" · ")};
  if (row.tier === "acompanhar") return {word:"Acompanhar", detail:"esperando resposta", tone:"amber", title:""};
  // A suspended account has nothing open because nothing runs: that is not being fine.
  if (row.account?.situation === "suspended") return {word:"Suspenso", detail:"a Zoe não lê", tone:"gray", title:""};
  if (row.account?.zoe?.state === "bloqueado") return {word:"Parado", detail:"a Zoe está bloqueada", tone:"gray", title:""};
  return {word:"Em dia", detail:"nada pendente", tone:"green", title:""};
}
/** The list goes by how much each account asks (act now, follow, calm), the desk's order inside each. */
export const byTier = rows => ["agir", "acompanhar", "em_dia"].flatMap(t => rows.filter(r => r.tier === t));
export const groupOf = kind => groups.find(g => g.kinds.includes(kind))?.id ?? null;
export const tierWords = {agir:"Agir agora", acompanhar:"Acompanhar", em_dia:"Em dia"};
export const tierTone = {agir:"red", acompanhar:"amber", em_dia:"green"};
export const filters = [{value:"todas", label:"Todos"}, {value:"agir", label:"Agir agora"}, {value:"acompanhar", label:"Acompanhar"}, {value:"em_dia", label:"Em dia"}];

/** The counts of the board: accounts per tier, per group of problem (an account counts once per group), the ones without a reading and the money at risk. */
export function boardOf(rows) {
  const tiers = Object.fromEntries(Object.keys(tierWords).map(t => [t, rows.filter(r => r.tier === t).length]));
  const byGroup = Object.fromEntries(groups.map(g => [g.id, rows.filter(r => r.issues.some(i => g.kinds.includes(i.kind))).length]));
  const kinds = {};
  for (const r of rows) for (const kind of new Set(r.issues.map(i => i.kind))) kinds[kind] = (kinds[kind] ?? 0) + 1;
  const live = rows.filter(r => r.online && r.account.operational);
  const sum = key => live.reduce((s, r) => s + (r.account.numbers?.[key] ?? 0), 0);
  const byManager = new Map();
  for (const r of rows) {
    const name = r.account.managerName ?? "Sem responsável", m = byManager.get(name) ?? {name, agir:0, acompanhar:0, em_dia:0};
    m[r.tier] += 1;byManager.set(name, m);
  }
  const managers = [...byManager.values()].sort((a, b) => b.agir - a.agir || (b.agir + b.acompanhar + b.em_dia) - (a.agir + a.acompanhar + a.em_dia) || a.name.localeCompare(b.name, "pt-BR"));
  return {total:rows.length, managers, tiers, byGroup, kinds, high:rows.filter(r => r.issues.some(i => i.severity === "alta")).length,
    unread:rows.filter(r => !r.account.numbers).length, live:live.length, atRiskCents:sum("valorEmRiscoCents"), atRisk:sum("leadsEmRisco"), waiting:sum("esperando"), late:sum("esperandoMais30")};
}

/** The rows a cut shows: a tier, a group of problem and a search on the name of the company, the owner or the manager. */
export function cut(rows, {tier = "todas", group = "", manager = "", q = ""}) {
  const needle = fold(q.trim());
  return rows.filter(r => (tier === "todas" || r.tier === tier) && (!group || r.issues.some(i => groupOf(i.kind) === group)) && (!manager || (r.account.managerName ?? "Sem responsável") === manager)
    && (!needle || fold(r.account.name + " " + r.account.owner.name + " " + (r.account.managerName ?? "")).includes(needle)));
}
const fold = text => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

const day = at => new Date(at).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit", timeZone:"America/Sao_Paulo"});
/** The plan in a few words, and whether it asks for a look. */
export function planOf(account, now = Date.now()) {
  const p = account.plan, ends = p.endsAt ? Date.parse(p.endsAt) : null, days = ends === null ? null : Math.ceil((ends - now) / 86400000);
  if (account.situation === "expired") return {word:p.kind === "mensal" ? "Vencido" : "Teste acabou", detail:ends ? "desde " + day(p.endsAt) : "", tone:"red"};
  if (account.situation === "suspended") return {word:"Suspenso", detail:"", tone:"red"};
  if (account.situation === "exempt") return {word:"Isento", detail:"sem cobrança", tone:"gray"};
  if (p.kind === "mensal") return {word:"Mensal", detail:ends ? "até " + day(p.endsAt) : "", tone:days !== null && days <= 7 ? "amber" : "green"};
  return {word:"Teste", detail:days === null ? "" : days > 0 ? "termina em " + days + (days === 1 ? " dia" : " dias") : "termina hoje", tone:days !== null && days <= 3 ? "amber" : "gray"};
}
const zoeWord = {acompanhando:"Lendo", parcial:"Lendo em parte", tentando:"Tentando ler", atrasada:"Atrasada", sem_leitura:"Sem leitura", pausado:"Pausada", desligado:"Desligada",
  primeira_leitura:"Primeira leitura", bloqueado:"Bloqueada", atencao:"Com falha"};
/** The Zoe of the account: its state in a word, the last reading and the tone of the dot. */
export function zoeOf(account) {
  const s = account.zoe?.state ?? "sem_leitura";
  return {word:zoeWord[s] ?? "Sem leitura", readingAt:account.zoe?.readingAt ?? null, tone:["acompanhando", "parcial"].includes(s) ? "green" : ["primeira_leitura", "pausado"].includes(s) ? "amber" : s === "desligado" ? "gray" : "red"};
}
/** The WhatsApps: how many are connected of how many. */
export function linesOf(account) {
  const total = account.whatsapps.length, on = account.whatsapps.filter(w => w.connected).length;
  return {text:total === 0 ? "Nenhum" : on + " de " + total, tone:total === 0 ? "gray" : on === total ? "green" : on === 0 ? "red" : "amber"};
}
export const reais = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL", maximumFractionDigits:0});
