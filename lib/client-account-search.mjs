import {usersQuery} from "./users-rules.mjs";

export const clientAccountSearch = "sa-client-account-search";
// The period only scopes unused usage insights; the membership list includes every signup date.
// A one-day summary avoids loading years of activity for each name typed.
export const accountSearchQuery = ({q = "", role = "", page = 1} = {}) => usersQuery({tab:"lista", period:"1", q, role, page, sort:"last_access_desc"});

/** A person can have a different role in each client. Keep the tenant and person together. */
export function clientAccessRows(people, role = "") {
  const seen = new Set();
  return people.flatMap(person => person.companies.filter(company => ["manager", "seller"].includes(company.role) && (!role || company.role === role)).flatMap(company => {
    const key = company.id + ":" + person.id;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{key, person, company}];
  }));
}

export const clientAccessMode = (staffRole, viewedRole) => staffRole === "owner" || (staffRole === "account_manager" && viewedRole === "manager") ? "operate" : "inspect";
