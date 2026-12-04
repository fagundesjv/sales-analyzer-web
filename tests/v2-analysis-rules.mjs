// The words of the full reading (`analysis`): absent is nothing, null is "not measured", and the rules the contract gives for temperature, "not commercial", risk, the suggested message and the cited messages.
import assert from "node:assert/strict";
import test from "node:test";
import {analysisState, citedMessages, isNotCommercial, replyView, riskView, rowTemperature, temperatureWords, waitWords} from "../lib/analysis-rules.mjs";

const ready = patch => ({analysis:{version:"v1-full-1", commercial:true, audience:"lead", intent:true, stage:"price_or_proposal", temperature:"morno", temperatureReason:null, sentiment:"neutro", commitment:null, quoted:null, sale:null, waitMinutes:null, risk:null, step:null, reply:null, limitations:[], ...patch}});

const an = patch => ready(patch).analysis;

test("three states: the field absent (key off), null (a reading from before) and there", () => {
  assert.equal(analysisState({}), "off");assert.equal(analysisState(undefined), "off");assert.equal(analysisState({analysis:null}), "pending");assert.equal(analysisState(ready({})), "ready");
});
test("temperature: the five words of the contract; a row of a list carries only hot, warm and cold", () => {
  assert.deepEqual(temperatureWords, {quente:"Quente", morno:"Morno", frio:"Frio", inconclusivo:"Inconclusivo", nao_aplicavel:"Não se aplica"});
  assert.deepEqual(["quente", "morno", "frio", "inconclusivo", "nao_aplicavel"].map(temperature => rowTemperature(ready({temperature}))), ["quente", "morno", "frio", null, null]);
  assert.equal(rowTemperature({}), null);assert.equal(rowTemperature({analysis:null}), null, "leitura anterior: sem selo, e nunca um zero");
});
test("\"não comercial\" only with commercial === false: null is not known", () => {
  assert.equal(isNotCommercial({commercial:false}), true);assert.equal(isNotCommercial({commercial:null}), false);assert.equal(isNotCommercial({commercial:true}), false);assert.equal(isNotCommercial(null), false);
});
test("risk: the explanation and the cause as the API wrote them; null is no risk now; the wait only when it is a number", () => {
  assert.deepEqual(riskView(an({})), {has:false, text:"Sem risco agora.", cause:null, wait:null});
  const risk = {rule:"sem_resposta", cause:{id:"sem_resposta", name:"Sem resposta"}, explanation:"Ninguém respondeu."};
  assert.deepEqual(riskView(an({risk, waitMinutes:75})), {has:true, text:"Ninguém respondeu.", cause:"Sem resposta", wait:"1 h"});
  assert.equal(riskView(an({risk, waitMinutes:null})).wait, null, "risco sem espera");assert.deepEqual([0, 45, 60, 4320, 200000, null, -1].map(waitWords), ["0 min", "45 min", "1 h", "72 h", "138 d", null, null]);
  assert.equal(riskView(null), null);
});
test("the suggested message: a button only when it is ready; the other states say it in a line or are no card", () => {
  const view = reply => replyView(an({reply}));
  assert.deepEqual(view({state:"ready", text:"Oi!", evidenceIds:[]}), {kind:"ready", text:"Oi!"});
  assert.deepEqual(view({state:"writing", text:null, evidenceIds:[]}), {kind:"note", text:"A Zoe está escrevendo a sugestão desta conversa. Ela aparece aqui sozinha em instantes."});
  assert.deepEqual(view({state:"no_quota", text:null, evidenceIds:[]}), {kind:"note", text:"Limite do mês atingido"});
  assert.deepEqual(view({state:"unavailable", text:null, evidenceIds:[]}), {kind:"none"});assert.deepEqual(view(null), {kind:"none"});assert.deepEqual(view({state:"ready", text:"  ", evidenceIds:[]}), {kind:"none"}, "pronta sem texto não vira botão");
  assert.deepEqual(replyView(null), {kind:"none"});
});
test("the cited messages are found by the externalId; the ones the page does not have are left out", () => {
  const evidence = [{externalId:"m1", text:"a"}, {externalId:"m2", text:"b"}];
  assert.deepEqual(citedMessages(["m2", "m9", "m2"], evidence).map(x => x.text), ["b"]);assert.deepEqual(citedMessages([], evidence), []);assert.deepEqual(citedMessages(undefined, undefined), []);
});
