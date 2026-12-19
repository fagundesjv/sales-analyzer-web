// What the file of an account shows at a glance: what it asks of a person, with the one way to settle each thing. Pure, no page in sight.
import {problemsOf} from "./staff-rules.mjs";
import {kindTitle} from "./painel-rules.mjs";

/** The button of each thing an account may ask, and what it opens: a dialog of the file, or a place in the customer's portal. */
const ways = {
  whatsapp_desconectado:{label:"Entrar como cliente", act:"enter", place:"whatsapps"},
  leitura_falhando:{label:"Entrar como cliente", act:"enter", place:"zoe"}, leitura_atrasada:{label:"Entrar como cliente", act:"enter", place:"zoe"}, zoe_desligada:{label:"Entrar como cliente", act:"enter", place:"zoe"}, zoe_pausada:{label:"Entrar como cliente", act:"enter", place:"zoe"},
  plano_vencido:{label:"Renovar", act:"release"}, plano_vencendo:{label:"Renovar", act:"release"}, pedido_liberacao:{label:"Liberar", act:"release"},
  sem_gerente:{label:"Escolher responsável", act:"manager"}, dono_ausente:{label:"Chamar no WhatsApp", act:"call"},
};
const plan = ["plano_vencido", "plano_vencendo"];
/**
 * One list of what asks for a person in one account: what the desk sees and what its record says, each thing once. `row` is the desk's line of the account (it may
 * still be loading) and `company` the record. An open request also carries its number, for it can be declined.
 */
export function asksOf(company, row) {
  const issues = row?.issues ?? [], has = kinds => issues.some(i => kinds.includes(i.kind)), open = company?.request?.state === "open" ? company.request : null;
  const list = issues.map(i => ({id:i.id, kind:i.kind, tone:i.severity === "alta" ? "red" : "amber", title:kindTitle[i.kind] ?? i.title, detail:i.detail ?? i.title, ...(ways[i.kind] ?? {label:i.actionLabel, act:i.destination ? "enter" : null, place:i.destination})}));
  if (open && !has(["pedido_liberacao"])) list.unshift({id:"request", kind:"pedido_liberacao", tone:"amber", title:kindTitle.pedido_liberacao, detail:"", ...ways.pedido_liberacao});
  for (const item of list) if (item.kind === "pedido_liberacao" && open) {item.request = open.id;item.access = open.access;item.at = open.requestedAt;}
  for (const p of company ? problemsOf(company) : []) {
    if (p.kind === "expired" && !has(plan)) list.push({id:"expired", kind:"plano_vencido", tone:"red", title:p.text, detail:"", ...ways.plano_vencido});
    if (p.kind === "over") list.push({id:"over", kind:"pedido_liberacao", tone:"amber", title:"Acima do contratado", detail:p.text, label:"Liberar", act:"release"});
    if (p.kind === "ai") list.push({id:"ai", kind:"leitura_atrasada", tone:"amber", title:p.text, detail:"", label:"Ver uso", act:"tab", place:"uso"});
  }
  return list.sort((a, b) => Number(b.tone === "red") - Number(a.tone === "red"));
}
/** The accesses of a company in their parts: in use, held for an invitation and free; with no contract there is nothing free to say. */
export function seatsOf(company) {
  const used = company.inUse ?? 0, held = company.reserved ?? 0, total = company.access;
  return {total:total ?? used, parts:[{id:"used", label:"em uso", n:used, hue:company.over ? "red" : "violet"}, {id:"held", label:held === 1 ? "reservado" : "reservados", n:held, hue:"amber"},
    ...(total === null || total === undefined ? [] : [{id:"free", label:total - used - held === 1 ? "livre" : "livres", n:Math.max(0, total - used - held), hue:"gray"}])]};
}
/** The people of an account in the order they matter: who manages first, then by name, the suspended at the end. */
export const peopleInOrder = people => [...people].sort((a, b) => Number(a.suspended) - Number(b.suspended) || Number(b.role === "manager") - Number(a.role === "manager") || a.name.localeCompare(b.name, "pt-BR"));
/** The numbers a person answers, by the person. */
export function linesByPerson(lines) {
  const map = new Map();
  for (const line of lines ?? []) for (const m of line.members ?? []) map.set(m.id, [...(map.get(m.id) ?? []), line.name]);
  return map;
}
