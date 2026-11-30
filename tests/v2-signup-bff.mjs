// The public routes of the sign-up in the BFF: who called, how long it waits, and measuring that never gets in the way.
import assert from "node:assert/strict";
import {createServer, request} from "node:http";
import {test} from "node:test";
import {createV2Bff} from "../server/v2-bff.mjs";

const listen = server => new Promise(ok => server.listen(0,"127.0.0.1",() => ok(server.address().port)));
async function stage(handle, run) {
  const seen = [];
  const api = createServer(async (req,res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    seen.push({method:req.method,url:req.url,headers:req.headers,body:Buffer.concat(parts).toString()});
    res.setHeader("Content-Type","application/json");
    await handle(req,res);
  });
  const apiPort = await listen(api), web = "http://127.0.0.1:4349";
  const bff = createServer(createV2Bff({apiOrigin:"http://127.0.0.1:" + apiPort,webOrigin:web,serviceKey:"a".repeat(32)}));
  const port = await listen(bff);
  const send = (path, {body = {}, origin = web, cookie, forwarded, extra, method = "POST"} = {}) => new Promise((ok,fail) => {
    const req = request({hostname:"127.0.0.1",port,path:"/api/v2/" + path,method,headers:{Host:"127.0.0.1:4349",Origin:origin,"Content-Type":"application/json",...(cookie ? {Cookie:cookie} : {}),...(forwarded ? {"X-Forwarded-For":forwarded} : {}),...extra}},res => {
      let text = "";
      res.on("data",part => {text += part;});
      res.on("end",() => ok({status:res.statusCode,cookie:res.headers["set-cookie"],data:text ? JSON.parse(text) : null}));
    });
    req.on("error",fail);
    req.end(["GET","DELETE"].includes(method) ? undefined : typeof body === "string" ? body : JSON.stringify(body));
  });
  try {await run(send,seen);}
  finally {bff.closeAllConnections();api.closeAllConnections();await Promise.all([new Promise(ok => bff.close(ok)),new Promise(ok => api.close(ok))]);}
}
const answer = (status, data) => (req,res) => {res.statusCode = status;res.end(data === undefined ? undefined : JSON.stringify(data));};

