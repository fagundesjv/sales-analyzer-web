"use client";
// How far people get, and nothing about who they are: no name, no e-mail, no phone, nothing typed and no message.
const stepped = new Set(["step_viewed","step_completed","step_error","left"]);
const plain = new Set(["signup_started","switched_to_form","result_opened"]);
const steps = new Set(["email","code","account","company","hours","whatsapp","first_reading","result","products","team"]);
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const visitorKey = "sa2/visitante", keep = 60 * 86_400_000;
const queue = [];
let timer, off = false, quietUntil = 0, origin = "padrao", place = null;

/** A random mark of this browser for 60 days. Without storage, the events go without it. */
export function visitorId() {
  try {
    const saved = JSON.parse(localStorage.getItem(visitorKey));
    if (uuid.test(saved?.id) && Date.now() - saved.at < keep) return saved.id;
    const next = {id:crypto.randomUUID(),at:Date.now()};
    localStorage.setItem(visitorKey,JSON.stringify(next));
    return next.id;
  } catch {return undefined;}
}
const device = () => window.matchMedia("(max-width: 700px)").matches ? "mobile" : "desktop";

async function send(events, leaving, again) {
  const visitor = visitorId();
  try {
    const response = await fetch("/api/v2/signup/events",{method:"POST",keepalive:true,credentials:"same-origin",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({...(visitor ? {visitor} : {}),device:device(),experience:origin,events})});
    if (response.status === 404) off = true;
    if (response.status === 429) {
      const {error} = await response.json();
      quietUntil = Date.now() + Math.min(600,Math.max(1,Number(error?.retryAfterSeconds) || 60)) * 1000;
    }
  } catch {
    if (!again && !leaving) setTimeout(() => send(events,false,true),5000);
  }
}
function flush(leaving) {
  clearTimeout(timer);
  timer = undefined;
  while (queue.length) send(queue.splice(0,20),leaving);
}
/** Events carry the look of the link, even after a change to the form. */
export function measureAs(experience) {origin = experience;}
/** The step on the screen, so closing the tab says where the person left. */
export function standAt(step) {place = step;}
export function track(kind, step) {
  try {
    if (off || Date.now() < quietUntil || queue.length >= 100) return;
    if (step !== undefined && !steps.has(step)) return;
    if (stepped.has(kind) ? !step : plain.has(kind) ? step : kind !== "resumed") return;
    queue.push({id:crypto.randomUUID(),kind,...(step ? {step} : {})});
    if (queue.length >= 10) flush();
    else timer ??= setTimeout(flush,2500);
  } catch {}
}
if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange",() => {if (document.visibilityState === "hidden") flush(true);});
  window.addEventListener("pagehide",() => {if (place) track("left",place);flush(true);});
}
