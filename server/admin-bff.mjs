// The team's own door to the API. It is only built when the admin key exists, and the key never leaves this file:
// the browser sends a cookie of the team (HttpOnly, its own path) and this server adds X-Service-Key, X-Admin-Key and the address.
import {isIP} from "node:net";
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const routes = [
  ["GET","client-invoices"], ["GET","client-invoices/"+uuid], ["POST","client-invoices/"+uuid+"/receipts"], ["POST","client-invoices/"+uuid+"/receipts/"+uuid+"/void"],
  ["POST","crm/tasks"], ["PUT","crm/tasks/"+uuid], ["GET","crm/goals"], ["PUT","crm/goals"], ["GET","crm/agenda"], ["POST","crm/"+uuid+"/tasks"], ["PUT","crm/"+uuid+"/tasks/"+uuid], ["POST","crm/"+uuid+"/proposals"], ["PUT","crm/"+uuid+"/proposals/"+uuid],
  ["GET","crm"], ["POST","crm"], ["GET","crm/" + uuid], ["PUT","crm/" + uuid], ["POST","crm/" + uuid + "/activities"],
  ["GET","finance/targets"], ["POST","finance/targets"], ["PUT","finance/targets/"+uuid], ["POST","finance/targets/"+uuid+"/charge"],
  ["POST","finance/sync"], ["POST","finance/ptax"], ["POST","finance/import"], ["GET","finance"], ["POST","finance/services"], ["PUT","finance/services/" + uuid], ["PUT","finance/services/" + uuid + "/cost"], ["POST","finance/entries"], ["PUT","finance/entries/" + uuid], ["PUT","finance/settings"],
  ["POST","auth/session"], ["POST","auth/activation"], ["GET","session"], ["DELETE","session"],
  ["GET","team"], ["POST","team"], ["GET","team/managers"], ["PATCH","team/" + uuid], ["POST","team/" + uuid + "/code"],
  ["POST","factor/secret"], ["POST","factor"], ["POST","team/" + uuid + "/factor-reset"],
  ["GET","companies"], ["POST","companies"], ["GET","companies/" + uuid], ["PATCH","companies/" + uuid], ["GET","companies/" + uuid + "/report"], ["GET","reports"],
  ["GET","people/" + uuid + "/contact"], ["PATCH","people/" + uuid + "/contact"],
  ["GET","people"], ["POST","people/" + uuid + "/suspension"], ["POST","people/" + uuid + "/return"], ["POST","people/" + uuid + "/access"], ["DELETE","people/" + uuid + "/sessions"],
  ["GET","companies/" + uuid + "/invitations"], ["POST","companies/" + uuid + "/invitations"], ["POST","companies/" + uuid + "/invitations/" + uuid + "/resend"], ["DELETE","companies/" + uuid + "/invitations/" + uuid],
  ["PUT","companies/" + uuid + "/people/" + uuid + "/role"], ["POST","companies/" + uuid + "/people/" + uuid + "/removal"],
  ["PUT","companies/" + uuid + "/lines/" + uuid + "/members/" + uuid], ["DELETE","companies/" + uuid + "/lines/" + uuid + "/members/" + uuid],
  ["POST","companies/" + uuid + "/lines/" + uuid + "/reading"], ["POST","companies/" + uuid + "/lines/" + uuid + "/daily"], ["GET","engine"], ["GET","motor"], ["GET","motor/calls"], ["GET","attention"],
  ["POST","companies/" + uuid + "/payments"], ["POST","companies/" + uuid + "/payments/[1-9][0-9]{0,15}/undo"],
  ["POST","companies/" + uuid + "/requests/" + uuid + "/decline"], ["POST","companies/" + uuid + "/status"],
  ["GET","trials"], ["POST","trials"], ["POST","support"], ["DELETE","support"], ["GET","audit"],
  ["GET","desk"], ["GET","desk/conversations"], ["GET","desk/wallets"], ["GET","desk/results"], ["GET","desk/pendencias"], ["POST","desk/pendencias"], ["GET","companies/" + uuid + "/sales"], ["GET","companies/" + uuid + "/attendance"],
  ["GET","proposal-terms"], ["PUT","proposal-terms"],
  ["GET","companies/" + uuid + "/conversations"], ["GET","desk/conversations/" + uuid], ["GET","desk/conversations/" + uuid + "/messages"], ["PUT","desk/conversations/" + uuid + "/favorite"], ["DELETE","desk/conversations/" + uuid + "/favorite"],
  ["GET","overview"], ["GET","runs"], ["GET","runs/" + uuid], ["GET","users"], ["GET","users/" + uuid], ["PATCH","users/" + uuid], ["GET","gains"],
  ["GET","usage"], ["GET","usage/companies"], ["GET","usage/support"], ["GET","presence"], ["GET","companies/" + uuid + "/accesses"], ["GET","zoe"],
].map(([method, pattern]) => ({method, matches:new RegExp("^" + pattern + "$")}));
// What each GET may ask for, by route: the name of the filter and what it can be. Nothing else goes to the API.
const days = list => value => list.includes(value), date = value => /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value));
const page = value => /^[1-9][0-9]{0,4}$/.test(value), limit = value => /^[1-9][0-9]{0,2}$/.test(value), id = value => uuidValue.test(value), only = (...list) => value => list.includes(value);
const text = max => value => value.length <= max && !value.includes("\0");
const period = {days:days(["1","7","14","30","90"]), from:date, to:date, all:only("true")};
const deskPeriod = {...period, days:days(["7","30","90"])};
const queryRules = [
  [/^client-invoices$/, {companyId:id,q:text(120),year:value=>/^20\d\d$/.test(value),month:value=>/^20\d\d-(0[1-9]|1[012])$/.test(value),state:only("tracking","ready","open","partial","paid","void"),page}],
  [/^crm\/goals$/, {month:v=>/^20\d\d-(0[1-9]|1[012])$/.test(v)}],
  [/^crm$/, {archived:only("true"),priority:only("high","normal"),focus:only("overdue","today","missing"),unassigned:only("true"),q:text(120),stage:only("new","contact","proposal","account_created","analysis_done","follow_up","won","lost"),responsibleId:id,page}],
  [/^crm\/agenda$/, {q:text(120),status:only("open","done","canceled"),responsibleId:id,unassigned:only("true"),from:date,to:date,page}],
  [/^finance\/targets$/, {q:text(120),companyId:id,state:only("tracking","eligible","expected","paid","void"),page}],
  [/^finance$/, {from:value => /^20\d\d-(0[1-9]|1[012])$/.test(value),to:value => /^20\d\d-(0[1-9]|1[012])$/.test(value)}],
  [new RegExp("^companies/" + uuid + "/(?:report|attendance)$"), {days:days(["7","30","90"])}],
  [new RegExp("^companies/" + uuid + "/sales$"), {...deskPeriod, page}],
  [new RegExp("^companies/" + uuid + "/lines/" + uuid + "/members/" + uuid + "$"), {confirm:only("true")}],
  [new RegExp("^companies/" + uuid + "/conversations$"), {filter:only("em_risco","esperando","esperando_30","todas","intencao","hoje","vendas","vendas_hoje","resolvidos","perdidos","atividade_24h","atividade_48h","quentes_esperando","quentes","mornos","frios","sem_temperatura"), lineId:id, sellerId:id, favorites:only("true"),
    q:text(80), order:only("recentes","urgencia","valor_em_risco","valor_venda"), page, limit}],
  [new RegExp("^desk/conversations/" + uuid + "/messages$"), {before:text(600), limit}],
  [new RegExp("^companies/" + uuid + "/accesses$"), {...period, role:only("manager","seller"), page}],
  [new RegExp("^users/" + uuid + "$"), {days:days(["7","14","30","90"]), scope:only("platform"), companyId:id, page}],
  [/^companies$/, {q:text(80), situation:only("setup","trial","invoiced","expired","paused","suspended","exempt"), requests:only("open"), accountManagerId:id, cursor:value => /^[A-Za-z0-9_=.-]{1,300}$/.test(value)}],
  [/^audit$/, {companyId:id, cursor:value => /^[A-Za-z0-9_=.-]{1,300}$/.test(value), reads:only("true")}],
  [/^people$/, {q:text(80), companyId:id, role:only("manager","seller"), suspended:only("true"), cursor:value => /^[A-Za-z0-9_=.-]{1,300}$/.test(value)}],
  [/^reports$/, {days:days(["7","30","90"]), accountManagerId:id, cursor:value => /^[A-Za-z0-9_=.-]{1,300}$/.test(value)}],
  [/^attention$/, {companyId:id, cursor:value => /^[A-Za-z0-9_=.-]{1,300}$/.test(value)}],
  [/^desk$/, {scope:only("equipe","minha","operacao"), q:text(80), page, limit}],
  [/^desk\/conversations$/, {scope:only("equipe","minha","operacao"), companyId:id, sellerId:id, filter:only("todos","mais30","risco","valor"), order:only("urgencia","valor"), page, limit}],
  [/^desk\/results$/, {...deskPeriod, q:text(80), manager:value => value === "unassigned" || value === "all" || id(value), filter:only("all","risk","won","stale","syncing"), sort:only("name","known","risk","won","usage"), direction:only("asc","desc"), page, limit}],
  [/^desk\/pendencias$/, {scope:only("equipe","minha","operacao"), q:text(80), estado:only("abertas","adiadas","todas"), severidade:only("alta","media")}],
  [/^motor$/, {span:only("15m","1h","24h")}],
  [/^motor\/calls$/, {stage:only("classify","draft","transcribe","image","document","chat","link"), provider:value => /^[a-z][a-z0-9_-]{0,39}$/.test(value), state:only("reserved","settled","refused","indeterminate"),
    lane:only("principal","reserve","shadow"), companyId:id, failed:only("true"), beforeAt:value => value.length <= 40 && !Number.isNaN(Date.parse(value)), beforeId:id}],
  [/^overview$/, period], [/^gains$/, period],
  [/^runs$/, {q:text(120), status:only("active","completed","attention"), days:days(["7","14","30"]), companyId:id, page, limit}],
  [/^users$/, {...period, q:text(120), page, account:only("confirmed","pending","blocked"), connection:only("connected","other"), zoe:only("active","inactive"), companyId:id, role:only("manager","seller"),
    sort:only("last_access_desc","last_access_asc","created_desc","created_asc"), signup:only("today","period"), activity:only("period","inactive","never","unmeasured"), focus:only("zoe_review")}],
  [/^usage\/support$/, {...period}],
  [/^usage$/, {...period, q:text(120), sort:only("focus","completed","name"), page, personId:id}],
  [/^usage\/companies$/, {...period, q:text(120), companyId:id, page}],
  [/^zoe$/, {q:text(120), state:only("acompanhando","parcial","tentando","atrasada","sem_leitura","pausado","desligado","primeira_leitura","bloqueado","atencao"), view:only("pedidos")}],
];
const uuidValue = new RegExp("^" + uuid + "$");
const secret = /^[A-Za-z0-9._~-]{1,2048}$/;
const staffName = "sa2_staff", supportName = "sa2_support";
const fail = (status, message) => Object.assign(new Error(message), {status});
const cookieOf = (req, name) => req.headers.cookie?.split(/;\s*/).find(x => x.startsWith(name + "="))?.slice(name.length + 1);
// The one route that takes no body: a new code for a person of the team.
const bodiless = new RegExp("^(?:team/" + uuid + "/code|people/" + uuid + "/access|companies/" + uuid + "/invitations/" + uuid + "/resend|companies/" + uuid + "/lines/" + uuid + "/members/" + uuid + "|factor/secret|desk/conversations/" + uuid + "/favorite)$");

