// The team's door on the server, without a browser: what it adds, what it never lets through, and the cookies of the team and of the support session.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import {createAdminBff} from "../server/admin-bff.mjs";
import {createV2Bff} from "../server/v2-bff.mjs";

const serviceKey = "s".repeat(40), adminKey = "a".repeat(64), uuid = "6f1d0b2a-0000-4000-8000-000000000001", token = "1".repeat(64), supportToken = "2".repeat(64);
const upstream = {calls:[], reply:null};
const api = http.createServer(async (req, res) => {
  const chunks = [];for await (const chunk of req) chunks.push(chunk);
  upstream.calls.push({method:req.method, url:req.url, headers:req.headers, body:Buffer.concat(chunks).toString()});
  const [status, body] = upstream.reply?.(req) ?? [200, {}];
  res.writeHead(status, {"Content-Type":"application/json"});res.end(status === 204 ? undefined : JSON.stringify(body));
});
await new Promise(ok => api.listen(0, "127.0.0.1", ok));
const apiOrigin = "http://127.0.0.1:" + api.address().port;
const web = http.createServer();
await new Promise(ok => web.listen(0, "127.0.0.1", ok));
const webOrigin = "http://127.0.0.1:" + web.address().port;
const admin = createAdminBff({apiOrigin, webOrigin, serviceKey, adminKey}), customers = createV2Bff({apiOrigin, webOrigin, serviceKey});
web.on("request", (req, res) => req.url.startsWith("/api/admin/") ? admin(req, res) : customers(req, res));
test.after(() => {api.close();web.close();api.closeAllConnections();web.closeAllConnections();});
const ask = (path, {method = "GET", headers = {}, body, origin = webOrigin} = {}) => new Promise((ok, fail) => {
  const request = http.request(webOrigin + path, {method, headers:{Host:new URL(webOrigin).host, ...(origin ? {Origin:origin} : {}), ...(body !== undefined ? {"Content-Type":"application/json"} : {}), ...headers}}, res => {
    const chunks = [];res.on("data", chunk => chunks.push(chunk));res.on("end", () => {const text = Buffer.concat(chunks).toString();ok({status:res.statusCode, headers:res.headers, text, json:text ? JSON.parse(text) : undefined});});});
  request.on("error", fail);request.end(body === undefined ? undefined : JSON.stringify(body));
});
const last = () => upstream.calls.at(-1), staffCookie = "sa2_staff=" + token;
const reset = reply => {upstream.calls.length = 0;upstream.reply = reply ?? null;};

