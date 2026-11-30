// The conversations of a company inside the desk (adm6), in memory, in the shape of the package's contract (openapi-adm7.json): the list with its counts and groups, one conversation
// with the reading and the risk, and the messages that are stored. Nothing is fetched live. What the V2 does not record comes null; every conversation delivered is a record of who saw it.
// Test values, with no meaning outside the tests.
const HOUR = 3600000, texts = ["Oi, ainda tem na cor areia?", "Qual o prazo de entrega para o meu CEP?", "Consigo parcelar em 6 vezes?", "Pode me mandar o orçamento de novo?", "Fechado, pode separar o pedido.", "Vou pensar e te falo amanhã."];
const replies = ["Oi! Tenho sim, vou confirmar o estoque.", "O prazo é de 7 a 10 dias úteis.", "Parcelamos em até 6 vezes no cartão.", "Mando agora o orçamento atualizado.", "Pedido separado! Obrigada.", "Combinado, fico no aguardo."];

export function createInbox({companies, deskWaits, hashOf, ago, audit, noteRead, full = () => false}) {
  const store = new Map(), starred = new Set(), clientStarred = new Set(), sale = new Map();
  const iso = hours => ago(hours);
  // The company's conversations: the waits of the desk (waiting), some the company already answered (monitoring) and some with an outcome (completed). Stable for the life of the fixture.
  const conversationsOf = c => {
    if (store.has(c.id)) return store.get(c.id);
    const waits = deskWaits(c), seed = hashOf(c.name), line = c.lines[0], sellers = c.crew.filter(x => x.role === "seller"), list = [];
    if (!line) {store.set(c.id, list);return list;}
    for (const [i, w] of waits.entries()) list.push({id:w.id, contact:w.contact, lineId:w.lineId, line:w.line, sellerId:w.sellerId, seller:w.seller, activityAt:w.waitingSince, state:"waiting", intent:(seed + i) % 3 === 0 ? true : null, waitMinutes:w.waitMinutes, waitingSince:w.waitingSince,
      atRisk:w.atRisk, riskCause:w.riskCause, valueCents:w.valueCents, pendingReading:false, outcome:null, saleCents:null, confirmedAt:null, why:w.why, last:{from:"customer", text:w.lastMessage ?? texts[(seed + i) % texts.length], at:w.waitingSince}, hours:w.waitMinutes / 60});
    // The sales of today are the ones the desk counts for today (a share of the seed, each one worth the same), the other conversations are older.
    const todayWon = seed % 3, more = Math.max(3 + seed % 4, todayWon + 3), startOfToday = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z"), stamp = new Date(Math.max(startOfToday + 60000, Date.now() - 600000)).toISOString();
    for (let i = 0; i < more; i++) {
      const seller = sellers[i % Math.max(1, sellers.length)] ?? c.crew[0], today = i < todayWon, hours = today ? 0.2 : 3 + i * 9 + seed % 7, k = i - todayWon, outcome = today ? "won" : k % 3 === 0 ? "won" : k % 3 === 1 ? null : (seed + i) % 2 ? "lost" : "resolved", id = hashId(c.id, i);
      list.push({id, contact:contactName(seed + i + 11), lineId:line.id, line:line.name, sellerId:seller.id, seller:seller.name, activityAt:today ? stamp : iso(hours), state:outcome ? "completed" : "monitoring", intent:outcome ? null : (seed + i) % 2 === 0 ? true : null, waitMinutes:null, waitingSince:null, atRisk:false, riskCause:null,
        valueCents:outcome === "won" ? null : (seed + i) % 3 === 0 ? 45000 : null, pendingReading:false, outcome, saleCents:outcome === "won" ? today ? 125000 : (3 + (seed + i) % 9) * 25000 : null, confirmedAt:outcome === "won" ? today ? stamp : iso(hours - 1) : null, why:null,
        last:{from:i % 2 ? "customer" : "company", text:i % 2 ? texts[(seed + i) % texts.length] : replies[(seed + i) % replies.length], at:today ? stamp : iso(hours)}, hours});
    }
    store.set(c.id, list);return list;
  };
  const contactName = n => ["Marina Costa", "Rafael Nunes", "Bianca Rocha", "Paulo Siqueira", "Camila Freitas", "Tiago Barros", "Letícia Moura", "Gustavo Pires"][n % 8];
  const hashId = (companyId, i) => companyId.slice(0, 24) + String(i + 1).padStart(12, "0");
  const isToday = at => at.slice(0, 10) === new Date().toISOString().slice(0, 10);
  // With the full reading on (the key of the package leitura): the open conversations get a temperature, in rotation by their id; the finished ones are not applicable. Off: null, as before.
  const warmth = conv => !full() ? (conv.outcome && conv.outcome !== "won" ? "nao_aplicavel" : null) : conv.outcome ? "nao_aplicavel" : ["quente", "morno", "frio", "inconclusivo"][hashOf(conv.id) % 4];
  const view = conv => ({id:conv.id, contact:conv.contact, lineId:conv.lineId, line:conv.line, sellerId:conv.sellerId, seller:conv.seller, activityAt:conv.activityAt, state:conv.state, favorite:starred.has(conv.id), clientFavorite:clientStarred.has(conv.id), temperature:warmth(conv), intent:conv.intent,
    waitMinutes:conv.waitMinutes, waitingSince:conv.waitingSince, atRisk:conv.atRisk, riskCause:conv.riskCause, valueCents:conv.valueCents, pendingReading:conv.pendingReading, outcome:conv.outcome, saleCents:conv.saleCents, confirmedAt:conv.confirmedAt});
  const filters = {
    em_risco:x => x.atRisk, esperando:x => x.state === "waiting", esperando_30:x => x.state === "waiting" && x.waitMinutes > 30, todas:() => true, intencao:x => x.intent === true, hoje:x => isToday(x.activityAt), vendas:x => x.outcome === "won",
    vendas_hoje:x => x.outcome === "won" && x.confirmedAt && isToday(x.confirmedAt), resolvidos:x => x.outcome === "resolved", perdidos:x => x.outcome === "lost", atividade_24h:x => Date.now() - Date.parse(x.activityAt) < 24 * HOUR, atividade_48h:x => Date.now() - Date.parse(x.activityAt) < 48 * HOUR,
    quentes_esperando:x => warmth(x) === "quente" && x.state === "waiting", quentes:x => warmth(x) === "quente", mornos:x => warmth(x) === "morno", frios:x => warmth(x) === "frio", sem_temperatura:x => warmth(x) === "inconclusivo" || warmth(x) === null,
  };
  const money = list => list.reduce((sum, x) => sum + (x.valueCents ?? 0), 0) || null;
  const sums = list => ({conversations:list.length, valueCents:list.reduce((sum, x) => sum + (x.saleCents ?? 0), 0) || null});

  function inboxRoute(c, url, who) {
    const p = url.searchParams, filter = p.get("filter") ?? "todas", order = p.get("order") ?? "recentes", q = (p.get("q") ?? "").toLowerCase(), all = conversationsOf(c), read = c.lines.some(x => x.lastReadingAt);
    const base = all.filter(x => (!p.get("lineId") || x.lineId === p.get("lineId")) && (!p.get("sellerId") || x.sellerId === p.get("sellerId")) && (!q || x.contact.toLowerCase().includes(q)));
    const isStar = x => starred.has(x.id), list = base.filter(x => filters[filter](x) && (p.get("favorites") !== "true" || isStar(x)));
    const by = {recentes:(a, b) => Date.parse(b.activityAt) - Date.parse(a.activityAt), urgencia:(a, b) => Number(b.atRisk) - Number(a.atRisk) || (b.waitMinutes ?? -1) - (a.waitMinutes ?? -1) || Date.parse(b.activityAt) - Date.parse(a.activityAt),
      valor_em_risco:(a, b) => (b.atRisk ? b.valueCents ?? 0 : -1) - (a.atRisk ? a.valueCents ?? 0 : -1), valor_venda:(a, b) => (b.saleCents ?? -1) - (a.saleCents ?? -1)}[order];
    list.sort(by);
    const page = Number(p.get("page") ?? 1), limit = Math.min(60, Number(p.get("limit") ?? 60)), shown = list.slice((page - 1) * limit, page * limit), risk = base.filter(x => x.atRisk), count = name => base.filter(filters[name]).length;
    for (const conv of shown) noteRead(who, c, conv, null);
    return {now:new Date().toISOString(), readingAt:c.lastReadingAt, filter, order, total:list.length, page, limit,
      counts:{em_risco:read ? count("em_risco") : null, esperando:read ? count("esperando") : null, esperando_30:read ? count("esperando_30") : null, todas:base.length, intencao:read ? count("intencao") : null, hoje:count("hoje"), vendas:count("vendas"), vendas_hoje:count("vendas_hoje"), resolvidos:count("resolvidos"), perdidos:count("perdidos"),
        atividade_24h:count("atividade_24h"), atividade_48h:count("atividade_48h"), quentes_esperando:full() ? count("quentes_esperando") : null, quentes:full() ? count("quentes") : null, mornos:full() ? count("mornos") : null, frios:full() ? count("frios") : null, sem_temperatura:full() ? count("sem_temperatura") : null, novos_hoje:null, favoritas:base.filter(isStar).length},
      groups:{favorites:list.filter(isStar).length, waiting:list.filter(x => !isStar(x) && x.state === "waiting").length, monitoring:list.filter(x => !isStar(x) && x.state === "monitoring").length, completed:list.filter(x => !isStar(x) && x.state === "completed").length},
      atRisk:risk.length ? {conversations:risk.length, valueCents:money(risk)} : null, sales:sums(base.filter(filters.vendas)), salesToday:sums(base.filter(filters.vendas_hoje)),
      lines:c.lines.map(line => ({id:line.id, name:line.name, conversations:all.filter(x => x.lineId === line.id).length})), sellers:c.crew.filter(x => x.role === "seller").map(x => ({id:x.id, name:x.name, conversations:all.filter(y => y.sellerId === x.id).length})),
      items:shown.map(conv => ({...view(conv), why:conv.why, preview:conv.last}))};
  }
  const find = id => {for (const c of companies.values()) {const conv = conversationsOf(c).find(x => x.id === id);if (conv) return {c, conv};}return null;};
  const messagesOf = conv => {
    const out = [], count = 8 + hashOf(conv.id) % 90;
    for (let i = 0; i < count; i++) {
      const fromCustomer = i % 2 === 0, at = new Date(Date.parse(conv.last.at) - (count - 1 - i) * 600000).toISOString(), last = i === count - 1;
      out.push({id:conv.id + ":" + String(i).padStart(3, "0"), from:last ? conv.last.from : fromCustomer ? "customer" : "company", at, text:last ? conv.last.text : fromCustomer ? texts[(hashOf(conv.id) + i) % texts.length] : replies[(hashOf(conv.id) + i) % replies.length], cited:i === count - 1 && conv.valueCents !== null, value:i === count - 1 && conv.valueCents !== null, fromPortal:!fromCustomer && i % 5 === 1, author:!fromCustomer ? conv.seller : null, format:"text", media:null});
    }
    return out;
  };
  // The three fields that come filled when the full reading is on: the suggested message, the next step and what the reading understood of the interest.
  const fullReading = (conv, messages) => {
    const last = messages.at(-1), hot = warmth(conv) === "quente";
    return {
      suggestion:hot ? {state:"ready", text:"Oi! Posso te ajudar a fechar hoje: quer que eu mande o orçamento atualizado?", evidenceIds:[last.id]} : {state:"writing", text:null, evidenceIds:[]},
      nextStep:{kind:conv.state === "waiting" ? "responder" : "acompanhar", class:"resposta", priority:conv.state === "waiting" ? "agora" : "acompanhar", title:conv.state === "waiting" ? "Responder o cliente" : "Acompanhar a conversa", action:conv.state === "waiting" ? "Responda a última mensagem do cliente." : "Espere o retorno do cliente.", reason:"Pela última mensagem da conversa.", evidenceIds:[last.id]},
      interest:{commercial:true, audience:"lead", stage:hot ? "likely_conversion" : "product_discussed", sentiment:hot ? "favoravel" : "neutro", reason:hot ? "O cliente pede para fechar." : "O cliente está considerando.", commitment:hot ? {text:last.text, evidenceIds:[last.id]} : null, quoted:null, sale:null, limitations:[]},
    };
  };
  function conversationRoute(id, who) {
    const found = find(id);if (!found) return null;
    const {c, conv} = found, messages = messagesOf(conv), cited = messages.filter(x => x.cited), waiting = conv.state === "waiting";
    noteRead(who, c, conv, "conversa");
    return {now:new Date().toISOString(), company:{id:c.id, name:c.name}, conversation:view(conv),
      reading:{summary:conv.why ?? (conv.outcome === "won" ? "A venda foi fechada e confirmada pela empresa." : "A conversa está acompanhada, sem pendência para o vendedor."), priority:conv.atRisk ? "high" : "normal", label:conv.outcome === "won" ? "paid" : conv.outcome === "lost" ? "declined" : conv.intent ? "buying_interest" : waiting ? "seller_pending" : "neutral",
        nextActor:waiting ? "seller" : conv.outcome ? "none" : "customer", intent:conv.intent, temperature:warmth(conv), valueCents:conv.valueCents, valueBasis:conv.valueCents === null ? null : "quoted", valueEvidenceIds:cited.map(x => x.id), evidenceIds:cited.map(x => x.id), lineReadAt:c.lastReadingAt,
        evidence:messages.slice(-3).map(({id, from, at, text}) => ({id, from, at, text})), ...(full() && !conv.outcome ? fullReading(conv, messages) : {suggestion:null, nextStep:null, interest:null})},
      risk:conv.atRisk ? {valueCents:conv.valueCents, valueBasis:conv.valueCents === null ? null : "quoted", cause:{id:conv.riskCause, name:conv.riskCause === "sem_resposta" ? "Sem resposta" : "Aguardando a empresa"}, explanation:conv.riskCause === "sem_resposta" ? "A empresa não respondeu desde a última mensagem do cliente." : "A empresa já falou e o cliente espera uma retomada.", waitMinutes:conv.waitMinutes, evidence:messages.slice(-2).map(({id, from, at, text}) => ({id, from, at, text}))} : null,
      outcome:conv.outcome ? {status:conv.outcome, amountCents:conv.saleCents, recordedAt:conv.confirmedAt ?? conv.activityAt, recordedBy:conv.seller, confirmedAt:conv.confirmedAt, confirmedBy:conv.confirmedAt ? conv.seller : null, lossReason:conv.outcome === "lost" ? "Comprou em outra loja" : null} : null};
  }
  function messagesRoute(id, url, who) {
    const found = find(id);if (!found) return null;
    const {c, conv} = found, all = messagesOf(conv), before = url.searchParams.get("before"), limit = Math.min(60, Number(url.searchParams.get("limit") ?? 60));
    const upTo = before ? all.findIndex(x => x.id === before) : all.length, end = upTo < 0 ? all.length : upTo, from = Math.max(0, end - limit);
    noteRead(who, c, conv, "mensagens");
    return {conversationId:id, items:all.slice(from, end), older:from > 0 ? all[from].id : null};
  }
  function star(id, on) {
    const found = find(id);if (!found) return false;
    on ? starred.add(id) : starred.delete(id);return true;
  }
  // The temperature counts of the desk (null until the full reading is on): hot waiting, hot, warm, cold, and how many conversations are commercial.
  const stats = c => {const all = conversationsOf(c), on = full(), by = name => on ? all.filter(x => warmth(x) === name).length : null;return {total:all.length, won:all.filter(x => x.outcome === "won").length,
    hotWaiting:on ? all.filter(x => warmth(x) === "quente" && x.state === "waiting").length : null, hot:by("quente"), warm:by("morno"), cold:by("frio"), commercial:on ? all.length : null};};
  return {inboxRoute, conversationRoute, messagesRoute, star, find, conversationsOf, stats, clientStar:(id, on) => on ? clientStarred.add(id) : clientStarred.delete(id)};
}
