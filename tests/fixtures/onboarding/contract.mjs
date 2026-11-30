// The requests and the answers against the contract the API publishes (SA_OPENAPI=its openapi.json). Says where and what, never a value.
import {readFileSync} from "node:fs";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const formats = {uuid:v => uuid.test(v),"date-time":v => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(v) && Number.isFinite(Date.parse(v)),date:v => /^\d{4}-\d\d-\d\d$/.test(v)};
const kind = v => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
const is = (v, type) => type === kind(v) || (type === "integer" && Number.isInteger(v));
const word = v => typeof v === "string" && /^[a-z_]{1,40}$/.test(v) ? v : kind(v);
export function problems(root, schema, value, at = "") {
  if (schema === true || schema === undefined) return [];
  if (schema.$ref) return problems(root,schema.$ref.slice(2).split("/").reduce((o, k) => o[k],root),value,at);
  const found = [], bad = what => found.push((at || "corpo") + ": " + what);
  if (schema.type !== undefined && ![schema.type].flat().some(t => is(value,t))) bad("é " + kind(value) + ", não " + [schema.type].flat().join("|"));
  if (schema.enum && !schema.enum.includes(value)) bad(word(value) + " fora da lista");
  if (schema.const !== undefined && schema.const !== value) bad(word(value) + " não é " + word(schema.const));
  if (typeof value === "string") {
    if (schema.format && formats[schema.format] && !formats[schema.format](value)) bad("não é " + schema.format);
    if (schema.pattern && !new RegExp(schema.pattern,"u").test(value)) bad("fora do padrão " + schema.pattern);
    if ([...value].length < (schema.minLength ?? 0) || [...value].length > (schema.maxLength ?? Infinity)) bad("tamanho " + [...value].length);
  }
  if (typeof value === "number" && (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity) || value <= (schema.exclusiveMinimum ?? -Infinity))) bad("fora da faixa");
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) bad(value.length + " itens");
    if (schema.items) for (const v of value) found.push(...problems(root,schema.items,v,at + "[]"));
  } else if (value && typeof value === "object") {
    const own = schema.properties ?? {};
    for (const key of schema.required ?? []) if (!Object.hasOwn(value,key)) bad("falta " + key);
    for (const key of Object.keys(value)) {
      if (Object.hasOwn(own,key)) found.push(...problems(root,own[key],value[key],at + "." + key));
      else if (schema.additionalProperties === false) bad("sobra " + key);
      else if (typeof schema.additionalProperties === "object") found.push(...problems(root,schema.additionalProperties,value[key],at + ".*"));
    }
  }
  for (const part of schema.allOf ?? []) found.push(...problems(root,part,value,at));
  if (schema.anyOf || schema.oneOf) {
    const tries = (schema.anyOf ?? schema.oneOf).map(part => problems(root,part,value,at));
    if (!tries.some(t => !t.length)) found.push(...tries.sort((a, b) => a.length - b.length)[0]);
  }
  return found;
}
export function watchContract(file) {
  const contract = JSON.parse(readFileSync(file,"utf8")), wrong = new Map(), seen = new Set();
  const schemaOf = part => part?.content?.["application/json"]?.schema;
  const deref = x => x?.$ref ? x.$ref.slice(2).split("/").reduce((o, k) => o[k],contract) : x;
  const routes = Object.entries(contract.paths).flatMap(([path,methods]) => Object.entries(methods).filter(([m]) => m !== "parameters").map(([method,operation]) => ({path,method:method.toUpperCase(),operation,
    parameters:[...(operation.parameters ?? []),...(methods.parameters ?? [])].map(deref),match:new RegExp("^" + path.replace(/[.]/g,"\\.").replace(/\{[^}]+\}/g,"[^/]+") + "$")})))
    .sort((a, b) => (a.path.match(/\{/g) ?? []).length - (b.path.match(/\{/g) ?? []).length);
  const put = (name, what) => {const list = wrong.get(name) ?? new Map();list.set(what,(list.get(what) ?? 0) + 1);wrong.set(name,list);};
  return {seen,wrong,look({method, path, query, status, request, response}) {
    const route = routes.find(r => r.method === method && r.match.test(path) ) ?? routes.find(r => r.method === method && r.match.test(path.replace(/^\/v1/,"")));
    const name = method + " " + (route?.path ?? path.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,"{id}"));
    if (!route) {if (status < 300) put(name,"rota fora do contrato");return;}
    seen.add(name + " " + status);
    const declared = deref(route.operation.responses[status] ?? route.operation.responses.default);
    if (!declared) put(name,"resposta " + status + " fora do contrato");
    else if (status === 204) {if (response !== undefined) put(name,"204 com corpo");}
    else if (schemaOf(declared)) for (const p of problems(contract,schemaOf(declared),response)) put(name,"resposta " + status + " " + p);
    if (status >= 300) return;
    for (const key of query) if (!route.parameters.some(p => p.in === "query" && p.name === key)) put(name,"parâmetro " + key + " fora do contrato");
    const wanted = schemaOf(deref(route.operation.requestBody));
    if (request !== undefined && wanted) for (const p of problems(contract,wanted,request)) put(name,"pedido " + p);
    if (request === undefined && deref(route.operation.requestBody)?.required) put(name,"pedido sem corpo");
  },report() {
    const lines = [];
    for (const [name,list] of [...wrong].sort()) for (const [what,times] of [...list].sort()) lines.push(name + "  " + what + "  (" + times + ")");
    return lines;
  }};
}
