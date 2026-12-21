import test from "node:test";
import assert from "node:assert/strict";
import {areasFor, crumbsOf, movedTo, pagesFound, placeOf} from "../lib/central-menu.mjs";
import {clientEntries, guide, headline, messageOf, queueOf, saleEntries, verbOf, waitingMoney, walletOf, whatsappLink, withFewMissing} from "../lib/hoje-rules.mjs";
import {callCost, callsPath, commonOf, emptyCut, fromHash, merge, nextSources, runsPath, searchLines, showsRuns, toHash, runLine, tookText} from "../lib/logs-rules.mjs";
import {named} from "../lib/contact-name.mjs";
import {nextText} from "../lib/zoe-rules.mjs";

test("o menu tem cinco áreas e cada papel só vê o que pode abrir", () => {
  const pages = role => areasFor(role).map(a => [a.id, a.pages.map(p => p.id)]);
  assert.deepEqual(pages("owner"), [["hoje", ["hoje"]], ["clientes", ["contas", "resultados", "uso"]], ["vendas", ["crm"]], ["financeiro", ["faturas", "custos"]], ["zoe", ["motor", "logs"]]]);
  assert.deepEqual(pages("account_manager").map(([id]) => id), ["hoje", "clientes", "vendas", "financeiro"]);
  assert.deepEqual(pages("account_manager").find(([id]) => id === "financeiro")[1], ["faturas"]);
  assert.deepEqual([crumbsOf("faturas", "account_manager"), crumbsOf("faturas", "owner"), crumbsOf("zoe/motor", "viewer")], [["Cobranças"], ["Financeiro", "Cobranças"], ["Zoe"]]);
  assert.ok(!pages("viewer").some(([id]) => id === "zoe" || id === "financeiro"));
});
test("cada endereço sabe em que página está, e o antigo leva ao lugar novo com o que carregava", () => {
  assert.deepEqual(placeOf("zoe/motor/logs?fonte=leituras"), {area:"zoe", page:"logs"});
  assert.deepEqual(placeOf("resultados/cobrancas"), {area:"financeiro", page:"faturas"});
  assert.deepEqual([crumbsOf("geral"), crumbsOf("contas/pessoas"), crumbsOf("ajustes")], [["Hoje"], ["Clientes", "Lista de clientes"], ["Ajustes"]]);
  assert.equal(movedTo("erros?q=brisa"), "zoe/motor/logs?fonte=leituras&nivel=problema&busca=brisa");
  assert.equal(movedTo("zoe/processamentos"), "zoe/motor/logs?fonte=leituras");
  assert.equal(movedTo("zoe/motor/chamadas?stage=draft&failed=true"), "zoe/motor/logs?fonte=chamadas&nivel=problema&stage=draft");
  assert.deepEqual(["contas/pendencias", "contas/resultados", "contas", "zoe/motor", "zoe/motor/logs"].map(movedTo), ["geral", "resultados", null, null, null]);
  assert.deepEqual(["resultados/cobrancas", "resultados/cobrancas?empresa=x", "faturas?ver=mes"].map(movedTo), ["faturas?ver=meta", "faturas?ver=meta&empresa=x", null], "metas e faturas são uma página só");
  const id = "78b8e667-c312-4d58-8ff0-babd46b26422";
  assert.deepEqual([placeOf("usuarios/" + id), placeOf("usuarios"), placeOf("contas/" + id + "/plano")].map(x => x.page), ["contas", "uso", "contas"], "a ficha de uma pessoa fica com os clientes");
  assert.deepEqual(["contas/painel", "contas/painel?grupo=zoe", "contas/cadastro?q=brisa", "usuarios/lista?papel=seller", "usuarios/" + id, "contas/" + id].map(movedTo), ["contas", "contas?grupo=zoe", "contas?q=brisa", "contas/pessoas?papel=seller", null, null]);
});
test("a busca acha uma tela pelo nome ou por outra palavra, e só as que o papel abre", () => {
  const found = (typed, role = "owner") => pagesFound(typed, role).map(x => x.label);
  assert.deepEqual([found("fatura")[0], found("usuários")[0], found("gerente")[0]], ["Cobranças", "Pessoas", "Carteiras"]);
  assert.ok(found("online").includes("Quem está online"));assert.deepEqual(found("a"), [], "uma letra ainda não busca");
  assert.deepEqual(found("custos", "viewer"), []);assert.ok(found("cadastro").includes("Lista de clientes"));
});

