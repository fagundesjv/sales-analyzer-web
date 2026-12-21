// The team's side of the API, in memory, in the shape of the package's contract (openapi-adm.json): staff and roles, companies,
// the invoiced flow, the support session, the team and the audit. Values here are test values and mean nothing outside this file.
import {createInternalConsole} from "./internal-console.mjs";
import {createHmac, randomBytes, randomUUID} from "node:crypto";
import {createUsers} from "./admin-users.mjs";
import {createInbox} from "./admin-inbox.mjs";
import {createPanels} from "./admin-panels.mjs";
import {createMotor} from "./admin-motor.mjs";
const ago = hours => new Date(Date.now() - hours * 3600000).toISOString(), day = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const token = () => randomBytes(32).toString("hex"), code = () => randomBytes(24).toString("hex");
export const staffLogins = {
  owner:{name:"Helena Prado", email:"helena@equipe.test", password:"senha-da-equipe-1", role:"owner", secret:"JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"},
  manager:{name:"Rui Matos", email:"rui@equipe.test", password:"senha-da-equipe-2", role:"account_manager", secret:"KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU"},
  viewer:{name:"Vera Lima", email:"vera@equipe.test", password:"senha-da-equipe-3", role:"viewer", secret:"MFRGGZDFMZTWQ2LKMFRGGZDFMZTWQ2LK"},
};
// The code of the app: six numbers of the secret and of the half minute, as RFC 6238 says. The test computes it as the person's phone would.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const unbase32 = text => {let bits = "";for (const c of text) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");return Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2)));};
export function totp(secret, at = Date.now(), step = Math.floor(at / 30000)) {
  const counter = Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", unbase32(secret)).update(counter).digest(), offset = mac[19] & 15;
  return String(((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000)).padStart(6, "0");
}
const reserveCode = () => Array.from({length:3}, () => Array.from({length:4}, () => alphabet[randomBytes(1)[0] % 32]).join("")).join("-");
const stateOf = {setup:"setup", trial:"trial", invoiced:"active", expired:"paywall", paused:"trial_paused", suspended:"suspended", exempt:"active"};
const names = ["Caio Santos","Luísa Lopes","Davi Souza","Marina Costa","Gabriel Lima","Sofia Menezes"];
// The people of the other companies are not the same people: each company draws its own names (Aurora Casa keeps the ones the tests know).
const managers = ["Carla Mendes", "Fábio Ribeiro", "Júlia Tavares", "Otávio Lima", "Patrícia Sala", "Bruno Prado", "Henrique Sul", "Débora Alencar"];
const sellers = ["Sérgio Amaral", "Natália Cruz", "Vinícius Prata", "Elisa Guedes", "Matheus Rangel", "Larissa Vaz", "Ícaro Neves", "Bárbara Leal", "Heitor Campos", "Yasmin Porto", "Leandro Dutra", "Aline Brito", "Rodrigo Maia", "Telma Furtado", "Anderson Pires", "Cíntia Veloso", "Wagner Braga", "Mônica Seixas", "Diego Farias", "Priscila Lacerda", "Murilo Teixeira", "Adriana Rocha", "Felipe Cordeiro", "Tatiane Moreira", "Gilberto Assis", "Raquel Vidal", "Ulisses Mota", "Noemi Castro", "Joaquim Ferraz", "Sabrina Lobo", "Edson Quintela", "Manuela Dornelas"];

export function createAdmin({adminKey, json, body, error, openSupport, endSupport}) {
  const staff = Object.values(staffLogins).map(x => ({id:randomUUID(), name:x.name, email:x.email, password:x.password, role:x.role, active:true, activated:true, createdAt:ago(24 * 90), code:null,
    factor:{secret:x.secret, confirmed:true, reserve:Array.from({length:10}, reserveCode), lastStep:0}}));
  staff.push({id:randomUUID(), name:"Nina Alves", email:"nina@equipe.test", password:null, role:"viewer", active:true, activated:false, createdAt:ago(5), code:code(), factor:null});
  const factorTries = new Map();
  const sessions = new Map(), tries = new Map(), audit = [], companies = new Map(), supportHistory = new Map();
  const manager = staff.find(x => x.role === "account_manager"), owner = staff.find(x => x.role === "owner");
  let paymentNumber = 1;
  // What the company was before each payment, to give it back when the payment is undone. The contract does not show it.
  const befores = new Map();
  let made = 0;
  function company(name, situation, extra = {}) {
    const nth = made++, drawn = i => i === 0 ? managers[(nth - 1) % managers.length] : sellers[((nth - 1) * 3 + i - 1) % sellers.length];
    const id = randomUUID(), crew = Array.from({length:extra.people ?? 4}, (_, i) => ({id:randomUUID(), name:nth === 0 ? (i === 0 ? extra.manager ?? "Ana Prado" : names[i % names.length]) : drawn(i), email:(i === 0 ? "gestor" : "vendedor" + i) + "@" + name.toLowerCase().replace(/[^a-z]/g, "") + ".test", role:i === 0 ? "manager" : "seller", occupies:true, suspendedAt:null}));
    const lines = Array.from({length:extra.lines ?? 0}, (_, i) => ({id:randomUUID(), name:i === 0 ? "WhatsApp da empresa" : "WhatsApp de " + crew[i % crew.length].name.split(" ")[0], type:i === 0 ? "shared" : "own", status:i < (extra.connected ?? extra.lines ?? 0) ? "connected" : "disconnected", checkedAt:ago(1), responsible:crew[i % crew.length].name, lastReadingAt:i < (extra.connected ?? extra.lines ?? 0) ? ago(2 + i) : null, members:i === 0 ? crew.map(({id, name}) => ({id, name})) : [{id:crew[i % crew.length].id, name:crew[i % crew.length].name}]}));
    const value = {id, name, situation, version:1, paidDay:null, trialLastDay:null, daysLeft:null, access:null, inUse:extra.inUse ?? 0, reserved:0, lastReadingAt:lines.find(x => x.lastReadingAt)?.lastReadingAt ?? null,
      ai:{spentMicros:String(extra.spent ?? 0), limitMicros:extra.limit ?? "50000000"}, manager:extra.noManager ? null : {id:manager.id, name:manager.name}, request:null, crew, lines, invitations:[], contactChoice:null, payments:[], history:[...(lines.length ? [{at:ago(24 * 30 - 1), actor:"connection", action:"trial_started", reason:"primeiro WhatsApp conectado"}] : []), {at:ago(24 * 30), actor:"signup", action:"created", reason:"cadastro aberto"}], ...extra.fields};
    companies.set(id, value);return value;
  }
  company("Aurora Casa", "invoiced", {lines:3, inUse:4, spent:12400000, fields:{paidDay:day(24), access:5}});
  company("Casa Verde Móveis", "trial", {lines:1, inUse:2, spent:3100000, noManager:true, fields:{trialLastDay:day(5), daysLeft:5, access:3}});
  company("Brisa Decor", "expired", {lines:2, connected:1, inUse:4, spent:8900000, fields:{paidDay:day(-6), access:4, request:{id:randomUUID(), access:6, state:"open", requestedAt:ago(20), changedAt:ago(20)}}});
  company("Mobília Norte", "setup", {lines:0, inUse:0, people:1, fields:{trialLastDay:day(7), daysLeft:7}});
  company("Estofados Lima", "paused", {lines:1, inUse:2, spent:1500000, fields:{trialLastDay:day(2), daysLeft:2, access:3}});
  company("Sala & Cia", "suspended", {lines:2, inUse:3, spent:26000000, fields:{paidDay:day(10), access:4}});
  company("Ateliê Prado", "exempt", {lines:2, inUse:3, spent:5200000, fields:{access:8}});
  company("Decor Sul", "invoiced", {lines:2, inUse:3, spent:48000000, fields:{paidDay:day(3), access:3, reserved:1}});
  company("Urgente Móveis", "expired", {lines:1, inUse:2, spent:700000, fields:{paidDay:day(-1), access:3, request:{id:randomUUID(), access:3, state:"open", requestedAt:ago(2), changedAt:ago(2)}}});
  // One person in two companies: the first seller of Ateliê Prado is the Luísa Lopes of Aurora Casa (the same person, with one address and one access).
  {const first = [...companies.values()][0], other = [...companies.values()].find(x => x.name === "Ateliê Prado"), was = other.crew[1], luisa = first.crew[1];
    other.crew[1] = luisa;
    for (const line of other.lines) {if (line.members.some(m => m.id === was.id)) line.members = line.members.map(m => m.id === was.id ? {id:luisa.id, name:luisa.name} : m);if (line.responsible === was.name) line.responsible = luisa.name;if (line.name === "WhatsApp de " + was.name.split(" ")[0]) line.name = "WhatsApp de " + luisa.name.split(" ")[0];}}
  const aurora = [...companies.values()][0];
  aurora.invitations.push({id:randomUUID(), email:"novo.vendedor@auroracasa.test", role:"seller", expiresAt:ago(-30), delivered:true, byTeam:false}, {id:randomUUID(), email:"sem.entrega@auroracasa.test", role:"manager", expiresAt:ago(-12), delivered:false, byTeam:true});
  let motor = null, motorAt = 0;
  // The example calls are counted back from now: a preview left open draws them again, so the last hour is never empty.
  const motorNow = () => {if (!motor || Date.now() - motorAt > 5 * 60000) {motor = createMotor(companies);motorAt = Date.now();}return motor;};
  const open = workspaceId => [...companies.values()].find(x => x.id === workspaceId);
  const view = c => ({id:c.id, name:c.name, situation:c.situation, state:stateOf[c.situation], version:c.version, exempt:c.situation === "exempt", paidDay:c.paidDay, trialLastDay:c.trialLastDay,
    daysLeft:c.daysLeft ?? (c.paidDay ? Math.round((Date.parse(c.paidDay) - Date.parse(day(0))) / 86400000) : null), access:c.access, inUse:c.inUse, reserved:c.reserved ?? 0, over:c.access !== null && c.inUse + (c.reserved ?? 0) > c.access,
    lines:{total:c.lines.length, connected:c.lines.filter(x => x.status === "connected").length}, lastReadingAt:c.lastReadingAt, ai:c.ai, people:c.crew.length, accountManager:c.manager, request:c.request});
  const contactOf = c => {
    const chosen = c.contactChoice && c.crew.find(x => x.id === c.contactChoice.personId), one = chosen ?? c.crew.find(x => x.role === "manager");
    return one ? {personId:one.id, name:c.contactChoice?.name && chosen ? c.contactChoice.name : one.name, email:one.email, phone:chosen ? c.contactChoice.phone ?? null : c.openingPhone ?? null, chosen:!!chosen} : null;
  };
  const file = c => ({company:view(c), people:c.crew.map(({id, name, email, role, occupies, suspendedAt}) => ({id, name, email, role, occupies, suspended:suspendedAt !== null})), lines:c.lines, payments:[...c.payments].reverse(), history:c.history, contact:contactOf(c), openingPhone:c.openingPhone ?? null});
  // ---- The desk of accounts (adm3): the waits, the issues and the tiers of every company. Made up from what each company has; what the V2 does not record comes null. ----
  const contacts = ["Marina Costa", "Rafael Nunes", "Bianca Rocha", "Paulo Siqueira", "Camila Freitas", "Tiago Barros", "Letícia Moura", "Gustavo Pires", "Renata Dias", "Caio Teles", "Lívia Tavares", "Davi Nogueira",
    "Clara Linhares", "Sofia Nogueira", "Beatriz Falcão", "Carla Prado", "Rafaela Reis", "Isadora Macedo", "Elisa Duarte", "Vinícius Araújo", "Natália Pinto", "Henrique Lacerda", "Joana Brandão", "Fábio Cardoso", "Aline Monteiro",
    "Otávio Vasques", "Patrícia Lemos", "Rodrigo Esteves", "Mônica Bastos", "Lucas Andrade"];
  const whys = ["Pediu o orçamento e ficou sem resposta", "Perguntou sobre a entrega e o prazo", "Comparou com outra loja", "Quer parcelar em mais vezes", "Pediu desconto e não teve retorno"];
  const hashOf = text => [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const deskWaits = c => {
    if (c.waits) return c.waits;
    const line = c.lines.find(x => x.status === "connected"), sellers = c.crew.filter(x => x.role === "seller");
    if (!line || ["suspended", "setup"].includes(c.situation)) return c.waits = [];
    // From a few to two dozen waits, from minutes to days, the oldest ones the longest, as a real desk has them.
    const seed = hashOf(c.name), count = 4 + seed % 21, spread = [12, 28, 41, 66, 95, 130, 190, 260, 410, 640, 960, 1380, 1900, 2520];
    return c.waits = Array.from({length:count}, (_, i) => {
      const minutes = spread[(i * 3 + seed) % spread.length] + (seed >>> i) % 11, seller = sellers[i % Math.max(1, sellers.length)] ?? c.crew[0], value = (seed + i) % 4 === 0 ? null : (2 + (seed + i * 37) % 28) * 10000;
      const risk = value !== null && minutes > 30;
      return {id:randomUUID(), companyId:c.id, company:c.name, contact:contacts[(seed + i * 7) % contacts.length], waitMinutes:minutes, waitingSince:ago(minutes / 60), valueCents:value, atRisk:risk, riskCause:risk ? ((seed + i) % 3 === 0 ? "aguardando_empresa" : "sem_resposta") : null, sellerId:seller.id, seller:seller.name, lineId:line.id, line:line.name, why:whys[(seed + i) % whys.length], lastMessage:i % 2 ? null : "Oi, ainda tem na cor areia?"};
    });
  };
  const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) ?? 0), 0);
  const sellersOfWaits = list => [...list.reduce((map, w) => map.set(w.sellerId, [...(map.get(w.sellerId) ?? []), w]), new Map()).entries()].map(([id, mine]) => ({id, waiting:mine.length, longest:Math.max(...mine.map(w => w.waitMinutes)), atRiskCents:sum(mine, w => w.atRisk ? w.valueCents : 0) || null, name:mine[0].seller}))
    .sort((a, b) => b.longest - a.longest);
  const numbersOf = c => {
    const waits = deskWaits(c);
    if (!waits.length) return null;
    const risk = waits.filter(w => w.atRisk), seed = hashOf(c.name);
    return {valorEmRiscoCents:sum(risk, w => w.valueCents), leadsEmRisco:risk.length, semValor:waits.filter(w => w.valueCents === null).length, esperando:waits.length, esperandoMais30:waits.filter(w => w.waitMinutes > 30).length, quentesEsperando:inbox_.stats(c).hotWaiting, comIntencao:inbox_.conversationsOf(c).filter(x => x.intent === true).length,
      respostaMediana:8 + seed % 20, conversas:inbox_.stats(c).total, respondidas:(70 + seed % 25) / 100, comerciais:inbox_.stats(c).commercial, vendas:inbox_.stats(c).won, quentes:inbox_.stats(c).hot, mornos:inbox_.stats(c).warm, frios:inbox_.stats(c).cold, novosHoje:null, vendasHoje:seed % 3, valorVendasHojeCents:(seed % 3) * 125000 || null};
  };
  const stateOfDesk = c => ({setup:"setup", trial:"trial", invoiced:"active", expired:"paywall", paused:"trial_paused", suspended:"suspended", exempt:"active"}[c.situation]);
  const issuesOf = c => {
    const list = [], push = (kind, severity, title, detail, destination, actionLabel) => list.push({id:c.id + ":" + kind, kind, severity, title, detail, destination, actionLabel});
    for (const line of c.lines.filter(x => x.status !== "connected")) push("whatsapp_desconectado", "alta", (/^WhatsApp/.test(line.name) ? line.name : "WhatsApp " + line.name) + " desconectado", "Sem leitura das conversas desse número desde a última verificação.", "whatsapps", "Entrar e reconectar");
    if (attention.some(x => x.companyId === c.id && !x.active)) push("leitura_falhando", "alta", "A Zoe não está conseguindo ler", "As leituras falham desde ontem; os números abaixo são da última leitura completa.", "zoe", "Entrar e ver a Zoe");
    if (c.situation === "paused") push("zoe_pausada", "media", "Zoe pausada", "As leituras estão paradas até alguém retomar.", "zoe", "Entrar e retomar");
    if (c.situation === "setup") push("zoe_desligada", "media", "Zoe desligada", "Sem leitura: ninguém está vendo quem espera resposta.", "zoe", "Entrar e ativar");
    if (c.request?.state === "open") push("pedido_liberacao", "alta", "Pediu a liberação de " + c.request.access + " acessos", "A empresa espera a resposta da equipe desde " + new Date(c.request.requestedAt).toLocaleDateString("pt-BR") + ".", "liberar", "Ver o pedido e liberar");
    if (c.situation === "expired") push("plano_vencido", "alta", "Plano vencido", "O acesso foi pausado até a liberação de um novo período.", "liberar", "Liberar um novo período");
    if (c.paidDay && ["invoiced", "expired"].includes(c.situation)) {const left = Math.round((Date.parse(c.paidDay) - Date.parse(day(0))) / 86400000);if (left >= 0 && left <= 5) push("plano_vencendo", "media", "Plano vence em breve", "O plano mensal termina em " + Math.max(1, left) + " dia(s).", "liberar", "Liberar o próximo período");}
    if (!c.manager) push("sem_gerente", "media", "Sem responsável", "Ninguém da equipe responde por este cliente.", "carteira", "Escolher responsável");
    return list.sort((a, b) => Number(b.severity === "alta") - Number(a.severity === "alta"));
  };
  const causeNames = {sem_resposta:"Sem resposta", aguardando_empresa:"Aguardando a empresa"};
  const riskCausesOf = waits => {
    const risk = waits.filter(w => w.atRisk);
    return risk.length ? Object.keys(causeNames).map(id => ({id, name:causeNames[id], list:risk.filter(w => w.riskCause === id)})).filter(x => x.list.length).map(({id, name, list}) => ({id, name, conversations:list.length, valueCents:sum(list, w => w.valueCents) || null})) : null;
  };
  const tiers = ["agir", "acompanhar", "em_dia"];
  const rowOf = c => {
    const issues = issuesOf(c), numbers = numbersOf(c), online = c.lines.some(x => x.status === "connected"), operational = online && ["trial", "invoiced", "exempt"].includes(c.situation);
    const tier = issues.some(x => x.severity === "alta") ? "agir" : (numbers?.esperando ?? 0) > 0 || (numbers?.valorEmRiscoCents ?? 0) > 0 || issues.length ? "acompanhar" : "em_dia", waits = deskWaits(c);
    const owner = c.crew.find(x => x.role === "manager"), reading = c.lastReadingAt, failing = attention.find(x => x.companyId === c.id && !x.active);
    return {account:{id:c.id, name:c.name, managerId:c.manager?.id ?? null, managerName:c.manager?.name ?? null, operational, situation:c.situation, state:stateOfDesk(c), owner:{name:owner?.name ?? "—", phone:owner ? "+55 11 9" + String(1e7 + hashOf(c.name) % 89999999).replace(/^(\d{4})(\d{4}).*$/, "$1-$2") : c.openingPhone ?? null, lastSignInAt:owner ? ago(30 + hashOf(c.name) % 90) : null},
      plan:{kind:c.situation === "exempt" ? "gratuito" : "mensal", endsAt:c.paidDay ? new Date(Date.parse(c.paidDay)).toISOString() : null}, zoe:{state:failing ? "tentando" : c.situation === "paused" ? "pausado" : c.situation === "setup" ? "desligado" : reading ? "acompanhando" : "sem_leitura", cadenceMinutes:1440, windowDays:30, readingAt:reading, failingSince:failing ? failing.createdAt : null},
      whatsapps:c.lines.map(x => ({name:x.name, connected:x.status === "connected", disconnectedAt:null})), numbers, riskCauses:riskCausesOf(waits), request:c.request?.state === "open" ? {access:c.request.access, at:c.request.requestedAt} : null, longestWait:waits.length ? Math.max(...waits.map(w => w.waitMinutes)) : null},
      issues, worst:issues[0] ?? null, tier, online, sellers:sellersOfWaits(waits)};
  };
  const deskOrder = (a, b) => Number(b.online) - Number(a.online) || Number(b.account.operational) - Number(a.account.operational) || tiers.indexOf(a.tier) - tiers.indexOf(b.tier) || (b.account.numbers?.valorEmRiscoCents ?? 0) - (a.account.numbers?.valorEmRiscoCents ?? 0) || a.account.name.localeCompare(b.account.name);
  const pageOf = (list, url) => {
    const page = Number(url.searchParams.get("page") ?? 1), limit = Number(url.searchParams.get("limit") ?? 100);
    return {page, limit, shown:list.slice((page - 1) * limit, page * limit)};
  };
  const inScope = (rows, scope, who) => rows.filter(r => scope === "minha" ? r.account.managerId === who.id : scope === "operacao" ? r.account.operational : true);
  const note = (who, workspaceId, action, extra = {}) => audit.unshift({id:String(audit.length + 1), at:new Date().toISOString(), staff:{id:who.id, name:who.name, email:who.email}, workspaceId:workspaceId ?? null, viewed:extra.viewed ?? null, action, route:extra.route ?? null, target:extra.target ?? null, reason:extra.reason ?? null});
  const rules = {owner:["see", "operate", "money", "exempt", "team"], admin:["see", "operate", "money", "exempt", "team"], account_manager:["see", "operate", "money"], viewer:["see"]};
  const may = (who, power) => rules[who.role].includes(power);
  const refuse = (res, what = "forbidden") => error(res, 403, what, "Seu papel não permite isto.");
  const person = row => ({id:row.id, name:row.name, email:row.email, role:row.role, active:row.active, activated:row.activated, createdAt:row.createdAt, secondFactor:!!row.factor?.confirmed});
  const sessionOf = who => ({staff:{id:who.staff.id, name:who.staff.name, email:who.staff.email, role:who.staff.role}, expiresAt:new Date(Date.now() + 2 * 3600000).toISOString(), support:who.support ? {workspaceId:who.support.workspaceId, mode:who.support.mode, expiresAt:who.support.expiresAt} : null, secondFactor:{state:!who.staff.factor?.confirmed ? "enroll" : who.verified ? "verified" : "required", reserveLeft:who.staff.factor?.confirmed ? who.staff.factor.reserve.length : null}});
  const stale = (res, c, data) => data.version !== c.version ? (error(res, 409, "stale_account", "A conta mudou enquanto você olhava."), true) : false;
  const dropStaff = row => {for (const [key, one] of sessions) if (one.staff.id === row.id) {if (one.support) endSupport(one.support.token);sessions.delete(key);}};
  const internalConsole = createInternalConsole({json,body,error,staff,companies,gainFor:c=>{const r=reportOf(c,30).results.won;return {gainCents:String(Math.round(Number(r.amountCents)*weight(c))),sales:Math.round(r.count*weight(c)),withoutAmount:r.withoutAmount};}});
  async function handle(req, res, path, url) {
    if (req.headers["x-admin-key"] !== adminKey) return error(res, 404, "not_found", "Operação indisponível.");
    const method = req.method;
    if (path === "auth/session" && method === "POST") {
      const data = await body(req), row = staff.find(x => x.email === String(data.email).toLowerCase()), key = String(data.email).toLowerCase(), count = tries.get(key) ?? 0;
      if (count >= 5) return json(res, 429, {error:{code:"too_many_attempts", message:"Muitas tentativas.", retryAfterSeconds:600}});
      if (!row || !row.active || !row.activated || row.password !== data.password) {tries.set(key, count + 1);return error(res, 401, "invalid_credentials", "E-mail ou senha inválidos.");}
      // Only the owner of the preview's own test login (openPreviewLogin) comes in without the code; every other person of the team still has to give it.
      tries.delete(key);const one = token();sessions.set(one, {staff:row, support:null, verified:row.previewOnly === true});note(row, null, "sign_in");
      return json(res, 200, {token:one, session:sessionOf({staff:row, support:null, verified:row.previewOnly === true})});
    }
    if (path === "auth/activation" && method === "POST") {
      const data = await body(req), row = staff.find(x => x.email === String(data.email).toLowerCase());
      if (!row || !row.code || row.code !== data.code) return error(res, 401, "invalid_code", "Código inválido ou vencido.");
      if (String(data.password).length < 12) return error(res, 400, "invalid_request", "A senha precisa de 12 caracteres ou mais.");
      Object.assign(row, {password:data.password, activated:true, code:null});note(row, null, "activate");return res.writeHead(204).end();
    }
    const one = sessions.get(req.headers.authorization?.slice("Bearer ".length));
    if (!one) return json(res, 401, {});
    const who = one.staff;
    // Without the second factor the login opens the session and the two routes of the factor, and nothing else.
    if (!one.verified && !["session", "factor/secret", "factor"].includes(path)) return error(res, 403, "second_factor_required", "Falta o segundo fator.");
    if (/^(crm|finance|client-invoices)(\/|$)/.test(path) && await internalConsole(req,res,path,url,who)) return;
    if (/^(?:ai\/|engine$|motor(?:\/|$)|overview$|runs(?:\/|$)|attention$|zoe$|audit$)/.test(path) && who.role !== "owner" && !(path === "audit" && who.role === "admin")) return refuse(res);
    if (path === "factor/secret" && method === "POST") {
      if (who.factor?.confirmed) return error(res, 409, "factor_exists", "Já existe um segundo fator.");
      const secret = Array.from({length:32}, () => alphabet[randomBytes(1)[0] % 32]).join("");
      who.factor = {secret, confirmed:false, reserve:[], lastStep:0};
      return json(res, 201, {secret, uri:"otpauth://totp/Sales%20Analyzer:" + encodeURIComponent(who.email) + "?secret=" + secret + "&issuer=Sales%20Analyzer"});
    }
    if (path === "factor" && method === "POST") {
      const data = await body(req), recent = (factorTries.get(who.id) ?? []).filter(x => Date.now() - x < 15 * 60000);
      if (recent.length >= 5) return json(res, 429, {error:{code:"too_many_attempts", message:"Muitas tentativas.", retryAfterSeconds:900}});
      const factor = who.factor, text = String(data.code).trim(), step = Math.floor(Date.now() / 30000);
      if (!factor) return error(res, 409, "factor_missing", "Falta cadastrar o segundo fator.");
      // A code of the half minute is good once, and an older one is not good after a newer one. The preview takes some steps ahead too, so a test that signs in many times in a second still has a new code each time.
      const from = Math.max(factor.lastStep + 1, step - 1);
      const hit = /^\d{6}$/.test(text) ? Array.from({length:step + 121 - from}, (_, i) => from + i).find(s => totp(factor.secret, 0, s) === text) : undefined;
      const spare = hit === undefined && factor.confirmed ? factor.reserve.indexOf(text.toUpperCase()) : -1;
      if (hit === undefined && spare < 0) {factorTries.set(who.id, [...recent, Date.now()]);return error(res, 401, "invalid_factor", "Código inválido.");}
      factorTries.delete(who.id);
      if (spare >= 0) factor.reserve.splice(spare, 1);else factor.lastStep = hit;
      one.verified = true;
      if (!factor.confirmed) {
        factor.confirmed = true;factor.reserve = Array.from({length:10}, reserveCode);note(who, null, "factor_enroll");
        return json(res, 200, {session:sessionOf(one), reserveCodes:[...factor.reserve]});
      }
      note(who, null, spare >= 0 ? "factor_reserve" : "factor_code");
      return json(res, 200, {session:sessionOf(one)});
    }
    if (path === "session" && method === "GET") return json(res, 200, sessionOf(one));
    if (path === "session" && method === "DELETE") {if (one.support) endSupport(one.support.token);sessions.delete(req.headers.authorization.slice(7));note(who, null, "sign_out");return res.writeHead(204).end();}
    if (path === "support" && method === "DELETE") {if (one.support) {note(who, one.support.workspaceId, "support_end", {viewed:one.support.viewed});endSupport(one.support.token);one.support = null;}return res.writeHead(204).end();}
    if (path === "support" && method === "POST") {
      const data = await body(req), c = open(data.companyId), mode = data.mode ?? "inspect";
      if (!c) return error(res, 404, "not_found", "Empresa não encontrada.");
      if (c.situation === "suspended") return error(res, 409, "support_suspended", "A empresa está suspensa.");
      if (mode === "operate" && !may(who, "operate")) return refuse(res);
      if (mode === "operate" && !(typeof data.reason === "string" && data.reason.length >= 5 && data.reason.length <= 240)) return error(res, 400, "invalid_request", "Conte o motivo, de 5 a 240 caracteres.");
      const target = data.personId ? c.crew.find(x => x.id === data.personId) : c.crew.find(x => x.role === "manager");
      if (!target) return error(res, 404, "not_found", "Pessoa não encontrada.");
      if (mode === "operate" && target.role === "seller" && !may(who, "operate")) return error(res, 409, "support_read_only", "A gestão pela visão do vendedor exige dono da ADM.");
      // Where the team goes is part of the request, and the conversation has to be of this company and visible to the person looked at.
      if (data.destination !== undefined && !["inicio", "whatsapps", "zoe", "conversa"].includes(data.destination)) return error(res, 400, "invalid_request", "Destino inválido.");
      if ((data.destination === "conversa") !== (data.conversationId !== undefined)) return error(res, 400, "invalid_request", "A conversa vai junto do destino \"conversa\".");
      if (data.conversationId !== undefined && !deskWaits(c).some(w => w.id === data.conversationId && (target.role === "manager" || w.sellerId === target.id))) return error(res, 404, "not_found", "Conversa não encontrada.");
      if (one.support) endSupport(one.support.token);
      const until = Date.now() + (/^rápido/i.test(data.reason ?? "") ? 4 * 60000 : 2 * 3600000), made = openSupport({company:c, person:target, mode, staffName:who.name, until, waits:deskWaits(c),manage:mode === "operate" && ["owner","account_manager"].includes(who.role)});
      one.support = {token:made.token, workspaceId:c.id, mode, expiresAt:new Date(until).toISOString(), viewed:{id:target.id, role:target.role}};
      note(who, c.id, "support_start", {viewed:one.support.viewed, reason:data.reason ?? null, route:data.destination ?? "inicio", target:data.conversationId ?? null});
      return json(res, 201, {token:made.token, workspace:{id:c.id, name:c.name}, person:{id:target.id, name:target.name, role:target.role}, mode, context:target.id + "/" + c.id, expiresAt:one.support.expiresAt, destination:{place:data.destination ?? "inicio", conversationId:data.conversationId ?? null}});
    }
    if (path === "companies" && method === "POST") {
      if (!may(who, "operate")) return refuse(res);
      const data = await body(req);
      if (control.signupUnset) return error(res, 409, "signup_unset", "O cadastro aberto ainda não tem os números definidos.");
      const c = company(data.name, "setup", {lines:0, inUse:0, people:0, noManager:true, fields:{trialLastDay:day(7), daysLeft:7}});
      const next = data.accountManagerId ? staff.find(x => x.id === data.accountManagerId && x.active) : null;
      if (next) c.manager = {id:next.id, name:next.name};
      if (data.phone) c.openingPhone = data.phone;
      const made = {id:randomUUID(), email:String(data.managerEmail).toLowerCase(), role:"manager", expiresAt:ago(-48), delivered:true, byTeam:true};
      c.invitations.push(made);c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Abriu a empresa", reason:"Convite ao primeiro gestor"});note(who, c.id, "company_open");
      return json(res, 201, {companyId:c.id, invitation:invitation(c, made)});
    }
    if (path === "people" && method === "GET") {
      const q = (url.searchParams.get("q") ?? "").toLowerCase(), by = url.searchParams.get("companyId"), role = url.searchParams.get("role"), suspended = url.searchParams.get("suspended") === "true";
      const found = new Map();for (const c of companies.values()) for (const one of c.crew) found.set(one.id, one);
      const items = [...found.values()].filter(one => (!q || one.name.toLowerCase().includes(q) || one.email.toLowerCase().includes(q)) && (!by || companies.get(by)?.crew.includes(one)) && (!role || one.role === role) && (!suspended || one.suspendedAt !== null))
        .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email)).map(one => personOf(one));
      return json(res, 200, {items, nextCursor:null});
    }
    const person_ = path.match(/^people\/([^/]+)\/(suspension|return|access|sessions|contact)$/);
    if (person_) {
      if (!may(who, "operate")) return refuse(res);
      const found = [...companies.values()].map(c => ({c, one:c.crew.find(x => x.id === person_[1])})).find(x => x.one);
      if (!found) return error(res, 404, "not_found", "Pessoa não encontrada.");
      const {c, one} = found;
      if(person_[2]==="contact"){
        if(!may(who,"team"))return refuse(res);
        if(req.method==="GET")return json(res,200,{email:one.email,phone:one.phone??null});
        const data=await body(req);
        if(!data.confirmed || !data.reason || one.email!==data.currentEmail || data.currentPhone!==(one.phone??null))return refuse(res);
        const phoneChanged=(one.phone??null)!==data.phone;
        one.phone=data.phone;
        return json(res,200,{emailPending:one.email!==data.email,phoneChanged});
      }
      if (person_[2] === "access") {note(who, c.id, "people_access", {target:one.id});return json(res, 202, {status:"accepted"});}
      if (person_[2] === "sessions") {note(who, c.id, "people_sessions", {target:one.id});return res.writeHead(204).end();}
      const data = await body(req);
      if (person_[2] === "suspension") {
        if (one.suspendedAt !== null) return error(res, 409, "already_so", "Já está assim.");
        if (one.role === "manager" && c.crew.filter(x => x.role === "manager" && x.suspendedAt === null).length === 1) return error(res, 409, "last_manager", "É o único gestor que pode entrar.");
        one.suspendedAt = new Date().toISOString();note(who, c.id, "people_suspend", {target:one.id, reason:data.reason});
      } else {
        if (one.suspendedAt === null) return error(res, 409, "already_so", "Já está assim.");
        one.suspendedAt = null;note(who, c.id, "people_return", {target:one.id, reason:data.reason});
      }
      return json(res, 200, personOf(one, c));
    }
    if (path === "reports" && method === "GET") {
      const days = Number(url.searchParams.get("days") ?? 30), by = url.searchParams.get("accountManagerId");
      const items = [...companies.values()].filter(c => !by || c.manager?.id === by).sort((a, b) => a.name.localeCompare(b.name)).map(c => {const r = reportOf(c, days);return {id:c.id, name:c.name, results:r.results, coverage:r.coverage, usage:{presence:null, usageMs:null, activePeople:r.usage.activePeople}};});
      return json(res, 200, {items, nextCursor:null});
    }
    // The desk of accounts: the same words and order as the V1, from what the V2 records.
    if (path === "desk" && method === "GET") {
      const scope = url.searchParams.get("scope") ?? "equipe", q = (url.searchParams.get("q") ?? "").toLowerCase();
      // The real API gives at most a hundred companies a page: more is refused, as it does.
      if (!["equipe", "minha", "operacao"].includes(scope) || Number(url.searchParams.get("limit") ?? 100) > 100) return error(res, 400, "invalid_request", "Consulta inválida.");
      const all = [...companies.values()].map(rowOf), mine = inScope(all, scope, who).filter(r => !q || r.account.name.toLowerCase().includes(q) || r.account.owner.name.toLowerCase().includes(q)).sort(deskOrder), {page, limit, shown} = pageOf(mine, url);
      // The sums leave out the accounts that are not in operation or have no WhatsApp connected, as the real API does (totalsOf in admin-desk.mjs).
      const waits = mine.filter(r => r.online && r.account.operational).flatMap(r => deskWaits(open(r.account.id)));
      const counting = q ? 0 : Math.max(0, control.deskPending ?? 0);if (counting) control.deskPending = counting - 1;
      return json(res, 200, {pending:counting, now:new Date().toISOString(), me:{id:who.id, name:who.name}, managers:staff.filter(x => ["owner", "account_manager"].includes(x.role) && x.active && x.activated).map(x => ({id:x.id, name:x.name})),
        scopes:{equipe:all.length, minha:inScope(all, "minha", who).length, operacao:inScope(all, "operacao", who).length},
        totals:{valorEmRiscoCents:sum(waits.filter(w => w.atRisk), w => w.valueCents), semValor:waits.filter(w => w.valueCents === null).length, leadsEmRisco:waits.filter(w => w.atRisk).length, esperando:waits.length, esperandoMais30:waits.filter(w => w.waitMinutes > 30).length, quentesEsperando:mine.some(r => r.account.numbers?.quentesEsperando != null) ? sum(mine, r => r.account.numbers?.quentesEsperando ?? 0) : null,
          conversas:sum(mine, r => r.account.numbers?.conversas), respondidas:mine.some(r => r.account.numbers) ? sum(mine, r => r.account.numbers?.respondidas) / mine.filter(r => r.account.numbers).length : null, vendas:sum(mine, r => r.account.numbers?.vendas), vendasHoje:sum(mine, r => r.account.numbers?.vendasHoje), valorVendasHojeCents:sum(mine, r => r.account.numbers?.valorVendasHojeCents) || null,
          maiorEspera:waits.length ? Math.max(...waits.map(w => w.waitMinutes)) : null, respostaMediana:14, contasAgir:mine.filter(r => r.tier === "agir").length, contasComPendencia:mine.filter(r => r.issues.length).length, contasSemLeitura:mine.filter(r => !r.account.zoe.readingAt).length},
        total:mine.length, page, limit, items:shown});
    }
    // One conversation inside the desk: the three roles read it, and every conversation delivered is a record of who saw it. Nothing here sends or changes anything of the customer, but the star.
    const talk_ = path.match(/^desk\/conversations\/([^/]+)(?:\/(messages|favorite))?$/);
    if (talk_) {
      if (talk_[2] === "favorite") {
        if (!may(who, "operate")) return refuse(res);
        if (!inbox_.find(talk_[1])) return error(res, 404, "not_found", "Conversa não encontrada.");
        inbox_.star(talk_[1], method === "PUT");note(who, inbox_.find(talk_[1]).c.id, method === "PUT" ? "conversation_star" : "conversation_unstar", {target:talk_[1]});return res.writeHead(204).end();
      }
      if (method === "GET") {
        const found = talk_[2] === "messages" ? inbox_.messagesRoute(talk_[1], url, who) : inbox_.conversationRoute(talk_[1], who);
        return found ? json(res, 200, found) : error(res, 404, "not_found", "Conversa não encontrada.");
      }
    }
    if (path === "desk/conversations" && method === "GET") {
      const p = url.searchParams, scope = p.get("scope") ?? "equipe", filter = p.get("filter") ?? "todos", order = p.get("order") ?? "urgencia";
      // The real API gives at most fifty a page.
      if (!["equipe", "minha", "operacao"].includes(scope) || !["todos", "mais30", "risco", "valor"].includes(filter) || !["urgencia", "valor"].includes(order) || Number(p.get("limit") ?? 50) > 50) return error(res, 400, "invalid_request", "Consulta inválida.");
      const rows = inScope([...companies.values()].map(rowOf), scope, who).filter(r => !p.get("companyId") || r.account.id === p.get("companyId"));
      let list = rows.flatMap(r => deskWaits(open(r.account.id))).filter(w => (!p.get("sellerId") || w.sellerId === p.get("sellerId")) && (filter === "todos" || (filter === "mais30" && w.waitMinutes > 30) || (filter === "risco" && w.atRisk) || (filter === "valor" && w.valueCents !== null)));
      list = list.sort(order === "valor" ? (a, b) => (b.valueCents ?? -1) - (a.valueCents ?? -1) : (a, b) => b.waitMinutes - a.waitMinutes);
      const {page, limit, shown} = pageOf(list, url);
      return json(res, 200, {total:list.length, page, limit, sellers:sellersOfWaits(list), items:shown.slice(0, 50).map(w => ({id:w.id, companyId:w.companyId, company:w.company, contact:w.contact, temperature:null, waitMinutes:w.waitMinutes, waitingSince:w.waitingSince, valueCents:w.valueCents, atRisk:w.atRisk, sellerId:w.sellerId, seller:w.seller, lineId:w.lineId, line:w.line, interest:null, why:w.why, lastMessage:w.lastMessage, step:null, riskCause:w.riskCause}))});
    }
    // The pending items of every client, with what the team did with each (the API's staff_attention_log): warned, a note, put off, taken back.
    if (path === "desk/pendencias") {
      const key = (c, k) => c + ":" + k, log = control.attentionLog ??= new Map(), now = Date.now();
      if (method === "POST") {
        if (!may(who, "operate")) return refuse(res);
        const b = await body(req), kinds = ["whatsapp_desconectado", "leitura_falhando", "leitura_atrasada", "zoe_desligada", "zoe_pausada", "plano_vencendo", "pedido_liberacao", "plano_vencido", "dono_ausente", "sem_gerente"];
        const keys = Object.keys(b ?? {}), said = typeof b?.note === "string" ? b.note.trim() : null;
        if (!b || keys.some(k => !["companyId", "kind", "action", "note", "hours"].includes(k)) || !kinds.includes(b.kind) || !["avisado", "nota", "adiado", "retomado"].includes(b.action) || (b.action === "adiado") !== (b.hours !== undefined) || (b.hours !== undefined && ![4, 24, 72, 168].includes(b.hours)) || (b.note !== undefined && (!said || said.length > 500))) return error(res, 400, "invalid_request", "Confira os dados.");
        if (b.action === "nota" && !said) return error(res, 400, "note_required", "Escreva a anotação.");
        if (!companies.has(b.companyId)) return error(res, 404, "not_found", "Registro indisponível neste acesso.");
        const entry = {id:String(Math.round(now) + log.size), action:b.action, note:said || null, until:b.action === "adiado" ? new Date(now + b.hours * 3600000).toISOString() : null, source:"equipe", by:who.name, at:new Date(now).toISOString()};
        log.set(key(b.companyId, b.kind), [entry, ...(log.get(key(b.companyId, b.kind)) ?? [])].slice(0, 5));note(who, b.companyId, "attention_" + b.action, {reason:b.kind});
        return json(res, 201, entry);
      }
      if (method === "GET") {
        const p = url.searchParams, scope = p.get("scope") ?? "equipe", estado = p.get("estado") ?? "abertas", sev = p.get("severidade"), q = (p.get("q") ?? "").toLowerCase();
        if (!["equipe", "minha", "operacao"].includes(scope) || !["abertas", "adiadas", "todas"].includes(estado) || (sev && !["alta", "media"].includes(sev))) return error(res, 400, "invalid_request", "Consulta inválida.");
        const stateOf = history => {const last = history.find(e => e.action !== "nota");
          if (!last || last.action === "retomado" || (last.action === "adiado" && Date.parse(last.until) <= now)) return {state:"nova", since:null, until:null};
          return last.action === "adiado" ? {state:"adiada", since:last.at, until:last.until} : {state:"avisada", since:last.at, until:null};};
        const weight = {nova:0, avisada:1, adiada:2};
        const every = inScope([...companies.values()].map(rowOf), scope, who).sort(deskOrder).flatMap(r => {const seen = new Set();return r.issues.flatMap(i => {
          if (seen.has(i.kind)) return [];seen.add(i.kind);const same = r.issues.filter(x => x.kind === i.kind).length, history = log.get(key(r.account.id, i.kind)) ?? [];
          return [{id:key(r.account.id, i.kind), companyId:r.account.id, company:r.account.name, tier:r.tier, managerId:r.account.managerId, managerName:r.account.managerName, owner:{name:r.account.owner.name, phone:r.account.owner.phone},
            kind:i.kind, severity:i.severity, title:same > 1 ? same + " WhatsApps desconectados" : i.title, detail:i.detail, destination:i.destination ?? null, actionLabel:i.actionLabel, ...stateOf(history), history}];});})
          .filter(i => !q || (i.company + " " + i.owner.name + " " + i.title).toLowerCase().includes(q)).sort((a, b) => weight[a.state] - weight[b.state] || Number(b.severity === "alta") - Number(a.severity === "alta"));
        const open = every.filter(i => i.state !== "adiada"), shown = (estado === "abertas" ? open : estado === "adiadas" ? every.filter(i => i.state === "adiada") : every).filter(i => !sev || i.severity === sev);
        return json(res, 200, {now:new Date(now).toISOString(), me:{id:who.id, name:who.name}, counts:{abertas:open.length, alta:open.filter(i => i.severity === "alta").length, novas:open.filter(i => i.state === "nova").length,
          avisadas:open.filter(i => i.state === "avisada").length, adiadas:every.length - open.length, contas:new Set(open.map(i => i.companyId)).size}, items:shown.slice(0, 200), total:shown.length});
      }
    }
    if (path === "desk/wallets" && method === "GET") {
      const rows = [...companies.values()].map(rowOf), managers = staff.filter(x => ["owner", "account_manager"].includes(x.role) && x.active && x.activated);
      const wallet = (manager, active) => {
        const mine = rows.filter(r => r.account.managerId === (manager?.id ?? null));
        return {manager:manager ? {id:manager.id, name:manager.name} : null, active, clients:mine.length, leadsEmRisco:sum(mine, r => r.account.numbers?.leadsEmRisco), esperando:sum(mine, r => r.account.numbers?.esperando),
          companies:mine.map(r => ({id:r.account.id, name:r.account.name, tier:r.tier, online:r.online, operational:r.account.operational, leadsEmRisco:r.account.numbers?.leadsEmRisco ?? null, esperando:r.account.numbers?.esperando ?? null}))};
      };
      const loose = wallet(null, true), known = new Set(managers.map(x => x.id)), former = new Map();
      for (const r of rows) if (r.account.managerId && !known.has(r.account.managerId)) former.set(r.account.managerId, {id:r.account.managerId, name:r.account.managerName ?? "Fora da equipe"});
      return json(res, 200, {me:who.id, items:[...(loose.clients ? [loose] : []), ...managers.map(x => wallet(x, true)), ...[...former.values()].map(x => wallet(x, false))]});
    }
    if (path === "desk/results" && method === "GET") {
      const p = url.searchParams, days = p.get("days") ?? "30", filter = p.get("filter") ?? "all", sort = p.get("sort") ?? "risk", direction = p.get("direction") ?? "desc", manager = p.get("manager") ?? "all", q = (p.get("q") ?? "").toLowerCase();
      if (!["7", "30", "90"].includes(days) || !["all", "risk", "won", "stale", "syncing"].includes(filter) || !["name", "known", "risk", "won", "usage"].includes(sort) || !["asc", "desc"].includes(direction)) return error(res, 400, "invalid_request", "Consulta inválida.");
      const period = people_.periodOf(p), usage = new Map(people_.usageCompaniesRoute(url,true).map(c=>[c.id,c]));
      const items = [...companies.values()].filter(c => (!q || c.name.toLowerCase().includes(q)) && (manager === "all" || (manager === "unassigned" ? !c.manager : c.manager?.id === manager))).map(c => {
        const rep = reportOf(c, period.span), numbers = numbersOf(c), reading = c.lastReadingAt, stale = !!reading && Date.now() - Date.parse(reading) > 36 * 3600000, f = weight(c);
        return {id:c.id, name:c.name, enabled:c.situation!=='suspended',billingTargets:may(who,'team')?internalConsole.targets(c.id):null, managerId:c.manager?.id ?? null, managerName:c.manager?.name ?? null, knownCents:numbers ? Math.round(Number(rep.results.open.amountCents) * f) : null, riskCents:numbers?.valorEmRiscoCents ?? null, readingAt:reading, stale, syncing:attention.some(x => x.companyId === c.id && x.active), memberCount:c.crew.length,
          wonCents:String(Math.round(Number(rep.results.won.amountCents) * f)), sales:Math.round(rep.results.won.count * f), withoutAmount:rep.results.won.withoutAmount, usageMs:usage.get(c.id)?.usageMs ?? null, activeUsers:usage.get(c.id)?.activeUsers ?? null};
      }).filter(x => filter === "all" || (filter === "risk" && (x.riskCents ?? 0) > 0) || (filter === "won" && x.sales > 0) || (filter === "stale" && x.stale) || (filter === "syncing" && x.syncing));
      const key = {name:x => x.name, known:x => x.knownCents ?? -1, risk:x => x.riskCents ?? -1, usage:x => x.usageMs ?? -1, won:x => Number(x.wonCents)}[sort], sign = direction === "asc" ? 1 : -1;
      items.sort((a, b) => sort === "name" ? sign * a.name.localeCompare(b.name) : sign * (key(a) - key(b)) || a.name.localeCompare(b.name));
      const {page, limit, shown} = pageOf(items, url), daily = Array.from({length:period.span}, (_, i) => ({day:new Date(Date.parse(period.from)+86400000*i).toISOString().slice(0,10), wonCents:String(1000 * ((i * 37) % 11) * 100), sales:(i * 3) % 5}));
      return json(res, 200, {days:period.all?null:period.span, total:items.length, page, limit, items:shown, daily, summary:{accounts:items.length, knownCents:sum(items, x => x.knownCents) || null, knownAccounts:items.filter(x => x.knownCents !== null).length, riskCents:sum(items, x => x.riskCents) || null, riskAccounts:items.filter(x => (x.riskCents ?? 0) > 0).length,
        wonCents:String(sum(items, x => Number(x.wonCents))), sales:sum(items, x => x.sales), usageMs:items.some(x=>x.usageMs!==null)?sum(items,x=>x.usageMs):null, stale:items.filter(x => x.stale).length, noReading:items.filter(x => !x.readingAt).length}});
    }
    const sales_ = path.match(/^companies\/([^/]+)\/sales$/), attendance_ = path.match(/^companies\/([^/]+)\/attendance$/);
    if (sales_ && method === "GET") {
      const c = open(sales_[1]), days = url.searchParams.get("days") ?? "30";
      if (!c) return error(res, 404, "not_found", "Empresa não encontrada.");
      if (!["7", "30", "90"].includes(days)) return error(res, 400, "invalid_request", "Consulta inválida.");
      const period = people_.periodOf(url.searchParams), won = reportOf(c, period.span).results.won, f = weight(c), list = Array.from({length:Math.round(won.count * f)}, (_, i) => ({conversationId:randomUUID(), contact:contacts[(hashOf(c.name) + i) % contacts.length], line:c.lines[0]?.name ?? "—", amountCents:i < won.withoutAmount ? null : String(Math.round(Number(won.amountCents) / Math.max(1, won.count - won.withoutAmount))), confirmedAt:new Date(Date.parse(period.to)+43200000-86400000*(i%period.span)).toISOString(), confirmedBy:c.crew[0]?.name ?? null})), {page, limit, shown} = pageOf(list, url);
      return json(res, 200, {days:period.all?null:period.span, page, limit:Math.min(limit, 25), total:list.length, items:shown.slice(0, 25)});
    }
    if (attendance_ && method === "GET") {
      const c = open(attendance_[1]), days = url.searchParams.get("days") ?? "30";
      if (!c) return error(res, 404, "not_found", "Empresa não encontrada.");
      if (!["7", "30", "90"].includes(days)) return error(res, 400, "invalid_request", "Consulta inválida.");
      const measured = c.lines.some(x => x.lastReadingAt), seed = hashOf(c.name), k = Number(days) / 30, out = Math.round((260 + seed % 90) * k), inn = Math.round((310 + seed % 120) * k);
      const style = {messages:out + inn, conversations:Math.round(40 * k), inbound:inn, outbound:out, outboundDays:Math.min(Number(days), 24), firstMessageAt:ago(24 * Number(days) - 3), lastMessageAt:ago(1), messagesPerBurst:measured ? 1.8 : null, messagesPerConversation:measured ? 7.4 : null, textLength:measured ? 62 : null, formats:null,
        weekdays:Array.from({length:7}, (_, i) => ({day:i, outbound:Math.round(out / 7 * (i === 0 || i === 6 ? .4 : 1.2))})), hours:Array.from({length:12}, (_, i) => ({hour:8 + i, outbound:Math.round(out / 12 * (i < 2 || i > 9 ? .5 : 1.15))}))};
      const pace = measured && c.situation !== "setup" ? {status:seed % 4 === 0 ? "provisorio" : "pronto", countedBy:"business", timezone:"America/Sao_Paulo", hasHours:true, truncated:false, messages:style.messages, conversations:style.conversations, measuredAt:ago(2), window:{from:ago(24 * Number(days)), to:ago(0)},
        first:{minutes:6 + seed % 9, median:5 + seed % 7, confidence:"alta", samples:30, conversations:style.conversations, days:Number(days)}, continuation:{minutes:11 + seed % 12, median:9 + seed % 10, confidence:"média", samples:90, conversations:style.conversations, days:Number(days)}} : null;
      return json(res, 200, {companyId:c.id, days:Number(days), from:ago(24 * Number(days)), timezone:"America/Sao_Paulo", style, pace, summary:pace ? {paragraphs:["A loja responde a primeira mensagem em cerca de " + pace.first.minutes + " minutos dentro do expediente.", "Depois do primeiro retorno, responde em cerca de " + pace.continuation.minutes + " minutos."], firstResponse:pace.first.minutes, continuationResponse:pace.continuation.minutes, aboveUsual:deskWaits(c).filter(w => w.waitMinutes > 30).length, timeBasis:"horário da loja", source:"leituras dos últimos " + days + " dias"} : null,
        waiting:pace ? {total:deskWaits(c).length, above:deskWaits(c).filter(w => w.waitMinutes > 30).length, within:deskWaits(c).filter(w => w.waitMinutes <= 30).length, insufficient:0} : null});
    }
    if (path === "engine" && method === "GET") return json(res, 200, engineOf());
    if (path === "motor" && method === "GET") {const span = url.searchParams.get("span") ?? "1h";if (!["15m", "1h", "24h"].includes(span)) return error(res, 400, "invalid_request", "Consulta inválida.");return json(res, 200, motorNow().now(span, engineOf()));}
    if (path === "motor/calls" && method === "GET") return json(res, 200, motorNow().log(url.searchParams));
    if (path === "attention" && method === "GET") return json(res, 200, {items:attention.filter(x => !url.searchParams.get("companyId") || x.companyId === url.searchParams.get("companyId")), nextCursor:null});
    const reset = path.match(/^team\/([^/]+)\/factor-reset$/);
    if (reset && method === "POST") {
      if (!may(who, "team")) return refuse(res);
      const row = staff.find(x => x.id === reset[1]), data = await body(req);
      if (!row) return error(res, 404, "not_found", "Pessoa não encontrada.");
      if (row.id === who.id) return error(res, 409, "staff_self", "Ninguém mexe em si.");
      row.factor = null;dropStaff(row);note(who, null, "factor_reset", {target:row.id, reason:data.reason});
      return json(res, 200, person(row));
    }
    if (path === "team/managers" && method === "GET") return json(res, 200, {items:staff.filter(x => x.active && x.activated && may(x, "operate")).map(x => ({id:x.id, name:x.name}))});
    if (path === "companies" && method === "GET") {
      const q = (url.searchParams.get("q") ?? "").toLowerCase(), situation = url.searchParams.get("situation"), requests = url.searchParams.get("requests"), by = url.searchParams.get("accountManagerId");
      const items = [...companies.values()].filter(c => (!q || [c.name, ...c.crew.flatMap(x => [x.name, x.email])].some(text => text.toLowerCase().includes(q))) && (!situation || c.situation === situation) && (!requests || c.request?.state === "open") && (!by || c.manager?.id === by)).sort((a, b) => a.name.localeCompare(b.name));
      return json(res, 200, {items:items.map(view), nextCursor:null});
    }
    const id = path.match(/^companies\/([^/]+)(?:\/(.*))?$/);
    if (id) {
      const c = open(id[1]), rest = id[2] ?? "";
      if (!c) return error(res, 404, "not_found", "Empresa não encontrada.");
      if (!rest && method === "GET") return json(res, 200, file(c));
      if (!may(who, "see")) return refuse(res);
      if (!rest && method === "PATCH") {
        if (!may(who, "money")) return refuse(res);
        const data = await body(req);
        if ("accountManagerId" in data) {
          const next = data.accountManagerId === null ? null : staff.find(x => x.id === data.accountManagerId && x.active && may(x, "operate"));
          if (data.accountManagerId !== null && !next) return error(res, 409, "manager_absent", "Essa pessoa não cuida de contas.");
          c.manager = next ? {id:next.id, name:next.name} : null;c.history.unshift({at:new Date().toISOString(), actor:who.name, action:next ? "Responsável: " + next.name : "Sem responsável", reason:""});
          note(who, c.id, "company_manager", {target:next?.id});
        }
        if (data.name) {c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Mudou o nome para " + data.name, reason:""});c.name = data.name;note(who, c.id, "company_change");}
        if (data.phone) {c.openingPhone = data.phone;note(who, c.id, "company_change");}
        if (data.contact) {
          const one = c.crew.find(x => x.id === data.contact.personId);
          if (!one) return error(res, 404, "not_found", "Pessoa não encontrada.");
          c.contactChoice = {personId:one.id, ...(data.contact.name ? {name:data.contact.name} : {}), ...(data.contact.phone ? {phone:data.contact.phone} : {})};note(who, c.id, "company_change");
        }
        return json(res, 200, file(c));
      }
      if (rest === "conversations" && method === "GET") {
        const p = url.searchParams;
        if ((p.get("filter") && !["em_risco", "esperando", "esperando_30", "todas", "intencao", "hoje", "vendas", "vendas_hoje", "resolvidos", "perdidos", "atividade_24h", "atividade_48h", "quentes_esperando", "quentes", "mornos", "frios", "sem_temperatura"].includes(p.get("filter"))) || (p.get("order") && !["recentes", "urgencia", "valor_em_risco", "valor_venda"].includes(p.get("order")))) return error(res, 400, "invalid_request", "Consulta inválida.");
        return json(res, 200, inbox_.inboxRoute(c, url, who));
      }
      if (rest === "report" && method === "GET") return json(res, 200, reportOf(c, Number(url.searchParams.get("days") ?? 30)));
      if (rest === "invitations" && method === "GET") return json(res, 200, {items:c.invitations});
      if (rest === "invitations" && method === "POST") {
        if (!may(who, "operate")) return refuse(res);
        const data = await body(req), made = {id:randomUUID(), email:String(data.email).toLowerCase(), role:data.role, expiresAt:ago(-48), delivered:true, byTeam:true};
        c.invitations.unshift(made);note(who, c.id, "invitation_created");
        return json(res, 201, invitation(c, made));
      }
      const invite = rest.match(/^invitations\/([^/]+)(\/resend)?$/);
      if (invite) {
        if (!may(who, "operate")) return refuse(res);
        const one = c.invitations.find(x => x.id === invite[1]);
        if (!one) return error(res, 404, "not_found", "Convite não encontrado.");
        if (method === "DELETE") {c.invitations = c.invitations.filter(x => x !== one);note(who, c.id, "invitation_canceled");return res.writeHead(204).end();}
        if (invite[2] && method === "POST") {Object.assign(one, {id:randomUUID(), expiresAt:ago(-48), delivered:true, byTeam:true});note(who, c.id, "invitation_resent");return json(res, 201, invitation(c, one));}
      }
      const member = rest.match(/^people\/([^/]+)\/(role|removal)$/);
      if (member) {
        if (!may(who, "operate")) return refuse(res);
        const one = c.crew.find(x => x.id === member[1]), data = await body(req);
        if (!one) return error(res, 404, "not_found", "Pessoa não encontrada.");
        if (c.situation === "suspended") return error(res, 409, "support_suspended", "A empresa está suspensa.");
        const managers = c.crew.filter(x => x.role === "manager" && x.suspendedAt === null);
        if (member[2] === "role") {
          if (data.role === one.role) return error(res, 409, "already_so", "Já está assim.");
          if (one.role === "manager" && managers.length === 1) return error(res, 409, "last_manager", "É o único gestor.");
          if (data.role === "manager" && !one.occupies && c.access !== null && c.inUse >= c.access) return error(res, 409, "seat_unavailable", "Não há acesso livre.");
          one.role = data.role;note(who, c.id, "member_role", {target:one.id, reason:data.reason});
          return json(res, 200, personOf(one));
        }
        if (one.role === "manager" && managers.length === 1) return error(res, 409, "last_manager", "É o único gestor.");
        const own = c.lines.filter(x => x.type === "own" && x.members.some(m => m.id === one.id));
        c.crew = c.crew.filter(x => x !== one);c.inUse = Math.max(0, c.inUse - 1);people_.departed(one, c);
        for (const line of c.lines) line.members = line.members.filter(m => m.id !== one.id);
        note(who, c.id, "member_remove", {target:one.id, reason:data.reason});
        return json(res, 200, {userId:one.id, lines:own.map(x => ({connectionId:x.id, name:x.name, state:(data.keepConnected ?? []).includes(x.id) ? "kept" : "disconnected"}))});
      }
      const joining = rest.match(/^lines\/([^/]+)\/members\/([^/]+)$/);
      if (joining) {
        if (!may(who, "operate")) return refuse(res);
        const line = c.lines.find(x => x.id === joining[1]), one = c.crew.find(x => x.id === joining[2]);
        if (!line || !one) return error(res, 404, "not_found", "Linha ou pessoa não encontrada.");
        if (c.situation === "suspended") return error(res, 409, "support_suspended", "A empresa está suspensa.");
        if (method === "PUT") {if (!line.members.some(m => m.id === one.id)) line.members.push({id:one.id, name:one.name});note(who, c.id, "line_join", {target:one.id});return json(res, 200, file(c));}
        if (method === "DELETE") {line.members = line.members.filter(m => m.id !== one.id);note(who, c.id, "line_leave", {target:one.id});return res.writeHead(204).end();}
      }
      const engineLine = rest.match(/^lines\/([^/]+)\/(reading|daily)$/);
      if (engineLine && method === "POST") {
        if (!may(who, "operate")) return refuse(res);
        const line = c.lines.find(x => x.id === engineLine[1]), data = await body(req);
        if (!line) return error(res, 404, "not_found", "Linha não encontrada.");
        if (engineLine[2] === "reading") {
          const item = attention.find(x => x.lineId === line.id);if (item) item.active = true;note(who, c.id, "reading_request", {reason:data.reason});
          return json(res, 202, {id:randomUUID(), connectionId:line.id, status:"queued", progress:0, report:null, error:null, hold:null, reconcileHours:null, createdAt:new Date().toISOString()});
        }
        note(who, c.id, data.enabled ? "daily_resume" : "daily_pause", {reason:data.reason});
        return json(res, 200, {connectionId:line.id, enabled:data.enabled, localTime:"06:00", timeZone:"America/Sao_Paulo", version:2, nextRunAt:data.enabled ? ago(-18) : null, lastEvaluatedAt:ago(2), lastDecision:"queued", lastDiagnosticId:null});
      }
      if (rest === "payments" && method === "POST") {
        if (!may(who, "money")) return refuse(res);
        const data = await body(req);
        if (stale(res, c, data)) return;
        if (c.situation === "exempt") return error(res, 409, "exempt", "A empresa é isenta.");
        if (data.lastDay < day(0)) return error(res, 409, "past_day", "O último dia já passou.");
        if (data.lastDay > day(400)) return error(res, 409, "too_far", "Esse dia está longe demais.");
        if (c.paidDay && data.lastDay < c.paidDay) return error(res, 409, "shorter", "A data é menor que a atual.");
        const made = {id:paymentNumber++, access:data.access, paidDay:data.lastDay, actor:who.name, reason:data.reason, note:data.note ?? null, at:new Date().toISOString(), undoneAt:null, undoneBy:null, undoneReason:null};
        befores.set(made.id, {paidDay:c.paidDay, access:c.access, situation:c.situation, trialLastDay:c.trialLastDay, daysLeft:c.daysLeft});c.payments.unshift(made);
        Object.assign(c, {paidDay:data.lastDay, access:data.access, situation:"invoiced", trialLastDay:null, daysLeft:null, version:c.version + 1});
        if (c.request?.state === "open") c.request = {...c.request, state:"released", changedAt:new Date().toISOString()};
        c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Liberou " + data.access + " acessos até " + data.lastDay, reason:data.reason});
        note(who, c.id, "payment_release", {reason:data.reason});return json(res, 201, file(c));
      }
      const undo = rest.match(/^payments\/(\d+)\/undo$/);
      if (undo && method === "POST") {
        if (!may(who, "money")) return refuse(res);
        const data = await body(req), last = c.payments[0], one = c.payments.find(x => String(x.id) === undo[1]);
        if (stale(res, c, data)) return;
        if (!one) return error(res, 404, "not_found", "Pagamento não encontrado.");
        if (one.undoneAt) return error(res, 409, "already_undone", "Esse pagamento já foi desfeito.");
        if (last !== one) return error(res, 409, "not_last", "Só o último pagamento pode ser desfeito.");
        Object.assign(one, {undoneAt:new Date().toISOString(), undoneBy:who.name, undoneReason:data.reason});
        Object.assign(c, {...befores.get(one.id), version:c.version + 1});
        c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Desfez o pagamento", reason:data.reason});
        note(who, c.id, "payment_undo", {reason:data.reason});return json(res, 200, file(c));
      }
      const decline = rest.match(/^requests\/([^/]+)\/decline$/);
      if (decline && method === "POST") {
        if (!may(who, "money")) return refuse(res);
        const data = await body(req);
        if (!c.request || c.request.id !== decline[1] || c.request.state !== "open") return error(res, 404, "not_found", "Não há pedido aberto.");
        c.request = {...c.request, state:"declined", changedAt:new Date().toISOString()};
        c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Recusou o pedido de liberação", reason:data.reason});
        note(who, c.id, "request_decline", {reason:data.reason});return json(res, 200, file(c));
      }
      if (rest === "status" && method === "POST") {
        const data = await body(req), power = ["exempt", "unexempt"].includes(data.change) ? "exempt" : "money";
        if (!may(who, power)) return refuse(res);
        if (stale(res, c, data)) return;
        const wanted = {suspend:"suspended", unsuspend:c.paidDay ? "invoiced" : "trial", exempt:"exempt", unexempt:c.paidDay ? "invoiced" : "trial"}[data.change];
        if (c.situation === wanted || (data.change === "unsuspend" && c.situation !== "suspended") || (data.change === "unexempt" && c.situation !== "exempt")) return error(res, 409, "already_so", "A empresa já está assim.");
        c.situation = wanted;c.version++;c.history.unshift({at:new Date().toISOString(), actor:who.name, action:{suspend:"Suspendeu a empresa", unsuspend:"Reativou a empresa", exempt:"Isentou a empresa", unexempt:"Tirou a isenção"}[data.change], reason:data.reason});
        note(who, c.id, "company_" + data.change, {reason:data.reason});return json(res, 200, file(c));
      }
    }
    if (path === "trials") {
      if (method === "GET") return json(res, 200, trials());
      const data = await body(req);
      if (!may(who, "exempt")) return refuse(res);
      if (data.paused && control.paused) return error(res, 409, "already_paused", "As leituras já estão pausadas.");
      if (!data.paused && !control.paused) return error(res, 409, "not_paused", "As leituras não estão pausadas.");
      control.paused = data.paused;note(who, null, data.paused ? "trials_pause" : "trials_resume", {reason:data.reason});return json(res, 200, trials());
    }
    // The values of the proposal: the owner and the manager read and change them, the viewer does not even read. Nothing is written here until someone puts it.
    if (path === "proposal-terms") {
      if (!may(who, "operate")) return refuse(res);
      if (method === "GET") return json(res, 200, proposalTerms);
      if (method === "PUT") {
        const data = await body(req), keys = ["adesaoCents", "mensalidadeCents", "mesesMensalidade", "metaAdesaoCents", "metaMensalidadeCents"];
        const valid = value => value === null || (Number.isInteger(value) && value >= 1);
        if (!keys.every(key => key in data && valid(data[key])) || !Number.isInteger(data.version) || data.mesesMensalidade > 120 || keys.some(key => data[key] > 100000000000) || Object.keys(data).length !== keys.length + 1) return error(res, 400, "invalid_request", "Confira os valores.");
        if (data.version !== proposalTerms.version) return error(res, 409, "stale_proposal_terms", "Os valores mudaram enquanto você olhava.");
        if (keys.every(key => data[key] === proposalTerms[key])) return json(res, 200, proposalTerms);
        proposalTerms = {...Object.fromEntries(keys.map(key => [key, data[key]])), version:proposalTerms.version + 1};
        note(who, null, "proposal_terms", {target:String(proposalTerms.version)});return json(res, 200, proposalTerms);
      }
    }
    // Who is in the companies and what they won: everyone of the team reads; changing a name is for the owner and the manager.
    // The panels: everyone of the team reads them. The same list of runs serves Processamentos and, with status=attention, Erros e alertas.
    if (path === "overview" && method === "GET") return json(res, 200, panels_.overviewRoute(url));
    if (path === "zoe" && method === "GET") return json(res, 200, panels_.zoeRoute(url));
    if (path === "runs" && method === "GET") return json(res, 200, panels_.runsRoute(url));
    const run_ = path.match(/^runs\/([^/]+)$/);
    if (run_ && method === "GET") {const found = panels_.runRoute(run_[1]);return found ? json(res, 200, found) : error(res, 404, "not_found", "Processamento não encontrado.");}
    if (path === "usage/support" && method === "GET") {
      if (!may(who, "team")) return error(res,403,"forbidden","Sem acesso.");
      return json(res,200,{label:"Período selecionado",items:[owner,manager].map((p,i)=>({
        id:p.id,name:p.name,sessions:i+1,operatingSessions:i,actions:i*3,accounts:1,connectedMs:(i+1)*600000
      }))});
    }
    if (path === "usage" && method === "GET") return json(res, 200, people_.usageRoute(url));
    if (path === "usage/companies" && method === "GET") return json(res, 200, people_.usageCompaniesRoute(url));
    if (path === "presence" && method === "GET") return json(res, 200, people_.presenceRoute());
    const access_ = path.match(/^companies\/([^/]+)\/accesses$/);
    if (access_ && method === "GET") {const found = people_.accessesRoute(access_[1], url);return found ? json(res, 200, found) : error(res, 404, "not_found", "Empresa não encontrada.");}
    if (path === "users" && method === "GET") return json(res, 200, people_.usersRoute(url));
    if (path === "gains" && method === "GET") return json(res, 200, people_.gainsRoute(url));
    const user_ = path.match(/^users\/([^/]+)$/);
    if (user_ && method === "GET") {const found = people_.fileRoute(user_[1], url);return found ? json(res, 200, found) : error(res, 404, "not_found", "Pessoa não encontrada.");}
    if (user_ && method === "PATCH") {
      if (!may(who, "operate")) return refuse(res);
      const data = await body(req);
      if (typeof data.name !== "string" || data.name.trim().length < 2 || data.name.length > 120 || Object.keys(data).length !== 1) return error(res, 400, "invalid_request", "Confira o nome.");
      return people_.rename(user_[1], data.name.trim(), who, note) ? res.writeHead(204).end() : error(res, 404, "not_found", "Pessoa não encontrada.");
    }
    if (path === "audit" && method === "GET") {
      const wanted = url.searchParams.get("companyId"), reads = url.searchParams.get("reads") === "true";
      if (!wanted && !may(who, "team")) return refuse(res);
      const start = Number(url.searchParams.get("cursor") ?? 0) || 0, rows = audit.filter(x => (!wanted || x.workspaceId === wanted) && (x.action === "desk_read") === reads);
      return json(res, 200, {items:rows.slice(start, start + 20), nextCursor:rows.length > start + 20 ? String(start + 20) : null});
    }
    if (path === "team" || path.startsWith("team/")) {
      if (!may(who, "team")) return refuse(res);
      if (path === "team" && method === "GET") return json(res, 200, {items:staff.map(person), ...(control.adminRole ? {roles:["owner", "admin", "account_manager", "viewer"]} : {})});
      if (path === "team" && method === "POST") {
        const data = await body(req);
        if (staff.some(x => x.email === String(data.email).toLowerCase())) return error(res, 409, "staff_exists", "Esse e-mail já está na equipe.");
        const row = {id:randomUUID(), name:data.name, email:String(data.email).toLowerCase(), password:null, role:data.role, active:true, activated:false, createdAt:new Date().toISOString(), code:code()};
        staff.push(row);note(who, null, "staff_create", {target:row.id});return json(res, 201, {person:person(row), code:row.code, codeExpiresAt:new Date(Date.now() + 86400000).toISOString()});
      }
      const target = path.match(/^team\/([^/]+)(\/code)?$/), row = target && staff.find(x => x.id === target[1]);
      if (!row) return error(res, 404, "not_found", "Pessoa não encontrada.");
      if (row.id === who.id) return error(res, 409, "staff_self", "Ninguém mexe em si.");
      if (method === "PATCH") {
        const data = await body(req);
        if (data.role) row.role = data.role;
        if (typeof data.active === "boolean") row.active = data.active;
        dropStaff(row);note(who, null, "staff_change", {target:row.id});return json(res, 200, person(row));
      }
      if (target[2] && method === "POST") {
        row.code = code();row.activated = false;row.password = null;dropStaff(row);note(who, null, "staff_code", {target:row.id});
        return json(res, 201, {person:person(row), code:row.code, codeExpiresAt:new Date(Date.now() + 86400000).toISOString()});
      }
    }
    return error(res, 404, "not_found", "Operação indisponível.");
  }
  const control = {paused:false, signupUnset:false, fullReading:false};
  // Every conversation of the desk that is delivered is kept as "who saw it", once an hour for each person, conversation and way of seeing it.
  const noteRead = (who, c, conv, route) => {if (!audit.some(x => x.action === "desk_read" && x.staff.id === who.id && x.target === conv.id && x.route === route && Date.now() - Date.parse(x.at) < 3600000)) note(who, c.id, "desk_read", {route, target:conv.id});};
  const inbox_ = createInbox({companies, deskWaits, hashOf, ago, audit, noteRead, full:() => control.fullReading});
  const people_ = createUsers({companies, audit, hashOf, ago, reportOf:(c, days) => reportOf(c, days), numbersOf:c => numbersOf(c), weight:c => weight(c), reviewing:c => attention.some(x => x.companyId === c.id && !x.active)});
  let proposalTerms = {adesaoCents:null, mensalidadeCents:null, mesesMensalidade:null, metaAdesaoCents:null, metaMensalidadeCents:null, version:0};
  const invitation = (c, one) => ({id:one.id, workspaceId:c.id, email:one.email, role:one.role, expiresAt:one.expiresAt, deliveryStatus:one.delivered ? "delivered" : "pending"});
  const personOf = one => ({id:one.id, name:one.name, email:one.email, suspendedAt:one.suspendedAt,
    companies:[...companies.values()].filter(c => c.crew.includes(one)).map(c => ({id:c.id, name:c.name, role:one.role, occupies:one.occupies, lines:c.lines.filter(x => x.members.some(m => m.id === one.id)).map(({id, name, type, status}) => ({id, name, type, status}))}))});
  // What the V2 records of a company: what is not recorded comes null, never zero.
  const weight = c => 0.5 + (hashOf(c.name) % 150) / 100;
  const reportOf = (c, days) => {
    const k = days / 30, n = Math.round, connected = c.lines.filter(x => x.status === "connected").length;
    return {companyId:c.id, days, since:ago(24 * days),
      results:{won:{count:n(6 * k), amountCents:String(n(187500 * k)), withoutAmount:n(k)}, toConfirm:2, lost:n(3 * k), resolved:n(5 * k), open:{count:12, amountCents:"1425000", withoutAmount:1, waitingSeller:3}},
      coverage:{lines:c.lines.length, linesRead:connected, readings:connected * n(2 * k), conversations:connected ? 148 : 0, read:connected ? 140 : 0, changedSince:connected ? 9 : 0, neverRead:connected ? 8 : 0, inconclusive:connected ? 3 : 0, lastReadingAt:c.lastReadingAt},
      usage:{presence:null, usageMs:null, activePeople:Math.max(0, c.crew.length - 1), people:c.crew.map((one, i) => ({id:one.id, name:one.name, role:one.role, lastActionAt:i === c.crew.length - 1 && c.crew.length > 2 ? null : ago(3 + i),
        actions:i === c.crew.length - 1 && c.crew.length > 2 ? 0 : n((40 - i * 7) * k), outcomes:n(4 * k), confirmations:one.role === "manager" ? n(3 * k) : 0, messages:n(30 * k), returns:n(5 * k), focusRounds:n(2 * k), focusMs:n(1800000 * k), zoeQuestions:n(6 * k)}))}};
  };
  const engineOf = () => {
    const list = [...companies.values()], sum = key => list.reduce((total, c) => total + (c.engine?.[key] ?? 0), 0);
    return {at:new Date().toISOString(), queued:3, running:2, stalled:1, held:2, oldestWaitingAt:ago(2), failedDay:1, completedDay:14, spentMicros:"48200000", medianSeconds:95, medianWaitSeconds:20, holds:{trial_paused:1, line_without_member:1},
      companies:list.slice(0, 4).map((c, i) => ({id:c.id, name:c.name, queued:i === 0 ? 2 : i === 1 ? 1 : 0, running:i === 2 ? 1 : 0, stalled:i === 3 ? 1 : 0, held:i === 1 ? 1 : 0, oldestWaitingAt:i < 2 ? ago(2 - i) : null, failedDay:i === 2 ? 1 : 0, completedDay:5 - i, spentMicros:String(c.ai.spentMicros)}))};
  };
  const attention = [];
  const brisa = [...companies.values()].find(x => x.name === "Brisa Decor"), lima = [...companies.values()].find(x => x.name === "Estofados Lima");
  attention.push({id:randomUUID(), companyId:brisa.id, company:brisa.name, lineId:brisa.lines[1].id, line:brisa.lines[1].name, stage:"history", progress:40, attempts:3, error:"A leitura do histórico não terminou.", createdAt:ago(30), finishedAt:ago(29), active:false},
    {id:randomUUID(), companyId:lima.id, company:lima.name, lineId:lima.lines[0].id, line:lima.lines[0].name, stage:"reading", progress:75, attempts:2, error:null, createdAt:ago(8), finishedAt:ago(7), active:false});
  const panels_ = createPanels({companies, hashOf, ago, attention, audit, people:() => people_.everyone()});
  const trials = () => ({paused:control.paused, trials:[...companies.values()].filter(x => x.situation === "trial" || x.situation === "paused").length, running:control.paused ? 0 : 2, waiting:control.paused ? 3 : 1});
  // What the person's app shows next: always newer than the last code that was accepted.
  const codeFor = email => {const f = staff.find(x => x.email === email).factor;return totp(f.secret, 0, Math.max(f.lastStep, Math.floor(Date.now() / 30000) - 1) + 1);};
  // Only for the preview's script: a session of the team that is already past the second factor, for the person of that role. Nothing of this exists outside the preview.
  const enter = role => {
    // The ADM of the examples is born when someone asks for that role: the API does not have it yet, and no other test sees one more person in the team.
    if (role === "admin" && !staff.some(x => x.role === "admin")) {control.adminRole = true;staff.push({id:randomUUID(), name:"Bruna Reis", email:"bruna@equipe.test", password:"senha-da-equipe-4", role, active:true, activated:true, createdAt:ago(24 * 30), code:null, factor:{secret:"ONSWG4TFOQQGC3LFONSWG4TFOQQGC3LF", confirmed:true, reserve:Array.from({length:10}, reserveCode), lastStep:0}});}
    const row = staff.find(x => x.role === role && x.activated && x.factor?.confirmed);if (!row) return null;
    const one = token();sessions.set(one, {staff:row, support:null, verified:true});note(row, null, "sign_in");return one;
  };
  // The test login of the local preview, for a person to try the Central by hand: an owner who signs in with e-mail and password and, in this fixture only, without the code.
  // It does not exist until the script of the preview asks for it, so no other test sees one more person in the team.
  const openPreviewLogin = ({name, email, password}) => {
    const already = staff.find(x => x.email === email);if (already) return already;
    const row = {id:randomUUID(), name, email, password, role:"owner", active:true, activated:true, createdAt:ago(1), code:null, previewOnly:true,
      factor:{secret:"MZXW6YTBOI4DQMRAMZXW6YTBOI4DQMRA", confirmed:true, reserve:Array.from({length:10}, reserveCode), lastStep:0}};
    staff.push(row);return row;
  };
  return {handle, companies, audit, staff, sessions, supportHistory, view, control, codeFor, enter, openPreviewLogin,
    // The company behind a customer account of the preview: the first time it asks, it is born as a company that waits for its plan.
    forAccount(a) {
      let c = open(a.workspace.id);
      if (!c) {c = company(a.workspace.name, "expired", {lines:1, inUse:2, fields:{paidDay:day(-6), access:a.scenario.team?.contracted ?? 3}});companies.delete(c.id);c.id = a.workspace.id;companies.set(c.id, c);}
      return c;
    },
    ask(a, access) {
      const c = this.forAccount(a);
      if (c.situation === "exempt") return null;
      c.request = c.request?.state === "open" ? {...c.request, access} : {id:randomUUID(), access, state:"open", requestedAt:new Date().toISOString(), changedAt:new Date().toISOString()};
      return c.request;
    },
    // What the V1 shows on the desk and the V2 does not record (the first contact of today, the suggested message): only for the preview's own endpoint, never in the contract, and always shown as an example.
    examples() {
      return Object.fromEntries([...companies.values()].map(c => {
        const waits = deskWaits(c), seed = hashOf(c.name);
        return [c.id, {newToday:waits.length ? 3 + seed % 9 : null, suggestions:Object.fromEntries(waits.map(w => [w.id, "Oi " + w.contact.split(" ")[0] + ", vou conferir as informações e já te respondo."]))}];
      }));
    },
    history(workspaceId) {return supportHistory.get(workspaceId) ?? [];},
    record(workspaceId, what, viewedAs) {const list = supportHistory.get(workspaceId) ?? [];list.unshift({id:String(list.length + 1), at:new Date().toISOString(), author:"Suporte Sales Analyzer", what, viewedAs});supportHistory.set(workspaceId, list);},
    owner, manager};
}
