import test from "node:test";
import assert from "node:assert/strict";
import {can, deskOf, gateOf, internalAreaAllowed, invoicesOf, managesPerson, mayOpen, onlyMine, ownerAreas, roles, rolesToGive, sessionAs} from "../lib/staff-roles.mjs";
import {areasFor, pagesFound} from "../lib/central-menu.mjs";
import {defaultView, viewOf, viewsFor} from "../lib/staff-rules.mjs";

const everything = ["geral", "contas", "pessoas", "carteiras", "resultados", "usuarios", "crm", "faturas", "cobrancas", "financeiro", "zoe", "erros", "relatorios", "ajustes"];
const closedTo = role => everything.filter(area => !internalAreaAllowed(role, area));
const pages = role => areasFor(role).flatMap(a => a.pages.map(p => p.id));

test("o dono abre tudo, o ADM tudo menos a Zoe por dentro e os custos, e o vendedor o que é da carteira dele", () => {
  assert.deepEqual(closedTo("owner"), []);
  assert.deepEqual(closedTo("admin"), ["financeiro", "zoe", "erros", "relatorios"]);
  assert.deepEqual(closedTo("account_manager"), ["pessoas", "carteiras", "resultados", "usuarios", "cobrancas", "financeiro", "zoe", "erros", "relatorios"]);
  assert.deepEqual(closedTo("viewer"), ["faturas", "cobrancas", "financeiro", "zoe", "erros", "relatorios"]);
  assert.deepEqual(closedTo("papel-novo"), closedTo("viewer"), "um papel que a tela não conhece vê o mínimo");
  for (const area of ownerAreas) for (const role of Object.keys(roles)) assert.equal(internalAreaAllowed(role, area), role === "owner", role + " " + area);
});
test("o menu e a busca só mostram o que o papel abre", () => {
  assert.deepEqual(pages("owner"), ["hoje", "contas", "resultados", "uso", "crm", "faturas", "custos", "motor", "logs"]);
  assert.deepEqual(pages("admin"), ["hoje", "contas", "resultados", "uso", "crm", "faturas"]);
  assert.deepEqual(pages("account_manager"), ["hoje", "contas", "crm", "faturas"]);
  for (const typed of ["motor", "logs", "custos"]) assert.deepEqual(pagesFound(typed, "admin"), [], typed);
  assert.deepEqual(pagesFound("carteiras", "account_manager"), []);assert.equal(pagesFound("carteiras", "admin")[0].label, "Carteiras");
});
test("cada endereço responde pela parte a que pertence, com filtro ou sem", () => {
  const id = "78b8e667-c312-4d58-8ff0-babd46b26422";
  assert.deepEqual(["", "#geral", "resultados?dias=7", "resultados/cobrancas", "contas/pessoas?q=a", "contas/carteiras", "contas/" + id + "/pessoas", "usuarios/" + id, "usuarios/acessos", "zoe/motor/logs?fonte=chamadas"].map(gateOf),
    ["geral", "geral", "resultados", "cobrancas", "pessoas", "carteiras", "contas", "contas", "usuarios", "zoe"]);
  assert.equal(mayOpen("account_manager", "#usuarios/" + id), true, "a ficha de uma pessoa da carteira abre");
  assert.equal(mayOpen("account_manager", "#usuarios"), false);assert.equal(mayOpen("admin", "#zoe/motor"), false);assert.equal(mayOpen("admin", "#resultados/cobrancas"), true);
});
test("os poderes: o ADM administra sem ver custo nem motor, e o vendedor opera", () => {
  const powers = role => ["see", "operate", "money", "exempt", "team", "manage", "finance", "intelligence"].filter(x => can(role, x));
  assert.deepEqual(powers("admin"), ["see", "operate", "money", "exempt", "team", "manage"]);assert.equal(powers("owner").length, 8);
  assert.deepEqual([powers("account_manager"), powers("viewer"), powers("papel-novo")], [["see", "operate", "money"], ["see"], []]);
});
test("o vendedor tem uma visão só, a da carteira dele, peça o endereço o que pedir", () => {
  assert.deepEqual([onlyMine("account_manager"), onlyMine("admin"), onlyMine("owner")], [true, false, false]);
  assert.deepEqual(viewsFor("account_manager").map(x => x.id), ["minha"]);assert.equal(viewOf("todas", "account_manager"), "minha");assert.equal(defaultView("admin"), "todas");
  const row = (managerId, valorEmRiscoCents, esperando, online = true) => ({online, account:{managerId, operational:true, numbers:online ? {valorEmRiscoCents, esperando} : null}});
  const own = deskOf({now:"x", items:[row("rui", 100, 2), row("ana", 900, 9), row("rui", 50, 1), row("rui", 0, 0, false)], total:4, totals:{valorEmRiscoCents:1050, esperando:12}}, "rui");
  assert.deepEqual([own.total, own.totals.valorEmRiscoCents, own.totals.esperando, own.now], [3, 150, 3, "x"]);
  assert.equal(deskOf({items:[row("rui", 0, 0, false)], total:1, totals:{}}, "rui").totals.valorEmRiscoCents, null, "sem número não é zero");
  const bill = (companyId, state, receivedCents, balanceCents) => ({target:{companyId}, state, receivedCents, balanceCents});
  assert.deepEqual(invoicesOf([bill("a", "paid", "500", "0"), bill("a", "partial", "100", "300"), bill("a", "tracking", "0", "700"), bill("b", "open", "0", "900")], new Set(["a"])).summary, {receivedCents:"600", balanceCents:"300", paid:1});
});
test("o ADM não mexe em dono nem em ADM, e só oferece o papel que a API aceita", () => {
  assert.deepEqual(["owner", "admin", "account_manager", "viewer"].map(role => managesPerson("admin", {role})), [false, false, true, true]);
  assert.ok(Object.keys(roles).every(role => managesPerson("owner", {role})));assert.equal(managesPerson("account_manager", {role:"viewer"}), false);
  const values = list => list.map(x => x.value);
  assert.deepEqual(values(rolesToGive("owner", undefined)), ["owner", "account_manager", "viewer"], "enquanto a API não disser que aceita ADM, ele não aparece");
  assert.deepEqual(values(rolesToGive("owner", ["owner", "admin", "account_manager", "viewer", "outro"])), ["owner", "admin", "account_manager", "viewer"]);
  assert.deepEqual(values(rolesToGive("admin", ["owner", "admin", "account_manager", "viewer"])), ["account_manager", "viewer"]);
});
test("ver como troca só o que se desenha, e só para o dono de verdade", () => {
  const owner = {staff:{id:"h", name:"Helena", role:"owner"}, csrf:"x"}, seller = {staff:{id:"r", name:"Rui", role:"account_manager"}};
  assert.equal(sessionAs(owner, null), owner);assert.equal(sessionAs(owner, {role:"owner"}), owner);assert.equal(sessionAs(owner, {role:"inventado"}), owner);
  assert.equal(sessionAs(seller, {role:"owner"}), seller, "ninguém sobe de papel");assert.equal(sessionAs({staff:{role:"admin"}}, {role:"account_manager"}).viewing, undefined);assert.equal(sessionAs(null, {role:"admin"}), null);
  const admin = sessionAs(owner, {role:"admin"});assert.deepEqual(admin.staff, {id:"h", name:"Helena", role:"admin"});assert.equal(admin.viewing.role, "admin");
  const rui = sessionAs(owner, {role:"account_manager", person:{id:"r", name:"Rui"}});assert.deepEqual(rui.staff, {id:"r", name:"Rui", role:"account_manager"});assert.equal(owner.staff.role, "owner", "a sessão de verdade não muda");
  assert.equal(sessionAs(owner, {role:"account_manager", person:null}).staff.id, "", "sem vendedor, ninguém vira a carteira do dono");
});
