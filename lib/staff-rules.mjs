// What the team's pages decide without a screen: who may do what, how a company's state reads in words, the filters of the list,
// the dollars of the AI, the time left of a support session and the words of every refusal. Pure, so it is easy to prove.
import {onlyMine, roles} from "./staff-roles.mjs";
export {can, internalAreaAllowed, ownerAreas, roles} from "./staff-roles.mjs";

export const filters = [
  {id:"todas", label:"Todos"}, {id:"trial", label:"Teste"}, {id:"invoiced", label:"Faturado"}, {id:"expired", label:"Vencido"},
  {id:"paused", label:"Pausado"}, {id:"suspended", label:"Suspenso"}, {id:"exempt", label:"Isento"}, {id:"setup", label:"Sem WhatsApp"},
];
const situationIds = new Set(filters.map(x => x.id).filter(x => x !== "todas"));
/** The list asks the API for exactly what the page shows: a situation, open requests, the ones I look after and the search. */
export function companiesQuery({situation, requests, mine, q, cursor}, staffId) {
  const params = new URLSearchParams();
  const text = (q ?? "").trim().slice(0, 80);
  if (text) params.set("q", text);
  if (situationIds.has(situation)) params.set("situation", situation);
  if (requests) params.set("requests", "open");
  if (mine && staffId) params.set("accountManagerId", staffId);
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return "companies" + (query ? "?" + query : "");
}
/** The hash of the list keeps the filters, so a reload or a link comes back to the same list. */
export function filtersFromHash(hash) {
  const params = new URLSearchParams(hash.split("?")[1] ?? "");
  const situation = params.get("situacao");
  return {situation:situationIds.has(situation) ? situation : "todas", requests:params.get("pedidos") === "1", mine:params.get("minhas") === "1", q:(params.get("q") ?? "").slice(0, 80)};
}
export function hashOfFilters({situation, requests, mine, q}) {
  const params = new URLSearchParams();
  if (situationIds.has(situation)) params.set("situacao", situation);
  if (requests) params.set("pedidos", "1");
  if (mine) params.set("minhas", "1");
  if ((q ?? "").trim()) params.set("q", q.trim());
  const query = params.toString();
  return "empresas" + (query ? "?" + query : "");
}

export const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const dayWord = n => plural(n, "dia", "dias");
/** "Faturado · 24 dias": the state as a word, then the days that matter for it. */
export function stateText(company) {
  const left = company.daysLeft;
  switch (company.situation) {
    case "setup": return {tone:"gray", word:"Sem WhatsApp", detail:null};
    case "trial": return {tone:"amber", word:"Teste", detail:left === null ? null : left > 0 ? dayWord(left) : left === 0 ? "termina hoje" : "terminou há " + dayWord(-left)};
    case "invoiced": return {tone:"green", word:"Faturado", detail:left === null ? null : left > 0 ? dayWord(left) : left === 0 ? "vence hoje" : "venceu há " + dayWord(-left)};
    case "expired": return {tone:"red", word:"Vencido", detail:left === null ? null : left < 0 ? "há " + dayWord(-left) : left === 0 ? "hoje" : null};
    case "paused": return {tone:"amber", word:"Pausado", detail:null};
    case "suspended": return {tone:"red", word:"Suspenso", detail:null};
    case "exempt": return {tone:"green", word:"Isento", detail:null};
    default: return {tone:"gray", word:"—", detail:null};
  }
}
export const accessText = company => company.access === null ? plural(company.inUse, "em uso", "em uso") : company.inUse + " de " + company.access;
export const linesText = company => company.lines.total === 0 ? "nenhum" : company.lines.connected + " de " + company.lines.total;

