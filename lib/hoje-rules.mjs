// "Hoje" of the Central ADM: what asks for a person now, from the desk's pending items, the CRM and the Zoe's engine, as one queue. Pure.
import {plural, whenAgo} from "./staff-rules.mjs";
import {counted} from "./staff-roles.mjs";
import {kindTitle} from "./painel-rules.mjs";

const TONE = {red:0, amber:1, gray:2};
const first = name => (name ?? "").split(" ")[0];
const enter = "Entrar como cliente";
/**
 * What to do about each kind of problem, in one sentence to follow without training, and the button that does it. `say` is of the problems the client settles:
 * the first button calls them, with this message already written to be read and sent by whoever calls.
 */
export const guide = {
  whatsapp_desconectado:{text:"Chame o cliente e peça para ele ler o código de novo com o celular.", verb:enter,
    say:c => "O WhatsApp da " + c + " desconectou e as conversas pararam de ser lidas. Pode abrir o Sales Analyzer e ler o código com o celular? Se precisar, eu ajudo por aqui."},
  leitura_falhando:{text:"Entre como cliente e confira a Zoe. Se continuar falhando, avise o dono da Sales Analyzer.", verb:enter},
  leitura_atrasada:{text:"Entre como cliente e confira se a Zoe voltou a ler.", verb:enter},
  zoe_desligada:{text:"Entre como cliente e ligue a Zoe.", verb:enter}, zoe_pausada:{text:"Entre como cliente e retome a leitura da Zoe.", verb:enter},
  plano_vencendo:{text:"Chame o cliente e combine a renovação.", verb:"Renovar", say:c => "O plano da " + c + " está perto de vencer. Vamos renovar para as conversas continuarem sendo lidas?"},
  plano_vencido:{text:"Chame o cliente. Quando ele pagar, toque em Renovar.", verb:"Renovar", say:c => "O plano da " + c + " venceu. Vamos renovar para as conversas voltarem a ser lidas?"},
  pedido_liberacao:{text:"Confira o pedido e libere os acessos.", verb:"Liberar"},
  dono_ausente:{text:"Chame o cliente e pergunte se ele precisa de ajuda.", verb:null, say:c => "Faz um tempo que você não entra no Sales Analyzer da " + c + ". Está tudo certo? Posso ajudar em alguma coisa?"},
  sem_gerente:{text:"Escolha quem da equipe vai atender este cliente.", verb:"Escolher responsável"},
};
/** The button that settles a problem inside the Central. What is not in the guide keeps the words of the server; null when only talking settles it. */
export const verbOf = item => guide[item.kind] ? guide[item.kind].verb : item.actionLabel;
/** The message of a problem, ready to be sent by whoever opens the conversation. */
export function messageOf(item) {
  const say = guide[item.kind]?.say, name = item.owner?.name && !/^sem /i.test(item.owner.name) ? first(item.owner.name) : "";
  return say ? "Oi" + (name ? ", " + name : "") + "! Aqui é da Sales Analyzer. " + say(item.company) : null;
}

/** One entry per client: its open items, the worst first. Who was already warned goes after who was not. */
export function clientEntries(items) {
  const by = new Map();
  for (const item of items) by.set(item.companyId, [...(by.get(item.companyId) ?? []), item]);
  return [...by.values()].map(list => {
    const sorted = [...list].sort((a, b) => Number(a.state === "avisada") - Number(b.state === "avisada") || Number(b.severity === "alta") - Number(a.severity === "alta"));
    const top = sorted[0], warned = list.every(i => i.state === "avisada");
    return {id:"c:" + top.companyId, kind:"cliente", title:top.company, line:kindTitle[top.kind] ?? top.title, more:sorted.length - 1, tone:warned ? "gray" : top.severity === "alta" ? "red" : "amber", warned,
      note:warned ? "avisado " + whenAgo(sorted[0].since) : null, weight:sorted.filter(i => i.severity === "alta").length, companyId:top.companyId, owner:top.owner, managerName:top.managerName, items:sorted};
  });
}

