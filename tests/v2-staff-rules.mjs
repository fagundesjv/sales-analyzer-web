import assert from "node:assert/strict";
import test from "node:test";
import {actionText, actorText, addDays, auditText, newestFirst, can, centsText, companiesQuery, dollars, factorRefusal, factorStep, filtersFromHash, hashOfFilters, hashOfPeople, holdText, milliseconds, notMeasured, orNotMeasured, peopleFromHash, peopleQuery, proposedLastDay, refusalText, reserveWarning, roles, secretGroups, seconds, stateText, supportBar, valueText, whenAgo} from "../lib/staff-rules.mjs";
import {badgeOf, compactMoney, deskInitials, deskWait, fullMoney, inboxOrders, inboxTabs, moreFilters, readingLabels, riskCauseWords, scopeOf, summaryOf, wavesOf} from "../lib/desk-rules.mjs";
import {accountsHash, accountTab, deskQuery, deskViews, defaultView, engineProblems, issueTone, needs, needsByAccount, overText, paceStatusText, placeAddress, problemsOf, routeOf, stageText, tierTone, usersHash, viewOf, waitText, weekdayName} from "../lib/staff-rules.mjs";

test("who may do what follows the table of roles", () => {
  assert.deepEqual(["see", "operate", "money", "exempt", "team"].map(x => can("owner", x)), [true, true, true, true, true]);
  assert.deepEqual(["see", "operate", "money", "exempt", "team"].map(x => can("account_manager", x)), [true, true, true, false, false]);
  assert.deepEqual(["see", "operate", "money", "exempt", "team"].map(x => can("viewer", x)), [true, false, false, false, false]);
  assert.equal(can("someone", "see"), false);
});
test("the list asks the API for what the page shows, and nothing else", () => {
  assert.equal(companiesQuery({}, "x"), "companies");
  assert.equal(companiesQuery({situation:"expired", requests:true, mine:true, q:"  casa  "}, "6f1d0b2a-0000-4000-8000-000000000001"), "companies?q=casa&situation=expired&requests=open&accountManagerId=6f1d0b2a-0000-4000-8000-000000000001");
  assert.equal(companiesQuery({situation:"todas"}, "x"), "companies", "Todas não é uma situação");
  assert.equal(companiesQuery({situation:"inventada"}, "x"), "companies");
  assert.equal(companiesQuery({q:"a".repeat(200)}, "x").length, "companies?q=".length + 80);
  assert.equal(companiesQuery({cursor:"abc"}, "x"), "companies?cursor=abc");
});
test("the filters live in the address and come back from it", () => {
  const state = {situation:"expired", requests:true, mine:false, q:"casa verde"};
  assert.equal(hashOfFilters(state), "empresas?situacao=expired&pedidos=1&q=casa+verde");
  assert.deepEqual(filtersFromHash(hashOfFilters(state)), state);
  assert.deepEqual(filtersFromHash("empresas"), {situation:"todas", requests:false, mine:false, q:""});
  assert.equal(filtersFromHash("empresas?situacao=drop table").situation, "todas");
});
test("a state reads as a word and the days that matter", () => {
  assert.deepEqual(stateText({situation:"invoiced", daysLeft:24}), {tone:"green", word:"Faturado", detail:"24 dias"});
  assert.equal(stateText({situation:"invoiced", daysLeft:1}).detail, "1 dia");
  assert.equal(stateText({situation:"invoiced", daysLeft:0}).detail, "vence hoje");
  assert.deepEqual(stateText({situation:"expired", daysLeft:-6}), {tone:"red", word:"Vencido", detail:"há 6 dias"});
  assert.equal(stateText({situation:"trial", daysLeft:5}).detail, "5 dias");
  assert.equal(stateText({situation:"trial", daysLeft:0}).detail, "termina hoje");
  assert.equal(stateText({situation:"setup", daysLeft:7}).word, "Sem WhatsApp");
  for (const [situation, word] of [["paused", "Pausado"], ["suspended", "Suspenso"], ["exempt", "Isento"]]) assert.equal(stateText({situation, daysLeft:null}).word, word);
});
test("the AI spend comes in millionths of a dollar", () => {
  assert.equal(dollars("12400000"), "US$ 12,40");
  assert.equal(dollars("0"), "US$ 0,00");
  assert.equal(dollars("48000000"), "US$ 48,00");
  assert.equal(dollars("1234567"), "US$ 1,23");
});
test("time since is said in the largest unit that fits", () => {
  const now = Date.parse("2026-11-24T12:00:00Z"), at = hours => new Date(now - hours * 3600000).toISOString();
  assert.equal(whenAgo(null, now), "nunca");
  assert.equal(whenAgo(at(0), now), "agora");
  assert.equal(whenAgo(at(0.5), now), "há 30 min");
  assert.equal(whenAgo(at(20), now), "há 20 h");
  assert.equal(whenAgo(at(72), now), "há 3 dias");
});
test("the day proposed for a renewal is thirty days after what holds, with no price in it", () => {
  const now = new Date("2026-11-24T12:00:00Z");
  assert.equal(addDays("2026-11-30", 30), "2026-12-30");
  assert.equal(proposedLastDay({paidDay:"2026-12-10"}, now), "2027-01-09");
  assert.equal(proposedLastDay({paidDay:"2026-11-01"}, now), "2026-12-24");
  assert.equal(proposedLastDay({paidDay:null}, now), "2026-12-24");
});
test("the bar of the support says where, as whom, how long and whether it only looks", () => {
  const at = minutes => new Date(1000000 + minutes * 60000).toISOString(), now = 1000000;
  const session = (mode, role, minutes) => ({support:{name:"Suporte Sales Analyzer", mode, staffName:"Helena"}, workspace:{name:"Aurora Casa", role}, user:{name:"Ana Prado"}, expiresAt:at(minutes)});
  assert.equal(supportBar(session("inspect", "manager", 119), now).text, "Suporte em Aurora Casa, vendo como Ana Prado. Só olhando.");
  assert.equal(supportBar(session("operate", "manager", 119), now).text, "Suporte em Aurora Casa, vendo como Ana Prado. Operando.");
  assert.equal(supportBar(session("operate", "seller", 60), now).looking, false, "o modo autorizado pelo servidor decide se o suporte opera");
  assert.equal(supportBar(session("inspect", "manager", 119), now).time, "Faltam 1 h 59");
  assert.equal(supportBar(session("inspect", "manager", 120), now).time, "Faltam 2 h");
  assert.equal(supportBar(session("inspect", "manager", 45), now).time, "Faltam 45 min");
  assert.deepEqual([supportBar(session("inspect", "manager", 4), now).soon, supportBar(session("inspect", "manager", 4), now).time], [true, "O suporte termina em 4 min."]);
  assert.equal(supportBar(session("inspect", "manager", 0), now).time, "A sessão de suporte terminou.");
});
test("every refusal of the contract has its words, and the lock says in minutes", () => {
  for (const code of ["past_day", "too_far", "shorter", "exempt", "already_undone", "not_last", "already_so", "already_paused", "not_paused", "manager_absent", "staff_self", "support_suspended", "support_read_only", "stale_account", "request_exempt"])
    assert.match(refusalText({code}), /\S/u), assert.notEqual(refusalText({code, message:"texto da API"}), "texto da API", code);
  assert.equal(refusalText({code:"too_many_attempts", retryAfterSeconds:600}), "Muitas tentativas. Tente de novo em 10 min.");
  assert.equal(refusalText({code:"too_many_attempts", retryAfterSeconds:61}), "Muitas tentativas. Tente de novo em 2 min.");
  assert.equal(refusalText({code:"stale_account"}), "O cliente mudou enquanto você olhava.");
  assert.equal(refusalText({code:"desconhecido", message:"Do servidor."}), "Do servidor.");
});
test("an action of the audit that the page does not know is shown as it came, not hidden", () => {
  assert.equal(actionText("payment_release"), "Liberou acessos");
  assert.equal(actionText("something_new"), "Something new");
});