test("measuring works with and without a session, and needs no key", () => stage(answer(202,{accepted:1,ignored:0}),async (send,seen) => {
  assert.deepEqual(await send("signup/events",{forwarded:"203.0.113.9, 198.51.100.7"}),{status:202,cookie:undefined,data:{accepted:1,ignored:0}});
  assert.equal(seen[0].headers.authorization,undefined);assert.equal(seen[0].headers["idempotency-key"],undefined);assert.equal(seen[0].headers["x-service-key"],"a".repeat(32));
  assert.equal(seen[0].headers["x-client-address"],"198.51.100.7","Só o último salto, escrito pelo proxy");
  await send("signup/events",{cookie:"sa2_session=abc.def"});assert.equal(seen[1].headers.authorization,"Bearer abc.def");
}));
test("the address never comes from what the browser sends", () => stage(answer(202,{}),async (send,seen) => {
  for (const path of ["signup/start","signup/verify","signup/events"]) {
    await send(path,{extra:{"X-Client-Address":"10.0.0.1"}});
    assert.equal(seen.at(-1).headers["x-client-address"],undefined,path);
    await send(path,{forwarded:"1.2.3.4, 2001:db8::7",extra:{"X-Client-Address":"10.0.0.1"}});assert.equal(seen.at(-1).headers["x-client-address"],"2001:db8::7",path);
    await send(path,{forwarded:"1.2.3.4, lixo"});assert.equal(seen.at(-1).headers["x-client-address"],undefined,path);
  }
}));
test("measuring turned off, failing or out of reach answers an empty 202", async () => {
  for (const status of [404,500,503]) await stage(answer(status,{error:{code:"x"}}),async send => assert.deepEqual((await send("signup/events")),{status:202,cookie:undefined,data:{accepted:0,ignored:0}}));
  await stage((req,res) => res.destroy(),async send => assert.equal((await send("signup/events")).status,202));
  await stage((req,res) => {res.statusCode = 200;res.end("<html>");},async send => assert.equal((await send("signup/events")).status,202));
});
test("measuring keeps the refusals of the contract and never clears the session", async () => {
  await stage(answer(429,{error:{code:"signup_events_limit",message:"x",retryAfterSeconds:120}}),async send => {
    const reply = await send("signup/events",{cookie:"sa2_session=abc"});assert.equal(reply.status,429);assert.equal(reply.data.error.retryAfterSeconds,120);assert.equal(reply.cookie,undefined);});
  await stage(answer(400,{error:{code:"invalid_request"}}),async send => assert.equal((await send("signup/events")).status,400));
  await stage(answer(401,{error:{code:"session_expired"}}),async send => assert.equal((await send("signup/events",{cookie:"sa2_session=abc"})).cookie,undefined));
  await stage(answer(202,{}),async (send,seen) => {
    assert.equal((await send("signup/events",{origin:"https://outro.example"})).status,403);assert.equal((await send("signup/events",{body:"{"})).status,400);
    assert.equal((await send("signup/events",{body:{a:"x".repeat(9000)}})).status,413);assert.equal(seen.length,0,"Nada disso chega à API");});
});
test("a limit of the sign-up says when to try again, and other routes do not gain the field", async () => {
  await stage(answer(429,{error:{code:"signup_rate_limit",message:"x",retryAfterSeconds:230}}),async send => assert.equal((await send("signup/start")).data.error.retryAfterSeconds,230));
  await stage(answer(429,{error:{code:"x",message:"x",retryAfterSeconds:230}}),async send => assert.equal((await send("auth/recovery")).data.error.retryAfterSeconds,undefined));
});
const proof = "pr0va-".repeat(8), session = {workspace:{id:"11111111-1111-4111-8111-111111111111"}}, person = {email:"ana@example.test",password:"demonstracao1",name:"Ana",companyName:"Aurora",termsVersion:"1"};
test("anyone can ask if the sign-up is open", () => stage(answer(200,{open:false,termsVersion:"1"}),async (send,seen) => {
  assert.deepEqual((await send("signup/status",{method:"GET",cookie:"sa2_session=abc.def"})).data,{open:false,termsVersion:"1"});
  assert.equal(seen[0].headers.authorization,undefined);assert.equal((await send("signup/status")).status,404,"Só leitura");
}));
test("the proof of the e-mail stays in a cookie no script reads", () => stage(answer(200,{proof,expiresAt:"2026-11-23T22:00:00.000Z"}),async send => {
  const reply = await send("signup/verify",{body:{email:person.email,code:"123456"}});
  assert.deepEqual(reply.data,{expiresAt:"2026-11-23T22:00:00.000Z"});
  assert.deepEqual(reply.cookie,["sa2_signup=" + proof + "; Max-Age=1800; HttpOnly; SameSite=Strict; Path=/api/v2/signup"]);
}));
test("behind https the cookie of the proof is secure", async () => {
  const api = createServer((req,res) => {res.setHeader("Content-Type","application/json");res.end(JSON.stringify({proof,expiresAt:"x"}));}), apiPort = await listen(api);
  const bff = createServer(createV2Bff({apiOrigin:"http://127.0.0.1:" + apiPort,webOrigin:"https://v2.example",serviceKey:"a".repeat(32)})), port = await listen(bff);
  const cookie = await new Promise((ok,fail) => {const req = request({hostname:"127.0.0.1",port,path:"/api/v2/signup/verify",method:"POST",headers:{Host:"v2.example",Origin:"https://v2.example","Content-Type":"application/json"}},res => {res.resume();ok(res.headers["set-cookie"]);});req.on("error",fail);req.end("{}");});
  assert.deepEqual(cookie,["sa2_signup=" + proof + "; Max-Age=1800; HttpOnly; SameSite=Strict; Path=/api/v2/signup; Secure"]);
  bff.closeAllConnections();api.closeAllConnections();bff.close();api.close();
});
test("a proof the API did not give is not a proof", async () => {
  for (const data of [{},{proof:""},{proof:"a b"},{proof:"a;b"},{proof:["x"]}]) await stage(answer(200,data),async send => {const reply = await send("signup/verify");assert.equal(reply.status,502);assert.equal(reply.cookie,undefined);});
  await stage(answer(400,{error:{code:"signup_invalid_code",message:"x"}}),async send => {const reply = await send("signup/verify");assert.equal(reply.status,400);assert.equal(reply.data.error.code,"signup_invalid_code");assert.equal(reply.cookie,undefined);});
});
test("creating the account takes the proof from the cookie and from nowhere else", () => stage(answer(201,{token:"t0ken",session}),async (send,seen) => {
  for (const cookie of [undefined,"sa2_session=abc","sa2_signup=","sa2_signup=a b"]) {
    const reply = await send("signup/complete",{body:{...person,proof:"do-navegador"},cookie});
    assert.equal(reply.status,400);assert.equal(reply.data.error.code,"signup_invalid_proof");
  }
  assert.equal(seen.length,0,"Sem prova, nada chega à API");
  const reply = await send("signup/complete",{body:{...person,proof:"do-navegador"},cookie:"sa2_session=abc; sa2_signup=" + proof});
  assert.deepEqual(JSON.parse(seen[0].body),{...person,proof});assert.equal(seen[0].headers.authorization,undefined);
  assert.equal(reply.status,200);assert.deepEqual(reply.data,session,"O token da sessão não vai para a tela");
  assert.deepEqual(reply.cookie,["sa2_signup=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/v2/signup","sa2_session=t0ken; HttpOnly; SameSite=Strict; Path=/api/v2"]);
  for (const word of [proof,"t0ken"]) assert.ok(!JSON.stringify(reply.data).includes(word));
}));
test("the proof is dropped when it is spent and kept when the request can be repeated", async () => {
  const gone = ["sa2_signup=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/v2/signup"], cookie = "sa2_signup=" + proof;
  for (const [status,code,drops] of [[400,"signup_invalid_proof",true],[409,"signup_account_exists",true],[400,"signup_password_rejected",false],[409,"signup_terms_changed",false],[409,"signup_closed",false],[429,"signup_rate_limit",false],[503,"auth_busy",false],[503,"auth_unavailable",false],[400,"invalid_request",false]])
    await stage(answer(status,{error:{code,message:"x"}}),async send => {const reply = await send("signup/complete",{body:person,cookie});
      assert.equal(reply.status,status);assert.equal(reply.data.error.code,code);assert.deepEqual(reply.cookie,drops ? gone : undefined,code);});
  // The API answered and the answer is not an account. Nothing is known, so nothing is dropped.
  await stage(answer(201,{token:"a b",session}),async send => assert.equal((await send("signup/complete",{body:person,cookie})).cookie,undefined));
  await stage((req,res) => res.destroy(),async send => {const reply = await send("signup/complete",{body:person,cookie});assert.equal(reply.status,503);assert.equal(reply.cookie,undefined);});
});
test("creating the account waits for a slow API", {timeout:30000}, () => stage((req,res) => new Promise(ok => setTimeout(() => {res.statusCode = 201;
  res.end(JSON.stringify({token:"t0ken",session:{workspace:{id:"11111111-1111-4111-8111-111111111111"}}}));ok();},14000)),async send => {
  const reply = await send("signup/complete",{body:person,cookie:"sa2_signup=" + proof});assert.equal(reply.status,200);assert.match(reply.cookie[1],/sa2_session=t0ken/);
}));

