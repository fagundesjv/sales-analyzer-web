// The rules of the Zoe's Visão geral (the V1's zoe-band, zoe-copy and zoe-model), over what /v1/overview says.
import assert from "node:assert/strict";
import test from "node:test";
import {overviewCards, bandCopy, initials, laneOrder, nextPick, ringOf, screenAlert, stageLanes, stageResult, trackFraction, urgentLine, waitLabel} from "../lib/zoe-overview.mjs";

const row = (id, waitMinutes, temperature = "morno", connectionId = "a", valueCents = null) => ({id, title:"Contato " + id, waitMinutes, temperature, connectionId, valueCents});
const sp = value => typeof value === "string" ? value.replace(/\u00a0/g, " ") : value;
const zoe = (extra = {}) => ({valueAtRisk:0, opportunitiesAtRisk:0, waiting:0, waitingLate:0, hotWaiting:0, favorites:0, temperatures:{quente:0, morno:0, frio:0}, queue:[], ...extra});

test("a wait as the V1 writes it", () => {
  assert.deepEqual([null, 0.4, 45, 60, 190, 2236, 4300].map(waitLabel), ["—", "0 min", "45 min", "1 h", "3 h 10 min", "37 h 16 min", "3 dias"]);
});
test("the wait track: 30 min at a quarter, 2 h at the half, a day at three quarters, 3 days fill it", () => {
  assert.deepEqual([0, 15, 30, 120, 1440, 5000].map(trackFraction), [0, 0.125, 0.25, 0.5, 0.75, 1]);
  assert.ok(trackFraction(600) > 0.5 && trackFraction(600) < 0.75);
});
test("initials and the ring of the avatar", () => {
  assert.equal(initials("Helena Prado"), "HP");
  assert.equal(initials("bruno"), "B");
  assert.equal(initials("+55 11 90000-0042"), "42");
  assert.deepEqual(["quente", "morno", "frio", null].map(ringOf), ["quente", "morno", "frio", "none"]);
});
test("the hot ones come first, then the longest wait", () => {
  const queue = [row("a", 10), row("b", 500), row("c", 5, "quente"), row("d", 90, "quente")];
  assert.deepEqual(laneOrder(queue).map(x => x.id), ["d", "c", "b", "a"]);
  assert.equal(laneOrder().length, 0);
});
test("the screen's alert: amber while anyone waits, faster past 30 min or with a hot one; nothing at zero", () => {
  assert.deepEqual(screenAlert(zoe()), {wait:"nenhum", hot:"nenhum", tempo:null, dot:null});
  assert.deepEqual(screenAlert(zoe({waiting:3})), {wait:"esperando", hot:"nenhum", tempo:"lento", dot:"esperando"});
  assert.deepEqual(screenAlert(zoe({waiting:3, waitingLate:1})), {wait:"atrasado", hot:"nenhum", tempo:"rapido", dot:"atrasado"});
  assert.deepEqual(screenAlert(zoe({waiting:3, hotWaiting:1})), {wait:"esperando", hot:"quente", tempo:"rapido", dot:"quente"});
});
test("two WhatsApps in the queue make two lanes; one or three make one", () => {
  const names = new Map([["a", "Loja"], ["b", "Online"]]);
  const two = stageLanes([row("1", 5), row("2", 5, "morno", "b"), row("3", 5)], names);
  assert.deepEqual(two.map(x => [x.name, x.cards.map(c => c.id)]), [["Loja", ["1", "3"]], ["Online", ["2"]]]);
  assert.equal(stageLanes([row("1", 5), row("2", 5, "morno", "b"), row("3", 5, "morno", "c")], names).length, 1);
  assert.equal(stageLanes(Array.from({length:12}, (_, i) => row(String(i), i)))[0].cards.length, 12);
});
test("the belt follows the conversation cursor beyond the overview sample, keeping each card once",async () => {
  const seen = [], request = async path => {
    seen.push(path);
    return seen.length === 1 ? {items:Array.from({length:100},(_,id)=>({id,title:"Pessoa "+id})),nextCursor:"a"} :
      {items:[{id:99},{id:100,displayName:"Pessoa final",waitingSince:new Date().toISOString(),outcome:{status:"won"}},
        {id:101,waitingSince:new Date().toISOString()}],nextCursor:null};
  };
  const cards = await overviewCards(request,new AbortController().signal);
  assert.deepEqual(seen,["conversations?limit=100","conversations?limit=100&cursor=a"]);
  assert.equal(cards.length,102);
  assert.equal(cards[100].title,"Pessoa final");
  assert.equal(stageResult(cards[100]).tag,"Venda ganha");
  assert.equal(stageResult(cards[0]).tag,"Lida");
  assert.equal(stageResult(cards[101]).tag,"esperando");
  assert.equal(cards.filter(card => card.waitMinutes != null).length,1);
});
test("stop requesting cards on navigation or if a cursor repeats",async () => {
  const controller = new AbortController();
  let calls = 0;
  const cycle = async () => {calls++;return {items:[],nextCursor:"same"};};
  await assert.rejects(overviewCards(cycle,controller.signal),/repetida/);
  assert.equal(calls,2);
  controller.abort();
  await assert.rejects(overviewCards(cycle,controller.signal),{name:"AbortError"});
  assert.equal(calls,2);
});
test("a card turns into its value, or 'esperando' without one, and its wait", () => {
  assert.deepEqual({...stageResult(row("1", 45, "quente", "a", 389000)), value:sp(stageResult(row("1", 45, "quente", "a", 389000)).value)}, {tag:null, value:"R$ 3.890", tone:"plain", wait:"45 min", late:true});
  assert.deepEqual(stageResult(row("1", 9)), {tag:"esperando", value:null, tone:"plain", wait:"9 min", late:false});
});
test("Zoe's line names the most urgent", () => {
  assert.deepEqual(urgentLine(laneOrder([row("a", 10), row("b", 4300, "quente")])), {name:"Contato b", why:"está quente", wait:"3 dias", late:true});
  assert.equal(urgentLine([], 0).text, "Ninguém esperando resposta agora.");
  assert.equal(nextPick(4, 5), 0);
  assert.equal(nextPick(0, 0), 0);
});
test("the numbers band", () => {
  const copy = bandCopy({cards:{firstReply:{minutes:22, measured:5}}, zoe:zoe({valueAtRisk:778000, opportunitiesAtRisk:2, waiting:6, waitingLate:4, hotWaiting:2,
    temperatures:{quente:2, morno:2, frio:2}, queue:[row("a", 4300, "quente"), row("b", 22, "quente"), row("c", 1500)]})});
  assert.deepEqual([sp(copy.risk.figure), copy.risk.count, copy.risk.tone], ["R$ 7.780", "2 oportunidades", "danger"]);
  assert.deepEqual([copy.response.figure, copy.response.line, copy.response.late], ["22 min", "5 respostas medidas", false]);
  assert.deepEqual([copy.waiting.line, copy.waiting.dots], ["há mais de 30 min", {shown:6, amber:4, more:0}]);
  assert.deepEqual([copy.hot.line, copy.hot.wait, copy.hot.late], ["maior espera", "3 dias", true]);
  assert.equal(copy.temperature.line, "6 conversas de venda");
  const none = bandCopy({cards:{firstReply:{minutes:null, measured:0}}, zoe:zoe()});
  assert.deepEqual([sp(none.risk.figure), none.risk.tone, none.response.figure, none.response.line, none.hot.line, none.waiting.line],
    ["R$ 0", "success", "—", "ainda não medido", "nenhum quente esperando", "ninguém esperando"]);
  assert.equal(bandCopy({cards:{}, zoe:zoe({opportunitiesAtRisk:3})}).risk.figure, "3");
});