test("the second factor: what the session asks, how the key reads, the warning of few reserve codes and the words of a wrong code", () => {
  assert.deepEqual(["enroll", "required", "verified", undefined].map(state => factorStep({secondFactor:{state}})), ["enroll", "code", "done", "done"]);
  assert.equal(secretGroups("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"), "ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567");
  const left = reserveLeft => reserveWarning({secondFactor:{state:"verified", reserveLeft}});
  assert.equal(left(10), null);assert.equal(left(4), null);assert.equal(left(null), null);
  assert.equal(left(3), "Restam 3 códigos de reserva. Peça ao dono para trocar o segundo fator.");
  assert.equal(left(1), "Resta 1 código de reserva. Peça ao dono para trocar o segundo fator.");
  assert.equal(left(0), "Não restam códigos de reserva. Peça ao dono para trocar o segundo fator.");
  assert.equal(factorRefusal({status:401, code:"invalid_factor"}), "Código inválido. Confira e tente de novo.");
  assert.equal(factorRefusal({status:400}), "Código inválido. Confira e tente de novo.");
  assert.equal(factorRefusal({status:429, code:"too_many_attempts", retryAfterSeconds:900}), "Muitas tentativas. Tente de novo em 15 min.");
  assert.equal(factorRefusal({status:403, code:"second_factor_required"}), "Falta o segundo fator para continuar.");
  assert.equal(factorRefusal({status:503, message:"O serviço está indisponível."}), "O serviço está indisponível.");
});
test("the people of the customers: the list asks what the page shows, and the address keeps it", () => {
  assert.equal(peopleQuery({}), "people");
  assert.equal(peopleQuery({q:" ana ", companyId:"6f1d0b2a-0000-4000-8000-000000000001", role:"seller", suspended:true, cursor:"c1"}), "people?q=ana&companyId=6f1d0b2a-0000-4000-8000-000000000001&role=seller&suspended=true&cursor=c1");
  assert.equal(peopleQuery({role:"owner", companyId:"1"}), "people", "só o que a API aceita");
  const state = {q:"ana", companyId:"6f1d0b2a-0000-4000-8000-000000000001", role:"manager", suspended:true};
  assert.deepEqual(peopleFromHash(hashOfPeople(state)), state);
  assert.deepEqual(peopleFromHash("pessoas"), {q:"", companyId:"", role:"", suspended:false});
  assert.equal(peopleFromHash("pessoas?papel=dono&empresa=x").role, "");
});
test("results: what is null is not measured, never zero; a value always says how many have none", () => {
  assert.equal(orNotMeasured(null), notMeasured);assert.equal(orNotMeasured(undefined), notMeasured);assert.equal(orNotMeasured(0), "0", "zero medido é zero");
  assert.equal(orNotMeasured(null, milliseconds), "ainda não medido");assert.equal(milliseconds(null), "ainda não medido");
  assert.equal(centsText("187500"), "R$ 1.875,00");assert.equal(centsText("0"), "R$ 0,00");
  assert.equal(valueText({amountCents:"187500", withoutAmount:1}), "R$ 1.875,00 · 1 sem valor");
  assert.equal(valueText({amountCents:"0", withoutAmount:0}), "R$ 0,00 · 0 sem valor");
  assert.deepEqual([milliseconds(20000), milliseconds(1800000), milliseconds(5400000)], ["menos de 1 min", "30 min", "1 h 30"]);
  assert.deepEqual([seconds(42), seconds(95), seconds(7200), seconds(null)], ["42 s", "2 min", "2 h", "ainda não medido"]);
});
test("the engine: why a reading waits, in words", () => {
  assert.equal(holdText("trial_paused"), "Leituras dos testes pausadas");
  assert.equal(holdText("line_without_member"), "Linha sem ninguém atendendo");
  for (const code of ["setup", "trial_limit", "line_number_unknown", "paywall", "canceled", "suspended"]) assert.notEqual(holdText(code), code);
  assert.equal(holdText("algo_novo"), "Algo novo", "o que a página não conhece aparece como veio");
  assert.equal(actionText("member_role"), "Mudou o papel de uma pessoa no cliente");
  assert.equal(actionText("factor_reset"), "Trocou o segundo fator de uma pessoa da equipe");
});
test("the new refusals have their words", () => {
  for (const code of ["second_factor_required", "factor_exists", "last_manager", "seat_unavailable", "signup_unset"]) assert.notEqual(refusalText({code, message:"texto da API"}), "texto da API", code);
  assert.equal(refusalText({code:"last_manager"}), "É o único gestor do cliente que pode entrar. Convide outro antes.");
  assert.equal(refusalText({code:"already_so"}), "Já está assim.");
});

