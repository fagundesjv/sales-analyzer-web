import assert from "node:assert/strict";
import test from "node:test";
import {byWeek, groupDays, rangeWords, tickOf} from "../lib/day-groups.mjs";

const days = total => Array.from({length:total}, (_, i) => new Date(Date.UTC(2026, 11, 22) - (total - 1 - i) * 86400000).toISOString().slice(0, 10));

test("até um mês, uma barra por dia; 60 e 90 dias, por semana", () => {
  for (const total of [7, 15, 30]) { assert.equal(byWeek(total), false); assert.equal(groupDays(days(total)).length, total); }
  assert.equal(groupDays(days(60)).length, 9);
  assert.equal(groupDays(days(90)).length, 13);
});

test("nenhum dia se perde nem se repete, e só a semana mais antiga pode ser curta", () => {
  for (const total of [60, 90]) {
    const groups = groupDays(days(total));
    assert.deepEqual(groups.flat(), days(total));
    assert.ok(groups.slice(1).every(group => group.length === 7));
    assert.equal(groups.at(-1).at(-1), "2026-12-22");
  }
});

test("as datas do eixo partem do último dia e não se encostam", () => {
  for (const total of [1, 7, 9, 13, 15, 30]) {
    const marks = Array.from({length:total}, (_, i) => tickOf(i, total));
    assert.equal(marks.at(-1), "major");
    const written = marks.flatMap((mark, i) => mark ? [i] : []);
    assert.ok(written.length <= 13);
    assert.equal(new Set(written.slice(1).map((at, i) => at - written[i])).size <= 1, true);
    assert.ok(marks.filter(mark => mark === "major").length <= 8);
  }
});

test("a semana se lê do primeiro ao último dia", () => {
  assert.equal(rangeWords("2026-12-22", "2026-12-22"), "22/12");
  assert.equal(rangeWords("2026-10-24", "2026-10-30"), "24/10 a 30/10");
});