/** The spend of the AI comes in millionths of a dollar. */
export function dollars(micros) {
  const cents = Math.round(Number(micros) / 10000);
  return "US$ " + (cents / 100).toLocaleString("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2});
}
export function whenAgo(at, now = Date.now()) {
  if (!at) return "nunca";
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return "há " + minutes + " min";
  const hours = Math.round(minutes / 60);
  if (hours < 24) return "há " + hours + " h";
  return "há " + dayWord(Math.round(hours / 24));
}
export const clock = at => new Date(at).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"});
export const dateText = at => new Date(at).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit"});
export const dayText = day => day ? day.slice(8, 10) + "/" + day.slice(5, 7) + "/" + day.slice(0, 4) : "";
export const stamp = at => dateText(at) + " " + clock(at);
/** Today in the browser's calendar as the API's date, and a day some days from a given day. */
export const today = (now = new Date()) => new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function addDays(day, days) {
  const base = new Date(day + "T12:00:00Z");
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
/** The day proposed for a renewal: thirty days after the one that holds, or after today when it already passed. No price, no plan: only a day to confirm. */
export const proposedLastDay = (company, now = new Date()) => addDays(company.paidDay && company.paidDay > today(now) ? company.paidDay : today(now), 30);

/** The bar of the support session: who, as whom, and how long. */
export function supportBar(session, now = Date.now()) {
  const left = Math.max(0, Math.ceil((Date.parse(session.expiresAt) - now) / 60000));
  const looking = session.support.mode === "inspect";
  return {company:session.workspace.name, person:session.user.name, looking, left, soon:left <= 5,
    text:"Suporte em " + session.workspace.name + ", vendo como " + session.user.name + (session.support.viewedRole === "seller" ? " · Vendedor" : "") + ". " + (looking ? "Só olhando." : session.support.manage ? "Gestão completa." : "Operando."),
    time:left <= 0 ? "A sessão de suporte terminou." : left <= 5 ? "O suporte termina em " + left + " min." : left < 60 ? "Faltam " + left + " min" : "Faltam " + Math.floor(left / 60) + " h" + (left % 60 ? " " + String(left % 60).padStart(2, "0") : "")};
}

export const actions = {
  sign_in:"Entrou", sign_out:"Saiu", activate:"Ativou o acesso", support_start:"Entrou como suporte", support_end:"Encerrou o suporte",
  payment_release:"Liberou acessos", payment_undo:"Desfez um pagamento", request_decline:"Recusou um pedido de liberação",
  company_suspend:"Suspendeu o cliente", company_unsuspend:"Reativou o cliente", company_exempt:"Isentou o cliente", company_unexempt:"Tirou a isenção",
  company_manager:"Mudou o responsável", trials_pause:"Pausou as leituras dos testes", trials_resume:"Retomou as leituras dos testes",
  staff_create:"Criou uma pessoa da equipe", staff_change:"Mudou uma pessoa da equipe", staff_code:"Gerou um código novo",
  factor_enroll:"Cadastrou o segundo fator", factor_code:"Entrou com o código do aplicativo", factor_reserve:"Entrou com um código de reserva", factor_reset:"Trocou o segundo fator de uma pessoa da equipe",
  people_suspend:"Suspendeu uma pessoa de cliente", people_return:"Devolveu uma pessoa de cliente", people_access:"Reenviou o acesso de uma pessoa de cliente", people_sessions:"Encerrou as sessões de uma pessoa de cliente",
  member_role:"Mudou o papel de uma pessoa no cliente", member_remove:"Tirou uma pessoa do cliente", line_join:"Pôs uma pessoa para atender por uma linha", line_leave:"Tirou uma pessoa de uma linha",
  company_open:"Abriu um cliente", company_change:"Mudou os dados do cliente",
  proposal_terms:"Mudou os valores da proposta", desk_read:"Viu uma conversa na mesa", user_rename:"Mudou o nome de uma pessoa de cliente",
  reading_request:"Pediu uma leitura nova", daily_pause:"Pausou a leitura diária de uma linha", daily_resume:"Retomou a leitura diária de uma linha",
};
/** The payments of a company, the newest first, by their number: the API lists the oldest first, and the one that can be undone is the last. */
export const newestFirst = payments => [...payments].sort((a, b) => Number(b.id) - Number(a.id));
// What the real API records under its own codes: a general "support_change" carries the request that was made (the method and the route), and the others have their own words.
const realActions = {signed_in:"Entrou", factor_given:"Entrou com o segundo fator", factor_made:"Cadastrou o segundo fator", password_chosen:"Escolheu a senha", staff_first:"Ativou o primeiro acesso da equipe",
  support_inspect:"Entrou como suporte, só olhando", support_operate:"Entrou como suporte, operando", support_ended:"Encerrou o suporte", payment:"Registrou um pagamento", payment_undone:"Desfez um pagamento", company_created:"Abriu um cliente",
  account_suspend:"Suspendeu o cliente", account_unsuspend:"Reativou o cliente", account_exempt:"Isentou o cliente", account_unexempt:"Tirou a isenção",
  desk_star:"Marcou uma conversa como favorita", desk_unstar:"Tirou uma conversa dos favoritos",
  // Since adm8 an invitation has its own code, from the team and from the support alike; what was recorded before stays under "support_change" and is read by its route below.
  invitation_created:"Convidou uma pessoa para o cliente", invitation_resent:"Reenviou um convite", invitation_canceled:"Cancelou um convite",
  signed_out:"Saiu", staff_created:"Criou uma pessoa da equipe", staff_role:"Mudou o papel de uma pessoa da equipe", staff_back:"Devolveu o acesso de uma pessoa da equipe", staff_out:"Tirou o acesso de uma pessoa da equipe",
  request_declined:"Recusou um pedido de liberação", account_manager:"Mudou o responsável", trials_paused:"Pausou as leituras dos testes", trials_resumed:"Retomou as leituras dos testes", factor_operator:"Trocou o próprio segundo fator",
  person_sessions:"Encerrou as sessões de uma pessoa de cliente", person_access:"Reenviou o acesso de uma pessoa de cliente", crm_created:"Criou uma negociação", crm_changed:"Mudou uma negociação", crm_activity:"Registrou uma atividade no CRM",
  attention_avisado:"Marcou como avisado", attention_adiado:"Adiou um aviso", attention_nota:"Anotou em um aviso",
  // The account's own events, in its file.
  created:"Abriu o cliente", access:"Mudou os acessos", terms:"Aceitou os termos", trial_started:"Começou o teste", suspend:"Suspendeu o cliente", unsuspend:"Reativou o cliente", exempt:"Isentou o cliente", unexempt:"Tirou a isenção"};
// The finance records one code for everything and says the kind where the others say the reason.
const financeKinds = {service:"Mudou um serviço", cost:"Informou um custo", settings:"Mudou o câmbio e o orçamento", entry:"Registrou um lançamento", client_target:"Mudou uma cobrança", client_receipt:"Registrou um recebimento", client_receipt_void:"Desfez um recebimento"};
const issueKinds = {whatsapp_desconectado:"WhatsApp desconectado", leitura_falhando:"a Zoe não está conseguindo ler", leitura_atrasada:"leitura atrasada", zoe_desligada:"Zoe desligada", zoe_pausada:"Zoe pausada", plano_vencendo:"plano vence em breve",
  pedido_liberacao:"pedido de liberação", plano_vencido:"plano vencido", dono_ausente:"dono não entra no portal", sem_gerente:"sem responsável"};
const taskStates = {open:"em aberto", done:"concluída", canceled:"cancelada"};
const changes = [[/^POST \/v1\/admin\/companies\/\{id\}\/invitations$/, "Convidou uma pessoa para o cliente"], [/\/invitations\/\{id\}\/resend$/, "Reenviou um convite"], [/^DELETE \/v1\/admin\/companies\/\{id\}\/invitations\//, "Cancelou um convite"],
  [/^PUT .*\/lines\/\{id\}\/members\//, "Pôs uma pessoa para atender por uma linha"], [/^DELETE .*\/lines\/\{id\}\/members\//, "Tirou uma pessoa de uma linha"], [/\/people\/\{id\}\/role$/, "Mudou o papel de uma pessoa no cliente"],
  [/\/people\/\{id\}\/removal$/, "Tirou uma pessoa do cliente"], [/\/people\/\{id\}\/suspension$/, "Suspendeu uma pessoa de cliente"], [/\/people\/\{id\}\/return$/, "Devolveu uma pessoa de cliente"], [/\/people\/\{id\}\/access$/, "Reenviou o acesso de uma pessoa de cliente"],
  [/\/people\/\{id\}\/contact phone$/, "Corrigiu o telefone pessoal"],
  [/\/people\/\{id\}\/contact requested$/, "Solicitou a correção do e-mail de acesso"],
  [/\/profile\/email\/confirm staff$/, "Correção do e-mail confirmada pelo titular"],
  [/\/people\/\{id\}\/sessions$/, "Encerrou as sessões de uma pessoa de cliente"], [/\/payments\/\{id\}\/undo$/, "Desfez um pagamento"], [/\/requests\/\{id\}\/decline$/, "Recusou um pedido de liberação"], [/\/companies\/\{id\}\/status$/, "Mudou a situação do cliente"],
  [/^PATCH \/v1\/admin\/companies\/\{id\}$/, "Mudou os dados do cliente"], [/\/lines\/\{id\}\/reading$/, "Pediu uma leitura nova"], [/\/lines\/\{id\}\/daily$/, "Mudou a leitura diária de uma linha"], [/^PATCH \/v1\/admin\/users\/\{id\}$/, "Mudou o nome de uma pessoa de cliente"]];
/** One audit row in words: the code, and for the general change the request it records. Anything unknown is said plainly, never hidden. */
export const actionText = (code, route = null) => code === "support_change" && route ? changes.find(([pattern]) => pattern.test(route))?.[1] ?? "Mudou algo do cliente" : actions[code] ?? realActions[code] ?? String(code).replace(/[_.-]+/g, " ").replace(/^./, x => x.toUpperCase());
/** One row of the audit, whole: what was done and why, with every code the server writes in its place turned into words. */
export function auditText({action, route = null, reason = null}) {
  if (action === "finance_changed") return financeKinds[reason] ? {text:financeKinds[reason], why:""} : {text:"Mudou o financeiro", why:reason ?? ""};
  const issue = String(action).startsWith("attention_") && /^([a-z_]+)(?:: ([^]*))?$/.exec(reason ?? "");
  if (issue) return {text:actionText(action), why:[issueKinds[issue[1]] ?? issue[1].replaceAll("_", " "), issue[2]].filter(Boolean).join(": ")};
  if (action === "staff_created" || action === "staff_role") return {text:actionText(action), why:roles[reason] ?? reason ?? ""};
  if (action === "crm_activity") return {text:actionText(action), why:(reason ?? "").replace(/ · (open|done|canceled)$/, (_, state) => " · " + taskStates[state])};
  // "cadastro aberto" is how the server calls the sign-up of the site, which the line already says.
  if (action === "created" && reason === "cadastro aberto") return {text:actionText(action), why:""};
  return {text:actionText(action, route), why:reason ?? ""};
}
/** Who did it, in the history of a client: the server writes a code when it was not a person. */
const actors = {signup:"pelo site", connection:"automático", manager:"gestor do cliente", adm:"Central ADM", operator:"Sales Analyzer"};
export const actorText = actor => actors[actor] ?? String(actor ?? "").replace(/^adm: /, "");
export const lowerFirst = text => text.replace(/^./, x => x.toLocaleLowerCase("pt-BR"));
export const viewedText = viewed => viewed ? (viewed.role === "seller" ? "vendedor" : "gestor") : "";

/** Every refusal the contract names, in the words of the page. The API's own text is the last resort. */
const refusals = {
  invalid_credentials:"E-mail ou senha inválidos.", invalid_code:"Código inválido ou vencido.", unauthorized:"Entre para continuar.",
  past_day:"O último dia já passou.", too_far:"Esse dia está longe demais.", shorter:"A nova data é anterior à que já vale.", exempt:"O cliente é isento.",
  already_undone:"Esse pagamento já foi desfeito.", not_last:"Só o último pagamento pode ser desfeito.", already_so:"Já está assim.",
  already_paused:"As leituras já estão pausadas.", not_paused:"As leituras não estão pausadas.", manager_absent:"Essa pessoa não atende clientes.",
  staff_self:"Você não pode mudar o seu próprio acesso.", staff_exists:"Esse e-mail já está na equipe.", support_suspended:"O cliente está suspenso: o suporte não entra.",
  support_read_only:"A visão do vendedor é só de leitura.", forbidden:"O seu papel não permite isto.", stale_account:"O cliente mudou enquanto você olhava.",
  request_exempt:"O cliente é isento: não há o que pedir.", not_found:"Não encontrado.", invalid_request:"Confira os dados.",
  second_factor_required:"Falta o segundo fator para continuar.", factor_exists:"Esta pessoa já tem um segundo fator.",
  last_manager:"É o único gestor do cliente que pode entrar. Convide outro antes.", seat_unavailable:"Não há acesso livre no cliente. Libere um acesso antes.",
  signup_unset:"O cadastro aberto ainda não tem os números definidos pelo operador.",
};
export function refusalText(error) {
  if (error?.code === "too_many_attempts") {
    const minutes = Math.max(1, Math.ceil((error.retryAfterSeconds ?? 60) / 60));
    return "Muitas tentativas. Tente de novo em " + minutes + " min.";
  }
  return refusals[error?.code] ?? error?.message ?? "Não foi possível concluir. Tente de novo.";
}

// ---- Second factor ----
/** The key by extension, in groups of four, as a person copies it into an app that asks for it by hand. */
export const secretGroups = secret => String(secret).match(/.{1,4}/g)?.join(" ") ?? "";
/** What the person has to do with the second factor, from the session: nothing, enrol one, or give the code. */
export const factorStep = session => session?.secondFactor?.state === "enroll" ? "enroll" : session?.secondFactor?.state === "required" ? "code" : "done";
/** Few reserve codes left: the person who signs in is told, and who can change the factor is the owner. */
export function reserveWarning(session) {
  const left = session?.secondFactor?.reserveLeft;
  if (!Number.isInteger(left) || left > 3) return null;
  return (left === 0 ? "Não restam códigos de reserva." : left === 1 ? "Resta 1 código de reserva." : "Restam " + left + " códigos de reserva.") + " Peça ao dono para trocar o segundo fator.";
}
export const wrongFactorCode = "Código inválido. Confira e tente de novo.";
/** A wrong code is said in words; the lock after the tries is said as the sign in says it; anything else, as it is. */
export const factorRefusal = error => error?.status === 429 || error?.code === "too_many_attempts" ? refusalText({...error, code:"too_many_attempts"}) :
  [400, 401, 403, 422].includes(error?.status) && error?.code !== "second_factor_required" ? wrongFactorCode : refusalText(error);

// ---- People of the customers ----
export const peopleRoles = {manager:"Gestor", seller:"Vendedor"};
export function peopleQuery({q, companyId, role, suspended, cursor}) {
  const params = new URLSearchParams(), text = (q ?? "").trim().slice(0, 80);
  if (text) params.set("q", text);
  if (/^[0-9a-f-]{36}$/i.test(companyId ?? "")) params.set("companyId", companyId);
  if (role === "manager" || role === "seller") params.set("role", role);
  if (suspended) params.set("suspended", "true");
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return "people" + (query ? "?" + query : "");
}
export function peopleFromHash(hash) {
  const params = new URLSearchParams(hash.split("?")[1] ?? ""), role = params.get("papel");
  return {q:(params.get("q") ?? "").slice(0, 80), companyId:/^[0-9a-f-]{36}$/i.test(params.get("empresa") ?? "") ? params.get("empresa") : "", role:role === "manager" || role === "seller" ? role : "", suspended:params.get("suspensas") === "1"};
}
export function hashOfPeople({q, companyId, role, suspended}) {
  const params = new URLSearchParams();
  if ((q ?? "").trim()) params.set("q", q.trim());
  if (companyId) params.set("empresa", companyId);
  if (role) params.set("papel", role);
  if (suspended) params.set("suspensas", "1");
  const query = params.toString();
  return "pessoas" + (query ? "?" + query : "");
}

// ---- Results, coverage and use: what is null is not measured, never zero ----
export const notMeasured = "ainda não medido";
export const orNotMeasured = (value, say = String) => value === null || value === undefined ? notMeasured : say(value);
const money = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
export const centsText = cents => money.format(Number(cents) / 100).replace(/\u00a0/g, " ");
/** A value always comes with how many have none: "R$ 1.875,00 · 1 sem valor". */
export const valueText = ({amountCents, withoutAmount}) => centsText(amountCents) + " · " + withoutAmount + " sem valor";
export const periodsOfReport = [7, 30, 90];
export function milliseconds(ms) {
  if (ms === null || ms === undefined) return notMeasured;
  const minutes = Math.round(ms / 60000);
  return minutes < 1 ? "menos de 1 min" : minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + String(minutes % 60).padStart(2, "0") : "");
}
export function seconds(value) {
  if (value === null || value === undefined) return notMeasured;
  return value < 60 ? value + " s" : value < 3600 ? Math.round(value / 60) + " min" : Math.round(value / 360) / 10 + " h";
}

// ---- The engine ----
const holds = {setup:"Cliente ainda sem WhatsApp conectado", trial_limit:"Teste no limite de leitura", trial_paused:"Leituras dos testes pausadas", line_without_member:"Linha sem ninguém atendendo",
  line_number_unknown:"Número da linha ainda não conferido", paywall:"Cliente bloqueado, falta liberar", canceled:"Cliente cancelado", suspended:"Cliente suspenso"};
export const holdText = code => holds[code] ?? String(code).replace(/_/g, " ").replace(/^./, x => x.toUpperCase());

// ---- The pages of the Central: where the address leads, the cuts of the accounts and what needs a person ----
/** `#contas/<id>/<tab>?corte=…` read into its parts; an empty address is the overview. */
export function routeOf(hash) {
  const [path, query = ""] = String(hash).split("?"), [area = "", id = "", tab = ""] = path.split("/");
  return {area:area || "geral", id, tab, params:new URLSearchParams(query)};
}
export const accountTabs = [
  {id:"resumo", label:"Resumo"}, {id:"conversas", label:"Conversas"}, {id:"pessoas", label:"Pessoas"}, {id:"whatsapps", label:"WhatsApps"},
  {id:"plano", label:"Plano"}, {id:"uso", label:"Resultados"}, {id:"ritmo", label:"Atendimento"}, {id:"historico", label:"Histórico"},
];
export const accountTab = tab => accountTabs.some(x => x.id === tab) ? tab : "resumo";
/**
 * The views of the desk of accounts, as the V1 has them: the ones I look after, the ones in operation, and all. Results and Wallets have a page of their own.
 * The address says the view (`?vista=`), the search and the order; the view that opens is mine for who looks after accounts, the whole team for the others (as the V1 opens).
 */
export const deskViews = [
  {id:"minha", label:"Minha carteira", scope:"minha"}, {id:"operacao", label:"Operação", scope:"operacao"}, {id:"todas", label:"Todos", scope:"equipe"},
];
export const defaultView = role => onlyMine(role) ? "minha" : "todas";
/** A seller has one view, their own accounts, whatever the address asks. */
export const viewsFor = role => onlyMine(role) ? deskViews.filter(x => x.id === "minha") : deskViews;
export const viewOf = (value, role) => viewsFor(role).some(x => x.id === value) ? value : defaultView(role);
export const deskQuery = ({view, q, page}, role) => {
  const params = new URLSearchParams({scope:deskViews.find(x => x.id === viewOf(view, role)).scope}), text = (q ?? "").trim().slice(0, 80);
  if (text) params.set("q", text);
  if (page > 1) params.set("page", String(page));
  return "desk?" + params.toString();
};
/** The address of the accounts: an account open (`contas/<id>/<tab>`), with the view, search and order. */
export function accountsHash({id = "", tab = "", view, q, order}, role) {
  const params = new URLSearchParams();
  if (view && view !== defaultView(role)) params.set("vista", view);
  if (order === "az") params.set("ordem", "az");
  if ((q ?? "").trim()) params.set("q", q.trim());
  const query = params.toString();
  return "contas" + (id ? "/" + id + (tab ? "/" + tab : "") : "") + (query ? "?" + query : "");
}
/** A wait, said short: minutes, hours, days. */
export const waitText = minutes => minutes < 60 ? minutes + " min" : minutes < 1440 ? Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + String(minutes % 60).padStart(2, "0") : "") : plural(Math.floor(minutes / 1440), "dia", "dias");
export const issueTone = issue => issue?.severity === "alta" ? "red" : "amber";
export const tierWords = {agir:"Agir agora", acompanhar:"Acompanhar", em_dia:"Em dia"};
export const tierTone = tier => ({agir:"red", acompanhar:"amber", em_dia:"green"}[tier] ?? "gray");
/** The reason each place suggests (the contract's `destination`: what was clicked says which one). The person can change it, and it is always recorded. */
export const supportReasons = {
  whatsapps:"Ajudar a conectar ou reconectar o WhatsApp", zoe:"Ativar ou ajustar a Zoe junto com o cliente", conversa:"Acompanhar uma conversa esperando resposta", inicio:"Ajudar o cliente no portal",
};
/** The address in the customer's product that the answer of the API points to: the page never builds it from what was asked. */
export const placeAddress = ({place, conversationId} = {}) => place === "whatsapps" ? "/#whatsapps" : place === "zoe" ? "/#empresa" : place === "conversa" && conversationId ? "/#entrada/todos/" + conversationId : "/#dashboard";
/** What the rhythm of the store says of itself, in words. */
export const paceStatusText = status => ({pronto:"Medida pronta", provisorio:"Medida provisória", sem_amostra:"Sem amostra ainda"}[status] ?? "ainda não medido");
export const weekdayName = day => ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][day] ?? String(day);

const daysAgo = days => Date.now() - days * 86400000;
/**
 * What a company needs from a person, the most serious first. The order is the cost of waiting: a request or an overdue plan blocks
 * the customers now; a reading that stopped or a WhatsApp that left stops the analysis; the rest costs money or trust, slower.
 * Each has the right action in the row: release, renew, open the WhatsApps, see the use.
 */
export function problemsOf(company) {
  const list = [], at = tab => "#contas/" + company.id + "/" + tab;
  // Releasing or renewing sets the days and the accesses: it settles the request, the overdue plan and the excess, but not a WhatsApp or a reading.
  if (company.request?.state === "open") list.push({kind:"request", weight:50, tone:"amber", text:"Pediu liberação de " + plural(company.request.access, "acesso", "acessos"), since:company.request.requestedAt, covers:["expired", "over"], action:{label:"Liberar", release:true}});
  if (company.situation === "expired") {
    const late = company.daysLeft !== null && company.daysLeft < 0 ? -company.daysLeft : 0;
    list.push({kind:"expired", weight:40, tone:"red", text:late ? "Vencido há " + dayWord(late) : "Vence hoje", since:late ? new Date(daysAgo(late)).toISOString() : null, covers:["over"], action:{label:"Renovar", release:true}});
  }
  if (company.lines.total > 0 && company.lines.connected < company.lines.total) {
    const out = company.lines.total - company.lines.connected;
    list.push({kind:"lines", weight:30, tone:"red", text:out === 1 ? "1 WhatsApp desconectado" : out + " WhatsApps desconectados", since:company.lastReadingAt, action:{label:"Reconectar", hash:at("whatsapps")}});
  }
  if (company.over) list.push({kind:"over", weight:20, tone:"amber", text:overText(company), since:null, action:{label:"Ver uso", hash:at("plano")}});
  const limit = Number(company.ai?.limitMicros ?? 0), spent = Number(company.ai?.spentMicros ?? 0);
  if (limit > 0 && spent / limit >= 0.9) list.push({kind:"ai", weight:10, tone:"amber", text:"IA em " + Math.round(100 * spent / limit) + "% do limite do mês", since:null, action:{label:"Ver uso", hash:at("uso")}});
  return list.sort((a, b) => b.weight - a.weight);
}
/** What is over the contract, said as it is: the ones in use and the ones reserved, against the ones hired. */
export function overText(company) {
  const reserved = company.reserved ?? 0, used = company.inUse + " em uso";
  return "Acima do contratado: " + (reserved > 0 ? used + " e " + plural(reserved, "reservado", "reservados") : used) + ", de " + company.access + " contratados";
}
/** Where a reading stopped, in words: after "parou". */
export const stageText = stage => ({waiting:"na fila", history:"ao buscar o histórico", reading:"na leitura", radar:"ao montar o Radar", empty:"sem conversas para ler", failed:"com falha"}[stage] ?? "no meio do caminho");
/** The reading that stopped is a problem of the engine, with the company behind it. */
export const engineProblems = attention => (attention?.items ?? []).filter(item => !item.active).map(item => ({
  kind:"engine", weight:35, tone:"red", companyId:item.companyId, company:item.company, id:"engine-" + item.id,
  text:"A leitura de " + item.line + " parou " + stageText(item.stage), since:item.finishedAt, covers:[], action:{label:"Ver no motor", hash:"#zoe"},
}));
/** Everything that needs a person, across the companies: by weight, and by how long it has waited. */
export function needs(companies, attention) {
  const own = companies.flatMap(company => problemsOf(company).map(problem => ({...problem, id:problem.kind + "-" + company.id, companyId:company.id, company:company.name})));
  return [...own, ...engineProblems(attention)].sort((a, b) => b.weight - a.weight || (a.since ? Date.parse(a.since) : Infinity) - (b.since ? Date.parse(b.since) : Infinity));
}
/** One line per account: the problem that settles the most things, and the others behind a "+N" (the ones it already settles do not count). */
export function needsByAccount(companies, attention) {
  const groups = new Map();
  for (const item of needs(companies, attention)) {
    const group = groups.get(item.companyId);
    if (!group) groups.set(item.companyId, {companyId:item.companyId, company:item.company, primary:item, others:[]});
    else if (!(group.primary.covers ?? []).includes(item.kind)) group.others.push(item);
  }
  return [...groups.values()];
}
/** The address of the users: one person open, with the search and the cuts. */
export function usersHash({id = "", q, companyId, role, suspended}) {
  const params = new URLSearchParams();
  if ((q ?? "").trim()) params.set("q", q.trim());
  if (companyId) params.set("empresa", companyId);
  if (role) params.set("papel", role);
  if (suspended) params.set("suspensas", "1");
  const query = params.toString();
  return "usuarios" + (id ? "/" + id : "") + (query ? "?" + query : "");
}
/** The security of the person's own access, in words: the second factor and the reserve codes. */
export const factorWords = session => session?.secondFactor?.state === "verified" ? "cadastrado e confirmado nesta entrada" : session?.secondFactor?.state === "required" ? "falta o código desta entrada" : "ainda não cadastrado";