test("the address leads to an area, an account and a tab, and keeps the cut and the search", () => {
  assert.deepEqual({...routeOf(""), params:routeOf("").params.toString()}, {area:"geral", id:"", tab:"", params:""});
  const route = routeOf("contas/abc/uso?corte=testes&q=aurora");
  assert.deepEqual([route.area, route.id, route.tab, route.params.get("corte"), route.params.get("q")], ["contas", "abc", "uso", "testes", "aurora"]);
  assert.equal(accountTab("uso"), "uso");assert.equal(accountTab("ritmo"), "ritmo");assert.equal(accountTab("conversas"), "conversas");assert.equal(accountTab("qualquer"), "resumo");assert.equal(accountTab(""), "resumo");
  assert.equal(accountsHash({view:"todas"}, "owner"), "contas", "a vista de sempre não entra no endereço");assert.equal(accountsHash({view:"operacao"}, "owner"), "contas?vista=operacao");
  assert.equal(accountsHash({view:"minha"}, "owner"), "contas?vista=minha");assert.equal(accountsHash({view:"minha"}, "account_manager"), "contas");
  assert.equal(accountsHash({id:"abc", view:"operacao", q:" urgente "}, "owner"), "contas/abc?vista=operacao&q=urgente", "o cliente sozinha é o resumo dela");
  assert.equal(accountsHash({id:"abc", tab:"resumo", view:"operacao"}, "owner"), "contas/abc/resumo?vista=operacao");
  assert.equal(accountsHash({id:"abc", tab:"uso", view:"todas"}, "owner"), "contas/abc/uso");
  assert.equal(accountsHash({view:"todas", order:"az"}, "owner"), "contas?ordem=az");assert.equal(accountsHash({view:"todas", order:"gravidade"}, "owner"), "contas", "a ordem de sempre não entra no endereço");
  assert.equal(usersHash({}), "usuarios");assert.equal(usersHash({id:"p1", q:" ana ", role:"seller", suspended:true}), "usuarios/p1?q=ana&papel=seller&suspensas=1");
});
const base = {id:"1", name:"A", situation:"invoiced", daysLeft:20, access:5, inUse:4, over:false, lines:{connected:2, total:2}, lastReadingAt:null, ai:{spentMicros:"1000000", limitMicros:"50000000"}, request:null};
test("what an account needs, the most serious first, each with the right action", () => {
  assert.deepEqual(problemsOf(base), [], "conta em dia não pede nada");
  const all = problemsOf({...base, situation:"expired", daysLeft:-6, over:true, inUse:6, lines:{connected:1, total:2}, ai:{spentMicros:"48000000", limitMicros:"50000000"}, request:{state:"open", access:6, requestedAt:"2026-11-24T10:00:00Z"}});
  assert.deepEqual(all.map(x => x.kind), ["request", "expired", "lines", "over", "ai"]);
  assert.deepEqual(all.map(x => x.action.label), ["Liberar", "Renovar", "Reconectar", "Ver uso", "Ver uso"]);
  assert.equal(all[0].text, "Pediu liberação de 6 acessos");assert.equal(all[1].text, "Vencido há 6 dias");assert.equal(all[2].text, "1 WhatsApp desconectado");
  assert.equal(all[3].text, "Acima do contratado: 6 em uso, de 5 contratados");assert.equal(all[4].text, "IA em 96% do limite do mês");
  assert.equal(all[2].action.hash, "#contas/1/whatsapps");assert.equal(all[3].action.hash, "#contas/1/plano");assert.equal(all[4].action.hash, "#contas/1/uso");
  assert.deepEqual(problemsOf({...base, request:{state:"declined", access:2}}), [], "pedido fechado não conta");
  assert.deepEqual(problemsOf({...base, ai:{spentMicros:"1000", limitMicros:null}}), [], "sem limite não há 90%");
});
test("everything that needs a person, across the accounts: by weight, then by how long it waited", () => {
  const asked = at => ({state:"open", access:3, requestedAt:at});
  const list = needs([
    {...base, id:"a", name:"Antiga", request:asked("2026-11-22T10:00:00Z")}, {...base, id:"b", name:"Recente", request:asked("2026-11-24T10:00:00Z")},
    {...base, id:"c", name:"Vencida", situation:"expired", daysLeft:-2}, {...base, id:"d", name:"Sem linha", lines:{connected:0, total:1}},
  ], {items:[{id:"x", companyId:"e", company:"Parada", line:"WhatsApp", stage:"reading", active:false, finishedAt:"2026-11-23T10:00:00Z"}, {id:"y", companyId:"f", company:"Lendo", line:"L", stage:"s", active:true, finishedAt:null}]});
  assert.deepEqual(list.map(x => x.company), ["Antiga", "Recente", "Vencida", "Parada", "Sem linha"], "pedido mais antigo primeiro; depois vencida, leitura parada e linha");
  assert.equal(engineProblems({items:[{id:"y", active:true}]}).length, 0, "leitura que já está sendo refeita não pede ninguém");
  assert.equal(needs([], undefined).length, 0);
});

