"use client";
// A tab in support mode is told so by this flag (per tab, so the support session never takes the place of the login of whoever is in another tab).
// The server holds the ticket in its own cookie; the flag only chooses which one a request carries.
const flag = "sa2-support", back = "sa2-support-return";
const read = name => {try {return window.sessionStorage.getItem(name);} catch {return null;}};
export const supportTab = () => typeof window !== "undefined" && read(flag) === "1";
export function enterSupportTab(returnTo) {
  try {window.sessionStorage.setItem(flag, "1");window.sessionStorage.setItem(back, returnTo);} catch { /* without storage, the tab cannot be told */ }
}
export function leaveSupportTab() {
  try {window.sessionStorage.removeItem(flag);window.sessionStorage.removeItem(back);} catch { /* nothing to clear */ }
}
/** Where "Sair do suporte" goes back to: the file of the company, or the Central. Always a path of this site. */
export function supportReturn() {
  const value = read(back);
  return value && /^\/(?:dashboard|equipe)(?:#[\w/-]{0,80})?$/.test(value) ? value.replace(/^\/equipe/, "/dashboard") : "/dashboard";
}
/** The pages of the team: /dashboard (and the old /equipe, which moves to it), only answered by a server that has the team's key. */
export const isStaffPath = path => /^\/(?:dashboard|equipe)(?:\/[^/]{0,60}){0,3}\/?$/.test(path);
/** The old address of the Central, /equipe, kept so links and e-mails already sent still open: the page moves to /dashboard, same hash. */
export const staffAddress = ({pathname, search, hash}) => /^\/equipe(?=\/|$)/.test(pathname) ? pathname.replace(/^\/equipe/, "/dashboard") + search + hash : null;

// The reason given to enter an account is kept, per account, while the team's tab lives: the second look at the same account does not ask it again.
const reasons = "sa2-support-reasons";
export function rememberReason(companyId, reason) {
  try {const all = JSON.parse(window.sessionStorage.getItem(reasons) ?? "{}");all[companyId] = reason;window.sessionStorage.setItem(reasons, JSON.stringify(all));} catch { /* without storage, it is asked again */ }
}
export function recallReason(companyId) {
  try {const value = JSON.parse(window.sessionStorage.getItem(reasons) ?? "{}")[companyId];return typeof value === "string" && value.trim().length >= 5 ? value : null;} catch {return null;}
}
export function forgetReasons() {
  try {window.sessionStorage.removeItem(reasons);} catch { /* nothing to clear */ }
}