test("without the key there is no door at all", () => {
  assert.equal(createAdminBff({apiOrigin, webOrigin, serviceKey}), null);
  assert.equal(createAdminBff({apiOrigin, webOrigin, serviceKey, adminKey:""}), null);
});
test("the keys must differ, be long, and the API must be a private one", () => {
  assert.throws(() => createAdminBff({apiOrigin, webOrigin, serviceKey, adminKey:serviceKey}));
  assert.throws(() => createAdminBff({apiOrigin, webOrigin, serviceKey, adminKey:"curta"}));
  assert.throws(() => createAdminBff({apiOrigin:"http://example.com:4331", webOrigin, serviceKey, adminKey}));
  assert.throws(() => createAdminBff({apiOrigin, webOrigin, serviceKey:"curta", adminKey}));
});
test("the sign in adds both keys and the address, hands out no token and sets the cookie of the team", async () => {
  reset(() => [200, {token, session:{staff:{id:uuid, name:"Helena", email:"h@e.test", role:"owner"}, expiresAt:new Date().toISOString(), support:null, secondFactor:{state:"unavailable"}}}]);
  const answer = await ask("/api/admin/auth/session", {method:"POST", body:{email:"h@e.test", password:"x"}, headers:{"X-Admin-Key":"forjada", "X-Service-Key":"forjada", Authorization:"Bearer forjado", "X-Client-Address":"6.6.6.6", "X-Forwarded-For":"1.2.3.4, 9.9.9.9"}});
  assert.equal(answer.status, 200);assert.equal(answer.text.includes(token), false, "o token não vai para a página");assert.equal(answer.json.staff.role, "owner");
  const call = last();assert.equal(call.url, "/v1/admin/auth/session");
  assert.equal(call.headers["x-admin-key"], adminKey);assert.equal(call.headers["x-service-key"], serviceKey);assert.equal(call.headers.authorization, undefined);
  assert.equal(call.headers["x-client-address"], "9.9.9.9", "o último salto é o do proxy");
  const cookie = answer.headers["set-cookie"].find(x => x.startsWith("sa2_staff="));
  assert.match(cookie, /^sa2_staff=1{64}; Max-Age=\d+; HttpOnly; SameSite=Strict; Path=\/api\/admin$/);
});
test("without a proxy, the address is the connection's; a made-up one is ignored", async () => {
  reset(() => [200, {items:[], nextCursor:null}]);
  await ask("/api/admin/companies", {headers:{Cookie:staffCookie, "X-Forwarded-For":"não-é-ip", "X-Client-Address":"6.6.6.6"}});
  assert.equal(last().headers["x-client-address"], "127.0.0.1");
});
test("everything else needs the cookie, and the browser's own headers never count", async () => {
  reset();
  assert.equal((await ask("/api/admin/companies")).status, 401);assert.equal(upstream.calls.length, 0, "sem cookie, a API nem é chamada");
  reset(() => [200, {items:[], nextCursor:null}]);
  await ask("/api/admin/companies?q=casa&situation=expired&requests=open&accountManagerId=" + uuid, {headers:{Cookie:staffCookie, Authorization:"Bearer forjado", "X-Admin-Key":"forjada"}});
  assert.equal(last().url, "/v1/admin/companies?q=casa&situation=expired&requests=open&accountManagerId=" + uuid);
  assert.equal(last().headers.authorization, "Bearer " + token);assert.equal(last().headers["x-admin-key"], adminKey);
});
test("what is not a route of the contract, or not from this site, or not JSON, does not pass", async () => {
  reset();
  const cookie = {Cookie:staffCookie};
  assert.equal((await ask("/api/admin/nada", {headers:cookie})).status, 404);
  // The examples of the preview (what the V1 shows and the V2 does not record) exist only in the preview's web layer: the product answers as if it were not there, and asks nothing of the API.
  reset();assert.equal((await ask("/api/admin/preview/desk", {headers:cookie})).status, 404);assert.equal(upstream.calls.length, 0);
  assert.equal((await ask("/api/admin/team/não-é-id/code", {method:"POST", headers:cookie, body:{}})).status, 404);
  assert.equal((await ask("/api/admin/companies?situation=inventada", {headers:cookie})).status, 400);
  assert.equal((await ask("/api/admin/companies?x=1", {headers:cookie})).status, 400);
  assert.equal((await ask("/api/admin/audit?companyId=1", {headers:cookie})).status, 400);
  assert.equal((await ask("/api/admin/trials", {method:"POST", headers:cookie, body:{paused:true, reason:"x"}, origin:null})).status, 403, "sem origem do site, não muda nada");
  assert.equal((await ask("/api/admin/trials", {method:"POST", headers:cookie, body:{paused:true, reason:"x"}, origin:"http://outro.test"})).status, 403);
  assert.equal((await ask("/api/admin/trials", {method:"POST", headers:{...cookie, "Content-Type":"text/plain"}})).status, 415);
  assert.equal((await ask("/api/admin/companies", {headers:{...cookie, Host:"outro.test"}})).status, 403);
  assert.equal(upstream.calls.length, 0, "nada disso chegou à API");
});
test("a new code for a person goes without a body", async () => {
  reset(() => [201, {person:{id:uuid}, code:"c".repeat(48), codeExpiresAt:new Date().toISOString()}]);
  await ask("/api/admin/team/" + uuid + "/code", {method:"POST", headers:{Cookie:staffCookie, "Content-Type":"application/json"}});
  assert.equal(last().url, "/v1/admin/team/" + uuid + "/code");assert.equal(last().body, "{}");
});
test("the lock and the other refusals reach the page with their codes and nothing else", async () => {
  reset(() => [429, {error:{code:"too_many_attempts", message:"Muitas.", retryAfterSeconds:600, internal:"não passa"}}]);
  const answer = await ask("/api/admin/auth/session", {method:"POST", body:{email:"a@b.test", password:"x"}});
  assert.equal(answer.status, 429);assert.deepEqual(answer.json, {error:{code:"too_many_attempts", message:"Muitas.", retryAfterSeconds:600}});
  assert.equal(answer.headers["set-cookie"], undefined);
});
test("the support session keeps its ticket in a cookie of the customers' paths and tells the page everything but the ticket", async () => {
  reset(() => [201, {token:supportToken, workspace:{id:uuid, name:"Aurora"}, person:{id:uuid, name:"Ana", role:"manager"}, mode:"inspect", context:uuid + "/" + uuid, expiresAt:new Date(Date.now() + 7200000).toISOString()}]);
  const answer = await ask("/api/admin/support", {method:"POST", headers:{Cookie:staffCookie}, body:{companyId:uuid}});
  assert.equal(answer.status, 201);assert.equal(answer.text.includes(supportToken), false);assert.equal(answer.json.workspace.name, "Aurora");
  const cookie = answer.headers["set-cookie"].find(x => x.startsWith("sa2_support="));
  assert.match(cookie, /^sa2_support=2{64}; Max-Age=\d+; HttpOnly; SameSite=Strict; Path=\/api\/v2$/);
  reset(() => [204]);
  const ended = await ask("/api/admin/support", {method:"DELETE", headers:{Cookie:staffCookie}});
  assert.equal(ended.status, 204);assert.deepEqual(ended.headers["set-cookie"], ["sa2_support=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/v2"]);
  const out = await ask("/api/admin/session", {method:"DELETE", headers:{Cookie:staffCookie}});
  assert.equal(out.status, 204);assert.equal(out.headers["set-cookie"].length, 2, "sair da equipe encerra o suporte também");
});
test("a team session that the API ended takes both cookies away", async () => {
  reset(() => [401, {}]);
  const answer = await ask("/api/admin/companies", {headers:{Cookie:staffCookie}});
  assert.equal(answer.status, 401);assert.equal(answer.headers["set-cookie"].length, 2);
});