test("the excess is said as it is: the ones in use and the ones reserved, against the hired", () => {
  assert.equal(overText({inUse:3, reserved:1, access:3}), "Acima do contratado: 3 em uso e 1 reservado, de 3 contratados");
  assert.equal(overText({inUse:3, reserved:2, access:3}), "Acima do contratado: 3 em uso e 2 reservados, de 3 contratados");
  assert.equal(overText({inUse:6, reserved:0, access:5}), "Acima do contratado: 6 em uso, de 5 contratados");
  assert.equal(overText({inUse:6, access:5}), "Acima do contratado: 6 em uso, de 5 contratados");
});
test("where a reading stopped, in words and never as a code", () => {
  assert.deepEqual(["waiting", "history", "reading", "radar", "empty", "failed"].map(stageText), ["na fila", "ao buscar o histórico", "na leitura", "ao montar o Radar", "sem conversas para ler", "com falha"]);
  assert.equal(stageText("novo_estagio"), "no meio do caminho", "o que a página não conhece não aparece como código");
  const [one] = engineProblems({items:[{id:"1", companyId:"c", company:"A", line:"WhatsApp de Luísa", stage:"history", active:false, finishedAt:"2026-11-24T10:00:00Z"}]});
  assert.equal(one.text, "A leitura de WhatsApp de Luísa parou ao buscar o histórico");assert.equal(/history|“/.test(one.text), false);
});
test("one line per account: the problem that settles the most, and the others behind a +N", () => {
  const asked = {state:"open", access:6, requestedAt:"2026-11-24T10:00:00Z"};
  const groups = needsByAccount([
    {...base, id:"a", name:"Brisa", situation:"expired", daysLeft:-6, over:true, inUse:5, reserved:0, lines:{connected:1, total:2}, request:asked},
    {...base, id:"b", name:"Decor", over:true, inUse:3, reserved:1, access:3, ai:{spentMicros:"48000000", limitMicros:"50000000"}},
    {...base, id:"c", name:"Vencida", situation:"expired", daysLeft:-2, over:true, inUse:5},
  ], {items:[{id:"x", companyId:"a", company:"Brisa", line:"L", stage:"reading", active:false, finishedAt:"2026-11-23T10:00:00Z"}]});
  assert.deepEqual(groups.map(x => x.company), ["Brisa", "Vencida", "Decor"], "uma linha por conta, a mais cara de esperar primeiro");
  const [brisa, vencida, decor] = groups;
  assert.equal(brisa.primary.kind, "request");assert.deepEqual(brisa.others.map(x => x.kind), ["engine", "lines"], "o pedido já cobre o vencimento e o excesso");
  assert.equal(vencida.primary.kind, "expired");assert.deepEqual(vencida.others, [], "renovar cobre o excesso");
  assert.equal(decor.primary.kind, "over");assert.deepEqual(decor.others.map(x => x.kind), ["ai"]);
});


