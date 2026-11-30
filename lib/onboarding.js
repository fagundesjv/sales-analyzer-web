"use client";
const entryKey = "sa2/entrar";
/** The e-mail of who was sent to the way in. It stays in this tab, never in the address, and is read once. */
export function rememberEntry(email) {
  try {sessionStorage.setItem(entryKey,email);} catch {}
}
export function takeEntry() {
  try {
    const email = sessionStorage.getItem(entryKey);
    sessionStorage.removeItem(entryKey);
    return emailPattern.test(email || "") ? email : "";
  } catch {return "";}
}
// Sign-up keeps only what is not secret, so a reload does not start over. Never the code, the password or the proof of the e-mail.
const key = "sa2/criar-conta";
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function rememberedSignup() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key));
    if (typeof value?.name === "string" && emailPattern.test(value.email) && Number.isFinite(value.sentAt)) return value;
  } catch {}
  return null;
}
export function rememberSignup(value) {
  try {
    if (value) sessionStorage.setItem(key,JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {}
}

// Setup steps in the order the person meets them. The API says the state of each one, out of what exists.
export const setupSteps = [
  {id:"company",label:"Empresa"},
  {id:"hours",label:"Horário"},
  {id:"analysis",label:"Análise"},
  {id:"whatsapp",label:"WhatsApp"},
  {id:"first_reading",label:"Primeira leitura"},
];
export const resultTour = "resultado";
/** What Zoe does with an answer is only said when the API says it does. */
export const claims = session => ({profile:session.capabilities?.profileContext === true,hours:session.capabilities?.openHours === true});
export const keptText = "Fica no perfil da empresa. Você muda quando quiser.";
/** The step is done when a line connected once. It does not say that the line is connected now, so the summary does not either. */
export const codeRead = "Código lido";
