import {isIP} from "node:net";
// Browser routes deliberately mirror only the operations consumed by the official Web UI.
import {createStaffBff} from "./staff-bff.mjs";
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const attendance = "conversations/" + uuid + "/attendance";
const attendanceStart = new RegExp("^" + attendance + "$");
const attendanceSend = new RegExp("^" + attendance + "/messages$");
const conversationMedia = new RegExp('^conversations/' + uuid + '/media/[A-Za-z0-9_-]{1,340}$');
const routes = [
  ["POST", "auth/session"], ["DELETE", "auth/session"], ["GET", "session"],
  ["POST", "auth/recovery"], ["POST", "auth/recovery/confirm"],
  ["GET", "signup/status"], ["POST", "signup/start"], ["POST", "signup/verify"], ["POST", "signup/complete"], ["POST", "signup/events"],
  ["GET", "account"], ["GET", "terms"], ["POST", "terms"], ["PUT", "account/payment-request"], ["GET", "support-history"], ["GET", "access"], ["DELETE", "team/invitations/" + uuid], ["POST", "team/" + uuid + "/removal"],
  ["GET", "lines"], ["GET", "lines/open"], ["PATCH", "lines/" + uuid], ["DELETE", "lines/" + uuid],
  ["POST", "lines/" + uuid + "/(?:code|disconnect|recover|number)"], ["PUT", "lines/" + uuid + "/members/(?:me|" + uuid + ")"], ["DELETE", "lines/" + uuid + "/members/(?:me|" + uuid + ")"],
  ["GET", "onboarding"], ["PATCH", "onboarding"], ["PUT", "onboarding/experience"],
  ["GET", "reading-settings"], ["PUT", "reading-settings"], ["POST", "usage/pulse"],
  ["GET", "onboarding/internal-numbers"], ["PUT", "onboarding/internal-numbers"], ["POST", "onboarding/tours/[a-z0-9][a-z0-9-]{0,39}"],
  ["PUT", "session/workspace"], ["GET", "connections"], ["POST", "connections"], ["GET", "connections/" + uuid + "/status"],
  ["POST", "connections/" + uuid + "/provision"],
  ["GET", "connections/" + uuid + "/diagnostic-schedule"], ["PUT", "connections/" + uuid + "/diagnostic-schedule"],
  ["POST", "connections/" + uuid + "/pairing"], ["POST", "diagnostics"],
  ["GET", "diagnostics"], ["GET", "summary"], ["GET", "overview"], ["GET", "performance"], ["GET", "team/" + uuid], ["PATCH", "team/" + uuid], ["GET", "zoe/operation"], ["PUT", "zoe/operation"], ["GET", "zoe/vocabulary"], ["PUT", "zoe/vocabulary"], ["GET", "focus/routine"], ["PUT", "focus/routine"], ["GET", "cut-point"], ["GET", "conversations"], ["GET", "budget/usage"], ["GET","team"],
  ["POST", "team/invitations"], ["POST", "team/invitations/accept"],
  ["GET", "catalog/items"], ["POST", "catalog/items"], ["PATCH", "catalog/items/" + uuid],
  ["GET","profile"], ["PATCH","profile"], ["POST","profile/email"], ["POST","profile/email/confirm"],
  ["GET","company/profile"], ["PATCH","company/profile"], ["POST","catalog/imports/preview"],
  ["POST","catalog/imports/" + uuid + "/confirm"], ["GET","usage/sellers"],
  ["GET", "credits"],
  ["GET", "alerts"], ["GET", "alerts/settings"], ["PATCH", "alerts/settings"], ["PUT", "alerts/" + uuid + "/read"],
  ["GET", "pipelines"], ["POST", "pipelines"], ["GET", "pipelines/" + uuid], ["PATCH", "pipelines/" + uuid],
  ["GET", "pipelines/" + uuid + "/stages/" + uuid + "/cards"], ["PUT", "conversations/" + uuid + "/pipeline"],
  ["GET", "diagnostics/" + uuid], ["GET", "radar"], ["GET", "conversations/" + uuid],
  ["GET", "conversations/" + uuid + "/opportunities"], ["POST", "conversations/" + uuid + "/opportunities"],
  ["GET", "opportunities/summary"], ["GET", "opportunities/" + uuid],
  ["PUT", "opportunities/" + uuid + "/outcome"],
  ["GET", "opportunities/" + uuid + "/(?:reading|actions|followups)"],
  ["POST", "opportunities/" + uuid + "/(?:resolve|followups)"],
  ["POST", "commercial/actions/" + uuid + "/reconcile"],
  ["GET", "commercial/settings"], ["PUT", "commercial/settings"],
  ["GET", "commercial/inbox"], ["GET", "commercial/sales"], ["GET", "commercial/report"],
  ["GET", "automation/policies"], ["GET", "automation/policies/" + uuid], ["PUT", "automation/policies/" + uuid],
  ["GET", "reading-settings"], ["PUT", "reading-settings"],
  ["GET", "memory/search"], ["GET", "memory/sources/"+uuid],
  ["POST", "memory/documents"], ["PUT", "memory/documents/"+uuid], ["DELETE", "memory/documents/"+uuid],
  ["POST", "memory/materials"], ["GET", "memory/materials/"+uuid],
  ["GET", "sources/capabilities"], ["POST", "sources/nowz"], ["POST", "sources/rdstation"],
  ["GET", attendance], ["POST", attendance], ["POST", attendance + "/messages"],
  ["GET", 'conversations/' + uuid + '/media/[A-Za-z0-9_-]{1,340}'],
  ["GET", "conversations/" + uuid + "/queue"], ["PUT", "conversations/" + uuid + "/queue"],
  ["PUT", "conversations/" + uuid + "/favorite"], ["PUT", "conversations/" + uuid + "/outcome"],
  ["GET", "focus"], ["POST", "focus"], ["PATCH","focus/" + uuid],
  ["GET","returns"], ["POST","returns"], ["PATCH","returns/" + uuid],
  ["PUT", "conversations/" + uuid + "/outcome/confirmation"],
  ["GET", "zoe/session"], ["GET", "zoe/history"], ["POST", "zoe/queries"],
  ["GET", "zoe/turns/" + uuid + "/citations/[0-9]"],
  ["GET", "zoe/chat"], ["GET", "zoe/chat/history"], ["POST", "zoe/turns"],
  ["GET", "zoe/chat/runs/"+uuid], ["GET", "zoe/chat/turns/"+uuid], ["GET", "zoe/chat/turns/"+uuid+"/sources/[0-9]+"],
  ["POST", "zoe/actions"], ["POST", "zoe/actions/"+uuid+"/confirm"], ["POST", "zoe/attachments"],
].map(([method, pattern]) => ({method, matches: new RegExp("^" + pattern + "$")}));
const uuidValue = new RegExp("^" + uuid + "$");
const contextValue = new RegExp("^" + uuid + "/" + uuid + "$");
const listQueries = {
  summary:["connectionId"], connections:["limit","cursor"], radar:["limit","cursor","q","outcome","order","passedStorePace"],
  conversations:["queue","limit","cursor","connectionId","q","outcome","favorite","passedStorePace","filter","period"], overview:["days","connectionId"], performance:["days"], "cut-point":["days"], diagnostics:["limit","cursor","connectionId"],
  returns:["limit","cursor","status","conversationId","throughDate"],
  "usage/sellers":["period","limit","cursor"], "support-history":["cursor"], "zoe/history":["limit","cursor"], "zoe/chat/history":["limit","cursor"], "budget/usage":["period"], team:["limit","cursor"],
  "catalog/items":["limit","cursor","q","kind","status"], pipelines:["limit","cursor"], alerts:["limit","cursor","kind","read"],
  "memory/search":["q","scope","conversationId","opportunityId","limit"],
  "commercial/inbox":["queue","filter","windowDays","connectionId","ownerId","q","favorite","order","signal","limit","cursor"],
  "commercial/sales":["windowDays","connectionId","ownerId","q","limit","cursor"],
  "commercial/report":["windowDays","connectionId","ownerId","q"],
};
const pipelineBoardPath = new RegExp("^pipelines/" + uuid + "$");
const pipelineStagePath = new RegExp("^pipelines/" + uuid + "/stages/" + uuid + "/cards$");
const opportunityListPath = new RegExp("^conversations/" + uuid + "/opportunities$");
function queryFor(path, method, raw) {
  if (!raw) return "";
  // Leaving a number where someone else serves by it, said twice.
  if (method === "DELETE" && raw === "confirm=true" && path.startsWith("lines/")) return "?confirm=true";
  const pipelineBoard = pipelineBoardPath.test(path), pipelineStage = pipelineStagePath.test(path);
  const filters = opportunityListPath.test(path) ? ["limit","cursor"] : pipelineBoard ? ["limit","assigneeId"] : pipelineStage ? ["limit","assigneeId","cursor"] : listQueries[path];
  const memory = path === "memory/search";
  const commercial=["commercial/inbox","commercial/sales","commercial/report"].includes(path);
  if (raw.length > (memory ? 8000 : commercial?4000:1200) || method !== "GET" || !Array.isArray(filters))
    throw fail(400, "Consulta indisponível.");
  const params = new URLSearchParams(raw);
  // The filters of Conversas (backend conversation-filters.mjs): its own names, a period of hours or days, pages by position.
  const conversationFilters = path === "conversations" && (params.has("filter") || params.has("period"));
  for (const [name,value] of params) {
    if (path === "conversations" && ["filter","period","cursor"].includes(name)) {
      if (params.getAll(name).length !== 1 ||
          (name === "filter" && !conversationFilterNames.includes(value)) ||
          (name === "period" && !["24h","48h","7d","30d"].includes(value)) ||
          (name === "cursor" && (conversationFilters ? !/^(?:0|[1-9]\d{0,3})$/.test(value) : !uuidValue.test(value))))
        throw fail(400, "Filtro ou paginação inválida.");
      continue;
    }
    if (!filters.includes(name) || params.getAll(name).length !== 1 ||
        (name === "q" && (value.length > (memory ? 2000 : 80) || value.includes("\0"))) ||
        (name === "limit" && (!/^(?:[1-9][0-9]?|100)$/.test(value) || ((memory || path === "zoe/history" || path === "zoe/chat/history" || path === "alerts" || pipelineBoard || pipelineStage) && Number(value) > 50))) ||
        (name === "scope" && !["company","line","customer","opportunity","private"].includes(value)) ||
        (name === "outcome" && !["won","lost","resolved","open"].includes(value)) ||
        (name === "order" && !commercial && (value !== "result" || params.has("cursor"))) ||
        (name === "favorite" && !["true","false"].includes(value)) ||
        (name === "queue" && (value !== "true" || !(conversationFilters || path === "commercial/inbox"))) ||
        (name === "passedStorePace" && value !== "true") ||
        (name === "days" && !["7","15","30","60","90"].includes(value)) ||
        (name === "kind" && !(path === "alerts" ? ["risk","loss","disconnected"] : ["product","service"]).includes(value)) ||
        (name === "read" && !["true","false"].includes(value)) ||
        (name === "status" && !(path === "catalog/items" ? ["available","on_request","unavailable","archived"] : ["open","completed"]).includes(value)) ||
        (name === "throughDate" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) ||
        (name === "period" && !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)) ||
        (["connectionId","conversationId","opportunityId","assigneeId"].includes(name) && !uuidValue.test(value)) ||
        (name === "ownerId" && !uuidValue.test(value)) ||
        (name === "windowDays" && (!/^\d{1,2}$/.test(value)||Number(value)<1||Number(value)>90)) ||
        (name === "filter" && !["em_risco","todas","esperando","quentes","mornos","frios","vendas","quentes_esperando","esperando_30","hoje","novos_hoje","vendas_hoje","sem_temperatura","resolvidos","pagos","perdidos","follow_up","anexos_cliente","atividade_24h","atividade_48h","pdf_cliente","imagem_cliente"].includes(value)) ||
        (name === "order" && commercial && !["recentes","urgencia","valor_em_risco","valor_venda"].includes(value)) ||
        (name === "signal" && !["sem_resposta","encaminhamento_sem_retorno","resposta_rasa","abertura_impessoal","compra_sem_triagem","pagamento_presencial_pendente","sem_retomada","demora","sem_proximo_passo","sem_sondagem"].includes(value)) ||
        (name === "limit" && commercial && Number(value)>60) ||
        (name === "cursor" && !(commercial?value.length>0&&value.length<=2048&&!/[\x00-\x20\x7f]/.test(value):["diagnostics","returns","alerts","support-history"].includes(path) ? /^[A-Za-z0-9_-]{1,160}$/.test(value) : uuidValue.test(value))))
      throw fail(400, "Filtro ou paginação inválida.");
  }
  return "?" + params.toString();
}
const cookieName = "sa2_session";
// The proof of the e-mail is a secret of the sign-up: it stays in this cookie, only for these routes, and no script sees it.
const proofName = "sa2_signup";
// The ticket of a support session of the team is another cookie, so it never takes the place of anyone's login. A tab asks for it by header.
const supportName = "sa2_support";
const secret = /^[A-Za-z0-9._~-]{1,2048}$/;
const cookieOf = (req, name) => req.headers.cookie?.split(/;\s*/).find(x => x.startsWith(name + "="))?.slice(name.length + 1);
const fail = (status, message) => Object.assign(new Error(message), {status});
const resumeConnection = new RegExp("^connections/" + uuid + "/provision$");
const refusalNumbers = {seat_unavailable:["accessLimit","inUse","reserved"],line_shared:["people"]};
const lineWork = /^lines\/[^/]+\/(?:code|disconnect|recover)$|^team\/[^/]+\/removal$/;
const upstreamDeadlines = new Map([
  ["team/invitations/accept", 35000],
  ["profile/email", 18000], ["profile/email/confirm", 13000],
  ["auth/recovery", 13000],
  ["auth/recovery/confirm", 17000],
  // Creating the account can take the API 14 seconds. Less than that would lose a good answer.
  ["signup/complete", 22000],
]);