test("the desk: who looks after accounts opens on theirs, the others on the operation; the scope goes to the API as the V1 names it", () => {
  assert.deepEqual(deskViews.map(x => x.label), ["Minha carteira", "Operação", "Todos"]);
  assert.equal(defaultView("account_manager"), "minha");assert.equal(defaultView("owner"), "todas");assert.equal(defaultView("viewer"), "todas");
  assert.equal(viewOf("todas", "owner"), "todas");assert.equal(viewOf("qualquer", "account_manager"), "minha");
  assert.equal(deskQuery({view:"minha"}, "owner"), "desk?scope=minha");assert.equal(deskQuery({view:"operacao"}, "owner"), "desk?scope=operacao");assert.equal(deskQuery({view:"todas", q:" aurora ", page:2}, "owner"), "desk?scope=equipe&q=aurora&page=2");
  assert.equal(deskQuery({}, "account_manager"), "desk?scope=minha");assert.equal(deskQuery({view:"minha", q:"x".repeat(200)}, "owner").length < 120, true);
});
test("the words of the desk: a wait, a tier, where the team goes, how the rhythm was measured", () => {
  assert.deepEqual([waitText(12), waitText(60), waitText(135), waitText(1440), waitText(2900)], ["12 min", "1 h", "2 h 15", "1 dia", "2 dias"]);
  assert.deepEqual([tierTone("agir"), tierTone("acompanhar"), tierTone("em_dia"), tierTone("novo")], ["red", "amber", "green", "gray"]);
  assert.equal(issueTone({severity:"alta"}), "red");assert.equal(issueTone({severity:"media"}), "amber");
  assert.equal(placeAddress({place:"whatsapps", conversationId:null}), "/#whatsapps");assert.equal(placeAddress({place:"zoe"}), "/#empresa");assert.equal(placeAddress({place:"inicio"}), "/#dashboard");
  assert.equal(placeAddress({place:"conversa", conversationId:"abc"}), "/#entrada/todos/abc");assert.equal(placeAddress({place:"conversa", conversationId:null}), "/#dashboard", "sem a conversa, o painel");assert.equal(placeAddress(undefined), "/#dashboard");
  assert.deepEqual(["pronto", "provisorio", "sem_amostra", "outro"].map(paceStatusText), ["Medida pronta", "Medida provisória", "Sem amostra ainda", "ainda não medido"]);
  assert.deepEqual([weekdayName(0), weekdayName(3), weekdayName(6)], ["domingo", "quarta", "sábado"]);
});

