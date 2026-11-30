"use client";
// What is being typed stays in this tab until it is saved. The server keeps no draft of a form.
const key = (context, id) => "sa2/setup/" + context + "/" + id;
export function keptDraft(context, id) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(context,id)));
    return value && typeof value === "object" ? value : null;
  } catch {return null;}
}
export function keepDraft(context, id, value) {
  try {
    if (value) sessionStorage.setItem(key(context,id),JSON.stringify(value));
    else sessionStorage.removeItem(key(context,id));
  } catch {}
}