const id = "11111111-1111-4111-8111-111111111111", inside = {cookie:"sa2_session=abc",extra:{"X-V2-Context":id + "/" + id,"Idempotency-Key":"k1"}};
test("the setup has only the routes the API has", () => stage(answer(200,{ok:true}),async (send,seen) => {
  for (const [method,path] of [["GET","onboarding"],["PATCH","onboarding"],["PUT","onboarding/experience"],["GET","onboarding/internal-numbers"],["PUT","onboarding/internal-numbers"],["POST","onboarding/tours/resultado"],["POST","onboarding/tours/a-1"],["GET","account"],["GET","access"],["GET","lines"],["GET","lines/open"],["PATCH","lines/" + id],["POST","lines/" + id + "/code"],["POST","lines/" + id + "/disconnect"],["POST","lines/" + id + "/recover"],["POST","lines/" + id + "/number"],
    ["DELETE","lines/" + id],["DELETE","lines/" + id + "?confirm=true"],["PUT","lines/" + id + "/members/me"],["PUT","lines/" + id + "/members/" + id],["DELETE","lines/" + id + "/members/me?confirm=true"],["DELETE","team/invitations/" + id],["POST","team/" + id + "/removal"]]) {
    assert.equal((await send(path,{...inside,method})).status,200,method + " " + path);assert.equal(seen.at(-1).url,"/v1/" + path);
  }
  for (const [method,path] of [["POST","onboarding/reading"],["POST","onboarding/tours/A"],["POST","onboarding/tours/-a"],["POST","onboarding/tours/" + "x".repeat(41)],["POST","onboarding/internal-numbers"],["DELETE","onboarding"],["POST","onboarding/whatsapp"],["GET","onboarding/whatsapp"],["GET","team/access"],["POST","lines"],["POST","lines/" + id + "/archive"],["PUT","lines/" + id + "/members"],["DELETE","lines/open"],["POST","team/me/removal"]])
    assert.equal((await send(path,{...inside,method})).status,404,method + " " + path);
  assert.equal((await send("onboarding",{method:"GET"})).status,401,"Com sessão");
}));
test("a confirmation is only for leaving a line, and the numbers of a refusal are only the ones it has", async () => {
  await stage(answer(204),async (send,seen) => {
    for (const [method,path] of [["DELETE","lines/" + id + "?confirm=false"],["DELETE","lines/" + id + "?confirm=true&x=1"],["GET","lines?confirm=true"],["DELETE","team/invitations/" + id + "?confirm=true"],["PUT","lines/" + id + "/members/me?confirm=true"]]) assert.equal((await send(path,{...inside,method})).status,400,method + " " + path);
    assert.equal(seen.length,0);
  });
  await stage(answer(409,{error:{code:"seat_unavailable",message:"x",accessLimit:3,inUse:4,reserved:1,people:9,detail:"y"}}),async send => assert.deepEqual((await send("lines/" + id + "/members/me",{...inside,method:"PUT"})).data.error,{code:"seat_unavailable",message:"x",accessLimit:3,inUse:4,reserved:1}));
  await stage(answer(409,{error:{code:"line_shared",message:"x",people:2,accessLimit:3}}),async send => assert.deepEqual((await send("lines/" + id + "/disconnect",{...inside})).data.error,{code:"line_shared",message:"x",people:2}));
  await stage(answer(409,{error:{code:"last_member",message:"x",people:"2"}}),async send => assert.deepEqual((await send("lines/" + id + "/members/me",{...inside,method:"DELETE"})).data.error,{code:"last_member",message:"x"}));
});
test("the order of the result is the only one, on one page", () => stage(answer(200,{items:[],nextCursor:null}),async (send,seen) => {
  assert.equal((await send("radar?order=result&limit=3",{...inside,method:"GET"})).status,200);assert.equal(seen.at(-1).url,"/v1/radar?order=result&limit=3");
  for (const path of ["radar?order=value","radar?order=","radar?order=result&cursor=" + id,"radar?order=result&order=result","conversations?order=result"]) assert.equal((await send(path,{...inside,method:"GET"})).status,400,path);
  assert.equal(seen.length,1);
}));
