// Who sees what in the Central, in one place. The answer of the API is the one that counts; this decides what the page offers. Pure, so it is easy to prove.
// The owner sees everything. The ADM sees everything but what is of the owner alone: the engine and the logs of the Zoe, and the costs and the cash. The seller sees their own
// clients, what those clients owe and their own sales. "Só ver" looks at what the ADM looks at, without the money, and changes nothing.
export const roles = {owner:"Dono", admin:"ADM", account_manager:"Vendedor interno", viewer:"Só ver"};
const powers = {
  owner:["see", "operate", "money", "exempt", "team", "manage", "finance", "intelligence"],
  admin:["see", "operate", "money", "exempt", "team", "manage"],
  account_manager:["see", "operate", "money"],
  viewer:["see"],
};
export const can = (role, power) => (powers[role] ?? []).includes(power);

/** What only the owner opens. */
export const ownerAreas = new Set(["financeiro", "zoe", "erros", "relatorios"]);
const closed = {
  owner:new Set(),
  admin:ownerAreas,
  account_manager:new Set([...ownerAreas, "resultados", "usuarios", "cobrancas", "pessoas", "carteiras"]),
  viewer:new Set([...ownerAreas, "faturas", "cobrancas"]),
};
/** A role nobody knows here (the API got a new one first) sees as "Só ver". */
export const internalAreaAllowed = (role, area) => !(closed[role] ?? closed.viewer).has(area);
/** The seller is the one who sees only what is theirs: the accounts they look after and the negotiations in their name. */
export const onlyMine = role => role === "account_manager";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
/** The part of the Central an address is of, for who may open it. The file of a person goes with the accounts, as the person is of one. */
export function gateOf(route) {
  const [area = "", id = ""] = String(route ?? "").replace(/^#/, "").split("?")[0].split("/");
  if (area === "resultados" && id === "cobrancas") return "cobrancas";
  if (area === "contas" && (id === "pessoas" || id === "carteiras")) return id;
  if (area === "usuarios" && uuid.test(id)) return "contas";
  return area || "geral";
}
export const mayOpen = (role, route) => internalAreaAllowed(role, gateOf(route));

/** The team: who runs it changes anyone, but an ADM does not touch the owners nor the other ADMs, nor makes one. */
export const managesPerson = (role, person) => role === "owner" || role === "admin" && !["owner", "admin"].includes(person.role);
/** The roles one may give. `known` is what the API says it accepts; while it does not say, ADM is not offered: it would refuse it. */
export const rolesToGive = (role, known) => (known ?? ["owner", "account_manager", "viewer"]).filter(value => value in roles && managesPerson(role, {role:value})).map(value => ({value, label:roles[value]}));

/** "Ver como": the owner looks at the Central as another role does. Only what is drawn changes; whatever is done is still the owner's, and the API keeps it so. */
export const seeAs = [{value:"owner", label:"Dono"}, {value:"admin", label:"ADM"}, {value:"account_manager", label:"Vendedor"}];
export function sessionAs(session, seen) {
  if (session?.staff?.role !== "owner" || !seeAs.some(x => x.value === seen?.role) || seen.role === "owner") return session;
  const who = seen.role === "account_manager" ? {id:seen.person?.id ?? "", name:seen.person?.name ?? "Vendedor"} : {};
  return {...session, staff:{...session.staff, ...who, role:seen.role}, viewing:{role:seen.role, person:seen.person ?? null}};
}
/** The accounts that enter the sums of the desk, as the API does it: in operation and with a WhatsApp connected. The numbers of the others stopped in time. */
export const counted = row => Boolean(row.online && row.account.operational);
/** The accounts of the desk that are of one person, with the sums the page shows made again over them. */
export function deskOf(data, staffId) {
  const items = data.items.filter(row => row.account.managerId === staffId), sum = key => {const known = items.filter(counted).map(row => row.account.numbers?.[key]).filter(x => x !== null && x !== undefined);return known.length ? known.reduce((a, b) => a + b, 0) : null;};
  return {...data, items, total:items.length, totals:{...data.totals, valorEmRiscoCents:sum("valorEmRiscoCents"), esperando:sum("esperando")}};
}
/** The invoices of the companies of one person, with the summary made again over them. */
export function invoicesOf(items, ids) {
  const own = items.filter(x => ids.has(x.target.companyId)), sum = (list, key) => String(list.reduce((n, x) => n + Number(x[key]), 0));
  return {items:own, total:own.length, summary:{receivedCents:sum(own, "receivedCents"), balanceCents:sum(own.filter(x => ["open", "partial"].includes(x.state)), "balanceCents"), paid:own.filter(x => x.state === "paid").length}};
}