test("the customers' door picks the ticket of the support session by the header of the tab, and never the other way", async () => {
  const both = {Cookie:"sa2_session=" + "3".repeat(64) + "; sa2_support=" + supportToken};
  reset(() => [200, {user:{}}]);
  await ask("/api/v2/session", {headers:{...both, "X-V2-Support":"1"}});assert.equal(last().headers.authorization, "Bearer " + supportToken);
  await ask("/api/v2/session", {headers:both});assert.equal(last().headers.authorization, "Bearer " + "3".repeat(64), "sem o aviso da aba, o login de quem está lá");
  reset();
  const none = await ask("/api/v2/session", {headers:{Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Support":"1"}});
  assert.equal(none.status, 401);assert.equal(upstream.calls.length, 0, "pedir o suporte sem bilhete não usa o login do cliente");
  reset(() => [401, {}]);
  const gone = await ask("/api/v2/session", {headers:{...both, "X-V2-Support":"1"}});
  assert.deepEqual(gone.headers["set-cookie"], ["sa2_support=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/v2"], "o fim do bilhete não apaga o login do cliente");
});
test("the request for release and the history of the support are routes of the customers, with the customers' rules", async () => {
  reset(() => [200, {id:uuid, access:3, state:"open", requestedAt:new Date().toISOString(), changedAt:new Date().toISOString()}]);
  const context = uuid + "/" + uuid, cookie = {Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Context":context};
  const sent = await ask("/api/v2/account/payment-request", {method:"PUT", headers:{...cookie, "Idempotency-Key":"k1"}, body:{access:3}});
  assert.equal(sent.status, 200);assert.equal(last().url, "/v1/account/payment-request");assert.equal(last().headers["idempotency-key"], "k1");
  assert.equal((await ask("/api/v2/account/payment-request", {method:"PUT", headers:cookie, body:{access:3}})).status, 400, "sem chave de operação não passa");
  reset(() => [200, {items:[], nextCursor:null}]);
  await ask("/api/v2/support-history?cursor=abc_123", {headers:cookie});assert.equal(last().url, "/v1/support-history?cursor=abc_123");
  assert.equal((await ask("/api/v2/support-history?limit=5", {headers:cookie})).status, 400, "só o que o contrato declara");
});
test("where the support is off the history is empty, not a refusal", async () => {
  reset(() => [404, {error:{code:"not_found", message:"Operação indisponível."}}]);
  const answer = await ask("/api/v2/support-history", {headers:{Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Context":uuid + "/" + uuid}});
  assert.equal(answer.status, 200);assert.deepEqual(answer.json, {items:[], nextCursor:null});
  reset(() => [404, {error:{code:"not_found", message:"x"}}]);
  assert.equal((await ask("/api/v2/account/payment-request", {method:"PUT", headers:{Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Context":uuid + "/" + uuid, "Idempotency-Key":"k9"}, body:{access:3}})).status, 404, "só o histórico é opcional");
});

test("the second factor: the secret comes without a body, the code goes in JSON, and what the person must keep reaches the page once", async () => {
  const secret = "A".repeat(32), codes = Array.from({length:10}, (_, i) => "AAAA-BBBB-CC" + String.fromCharCode(65 + i) + "A");
  reset(() => [201, {secret, uri:"otpauth://totp/Sales%20Analyzer:a%40b.test?secret=" + secret}]);
  const first = await ask("/api/admin/factor/secret", {method:"POST", headers:{Cookie:staffCookie, "Content-Type":"application/json"}});
  assert.equal(first.status, 201);assert.equal(first.json.secret, secret);assert.equal(last().body, "{}", "o segredo vai com um corpo vazio: a API real recusa o POST sem corpo");assert.equal(last().headers["content-type"], "application/json");assert.equal(last().url, "/v1/admin/factor/secret");
  reset(() => [200, {session:{staff:{id:uuid, name:"H", email:"h@e.test", role:"owner"}, expiresAt:new Date().toISOString(), support:null, secondFactor:{state:"verified", reserveLeft:10}}, reserveCodes:codes}]);
  const done = await ask("/api/admin/factor", {method:"POST", headers:{Cookie:staffCookie}, body:{code:"123456"}});
  assert.equal(done.status, 200);assert.deepEqual(done.json.reserveCodes, codes);assert.equal(JSON.parse(last().body).code, "123456");assert.equal(last().headers.authorization, "Bearer " + token);
  assert.equal(done.headers["set-cookie"], undefined, "o fator não troca o cookie da equipe");
  reset(() => [403, {error:{code:"second_factor_required", message:"Falta o segundo fator.", detail:"não passa"}}]);
  const gated = await ask("/api/admin/companies", {headers:{Cookie:staffCookie}});
  assert.equal(gated.status, 403);assert.deepEqual(gated.json, {error:{code:"second_factor_required", message:"Falta o segundo fator."}});assert.equal(gated.headers["set-cookie"], undefined, "falta o fator, o login continua");
});
test("people, invitations, members, reports, engine and attention: the routes of the contract, with their queries", async () => {
  const cookie = {Cookie:staffCookie}, c = uuid, p = "7f1d0b2a-0000-4000-8000-000000000002", line = "8f1d0b2a-0000-4000-8000-000000000003";
  reset(() => [200, {items:[], nextCursor:null}]);
  for (const [path, upstreamPath] of [
    ["/api/admin/people?q=ana&companyId=" + c + "&role=seller&suspended=true&cursor=abc", "/v1/admin/people?q=ana&companyId=" + c + "&role=seller&suspended=true&cursor=abc"],
    ["/api/admin/reports?days=90&accountManagerId=" + c + "&cursor=x_1", "/v1/admin/reports?days=90&accountManagerId=" + c + "&cursor=x_1"],
    ["/api/admin/companies/" + c + "/report?days=7", "/v1/admin/companies/" + c + "/report?days=7"],
    ["/api/admin/companies/" + c + "/invitations", "/v1/admin/companies/" + c + "/invitations"],
    ["/api/admin/engine", "/v1/admin/engine"], ["/api/admin/attention?companyId=" + c, "/v1/admin/attention?companyId=" + c],
  ]) {const answer = await ask(path, {headers:cookie});assert.equal(answer.status, 200, path);assert.equal(last().url, upstreamPath);assert.equal(last().headers["x-admin-key"], adminKey);}
  for (const bad of ["/api/admin/people?role=admin", "/api/admin/people?suspended=false", "/api/admin/people?companyId=1", "/api/admin/reports?days=15", "/api/admin/companies/" + c + "/report?days=1", "/api/admin/companies/" + c + "/report?x=1", "/api/admin/attention?foo=1"])
    assert.equal((await ask(bad, {headers:cookie})).status, 400, bad);
  reset(() => [204]);
  const leave = await ask("/api/admin/companies/" + c + "/lines/" + line + "/members/" + p + "?confirm=true", {method:"DELETE", headers:cookie});
  assert.equal(leave.status, 204);assert.equal(last().url, "/v1/admin/companies/" + c + "/lines/" + line + "/members/" + p + "?confirm=true");
  assert.equal((await ask("/api/admin/companies/" + c + "/lines/" + line + "/members/" + p + "?confirm=false", {method:"DELETE", headers:cookie})).status, 400);
  reset(() => [200, {}]);
  await ask("/api/admin/companies/" + c + "/lines/" + line + "/members/" + p, {method:"PUT", headers:{...cookie, "Content-Type":"application/json"}});assert.equal(last().body, "{}", "entrar numa linha vai com um corpo vazio: a API real recusa sem corpo");
  await ask("/api/admin/companies/" + c + "/invitations/" + p + "/resend", {method:"POST", headers:cookie});assert.equal(last().url, "/v1/admin/companies/" + c + "/invitations/" + p + "/resend");assert.equal(last().body, "{}", "reenviar um convite vai com um corpo vazio: a API real recusa sem corpo");
  await ask("/api/admin/people/" + p + "/access", {method:"POST", headers:{...cookie, "Content-Type":"application/json"}});assert.equal(last().body, "{}", "reenviar o acesso vai com um corpo vazio, e nenhuma rota leva senha");
  reset(() => [202, {status:"queued"}]);
  const again = await ask("/api/admin/companies/" + c + "/lines/" + line + "/reading", {method:"POST", headers:cookie, body:{reason:"Linha reconectada"}});assert.equal(again.status, 202);assert.equal(JSON.parse(last().body).reason, "Linha reconectada");
  for (const [method, path] of [["POST", "/api/admin/people/" + p + "/suspension"], ["POST", "/api/admin/people/" + p + "/return"], ["PUT", "/api/admin/companies/" + c + "/people/" + p + "/role"], ["POST", "/api/admin/companies/" + c + "/people/" + p + "/removal"], ["POST", "/api/admin/companies"], ["POST", "/api/admin/team/" + p + "/factor-reset"], ["POST", "/api/admin/companies/" + c + "/lines/" + line + "/daily"]]) {
    reset(() => [200, {}]);const sent = await ask(path, {method, headers:cookie, body:{reason:"x"}});assert.equal(sent.status, 200, method + " " + path);}
  assert.equal((await ask("/api/admin/people/" + p + "/password", {method:"POST", headers:cookie, body:{}})).status, 404, "nenhuma rota muda senha");
});

test("the desk of accounts, the wallets, the results, the sales, the rhythm and the support's destination: the routes of the contract, with their queries", async () => {
  const cookie = {Cookie:staffCookie}, c = uuid, s = "9f1d0b2a-0000-4000-8000-000000000004";
  reset(() => [200, {items:[]}]);
  for (const path of [
    "/api/admin/desk?scope=minha&q=aurora&page=2&limit=50", "/api/admin/desk?scope=operacao", "/api/admin/desk?scope=equipe",
    "/api/admin/desk/conversations?scope=equipe&companyId=" + c + "&sellerId=" + s + "&filter=mais30&order=valor&page=1&limit=25", "/api/admin/desk/conversations?filter=risco&order=urgencia",
    "/api/admin/desk/wallets", "/api/admin/desk/results?days=90&q=sul&manager=" + c + "&filter=stale&sort=known&direction=asc&page=2&limit=20", "/api/admin/desk/results?manager=unassigned&filter=syncing&sort=name",
    "/api/admin/companies/" + c + "/sales?days=7&page=3", "/api/admin/companies/" + c + "/attendance?days=30",
  ]) {const answer = await ask(path, {headers:cookie});assert.equal(answer.status, 200, path);assert.equal(last().url, path.replace("/api/admin/", "/v1/admin/"), path);assert.equal(last().headers["x-admin-key"], adminKey);}
  assert.equal((await ask("/api/admin/desk/results?manager=none", {headers:cookie})).status, 200);
  assert.equal(last().url, "/v1/admin/desk/results?manager=unassigned");
  for (const bad of ["/api/admin/desk/results?manager=none&manager=all", "/api/admin/desk?scope=todas", "/api/admin/desk?scope=minha&scope=equipe", "/api/admin/desk?page=0", "/api/admin/desk?limit=1000", "/api/admin/desk?x=1", "/api/admin/desk/conversations?filter=quentes", "/api/admin/desk/conversations?order=valor2", "/api/admin/desk/conversations?sellerId=1",
    "/api/admin/desk/results?filter=risco", "/api/admin/desk/results?sort=custo", "/api/admin/desk/results?direction=up", "/api/admin/desk/results?manager=abc", "/api/admin/desk/results?days=15", "/api/admin/desk/wallets?x=1",
    "/api/admin/companies/" + c + "/sales?days=1", "/api/admin/companies/" + c + "/sales?limit=5", "/api/admin/companies/" + c + "/attendance?page=2", "/api/admin/companies/" + c + "/attendance?days=1"])
    assert.equal((await ask(bad, {headers:cookie})).status, 400, bad);
  assert.equal((await ask("/api/admin/desk")).status, 401, "a mesa também pede o cookie da equipe");
  for (const [method, path] of [["POST", "/api/admin/desk"], ["PUT", "/api/admin/desk/wallets"], ["DELETE", "/api/admin/companies/" + c + "/sales"]]) assert.equal((await ask(path, {method, headers:cookie, body:method === "DELETE" ? undefined : {}})).status, 404, method + " " + path);
  // The support asks for the place and, for a conversation, the conversation; the answer says where, and the page follows it.
  reset(() => [201, {token:supportToken, workspace:{id:c, name:"A"}, person:{id:c, name:"P", role:"manager"}, mode:"inspect", context:c + "/" + c, expiresAt:new Date(Date.now() + 3600000).toISOString(), destination:{place:"conversa", conversationId:s}}]);
  const start = await ask("/api/admin/support", {method:"POST", headers:cookie, body:{companyId:c, reason:"Cliente pediu ajuda", destination:"conversa", conversationId:s}});
  assert.equal(start.status, 201);assert.deepEqual(JSON.parse(last().body), {companyId:c, reason:"Cliente pediu ajuda", destination:"conversa", conversationId:s});
  assert.equal(start.json.destination.place, "conversa");assert.equal(JSON.stringify(start.json).includes(supportToken), false, "o bilhete continua só no cookie");
});
test("the values of the proposal, the users, the gains, the panels and the conversations of the desk: the routes of the contract, with their queries and nothing else", async () => {
  const cookie = {Cookie:staffCookie}, c = uuid, k = "7f1d0b2a-0000-4000-8000-000000000005";
  reset(() => [200, {items:[]}]);
  for (const path of [
    "/api/admin/proposal-terms", "/api/admin/users?days=7&q=ana&page=2&account=pending&connection=connected&zoe=active&companyId=" + c + "&role=seller&sort=created_asc&signup=today&activity=inactive&focus=zoe_review",
    "/api/admin/users?all=true", "/api/admin/users?from=2026-10-01&to=2026-10-31", "/api/admin/users/" + k + "?days=14&scope=platform&companyId=" + c + "&page=3", "/api/admin/gains?days=90", "/api/admin/gains?all=true",
    "/api/admin/overview?days=1", "/api/admin/runs?q=a&status=attention&days=14&companyId=" + c + "&page=2&limit=20", "/api/admin/runs/" + k, "/api/admin/usage?days=30&q=a&sort=focus&page=2&personId=" + k, "/api/admin/usage/companies?from=2026-10-01&to=2026-10-31&companyId=" + c,
    "/api/admin/presence", "/api/admin/companies/" + c + "/accesses?days=7&role=manager&page=2", "/api/admin/zoe?q=a&state=atencao&view=pedidos", "/api/admin/audit?reads=true&companyId=" + c,
    "/api/admin/companies/" + c + "/conversations?filter=intencao&lineId=" + k + "&sellerId=" + k + "&favorites=true&q=ana&order=valor_em_risco&page=2&limit=30", "/api/admin/desk/conversations/" + k, "/api/admin/desk/conversations/" + k + "/messages?before=abc.def&limit=60",
  ]) {const answer = await ask(path, {headers:cookie});assert.equal(answer.status, 200, path);assert.equal(last().url, path.replace("/api/admin/", "/v1/admin/"), path);assert.equal(last().headers["x-admin-key"], adminKey);}
  for (const bad of ["/api/admin/users?days=3", "/api/admin/users?account=ok", "/api/admin/users?sort=name", "/api/admin/users?page=0", "/api/admin/users?from=hoje", "/api/admin/users?all=false", "/api/admin/users?x=1", "/api/admin/users/" + k + "?days=1", "/api/admin/users/" + k + "?scope=empresa", "/api/admin/gains?days=7&x=1", "/api/admin/gains?sort=a",
    "/api/admin/runs?status=done", "/api/admin/runs?days=90", "/api/admin/runs/" + k + "?x=1", "/api/admin/usage?sort=name2", "/api/admin/presence?days=7", "/api/admin/zoe?state=quente", "/api/admin/zoe?view=todos", "/api/admin/audit?reads=false",
    "/api/admin/companies/" + c + "/conversations?filter=novos_hoje", "/api/admin/companies/" + c + "/conversations?order=recentes2", "/api/admin/companies/" + c + "/conversations?favorites=false", "/api/admin/companies/" + c + "/conversations?limit=1000", "/api/admin/desk/conversations/" + k + "?x=1", "/api/admin/desk/conversations/" + k + "/messages?before=" + "a".repeat(601), "/api/admin/desk/conversations/" + k + "/messages?page=2"])
    assert.equal((await ask(bad, {headers:cookie})).status, 400, bad);
  assert.equal((await ask("/api/admin/users")).status, 401, "os usuários também pedem o cookie da equipe");
  // The values of the proposal go in with the version read; the star of a conversation goes with no body at all.
  reset(() => [200, {version:2}]);
  const body = {adesaoCents:90050, mensalidadeCents:null, mesesMensalidade:12, metaAdesaoCents:null, metaMensalidadeCents:null, version:1};
  assert.equal((await ask("/api/admin/proposal-terms", {method:"PUT", headers:cookie, body})).status, 200);assert.deepEqual(JSON.parse(last().body), body);assert.equal(last().method, "PUT");
  reset(() => [204, undefined]);
  assert.equal((await ask("/api/admin/desk/conversations/" + k + "/favorite", {method:"PUT", headers:cookie})).status, 204);assert.equal(last().body, "{}");
  assert.equal((await ask("/api/admin/desk/conversations/" + k + "/favorite", {method:"DELETE", headers:cookie})).status, 204);
  assert.equal((await ask("/api/admin/users/" + k, {method:"PATCH", headers:cookie, body:{name:"Ana Maria"}})).status, 204);assert.deepEqual(JSON.parse(last().body), {name:"Ana Maria"});
  for (const [method, path] of [["POST", "/api/admin/users"], ["DELETE", "/api/admin/users/" + k], ["PUT", "/api/admin/gains"], ["POST", "/api/admin/proposal-terms"], ["POST", "/api/admin/desk/conversations/" + k + "/messages"], ["PATCH", "/api/admin/desk/conversations/" + k]])
    assert.equal((await ask(path, {method, headers:cookie, body:method === "DELETE" ? undefined : {}})).status, 404, method + " " + path);
});
test("the terms of a company opened by the team are a route of the customers, with the customers' rules", async () => {
  const context = uuid + "/" + uuid, cookie = {Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Context":context};
  reset(() => [204]);
  const sent = await ask("/api/v2/terms", {method:"POST", headers:{...cookie, "Idempotency-Key":"t1"}, body:{version:"2026-11-01"}});
  assert.equal(sent.status, 204);assert.equal(last().url, "/v1/terms");assert.deepEqual(JSON.parse(last().body), {version:"2026-11-01"});assert.equal(last().headers["idempotency-key"], "t1");
  assert.equal((await ask("/api/v2/terms", {method:"POST", headers:cookie, body:{version:"2026-11-01"}})).status, 400, "sem chave de operação não passa");
  // The text of the version is read from the API, for whoever has to accept it, with the same cookie and context and no query.
  reset(() => [200, {version:"2026-11-01", text:"Texto."}]);
  const read = await ask("/api/v2/terms", {method:"GET", headers:cookie});assert.equal(read.status, 200);assert.equal(last().url, "/v1/terms");assert.equal(last().method, "GET");assert.deepEqual(read.json, {version:"2026-11-01", text:"Texto."});
  assert.equal((await ask("/api/v2/terms?x=1", {method:"GET", headers:cookie})).status, 400, "sem consulta");
  reset(() => [204]);
  reset(() => [409, {error:{code:"signup_terms_changed", message:"Os termos mudaram."}}]);
  const changed = await ask("/api/v2/terms", {method:"POST", headers:{...cookie, "Idempotency-Key":"t2"}, body:{version:"2026-10-01"}});assert.equal(changed.status, 409);assert.equal(changed.json.error.code, "signup_terms_changed");
});

test("the signal of use of a tab is a route of the customers: three fields, the cookie and the context, and no operation key", async () => {
  const cookie = {Cookie:"sa2_session=" + "3".repeat(64), "X-V2-Context":uuid + "/" + uuid};
  reset(() => [200, {serverTime:new Date().toISOString()}]);
  const body = {clientId:"6f1d0b2a-0000-4000-8000-0000000000aa", active:true, roundId:null};
  const sent = await ask("/api/v2/usage/pulse", {method:"POST", headers:cookie, body});
  assert.equal(sent.status, 200);assert.equal(last().url, "/v1/usage/pulse");assert.deepEqual(JSON.parse(last().body), body);assert.equal(last().headers["idempotency-key"], undefined, "o sinal não leva chave de operação");assert.equal(last().headers.authorization, "Bearer " + "3".repeat(64));
  assert.equal((await ask("/api/v2/usage/pulse", {method:"GET", headers:cookie})).status, 404, "só se manda, não se lê");
  assert.equal((await ask("/api/v2/usage/pulse", {method:"POST", body})).status, 401, "sem a sessão não passa");
});
test("a wrong code of the second factor does not end the session", async () => {
  reset(() => [401, {error:{code:"invalid_factor", message:"Código inválido."}}]);
  const wrong = await ask("/api/admin/factor", {method:"POST", headers:{Cookie:staffCookie}, body:{code:"000000"}});
  assert.equal(wrong.status, 401);assert.equal(wrong.json.error.code, "invalid_factor");assert.equal(wrong.headers["set-cookie"], undefined, "o cookie da equipe fica");
  reset(() => [401, {}]);
  assert.equal((await ask("/api/admin/companies", {headers:{Cookie:staffCookie}})).headers["set-cookie"].length, 2, "qualquer outro 401 ainda encerra");
});
test('CRM and finance use only the internal cookie, explicit routes and validated filters',async()=>{
 for(const path of ['crm?q=teste&page=1','finance?from=2026-10&to=2026-12']){
  reset(()=>[200,{ok:true}]);const r=await ask('/api/admin/'+path,{headers:{Cookie:staffCookie}});assert.equal(r.status,200);assert.equal(last().headers.authorization,'Bearer '+token);assert.equal(last().url,'/v1/admin/'+path);
 }
 for(const path of ['crm?page=0','crm?stage=owner','finance?to=2026-13','finance?from=2026-12&from=2026-11']){
  reset();assert.equal((await ask('/api/admin/'+path,{headers:{Cookie:staffCookie}})).status,400);assert.equal(upstream.calls.length,0);
 }
 reset(()=>[200,{version:2}]);await ask('/api/admin/crm/'+uuid,{method:'PUT',headers:{Cookie:staffCookie},body:{version:1}});assert.equal(last().method,'PUT');
 reset();assert.equal((await ask('/api/admin/finance/settings',{method:'PUT',headers:{Cookie:staffCookie},body:{version:0},origin:'https://untrusted.example.test'})).status,403);assert.equal(upstream.calls.length,0);
});