// ---- The desk of the V1, in the V2 (lib/desk-rules.mjs) ----
const row = (numbers, issues = [], extra = {}) => ({account:{name:"Aurora Casa", operational:true, numbers, owner:{name:"Ana Prado"}, ...extra}, issues, online:true, tier:"agir", sellers:[]});
const numbers = (extra = {}) => ({leadsEmRisco:24, esperando:9, esperandoMais30:6, quentesEsperando:null, comIntencao:null, conversas:68, valorEmRiscoCents:3540000, respondidas:0.87, respostaMediana:23, novosHoje:null, ...extra});
test("the face of a client: two letters, and money in few characters", () => {
  assert.equal(deskInitials("Bagagem Leve Viagens"), "BL");assert.equal(deskInitials("  aurora "), "A");assert.equal(deskInitials(""), "?");
  assert.deepEqual([540, 1500, 3540000, 120000000].map(compactMoney), ["R$ 5", "R$ 15", "R$ 35,4 mil", "R$ 1,2 mi"]);
  assert.equal(compactMoney(null), null);assert.equal(fullMoney(224900), "R$ 2.249");assert.equal(fullMoney(null), null);
});
test("the number under a face: the risk first, then the wait, then a check; a client without numbers or out of operation asks for a look", () => {
  assert.deepEqual(badgeOf(row(numbers())), {text:"24", tone:"risk"});
  assert.deepEqual(badgeOf(row(numbers(), [{severity:"alta", kind:"whatsapp_desconectado"}])), {text:"24", tone:"alert"});
  assert.deepEqual(badgeOf(row(numbers({leadsEmRisco:0}))), {text:"9", tone:"wait"});
  assert.deepEqual(badgeOf(row(numbers({leadsEmRisco:0, esperando:0}))), {text:"✓", tone:"calm"});
  assert.deepEqual(badgeOf(row(null)), {text:"!", tone:"alert"});assert.deepEqual(badgeOf(row(numbers(), [], {operational:false})), {text:"!", tone:"alert"});
  assert.deepEqual(badgeOf(row({...numbers(), leadsEmRisco:null, esperando:null})), {text:"✓", tone:"calm"}, "o que a V2 não conta não vira alarme");
});
test("a client in a line, as the tooltip says it", () => {
  assert.equal(summaryOf(row(numbers())), "Aurora Casa · 24 em risco · 9 esperando");
  assert.equal(summaryOf(row(numbers(), [{severity:"alta", kind:"whatsapp_desconectado"}])), "Aurora Casa · WhatsApp caiu · 24 em risco · 9 esperando");
  assert.equal(summaryOf(row(null)), "Aurora Casa · sem leitura da Zoe");assert.equal(summaryOf(row(numbers(), [], {operational:false})), "Aurora Casa · Fora de operação");
});
test("the four waves are shares of the conversations; what the V2 does not count has no share, never a zero", () => {
  const waves = wavesOf(numbers(), 2520);
  assert.deepEqual(waves.map(x => x.id), ["risco", "esperando", "mais30", "intencao"]);
  assert.deepEqual(waves.map(x => x.value), [24, 9, 6, null]);
  assert.deepEqual(waves.map(x => x.share === null ? null : Math.round(x.share * 100)), [35, 13, 9, null]);
  assert.equal(waves[0].detail, "R$ 35,4 mil");assert.equal(waves[2].detail, "até 42 h");assert.equal(waves[3].label, "Com intenção de compra", "a leitura diz intenção, não quente nem morno");
  const withIntent = wavesOf(numbers({comIntencao:17}), null);
  assert.equal(withIntent[3].value, 17, "só vale onde a API manda o número");assert.equal(withIntent[3].share, 0.25);assert.equal(withIntent[2].detail, null);assert.deepEqual([12, 135, 2520, 5700, 9000].map(deskWait), ["12 min", "2 h", "42 h", "95 h", "6 d"]);
  assert.equal(wavesOf(numbers({conversas:0}), null)[0].share, null, "sem conversas não há base");
});
test("the filters are the contract's, each counted by the API; the ones it does not count are listed and never asked", () => {
  assert.deepEqual(inboxTabs.map(x => x.filter), ["em_risco", "esperando", "esperando_30", "intencao", "todas"]);
  const counts = {em_risco:3, esperando:9, esperando_30:6, intencao:null, todas:28, hoje:4, novos_hoje:null, vendas_hoje:1, vendas:5, resolvidos:2, perdidos:1, atividade_24h:20, atividade_48h:27, quentes_esperando:null, quentes:null, mornos:null, frios:null, sem_temperatura:null};
  assert.deepEqual(inboxTabs.map(x => x.count(counts)), [3, 9, 6, null, 28]);
  assert.deepEqual(moreFilters.filter(x => x.count(counts) === null).map(x => x.filter), ["novos_hoje", "quentes_esperando", "quentes", "mornos", "frios", "sem_temperatura"], "o que a V2 não grava fica desligado, com o motivo");
  assert.deepEqual(moreFilters.filter(x => x.count(counts) !== null).map(x => x.filter), ["hoje", "vendas_hoje", "vendas", "resolvidos", "perdidos", "atividade_24h", "atividade_48h"]);
  // With the full reading on the API counts the temperatures, and the five become filters that are asked.
  const warm = {...counts, quentes_esperando:2, quentes:5, mornos:7, frios:3, sem_temperatura:4};
  assert.deepEqual(moreFilters.filter(x => x.count(warm) !== null && /quentes|mornos|frios|sem_temperatura/.test(x.filter)).map(x => [x.filter, x.count(warm)]), [["quentes_esperando", 2], ["quentes", 5], ["mornos", 7], ["frios", 3], ["sem_temperatura", 4]]);
  assert.deepEqual(inboxOrders.map(x => x.value), ["recentes", "urgencia", "valor_em_risco", "valor_venda"]);
  assert.deepEqual(riskCauseWords, {sem_resposta:"Sem resposta", aguardando_empresa:"Aguardando a empresa"});assert.equal(readingLabels.buying_interest, "Intenção de compra");
  assert.equal(scopeOf({id:"resultados"}, "minha"), "resultados");assert.equal(scopeOf({id:"abc"}, "minha"), "minha");
});

