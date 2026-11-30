"use client";
// Three looks over one engine. The link picks the look until the account exists; after that the account says which one it is.
export const experiences = ["padrao","conversa","frase"];
export const experienceOf = value => experiences.includes(value) ? value : "padrao";
export const isSignupPath = path => /^\/criar-conta(?:\/[^/]*)?\/?$/.test(path);
/** The only place that turns a link into a look. A link that draws one would change nothing but this. */
export function experienceFromPath(path) {
  return experienceOf(/^\/criar-conta\/([^/]+)\/?$/.exec(path)?.[1]);
}

// Where this tab started and whether the person asked for the plain form. Nothing personal, and only while the tab lives.
const key = "sa2/modelo";
export function rememberedExperience() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key));
    if (experiences.includes(value?.origin)) return {origin:value.origin,form:value.form === true};
  } catch {}
  return null;
}
export function rememberExperience(value) {
  try {
    if (value) sessionStorage.setItem(key,JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {}
}
