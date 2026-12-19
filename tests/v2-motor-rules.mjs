import test from "node:test";
import assert from "node:assert/strict";
import {byStage, ms, percent, smallDollars} from "../lib/motor-rules.mjs";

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