test("the real API's audit: its own codes in words, the general change by the request it records, and the payments newest first", () => {
  assert.deepEqual(["company_created", "payment", "payment_undone", "account_suspend", "account_unsuspend", "support_inspect", "support_operate", "support_ended", "desk_star", "desk_unstar", "signed_in", "invitation_created", "invitation_resent", "invitation_canceled"].map(code => actionText(code)),
    ["Abriu um cliente", "Registrou um pagamento", "Desfez um pagamento", "Suspendeu o cliente", "Reativou o cliente", "Entrou como suporte, só olhando", "Entrou como suporte, operando", "Encerrou o suporte", "Marcou uma conversa como favorita", "Tirou uma conversa dos favoritos", "Entrou", "Convidou uma pessoa para o cliente", "Reenviou um convite", "Cancelou um convite"],
    "desde o adm8 o convite tem código próprio; o que foi gravado antes segue como support_change, lido pela rota (abaixo)");
  const change = route => actionText("support_change", route);
  assert.equal(change("POST /v1/admin/companies/{id}/invitations"), "Convidou uma pessoa para o cliente");assert.equal(change("POST /v1/admin/companies/{id}/invitations/{id}/resend"), "Reenviou um convite");assert.equal(change("DELETE /v1/admin/companies/{id}/invitations/{id}"), "Cancelou um convite");
  assert.equal(change("PUT /v1/admin/companies/{id}/lines/{id}/members/{id}"), "Pôs uma pessoa para atender por uma linha");assert.equal(change("DELETE /v1/admin/companies/{id}/lines/{id}/members/{id}"), "Tirou uma pessoa de uma linha");
  assert.equal(change("POST /v1/admin/companies/{id}/status"), "Mudou a situação do cliente");assert.equal(change("GET /v1/admin/qualquer"), "Mudou algo do cliente", "o que não se conhece se diz sem esconder");assert.equal(actionText("support_change"), "Support change");
  assert.deepEqual(newestFirst([{id:1}, {id:3}, {id:2}]).map(x => x.id), [3, 2, 1], "a API lista do mais antigo; a tela, do mais novo");assert.equal(actionText("payment_release"), "Liberou acessos", "os códigos da API de teste seguem em palavras");
});