async function bodyOf(req, limit, deleteBody = false) {
  if (req.method === "GET" || req.method === "DELETE" && !deleteBody) return;
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw fail(415, "Envie os dados em JSON.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw fail(413, "O formulário excede o tamanho permitido.");
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString();
  // Preserve numeric literals for the API's exact-cent validation.
  try { JSON.parse(body); return body; }
  catch { throw fail(400, "Confira os dados do formulário."); }
}

const conversationFilterNames = ["todas","precisam","esperando","quentes_esperando","esperando_30","em_risco","passou_do_corte","follow_up","hoje","novos_hoje",
  "vendas_hoje","vendas","quentes","mornos","frios","sem_temperatura","ganhos","perdidos","resolvidos","anexos_cliente","pdf_cliente","imagem_cliente"];
export function createV2Bff({apiOrigin, webOrigin, serviceKey, adminKey, network = "loopback"}) {
  const api = new URL(apiOrigin);
  const browserOrigin = new URL(webOrigin);
  const cookieScope = "; HttpOnly; SameSite=Strict; Path=/api/v2" +
    (browserOrigin.protocol === "https:" ? "; Secure" : "");
  const proofScope = cookieScope.replace("Path=/api/v2","Path=/api/v2/signup");
  const allowed = network === "private" ? ["http://sa-v2-api:4331","http://api:4331"].includes(apiOrigin) :
    network === "loopback" && api.protocol === "http:" && api.hostname === "127.0.0.1" && api.origin === apiOrigin;
  if (!allowed || !serviceKey || serviceKey.length < 32)
    throw new Error("Configure a origem privada e a chave de serviço da API V2.");
  const staff = createStaffBff({apiOrigin,webOrigin,serviceKey,adminKey});
  return async function handle(req, res) {
    if (req.url.startsWith("/api/v2/staff/")) return staff(req,res);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    function send(status, value) {
      res.statusCode = status;
      res.end(value === undefined ? undefined : JSON.stringify(value));
    }
    let measuring = false;
    try {
      if (req.headers.host !== browserOrigin.host) throw fail(403, "Origem não permitida.");
      const [path, ...query] = req.url.slice("/api/v2/".length).split("?");
      if (!routes.some(route => route.method === req.method && route.matches.test(path)))
        throw fail(404, "Operação indisponível.");
      if ((req.method !== "GET" && req.headers.origin !== webOrigin) ||
          req.headers["sec-fetch-site"] === "cross-site") throw fail(403, "Origem não permitida.");

      const search = queryFor(path, req.method, query.join("?"));
      const login = req.method === "POST" && path === "auth/session";
      const acceptance = req.method === "POST" && path === "team/invitations/accept";
      const recovery = path === "auth/recovery" || path === "auth/recovery/confirm";
      const signup = path.startsWith("signup/");
      // Measurement is public and never gets in the way: it knows the session when there is one and fails in silence.
      measuring = path === "signup/events";
      const usesSession = !login && !acceptance && !recovery && !signup;
      const logout = req.method === "DELETE" && path === "auth/session";
      const supporting = usesSession && req.headers["x-v2-support"] === "1";
      const token = cookieOf(req,supporting ? supportName : cookieName);
      const headers = {"X-Service-Key": serviceKey, Accept: "application/json"};
      if (usesSession) {
        if (!token || !/^[A-Za-z0-9._~-]{1,2048}$/.test(token)) throw fail(401, "Entre na V2 para continuar.");
        headers.Authorization = "Bearer " + token;
      }
      if (measuring && token && /^[A-Za-z0-9._~-]{1,2048}$/.test(token)) headers.Authorization = "Bearer " + token;
      if (signup) {
        // The last hop is the one the proxy itself wrote. Anything before it can be made up by the caller.
        const address = String(req.headers["x-forwarded-for"] || "").split(",").at(-1).trim();
        if (isIP(address)) headers["X-Client-Address"] = address;
      }
      const key = req.headers["idempotency-key"];
      const optionalCatalogKey = req.method === "PATCH" && path.startsWith("catalog/items/") && key === undefined;
      const optionalAttendanceKey = req.method === "POST" && attendanceStart.test(path) && key === undefined;
      const memoryDocument = /^memory\/documents(?:\/|$)/.test(path);
      const memoryDelete = req.method === "DELETE" && memoryDocument;
      if ((["POST","PUT","PATCH"].includes(req.method) || memoryDelete) && usesSession && path !== "session/workspace" && path !== "usage/pulse" && !path.endsWith("/pairing") && !optionalCatalogKey && !optionalAttendanceKey) {
        if (!key || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) throw fail(400, "Identificador da operação inválido.");
        headers["Idempotency-Key"] = key;
      }
      const limit = path === "catalog/imports/preview" ? 3 * 1024 * 1024 : path === "zoe/attachments" ? 17 * 1024 * 1024 : path === "memory/materials" ? 8 * 1024 * 1024 : memoryDocument ? 1024 * 1024 : attendanceSend.test(path) ? 32 * 1024 : 8192;
      let body = await bodyOf(req, limit, memoryDelete);
      const enrolling = req.method === "POST" && path === "signup/complete";
      if (enrolling) {
        const proof = cookieOf(req,proofName);
        if (!secret.test(proof || "")) return send(400,{error:{code:"signup_invalid_proof",message:"Confirme o e-mail de novo."}});
        body = JSON.stringify({...JSON.parse(body),proof});
      }
      if (body !== undefined) headers["Content-Type"] = "application/json";
      // Creation can require three sequential provider reads/writes before the API returns its receipt.
      const preparingLine = req.method === "POST" && (path === "connections" || resumeConnection.test(path));
      // The import worker can take 30 seconds before the transactional preview is stored.
      const importing = req.method === "POST" && path.startsWith("catalog/imports/");
      // What talks to the WhatsApp before it answers.
      const talking = lineWork.test(path) || (req.method === "DELETE" && path.startsWith("lines/"));
      const fileRequest = conversationMedia.test(path);
      const deadline = fileRequest ? 50000 : importing ? 45000 : preparingLine || talking ? 25000 : upstreamDeadlines.get(path) ?? 9000;
      const upstream = (endpoint, options) => fetch(api.origin + "/v1/" + endpoint, {
        headers, redirect: "error", signal: AbortSignal.timeout(deadline), ...options,
      });
      // The API checks the expected identity, workspace and role inside its resource transaction.
      if (usesSession && !logout && path !== "session") {
        const context = req.headers["x-v2-context"];
        if (!contextValue.test(context || "")) throw fail(400, "Contexto de empresa inválido.");
        headers["X-V2-Context"] = context;
      }
      const response = await upstream(path + search, {method:req.method, body});
      if (measuring && (response.status === 404 || response.status >= 500)) return send(202,{accepted:0,ignored:0});
      // The history of the support is read by the company's page whether or not the team's key is on; where it is off, the API does not have the route and there is nothing to read.
      if (path === "support-history" && response.status === 404) return send(200,{items:[],nextCursor:null});
      if (response.status === 401 && usesSession)
        res.setHeader("Set-Cookie", (supporting ? supportName : cookieName) + "=; Max-Age=0" + cookieScope);
      if (response.status === 204 || (logout && response.ok)) {
        if (logout) res.setHeader("Set-Cookie", cookieName + "=; Max-Age=0" + cookieScope);
        return send(204);
      }
      if (fileRequest && response.ok) {
        // Only the requested file crosses this boundary; provider headers and credentials stay private.
        const chunks = [];let size=0;
        for await (const chunk of response.body) {
          size+=chunk.length;
          if (size>25*1024*1024) {await response.body.cancel().catch(()=>{});throw fail(413,'O arquivo ultrapassa o limite de 25 MB.');}
          chunks.push(chunk);
        }
        if (!size) throw fail(502,'O arquivo chegou vazio. Tente novamente.');
        const mime=response.headers.get('content-type')?.split(';')[0] || 'application/octet-stream';
        const safe=/^(?:image\/(?:jpeg|png|gif|webp|avif|bmp)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|application\/pdf)$/.test(mime);
        res.setHeader('Content-Type',safe?mime:'application/octet-stream');
        res.setHeader('Content-Length',size);
        res.setHeader('Content-Disposition','attachment');
        res.statusCode=200;return res.end(Buffer.concat(chunks));
      }
      const data = await response.json();
      if (enrolling && ["signup_invalid_proof","signup_account_exists"].includes(data.error?.code))
        res.setHeader("Set-Cookie", proofName + "=; Max-Age=0" + proofScope);
      if (!response.ok) return send(response.status, {error:{
        code: data.error?.code || "request_failed",
        message: data.error?.message || "A operação não foi concluída.",
        // The numbers of a refusal the person can act on, and nothing else of it.
        ...Object.fromEntries((refusalNumbers[data.error?.code] ?? []).filter(name => Number.isSafeInteger(data.error[name])).map(name => [name,data.error[name]])),
        ...(signup && Number.isSafeInteger(data.error?.retryAfterSeconds) ? {retryAfterSeconds:data.error.retryAfterSeconds} : {}),
      }});
      if (path === "signup/verify") {
        if (typeof data.proof !== "string" || !secret.test(data.proof)) throw fail(502, "A API não confirmou o e-mail.");
        res.setHeader("Set-Cookie", proofName + "=" + data.proof + "; Max-Age=1800" + proofScope);
        return send(200,{expiresAt:data.expiresAt});
      }
      if (login || enrolling) {
        if (!/^[A-Za-z0-9._~-]{1,2048}$/.test(data.token || "") || !data.session?.workspace?.id)
          throw fail(502, "A API retornou uma sessão inválida.");
        res.setHeader("Set-Cookie", [...(enrolling ? [proofName + "=; Max-Age=0" + proofScope] : []),cookieName + "=" + data.token + cookieScope]);
        return send(200, data.session);
      }
      send(response.status, data);
    } catch (error) {
      if (measuring && !error.status) return send(202,{accepted:0,ignored:0});
      if(error.name==="TimeoutError")return send(504,{error:{code:"upstream_timeout",message:"O tempo de espera terminou. Tente novamente."}});
      send(error.status || 503, {error:{code:error.code === "stale_context" ? error.code : undefined, message:error.status ? error.message : "O serviço está indisponível. Tente novamente."}});
    }
  };
}