const dayDiff = (day, today) => Math.round((Date.parse(day + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000);
/** The negotiations with something to do until today: the open task when it has one, otherwise the next action written on the negotiation. One without a next step waits for it, after those. */
export function saleEntries(deals, today, mine = null) {
  return deals.filter(d => !d.archived && !["won", "lost"].includes(d.stage)).flatMap(d => {
    const task = d.nextTask?.status === "open" ? d.nextTask : null, day = task?.dueDay ?? d.dueDay, what = task?.title ?? d.nextAction, who = task?.responsibleId ?? d.responsibleId;
    if (mine && who !== mine) return [];
    if (!what) return [{id:"v:" + d.id, kind:"venda", title:d.title, line:"Sem próximo passo", more:0, tone:"amber", weight:-1, dueDay:null, dueTime:null, late:0, when:"", missing:true, responsible:d.responsibleName ?? null, deal:d}];
    if (!day) return [];
    const diff = dayDiff(day, today);
    if (diff > 0) return [];
    return [{id:"v:" + d.id, kind:"venda", title:d.title, line:what, more:0, tone:diff < 0 ? "red" : "amber", weight:0 - diff, dueDay:day, dueTime:task?.dueTime ?? null, late:0 - diff, when:diff < 0 ? plural(-diff, "dia", "dias") + " de atraso" : task?.dueTime ? "hoje " + task.dueTime.slice(0, 5) : "hoje",
      responsible:task?.responsibleName ?? d.responsibleName ?? null, deal:d}];
  });
}
/** The alerts of the engine. */
export const zoeEntries = alerts => alerts.map(a => ({id:"z:" + a.kind, kind:"zoe", title:a.title, line:a.place === "processamentos" ? "Fila de leituras" : "Chamadas de IA", more:0, tone:a.severity === "alta" ? "red" : "amber", weight:1, alert:a}));

/** One queue: red before amber, clients before the engine before sales inside a tone, then who has more to solve. Who was already warned comes last. */
export function queueOf({pending = [], deals = [], alerts = []}, today, mine = null) {
  const kind = {cliente:0, zoe:1, venda:2};
  return [...clientEntries(pending.filter(i => i.state !== "adiada")), ...zoeEntries(alerts), ...saleEntries(deals, today, mine)]
    .sort((a, b) => TONE[a.tone] - TONE[b.tone] || kind[a.kind] - kind[b.kind] || b.weight - a.weight || a.title.localeCompare(b.title, "pt-BR"));
}
/** How many sales without a next step the queue shows: the rest of them stays in the CRM, so they never bury a client. */
export const missingShown = 8;
export function withFewMissing(list, limit = missingShown) {
  let seen = 0;const shown = list.filter(e => !e.missing || (seen += 1) <= limit);
  return {shown, rest:list.length - shown.length};
}
/** The line under the greeting: how many clients wait for the team, or that nobody does. */
export function headline(queue) {
  const clients = queue.filter(e => e.kind === "cliente" && !e.warned).length;
  if (clients) return clients === 1 ? "1 cliente precisa de você." : clients + " clientes precisam de você.";
  if (queue.length) return plural(queue.length, "coisa para resolver.", "coisas para resolver.");
  return "Tudo em dia.";
}
export function greeting(name, now = new Date()) {
  const h = now.getHours();
  return (h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", " + first(name) + ".";
}

const stopped = row => row.account.situation === "suspended" || row.account.zoe?.state === "bloqueado";
/** The wallet in parts that add up to the whole. A suspended account is not "em dia": its reading is stopped. */
export function walletOf(rows) {
  const count = {agir:0, acompanhar:0, em_dia:0, parada:0};
  for (const row of rows) count[stopped(row) && row.tier === "em_dia" ? "parada" : row.tier] += 1;
  return {total:rows.length, parts:[{id:"agir", label:"agir", tone:"red", n:count.agir}, {id:"acompanhar", label:"acompanhar", tone:"amber", n:count.acompanhar},
    {id:"em_dia", label:"em dia", tone:"green", n:count.em_dia}, {id:"parada", label:"suspenso", tone:"gray", n:count.parada}].filter(p => p.n)};
}
/** The WhatsApp of who answers for the account, to open the conversation with the number, and the message when there is one, already written. */
export function whatsappLink(phone, text = null) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15 ? "https://wa.me/" + (digits.length <= 11 ? "55" + digits : digits) + (text ? "?text=" + encodeURIComponent(text) : "") : null;
}

/** The money without an answer. While the API still counts a client the sum is not whole: nothing found yet is not zero. */
export function waitingMoney(desk) {
  const counting = desk.pending > 0, cents = desk.totals.valorEmRiscoCents ?? 0;
  return {counting, cents:counting && !cents ? null : cents};
}
/** The clients with the most money waiting for an answer, the heaviest first. */
export const riskRows = (rows, limit = 5) => rows.filter(counted).map(r => ({id:r.account.id, name:r.account.name, value:r.account.numbers?.valorEmRiscoCents ?? 0})).filter(r => r.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "pt-BR")).slice(0, limit);
/** An amount where there is little room: "R$ 26,3 mil". */
export function shortReais(cents) {
  const value = Number(cents) / 100, big = Math.abs(value) >= 1e6;
  return "R$ " + (Math.abs(value) < 1000 ? Math.round(value).toLocaleString("pt-BR") : (value / (big ? 1e6 : 1000)).toLocaleString("pt-BR", {maximumFractionDigits:1}) + (big ? " mi" : " mil"));
}
