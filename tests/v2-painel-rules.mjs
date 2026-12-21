// Rules of the "Painel das contas": the counts of the board, the cuts of the list and the words of each column.
import test from "node:test";
import assert from "node:assert/strict";
import {boardOf, byTier, cut, healthOf, linesOf, planOf, zoeOf} from "../lib/painel-rules.mjs";

const account = (over = {}) => ({id:"a", name:"Aurora Casa", managerName:"Rui Matos", operational:true, situation:"active", owner:{name:"Ana Prado", phone:"", lastSignInAt:null},
  plan:{kind:"mensal", endsAt:"2026-12-26T12:00:00Z"}, zoe:{state:"acompanhando", readingAt:"2026-12-03T12:00:00Z"}, whatsapps:[{name:"Loja", connected:true}],
  numbers:{valorEmRiscoCents:10000, leadsEmRisco:2, esperando:3, esperandoMais30:1, conversas:9}, ...over});
const rows = [
  {account:account(), issues:[], tier:"acompanhar", online:true},
  {account:account({id:"b", name:"Brisa Decor", managerName:null, whatsapps:[{name:"A", connected:false}, {name:"B", connected:true}]}),
    issues:[{kind:"whatsapp_desconectado", severity:"alta", title:"WhatsApp de Elisa desconectado"}, {kind:"sem_gerente", severity:"media", title:"Sem responsável"}], tier:"agir", online:true},
  {account:account({id:"c", name:"Sala & Cia", numbers:null}), issues:[], tier:"em_dia", online:false},
];

test("o quadro conta faixas, grupos (uma vez por conta) e o dinheiro só dos clientes em operação", () => {
  const b = boardOf(rows);
  assert.deepEqual(b.tiers, {agir:1, acompanhar:1, em_dia:1});
  assert.deepEqual(b.byGroup, {whatsapp:1, zoe:0, plano:0, relacao:1});
  assert.equal(b.atRiskCents, 20000);assert.equal(b.live, 2);assert.equal(b.unread, 1);
  assert.deepEqual(b.managers.map(m => m.name), ["Sem responsável", "Rui Matos"]);
});
test("o recorte junta faixa, grupo, gerente e busca sem acento", () => {
  assert.deepEqual(cut(rows, {group:"whatsapp"}).map(r => r.account.id), ["b"]);
  assert.deepEqual(cut(rows, {manager:"Rui Matos"}).map(r => r.account.id), ["a", "c"]);
  assert.deepEqual(cut(rows, {q:"sala"}).map(r => r.account.id), ["c"]);
  assert.deepEqual(cut(rows, {q:"ANA PRADO", tier:"agir"}).map(r => r.account.id), ["b"]);
  assert.deepEqual(byTier(rows).map(r => r.tier), ["agir", "acompanhar", "em_dia"]);
});
test("cada coluna tem uma palavra curta e um tom", () => {
  assert.deepEqual(healthOf(rows[1]), {word:"WhatsApp caiu", detail:"+ 1 outro ponto", tone:"red", title:"WhatsApp de Elisa desconectado · Sem responsável"});
  assert.equal(healthOf(rows[0]).detail, "esperando resposta");
  assert.deepEqual(linesOf(rows[1].account), {text:"1 de 2", tone:"amber"});
  assert.equal(zoeOf(account({zoe:{state:"desligado"}})).tone, "gray");
  const now = Date.parse("2026-12-03T12:00:00Z");
  assert.deepEqual(planOf(account(), now), {word:"Mensal", detail:"até 26/12", tone:"green"});
  assert.equal(planOf(account({plan:{kind:"gratuito", endsAt:"2026-12-05T12:00:00Z"}}), now).detail, "termina em 2 dias");
  assert.equal(planOf(account({situation:"expired"}), now).word, "Vencido");
});