const item = (companyId, kind, severity, state = "nova") => ({id:companyId + kind, companyId, company:"Empresa " + companyId, kind, severity, state, title:kind, since:new Date().toISOString(), owner:null, managerName:null, actionLabel:"Abrir"});
test("a fila junta os pontos de um cliente, o mais grave primeiro, e quem já foi avisado vai para o fim", () => {
  const [a] = clientEntries([item("a", "sem_gerente", "media"), item("a", "whatsapp_desconectado", "alta")]);
  assert.deepEqual([a.items[0].kind, a.more, a.tone], ["whatsapp_desconectado", 1, "red"]);
  const deal = {id:"d", title:"Venda", stage:"new", nextAction:"Ligar", dueDay:"2026-12-16", responsibleId:"m", nextTask:null};
  const queue = queueOf({pending:[item("b", "plano_vencendo", "media"), item("a", "whatsapp_desconectado", "alta"), item("c", "zoe_pausada", "alta", "avisada"), item("d", "zoe_pausada", "alta", "adiada")],
    deals:[deal], alerts:[{kind:"fila", title:"1 leitura travada", place:"processamentos", severity:"alta"}]}, "2026-12-18");
  assert.deepEqual(queue.map(e => e.id), ["c:a", "z:fila", "v:d", "c:b", "c:c"]);
  assert.equal(headline(queue), "2 clientes precisam de você.");assert.equal(headline([]), "Tudo em dia.");
  assert.deepEqual([verbOf({kind:"whatsapp_desconectado"}), verbOf({kind:"outro", actionLabel:"Abrir"})], ["Entrar como cliente", "Abrir"]);
});
test("só entra na fila a venda com algo para fazer até hoje, e só a minha quando peço as minhas", () => {
  const d = (id, dueDay, more = {}) => ({id, title:id, stage:"new", nextAction:"Ligar", dueDay, responsibleId:"eu", nextTask:null, ...more});
  const out = saleEntries([d("hoje", "2026-12-18"), d("ontem", "2026-12-17"), d("amanha", "2026-12-19"), d("ganha", "2026-12-17", {stage:"won"}), d("sem-acao", "2026-12-17", {nextAction:null})], "2026-12-18");
  assert.deepEqual(out.map(e => [e.deal.id, e.tone, e.late]), [["hoje", "amber", 0], ["ontem", "red", 1], ["sem-acao", "amber", 0]], "o lead sem próximo passo também aparece");
  assert.equal(saleEntries([d("hoje", "2026-12-18")], "2026-12-18", "outra").length, 0);
});
test("a carteira soma o total, a suspensa não aparece em dia, e o WhatsApp só abre com número inteiro", () => {
  const row = (tier, situation = "active") => ({tier, account:{situation, zoe:{state:"ligado"}}});
  assert.deepEqual(walletOf([row("agir"), row("em_dia"), row("em_dia", "suspended")]).parts.map(p => [p.id, p.n]), [["agir", 1], ["em_dia", 1], ["parada", 1]]);
  assert.deepEqual([whatsappLink("(11) 93228-9547"), whatsappLink("+55 11 93228-9547"), whatsappLink("123"), whatsappLink(null)], ["https://wa.me/5511932289547", "https://wa.me/5511932289547", null, null]);
});

