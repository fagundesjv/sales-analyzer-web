import test from "node:test";
import assert from "node:assert/strict";
import {accessOf, accessRows, baseOf, dayHour, dayName, hoursText, inCut, lanesOf, lostOf, marksOf, seriesOf, shadeOf} from "../lib/usage-rules.mjs";
import {whenAgo} from "../lib/staff-rules.mjs";

test("as marcas de um eixo são redondas e passam do maior valor", () => {
  assert.deepEqual(marksOf(7), [0, 2, 4, 6, 8]);assert.deepEqual(marksOf(0), [0, 1]);
  for (const most of [1, 3, 33, 99, 101, 2500]) {const marks = marksOf(most);assert.ok(marks.at(-1) >= most && marks.at(-2) < most, most + ": " + marks);assert.ok(marks.every(Number.isInteger));}
});
test("o crescimento começa no que já havia e termina no total, e um período antigo conta do zero", () => {
  const read = {total:30, signups:5, to:"2026-12-18", timeline:[{day:"2026-12-17", signups:2}, {day:"2026-12-18", signups:3}]};
  assert.deepEqual([baseOf(read, "2026-12-18").start, baseOf(read, "2026-12-18").points.map(x => x.value)], [25, [27, 30]]);
  assert.deepEqual(baseOf({...read, to:"2026-11-20"}, "2026-12-18").points.map(x => x.value), [2, 5]);
});
test("o funil diz quantos ficaram em cada passo, e um passo sem medição não inventa perda", () => {
  assert.deepEqual(lostOf([{value:10}, {value:7}, {value:null}, {value:4}]).map(x => x.lost), [0, 3, 0, 0]);
});
test("o uso por dia: o foco é parte do tempo, ganhos saem em reais, e dia sem medição fica vazio", () => {
  const days = [{day:"a", usageMs:100, focusMs:40, opened:3, concluded:1, wonCents:"15050"}, {day:"b", usageMs:null, focusMs:null, opened:0, concluded:0, wonCents:"0"}];
  assert.deepEqual(seriesOf("tempo", days).items.map(x => [x.focus, x.rest]), [[40, 60], [null, null]]);assert.equal(seriesOf("tempo", days).mode, "stack");
  assert.deepEqual([seriesOf("conversas", days).mode, seriesOf("conversas", days).items[0].opened], ["side", 3]);assert.equal(seriesOf("ganhos", days).items[0].won, 150.5);
  assert.deepEqual([shadeOf(null, 9), shadeOf(0, 9), shadeOf(1, 100), shadeOf(100, 100)], [null, 0, 1, 4]);
  assert.deepEqual([null, 0, 20000, 45 * 60000, 125 * 60000, 410 * 3600000].map(hoursText), ["—", "0 min", "menos de 1 min", "45 min", "2 h 05", "410 h"]);
});
test("quem está dentro vem primeiro, depois quem sumiu há mais tempo, e sem medição não se acusa ninguém", () => {
  const now = Date.parse("2026-12-18T15:00:00Z"), ago = h => new Date(now - h * 3600000).toISOString(), presence = {since:ago(24 * 10), online:[{companyId:"on", name:"Ana"}], companies:[{id:"ontem", lastSeenAt:ago(3)}]};
  const list = [{id:"ontem", name:"Ontem", lastSeenAt:ago(30)}, {id:"sumiu", name:"Sumiu", lastSeenAt:ago(24 * 5)}, {id:"on", name:"On", lastSeenAt:null}, {id:"nunca", name:"Nunca", lastSeenAt:null}], rows = accessRows(list, presence, now);
  assert.deepEqual(rows.map(x => [x.company.id, x.access.text]), [["on", "Ana"], ["nunca", "Nunca entrou"], ["sumiu", "Sem acesso há 5 dias"], ["ontem", "Entrou há 3 h"]]);
  assert.deepEqual(["todas", "online", "quietas"].map(cut => rows.filter(r => inCut(r, cut)).length), [4, 1, 2]);
  assert.equal(accessOf({id:"x", lastSeenAt:null}, {since:ago(20), online:[], companies:[]}, now).kind, "unknown", "um dia de medição não basta");
});
test("os horários são os de São Paulo, uma linha por pessoa, e o acesso que vira o dia para na meia-noite", () => {
  assert.deepEqual(dayHour("2026-12-18T02:30:00Z"), {day:"2026-12-17", hour:23.5, time:"23:30"});
  const one = (id, personId, startedAt, lastSeenAt) => ({id, personId, name:personId, email:"", role:"seller", startedAt, lastSeenAt}), days = lanesOf([one("1", "a", "2026-12-18T12:00:00Z", "2026-12-18T13:00:00Z"), one("2", "a", "2026-12-18T10:00:00Z", "2026-12-18T10:30:00Z"), one("3", "b", "2026-12-18T02:30:00Z", "2026-12-18T04:00:00Z")]);
  assert.deepEqual(days.map(d => [d.day, d.lanes.length]), [["2026-12-18", 1], ["2026-12-17", 1]]);assert.deepEqual(days[0].lanes[0].spans.map(s => [s.from, s.to]), [[7, 7.5], [9, 10]]);
  assert.deepEqual([days[1].lanes[0].spans[0].to, days[1].lanes[0].spans[0].text], [24, "23:30 às 01:00 do dia seguinte"]);
  assert.deepEqual(["2026-12-18", "2026-12-17", "2026-12-14"].map(d => dayName(d, "2026-12-18")), ["Hoje", "Ontem", "Segunda, 14/12"]);
});

test("o mesmo acesso diz o mesmo número de dias em Uso e no resto da Central", () => {
  const now = Date.parse("2026-12-18T15:00:00Z"), presence = {since:new Date(now - 60 * 24 * 3600000).toISOString(), online:[], companies:[]};
  for (const hours of [5, 30, 47, 49, 60, 61, 90, 132, 200]) {const lastSeenAt = new Date(now - hours * 3600000).toISOString();
    assert.equal(accessOf({id:"x", lastSeenAt}, presence, now).text.replace(/^.*(há .*)$/, "$1"), whenAgo(lastSeenAt, now), hours + " h");}
});
