// Two drivers of the same path: the preview API of this repository and a real API on this machine.
// The real one is chosen only by variables, and the production code does not know it:
//   SA_API_URL, SA_SERVICE_KEY   the ones of the BFF, by node --env-file=FILE. The key is never printed or copied
//   SA_E2E_MAIL       http://127.0.0.1:PORT of the local mailbox
//   SA_E2E_SCAN       command that makes the stand-in phone read the code. Receives E2E_LINE and E2E_EMAIL
//   SA_E2E_END_TRIAL  command that ends the trial of the company. Receives E2E_WORKSPACE and E2E_EMAIL
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {startFixtureWeb} from "../web-bff.mjs";
import {startOnboarding} from "./server.mjs";

const run = promisify(execFile), wait = ms => new Promise(ok => setTimeout(ok,ms));
const local = value => /^http:\/\/127\.0\.0\.1:\d+$/.test(value || "");
const host = "real.localhost";
/** Why the real path cannot run yet, or null. */
export function missing() {
  const env = process.env;
  if (!env.SA_API_URL) return "SA_API_URL";
  if (!local(env.SA_API_URL)) throw Error("SA_API_URL precisa ser http://127.0.0.1:PORTA: só esta máquina.");
  if (!env.SA_SERVICE_KEY) return "SA_SERVICE_KEY";
  if (!env.SA_E2E_MAIL) return "SA_E2E_MAIL";
  if (!local(env.SA_E2E_MAIL)) throw Error("SA_E2E_MAIL precisa ser http://127.0.0.1:PORTA: só esta máquina.");
  return null;
}
async function mailedCode(address, since) {
  for (let turn = 0; turn < 60; turn++) {
    const list = await (await fetch(process.env.SA_E2E_MAIL + "/api/v1/search?query=" + encodeURIComponent('to:"' + address + '"'))).json();
    for (const item of list.messages ?? []) {
      if (Date.parse(item.Created) < since - 2500) continue;
      const message = await (await fetch(process.env.SA_E2E_MAIL + "/api/v1/message/" + item.ID)).json();
      const code = /(?<!\d)(\d{6})(?!\d)/.exec(message.Text || "")?.[1] ?? />(\d{6})</.exec(message.HTML || "")?.[1];
      if (code) return code;
    }
    await wait(500);
  }
  throw Error("O código não chegou à caixa local.");
}
const hook = (command, values) => command ? () => run("/bin/sh",["-c",command],{env:{...process.env,...values},timeout:60000}) : null;
export async function realDriver(bundle) {
  const web = await startFixtureWeb(bundle,0,null,{reviewHost:host,upstream:{origin:process.env.SA_API_URL,serviceKey:process.env.SA_SERVICE_KEY}});
  return {name:"api",...web,host,code:mailedCode,scan:values => hook(process.env.SA_E2E_SCAN,values),endTrial:values => hook(process.env.SA_E2E_END_TRIAL,values)};
}
export async function fixtureDriver(bundle) {
  const web = await startOnboarding(bundle,{host});
  return {name:"fixture",...web,host,code:async () => "123456",scan:() => async () => {},
    endTrial:({E2E_EMAIL}) => async () => {const account = web.accountOf(E2E_EMAIL);account.account = {state:"paywall"};}};
}
/** Only names and types: what the two sides have to agree on, with nothing of anyone. */
export function shapeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return value.length ? [value.map(shapeOf).reduce(merge)] : ["?"];
  if (typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key,shapeOf(value[key])]));
  return typeof value;
}
const plain = value => typeof value === "string";
export function merge(a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  if (Array.isArray(a) && Array.isArray(b)) return a[0] === "?" ? b : b[0] === "?" ? a : [merge(a[0],b[0])];
  if (plain(a) && plain(b)) return [...new Set([...a.split("|"),...b.split("|")])].sort().join("|");
  if (plain(a) || plain(b)) {const [text,other] = plain(a) ? [a,b] : [b,a];return plain(other) ? other : text === "null" ? {...other,"?null":true} : other;}
  if (Array.isArray(a) || Array.isArray(b)) return a;
  const out = {};
  for (const key of [...new Set([...Object.keys(a),...Object.keys(b)])].sort()) out[key] = key in a && key in b ? merge(a[key],b[key]) : a[key] ?? b[key];
  return out;
}
/** Every place where one side has a name or a type the other does not. Empty lists and nulls say nothing. */
export function differences(real, fixture, path = "") {
  const loose = x => x === undefined ? "ausente" : plain(x) ? x : Array.isArray(x) ? "lista" : "objeto";
  if (real === undefined || fixture === undefined) return [path + ": " + (real === undefined ? "só na API de teste (" + loose(fixture) + ")" : "só na API real (" + loose(real) + ")")];
  if (plain(real) && plain(fixture)) {
    const a = new Set(real.split("|").filter(x => x !== "null" && x !== "?")), b = new Set(fixture.split("|").filter(x => x !== "null" && x !== "?"));
    return a.size && b.size && ![...a].some(x => b.has(x)) ? [path + ": " + real + " na real, " + fixture + " na de teste"] : [];
  }
  if (Array.isArray(real) && Array.isArray(fixture)) return real[0] === "?" || fixture[0] === "?" ? [] : differences(real[0],fixture[0],path + "[]");
  if (plain(real) || plain(fixture)) return [real,fixture].some(x => x === "null" || x === "?") ? [] : [path + ": " + loose(real) + " na real, " + loose(fixture) + " na de teste"];
  if (Array.isArray(real) || Array.isArray(fixture)) return [path + ": " + loose(real) + " na real, " + loose(fixture) + " na de teste"];
  const real_ = Object.keys(real).filter(key => key !== "?null"), fixture_ = Object.keys(fixture).filter(key => key !== "?null");
  return [...new Set([...real_,...fixture_])].sort().flatMap(key => differences(real[key],fixture[key],path ? path + "." + key : key));
}
const ids = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;
const parsed = text => {try {return JSON.parse(text);} catch {return undefined;}};
/** What the BFF sent to the API and what came back, by name and type. Wraps the fetch of this process: the BFF runs in it. */
export function recordApi(onCall, look) {
  const original = globalThis.fetch, pending = new Set();
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    if (!local(url.origin) || !url.pathname.startsWith("/v1/")) return original(input,options);
    const response = await original(input,options), copy = response.clone();
    const sent = options.body === undefined || options.body === null ? undefined : parsed(typeof options.body === "string" ? options.body : Buffer.from(options.body).toString("utf8"));
    const reading = copy.text().then(text => {
      const data = text ? parsed(text) : undefined;
      look?.({method:options.method || "GET",path:url.pathname,query:[...url.searchParams.keys()],status:response.status,request:sent,response:data,headers:new Headers(options.headers),answered:response.headers});
      const query = [...url.searchParams.keys()].sort().join("&");
      onCall({key:(options.method || "GET") + " " + url.pathname.slice(4).replace(ids,"{id}") + (query ? "?" + query : ""),status:response.status,code:data?.error?.code ?? null,
        request:sent === undefined ? "nenhum" : shapeOf(sent),response:data === undefined ? "vazia" : shapeOf(data)});
    },() => {}).finally(() => pending.delete(reading));
    pending.add(reading);
    return response;
  };
  return {settle:() => Promise.allSettled([...pending]),stop:() => {globalThis.fetch = original;}};
}