test("o recorte dos logs vai e volta pelo endereço, e o que é estranho cai fora", () => {
  const cut = {...emptyCut, fonte:"chamadas", nivel:"problema", stage:"draft", ate:"2026-12-18T12:00:00.000Z"};
  assert.deepEqual(fromHash(new URLSearchParams(toHash(cut).split("?")[1])), cut);
  assert.deepEqual(fromHash(new URLSearchParams("fonte=x&nivel=y&stage=z&companyId=1&ate=nunca")), emptyCut);
  assert.equal(toHash(emptyCut), "zoe/motor/logs");
  assert.equal(showsRuns({...emptyCut, stage:"draft"}), false);
  assert.deepEqual(fromHash(new URLSearchParams("nivel=andamento&fonte=chamadas")), {...emptyCut, fonte:"leituras", nivel:"andamento"}, "só uma leitura está em andamento");
  assert.equal(runsPath({...emptyCut, fonte:"leituras", nivel:"concluida"}), "runs?days=30&limit=50&page=1&status=completed");
});
test("o minuto escolhido pede só o que veio antes dele, e a página seguinte continua da última linha", () => {
  assert.equal(callsPath({...emptyCut, ate:"2026-12-18T12:00:00.000Z"}), "motor/calls?beforeAt=2026-12-18T12%3A00%3A00.000Z&beforeId=ffffffff-ffff-4fff-bfff-ffffffffffff");
  assert.equal(callsPath({...emptyCut, nivel:"problema"}, {createdAt:"2026-12-18T11:00:00.000Z", id:"x"}), "motor/calls?failed=true&beforeAt=2026-12-18T11%3A00%3A00.000Z&beforeId=x");
  assert.equal(runsPath({...emptyCut, nivel:"problema"}, 2), "runs?days=30&limit=50&page=2&status=attention");
});
test("as duas fontes viram uma lista sem buraco no meio", () => {
  const line = (id, at, more = {}) => ({id, at, company:"Brisa", step:"Classificação", text:"openai", level:"ok", raw:{id}, ...more});
  const parts = [{id:"chamadas", more:true, lines:[line("a", "10"), line("b", "08")]}, {id:"leituras", more:false, lines:[line("c", "09"), line("d", "07")]}];
  assert.deepEqual(merge(parts).map(l => l.id), ["a", "c", "b"]);
  assert.deepEqual(nextSources(parts), ["chamadas"]);
  assert.deepEqual(merge(parts.map(p => ({...p, more:false}))).map(l => l.id), ["a", "c", "b", "d"]);
  assert.deepEqual(searchLines([line("a", "1", {company:"Ateliê Prado"}), line("b", "1")], "atelie classificacao").map(l => l.id), ["a"]);
  assert.deepEqual(commonOf([line("a", "1", {raw:{error:"429"}}), line("b", "1", {raw:{error:"429"}}), line("c", "1", {raw:{error:"tempo"}}), line("d", "1")]), [{text:"429", n:2}, {text:"tempo", n:1}]);
});
test("custo de uma chamada e a próxima leitura ditos curto", () => {
  assert.deepEqual([callCost(null), callCost("850"), callCost("5")], ["", "0,00085", "< 0,00001"]);
  const now = Date.parse("2026-12-18T12:00:00Z"), at = m => new Date(now + m * 60000).toISOString();
  assert.deepEqual([null, at(-5), at(0), at(20), at(120), at(2880)].map(x => nextText(x, now)), ["sem próxima", "próxima agora", "próxima agora", "próxima em 20 min", "próxima em 2 h", "próxima em 2 dias"]);
});
test("o tempo de uma linha: curto, em horas quando é longo, e nunca negativo", () => {
  assert.deepEqual([null, 820, 3200, 1800000, 81600000].map(tookText), ["", "820 ms", "3,2 s", "30 min", "22,7 h"]);
  const run = (startedAt, finishedAt) => runLine({id:"r", createdAt:"2026-12-18T10:00:00.000Z", startedAt, finishedAt, status:"completed", stage:"analyze", percent:100, conversations:1, conversationsTotal:1, line:"WhatsApp do cliente", company:"Brisa", daily:false, error:null}).took;
  assert.deepEqual([run("2026-12-18T10:00:00.000Z", "2026-12-18T10:30:00.000Z"), run(null, "2026-12-18T10:01:00.000Z"), run("2026-12-18T10:00:00.000Z", null), run("2026-12-18T10:00:00.000Z", "2026-12-18T09:00:00.000Z")], [1800000, 60000, null, null]);
});

test("enquanto a API ainda conta, nada achado não é R$ 0", () => {
  const desk = (pending, valorEmRiscoCents) => waitingMoney({pending, totals:{valorEmRiscoCents}});
  assert.deepEqual([desk(2, null), desk(2, 0), desk(2, 500), desk(0, null), desk(0, 500)].map(x => [x.counting, x.cents]), [[true, null], [true, null], [true, 500], [false, 0], [false, 500]]);
});

test("cada problema diz o que fazer, e o que é para falar com o cliente já leva a mensagem pronta", () => {
  for (const [kind, g] of Object.entries(guide)) {assert.ok(g.do?.length > 10 || g.text?.length > 10 || Object.values(g).some(v => typeof v === "string" && v.length > 10), kind + " sem explicação");}
  const said = messageOf({...item("a", "whatsapp_desconectado", "alta"), owner:{name:"Ana Souza", phone:"87999990000"}});
  assert.match(said, /^Oi, Ana! Aqui é da Sales Analyzer\./);
  assert.equal(new URL(whatsappLink("87999990000", said)).searchParams.get("text"), said);
});
test("leads sem próximo passo não tomam a fila: poucos por vez, e o resto em um número", () => {
  const lead = n => ({id:"l" + n, title:"Lead " + n, stage:"new", nextAction:null, dueDay:null, responsibleId:"eu", nextTask:null});
  const cut = withFewMissing(saleEntries(Array.from({length:12}, (_, n) => lead(n)), "2026-12-18"));
  assert.equal(JSON.stringify(cut).match(/"missing":true/g).length, 8);
});

test("o identificador do canal nunca aparece no lugar do nome, e uma leitura sem conversas não diz que faltou contar", () => {
  assert.deepEqual([named({contact:"Maria"}).contact, named({contact:"123456789012345@lid"}).contact.includes("@")], ["Maria", false]);
  const line = runLine({id:"1", status:"completed", line:"Vendas", createdAt:"2026-12-18T10:00:00Z", startedAt:"2026-12-18T10:00:00Z", finishedAt:"2026-12-18T10:01:00Z", conversations:0, daily:false});
  assert.equal(line.text, "Vendas · leitura concluída");
});
