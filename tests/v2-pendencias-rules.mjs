import test from "node:test";
import assert from "node:assert/strict";
import {backAt, pendingState, pendingWhen, snoozes} from "../lib/pendencias-rules.mjs";

const now = new Date(2026, 11, 2, 15, 0).getTime(), at = (h) => new Date(now + h * 3600000).toISOString();
test("the follow-up of a pending item, in words", () => {
  assert.deepEqual(snoozes.map(s => s.hours), [4, 24, 72, 168]);
  assert.equal(backAt(at(2), now), "hoje 17:00");
  assert.equal(backAt(at(24), now), "amanhã 15:00");
  assert.match(backAt(at(72), now), /^sáb 05\/12 15:00$/);
  const item = (state, history, more = {}) => ({state, history, since:null, until:null, company:"Loja", ...more});
  assert.equal(pendingState(item("nova", []), now), "Nova · ninguém avisou o cliente");
  assert.equal(pendingState(item("nova", [{action:"adiado", by:"Bia Contas", at:at(-30), until:at(-6)}]), now), "Voltou do adiamento · ninguém avisou ainda");
  assert.equal(pendingState(item("avisada", [{action:"nota", by:"Caio"}, {action:"avisado", by:"Bia Contas", at:at(-2)}], {since:at(-2)}), now), "Cliente avisado por Bia há 2 h");
  assert.equal(pendingState(item("adiada", [{action:"adiado", by:"Bia Contas", at:at(-1), until:at(24)}], {until:at(24)}), now), "Adiada por Bia · volta amanhã 15:00");
  assert.equal(pendingWhen({company:"Loja"}, {action:"adiado", until:at(4)}, now), "Loja: adiado, volta hoje 19:00.");
  assert.equal(pendingWhen({company:"Loja"}, {action:"avisado"}, now), "Loja: marcado como avisado.");
});
