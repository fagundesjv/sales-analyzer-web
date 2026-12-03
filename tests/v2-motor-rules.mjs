import test from "node:test";
import assert from "node:assert/strict";
import {byStage, callsFromHash, callsHash, callsQuery, ms, percent, smallDollars} from "../lib/motor-rules.mjs";

test("números do motor em palavras curtas", () => {
  assert.deepEqual([ms(null), ms(820), ms(3340), ms(61000)], ["—", "820 ms", "3,3 s", "61 s"]);
  assert.deepEqual([percent(1, 0), percent(7, 123)], ["—", "6%"]);
  assert.deepEqual([smallDollars(null), smallDollars("850"), smallDollars("131664")], ["—", "US$ 0,001", "US$ 0,13"]);
});

test("as rotas da janela se juntam por etapa, a mais usada primeiro", () => {
  const r = (stage, lane, calls, more = {}) => ({stage, provider:"openai", model:"m-" + lane, lane, calls, refused:0, indeterminate:0, costMicros:"10", ...more});
  const out = byStage([r("draft", "principal", 3), r("classify", "principal", 9, {refused:1}), r("classify", "reserve", 2, {indeterminate:1})]);
  assert.deepEqual(out.map(s => [s.stage, s.calls, s.failed, s.reserve, s.costMicros, s.routes.map(x => x.lane)]), [["classify", 11, 2, 2, "20", ["principal", "reserve"]], ["draft", 3, 0, 0, "10", ["principal"]]]);
});

test("o endereço do log guarda os filtros e a página seguinte", () => {
  const f = callsFromHash(new URLSearchParams("stage=draft&failed=true&outro=1"));
  assert.deepEqual(f, {stage:"draft", provider:"", state:"", lane:"", companyId:"", failed:"true"});
  assert.equal(callsHash(f), "zoe/motor/chamadas?stage=draft&failed=true");
  assert.equal(callsHash({}), "zoe/motor/chamadas");
  assert.equal(callsQuery(f, {createdAt:"2026-12-03T15:00:00.000Z", id:"x"}), "motor/calls?stage=draft&failed=true&beforeAt=2026-12-03T15%3A00%3A00.000Z&beforeId=x");
});
