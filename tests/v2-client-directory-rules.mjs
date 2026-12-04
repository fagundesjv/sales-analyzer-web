import assert from "node:assert/strict";
import {test} from "node:test";
import {accountSearchQuery, clientAccessMode, clientAccessRows} from "../lib/client-account-search.mjs";
import {connectionSlices, dailyChartData, portfolioChartData} from "../lib/admin-dashboard.mjs";

test("directory searches all customer users and encodes the query", () => {
  const params = new URLSearchParams(accountSearchQuery({q:" João & Filhos ", role:"seller",page:2}).split("?")[1]);
  assert.equal(params.get("q"), "João & Filhos");assert.equal(params.get("days"), "1");assert.equal(params.get("role"), "seller");assert.equal(params.get("page"), "2");
  assert.equal(params.has("signup"), false);
});
test("a person retains each company and its own role without duplicate access targets", () => {
  const person = {id:"person-test",name:"Pessoa",companies:[{id:"a",role:"manager"},{id:"b",role:"seller"},{id:"b",role:"seller"}]};
  assert.deepEqual(clientAccessRows([person]).map(row => [row.person.id,row.company.id,row.company.role]), [[person.id,"a","manager"],[person.id,"b","seller"]]);
  assert.deepEqual(clientAccessRows([person], "seller").map(row => row.company.id), ["b"]);
});
test("owner and internal sellers operate both customer roles; viewers retain read-only access", () => {
  assert.equal(clientAccessMode("owner", "seller"), "operate");assert.equal(clientAccessMode("owner", "manager"), "operate");
  assert.equal(clientAccessMode("account_manager", "seller"), "operate");assert.equal(clientAccessMode("account_manager", "manager"), "operate");
  assert.equal(clientAccessMode("viewer", "manager"), "inspect");
});
test("graphs retain measured zeros, period values and disjoint company totals", () => {
  const daily = [{day:"2026-10-01",messages:0,conversations:0,completedRuns:0},{day:"2026-10-02",messages:12,conversations:3,completedRuns:2}];
  assert.deepEqual(dailyChartData(daily, "day").map(row => row.values), [{messages:0,conversations:0,runs:0},{messages:12,conversations:3,runs:2}]);
  assert.equal(dailyChartData(daily, "month")[0].label, "out/26");
  assert.equal(connectionSlices({totalCompanies:7,connectedCompanies:3}).reduce((sum, row) => sum + row.value, 0), 7);
  const portfolio = portfolioChartData([{situation:"trial"},{situation:"trial"},{situation:"expired"}]);
  assert.equal(portfolio.reduce((sum,row) => sum + row.values.companies, 0), 3);
});
