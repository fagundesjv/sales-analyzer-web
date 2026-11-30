import {contactName} from "./contact-name.mjs";
import {conversationMessages} from "./conversation-messages.mjs";

export {contactName};

const integers = new Intl.NumberFormat("pt-BR");
const count = value => Number.isSafeInteger(value) && value >= 0;
// Money comes from the API or does not appear. Nothing here is added up or estimated.
function money(value) {
  const text = Number.isSafeInteger(value) ? String(value) : value;
  return typeof text === "string" && /^\d+$/.test(text) && BigInt(text) > 0n ? text : null;
}
/** The price the API read in the conversation. Absent or null, there is none to show. */
export const valueOf = item => money(item?.value?.amountCents);
const words = ["","","Duas","Três","Quatro","Cinco","Seis","Sete","Oito","Nove","Dez","Onze","Doze"];
/** "Marina" out of "Marina Costa". A number, or anything that is not a name, gives nothing. */
export function firstName(name) {
  const word = /^[\p{L}][\p{L}'’-]+/u.exec((name ?? "").trim())?.[0];
  return word && word.length <= 20 ? word : null;
}
function resultTitle(found) {
  if (found === 1) return "Uma venda ainda está na mesa.";
  return (words[found] || integers.format(found)) + " vendas ainda estão na mesa.";
}
/** The last messages of both sides, as the attendance shows them, and which one is the last of the customer. */
export function lastMessages(conversation, history = [], most = 5) {
  const list = conversationMessages(Array.isArray(conversation?.evidence) ? conversation.evidence : [],Array.isArray(history) ? history : [],[]).map(entry => {
    const message = entry.evidence || entry.receipt;
    return {key:entry.key,at:entry.at,text:typeof message?.text === "string" ? message.text.trim() : "",me:!!entry.receipt || message?.direction === "outbound"};
  }).filter(message => message.text && Number.isFinite(Date.parse(message.at))).slice(-most);
  const last = list.findLastIndex(message => !message.me);
  return list.map((message,i) => ({...message,mark:i === last}));
}
const week = new Intl.DateTimeFormat("pt-BR",{weekday:"short",hour:"2-digit",minute:"2-digit"}), date = new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit"});
/** "seg., 11:05" in the last six days, "03/11" before that. */
export function when(at, now = Date.now()) {
  const time = Date.parse(at);
  return now - time < 6 * 86_400_000 ? week.format(new Date(time)) : date.format(new Date(time));
}
/** What the first reading found, only as the API says it: a count, a sum that says when it is partial, or just what was read. */
export function resultView(report = {}, items = []) {
  const read = count(report.conversations) ? report.conversations : null;
  const found = count(report.recoverable) ? report.recoverable : null;
  const readTitle = read === null ? "A primeira leitura terminou." : "A Zoe leu " + integers.format(read) + (read === 1 ? " conversa." : " conversas.");
  const first = items[0] ?? null, name = firstName(first?.displayName);
  const rows = items.slice(0,3).map(item => ({id:item.id,title:contactName(item),summary:item.summary,value:valueOf(item)}));
  const reply = typeof first?.suggestedReply === "string" && first.suggestedReply.trim() ? first.suggestedReply.trim() : null;
  const base = {read,found,first,rows,reply,contact:first ? contactName(first) : null};
  if (found === 0) return {...base,kind:"none",title:"Nenhuma venda em risco agora",total:null,waves:[],action:"Abrir conversas"};
  // Today: what was read, the list of the Radar, and nothing called to recover.
  if (found === null) return {...base,kind:"read",title:readTitle,total:null,waves:[],sub:rows.length ? "Comece por estas conversas." : undefined,action:rows.length ? "Abrir as conversas" : "Abrir conversas"};
  // A sum only shows with how many of the conversations it covers. Without that, it could be taken for the whole.
  const valued = count(report.valuedRecoverable) && report.valuedRecoverable > 0 && report.valuedRecoverable <= found ? report.valuedRecoverable : null;
  const total = valued === null ? null : money(report.recoverableCents);
  return {...base,kind:total ? "money" : "count",title:resultTitle(found),total,over:"Para recuperar agora",sub:rows.length ? "Comece por estas conversas." : undefined,
    under:!total ? undefined : valued < found ? "Com preço em " + integers.format(valued) + " das " + integers.format(found) + " conversas." : "A soma dos preços que a sua equipe passou e ficaram sem desfecho.",
    waves:[["Conversas lidas",read],["Queriam comprar",count(report.interested) ? report.interested : null],["Ainda abertas",count(report.open) ? report.open : null],["Para recuperar",found]]
      .filter(([,value]) => value !== null).map(([label,value]) => ({label,value})),
    action:!first ? "Abrir o Radar" : name ? "Abrir a conversa com " + name : "Abrir a primeira conversa",
    // Answering is only offered where the API says that this conversation can be answered from here.
    answer:name ? "Responder a " + name : null};
}
/** Is the first one waiting for the team? The API says it where it counts the wait. Without that, the last word of the conversation does. */
export function waitsForAnswer(item, thread = []) {
  if (item && Object.hasOwn(item,"waitingSince")) return item.waitingSince !== null;
  return thread.length > 0 && !thread.at(-1).me;
}
/** Points of one wave: each number is a height, and the line passes softly through all of them. */
export function wavePath(values, width, height, {scale = .51, floor = .1, lift = 0} = {}) {
  const top = Math.max(1,...values), n = values.length, step = width / n;
  const high = value => Math.max(height * floor,value / top * height * scale);
  const points = [[0,height - high(values[0]) * 1.08],...values.map((value,i) => [(i + .5) * step,height - high(value)]),
    [width,height - Math.max(height * .08,high(values[n - 1]) * .8)]].map(([x,y]) => [x,Math.max(0,y - lift)]);
  let path = "M" + points[0].map(v => v.toFixed(1)).join(",");
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0,i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1,i + 2)];
    path += " C" + [b[0] + (c[0] - a[0]) / 6,b[1] + (c[1] - a[1]) / 6,c[0] - (d[0] - b[0]) / 6,c[1] - (d[1] - b[1]) / 6,c[0],c[1]].map(v => v.toFixed(1)).join(",");
  }
  return path + " L" + width + "," + height + " L0," + height + " Z";
}