function queryFor(path, raw) {
  if (!raw) return "";
  const rules = queryRules.find(([matches]) => matches.test(path))?.[1];
  if (raw.length > 600 || !rules) throw fail(400, "Consulta indisponível.");
  const params = new URLSearchParams(raw);
  // Already-open tabs can still send the old value. Never collapse duplicate filters.
  if (path === "desk/results" && params.getAll("manager").length === 1 && params.get("manager") === "none") {
    params.set("manager", "unassigned");
  }
  for (const [name, value] of params)
    if (!Object.hasOwn(rules, name) || params.getAll(name).length !== 1 || !rules[name](value)) throw fail(400, "Filtro ou paginação inválida.");
  return "?" + params.toString();
}
async function bodyOf(req, limit = 8192) {
  if (req.method === "GET" || req.method === "DELETE") return;
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw fail(415, "Envie os dados em JSON.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw fail(413, "O formulário excede o tamanho permitido.");
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString();
  try { JSON.parse(body); return body; } catch { throw fail(400, "Confira os dados do formulário."); }
}
// The last hop is the one the proxy wrote; before it, anything can be made up. Without a proxy, the connection itself.
function addressOf(req) {
  const hop = String(req.headers["x-forwarded-for"] || "").split(",").at(-1).trim();
  if (isIP(hop)) return hop;
  const direct = (req.socket.remoteAddress || "").replace(/^::ffff:/, "");
  return isIP(direct) ? direct : undefined;
}

/** Returns the handler of /api/admin/, or null when the key is not set: then the team's door does not exist. */
export function createAdminBff({apiOrigin, webOrigin, serviceKey, adminKey, network = "loopback"}) {
  if (!adminKey) return null;
  const api = new URL(apiOrigin), browserOrigin = new URL(webOrigin);
  const allowed = network === "private" ? ["http://sa-v2-api:4331","http://api:4331"].includes(apiOrigin) :
    network === "loopback" && api.protocol === "http:" && api.hostname === "127.0.0.1" && api.origin === apiOrigin;
  if (!allowed || !serviceKey || serviceKey.length < 32 || adminKey.length < 32 || adminKey === serviceKey)
    throw new Error("Configure a origem privada, a chave de serviço e a chave da Central ADM, diferentes entre si.");
  const secure = browserOrigin.protocol === "https:" ? "; Secure" : "";
  const staffScope = "; HttpOnly; SameSite=Strict; Path=/api/admin" + secure;
  const supportScope = "; HttpOnly; SameSite=Strict; Path=/api/v2" + secure;
  const clearStaff = staffName + "=; Max-Age=0" + staffScope, clearSupport = supportName + "=; Max-Age=0" + supportScope;
  return async function handle(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, value) => {res.statusCode = status;res.end(value === undefined ? undefined : JSON.stringify(value));};
    try {
      if (req.headers.host !== browserOrigin.host) throw fail(403, "Origem não permitida.");
      const [path, ...query] = req.url.slice("/api/admin/".length).split("?");
      if (!routes.some(route => route.method === req.method && route.matches.test(path))) throw fail(404, "Operação indisponível.");
      if ((req.method !== "GET" && req.headers.origin !== webOrigin) || req.headers["sec-fetch-site"] === "cross-site") throw fail(403, "Origem não permitida.");
      const search = queryFor(path, query.join("?"));
      const entering = req.method === "POST" && (path === "auth/session" || path === "auth/activation");
      const headers = {"X-Service-Key":serviceKey, "X-Admin-Key":adminKey, Accept:"application/json"};
      const address = addressOf(req);
      if (address) headers["X-Client-Address"] = address;
      if (!entering) {
        const token = cookieOf(req, staffName);
        if (!token || !secret.test(token)) throw fail(401, "Entre para continuar.");
        headers.Authorization = "Bearer " + token;
      }
      // The page sends nothing on these routes, and the real API (the integrated environment) answers 400 to a POST or a PUT without a JSON body even where the contract lists none: the door gives it an empty object.
      const body = bodiless.test(path) ? (req.method === "POST" || req.method === "PUT" ? "{}" : undefined) : await bodyOf(req,path==="finance/import"?512*1024:8192);
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(api.origin + "/v1/admin/" + path + search, {method:req.method, headers, body, redirect:"error", signal:AbortSignal.timeout(9000)});
      const ends = req.method === "DELETE" && (path === "session" || path === "support") && response.ok;
      // A wrong code of the second factor is a refusal of the code, not the end of the session.
      const factoring = req.method === "POST" && path === "factor";
      if (response.status === 401 && !entering && !factoring) res.setHeader("Set-Cookie", [clearStaff, clearSupport]);
      if (ends) {
        res.setHeader("Set-Cookie", path === "session" ? [clearStaff, clearSupport] : [clearSupport]);
        return send(204);
      }
      if (response.status === 204) return send(204);
      const data = await response.json();
      if (!response.ok) return send(response.status, {error:{
        code:data.error?.code || "request_failed",
        message:data.error?.message || "A operação não foi concluída.",
        ...(Number.isSafeInteger(data.error?.retryAfterSeconds) ? {retryAfterSeconds:data.error.retryAfterSeconds} : {}),
      }});
      if (req.method === "POST" && path === "auth/session") {
        if (!secret.test(data.token || "") || !data.session?.staff?.id) throw fail(502, "A API retornou uma sessão inválida.");
        res.setHeader("Set-Cookie", staffName + "=" + data.token + "; Max-Age=43200" + staffScope);
        return send(200, data.session);
      }
      if (req.method === "POST" && path === "support") {
        if (!secret.test(data.token || "") || !data.workspace?.id || typeof data.context !== "string") throw fail(502, "A API retornou uma sessão de suporte inválida.");
        // Until the ticket expires, and only on the paths of the customer's routes.
        const seconds = Math.max(60, Math.min(7200, Math.round((Date.parse(data.expiresAt) - Date.now()) / 1000) || 7200));
        res.setHeader("Set-Cookie", supportName + "=" + data.token + "; Max-Age=" + seconds + supportScope);
        const {token, ...visible} = data;
        return send(201, visible);
      }
      send(response.status, data);
    } catch (error) {
      if (error.name === "TimeoutError") return send(504, {error:{code:"upstream_timeout", message:"O tempo de espera terminou. Tente novamente."}});
      send(error.status || 503, {error:{message:error.status ? error.message : "O serviço está indisponível. Tente novamente."}});
    }
  };
}

/** The paths of the team's pages: they answer only when the door exists. */
export const staffPage = /^\/(?:dashboard|equipe)(?:\/[^/]{0,60}){0,3}\/?$/;