test("a auditoria não mostra código nenhum: o que foi feito e o motivo saem em palavras", () => {
  // The history of a client: the codes the server writes when nobody of the team did it.
  assert.deepEqual(["signup", "connection", "adm", "adm: rui@equipe.test", "Rui Matos"].map(actorText), ["pelo site", "automático", "Central ADM", "rui@equipe.test", "Rui Matos"]);
  assert.deepEqual(auditText({action:"created", reason:"cadastro aberto"}), {text:"Abriu o cliente", why:""});
  assert.deepEqual(auditText({action:"finance_changed", reason:"client_receipt"}), {text:"Registrou um recebimento", why:""});
  assert.deepEqual(auditText({action:"finance_changed", reason:"algo novo"}), {text:"Mudou o financeiro", why:"algo novo"});
  assert.deepEqual(auditText({action:"attention_nota", reason:"whatsapp_desconectado: volta amanhã"}), {text:"Anotou em um aviso", why:"WhatsApp desconectado: volta amanhã"});
  assert.deepEqual(auditText({action:"attention_avisado", reason:"sem_gerente"}), {text:"Marcou como avisado", why:"sem responsável"});
  assert.deepEqual(auditText({action:"crm_activity", reason:"Ligar · done"}), {text:"Registrou uma atividade no CRM", why:"Ligar · concluída"});
  assert.equal(auditText({action:"staff_role", reason:"account_manager"}).why, roles.account_manager);
  for (const action of ["signed_out", "staff_created", "account_manager", "crm_created", "trials_paused", "person_access"]) assert.doesNotMatch(auditText({action}).text, /_|^[A-Z][a-z]+ (out|created|manager|paused|access)$/, action);
});
