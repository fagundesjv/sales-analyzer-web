import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";

const normalize = value => String(value ?? "").trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const text = value => String(value ?? "").trim();
export const MAX_BYTES = 2 * 1024 * 1024;

async function sheetRows(ext,bytes) {
  if (!["xlsx","xls","csv"].includes(ext)) throw Error("Escolha um arquivo Excel ou CSV.");
  const python = process.env.SA_REVIEW_PYTHON || fileURLToPath(new URL("../../../.artifacts/import-venv/bin/python",import.meta.url));
  const script = fileURLToPath(new URL("./read_table.py",import.meta.url));
  return new Promise((resolve,reject) => {
    const child = spawn(python,[script,ext],{timeout:10000});
    const output=[];
    child.stdout.on("data",value=>output.push(value));
    child.stdin.on("error",()=>{});
    child.on("error",()=>reject(Error("O leitor local de planilhas está indisponível.")));
    child.on("close",code=>{
      if(code!==0) return reject(Error("Confira o arquivo. A prévia aceita a primeira aba, com até mil itens."));
      try {resolve(JSON.parse(Buffer.concat(output).toString()));}
      catch {reject(Error("Não foi possível ler o arquivo."));}
    });
    child.stdin.end(bytes);
  });
}

function cents(value,priceOption) {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) && value>=0 ? Math.round(value*100) : NaN;
  const options=[...text(value).matchAll(/R\$\s*([\d.,]+)\s*(AP|AV)\b/gi)];
  const raw=options.length>1 ? options.find(match=>match[2].toUpperCase()===priceOption)?.[1] : text(value).replace(/^R\$\s*/,"");
  if(!raw)return NaN;
  if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)) return NaN;
  return Math.round(Number(raw.replaceAll(".","").replace(",","."))*100);
}

export async function reviewImport(bytes,ext,kind,catalog,selection) {
  if (bytes.length>MAX_BYTES || !["product","service"].includes(kind)) throw Error("Confira o arquivo e o tipo de item.");
  let sheet;
  let rows;
  let mapping;
  {
    const data=await sheetRows(ext==="paste"?"csv":ext,bytes);
    sheet=ext==="paste"?"Lista colada":data.sheet;
    const [header=[],...lines]=data.rows;
    const keys=header.map(normalize);
    const column=(...names)=>keys.findIndex(key=>names.includes(key));
    const defaults={name:column("nome","produto","servico","descricao"),amount:column("preco","valor"),sku:column("sku","codigo")};
    const chosen=selection ?? defaults;
    const {name,amount,sku}=chosen;
    const fields=[name,amount,...(sku===-1 ? [] : [sku])];
    const valid=fields.every(i=>Number.isInteger(i) && i>=0 && i<header.length) && new Set(fields).size===fields.length;
    const ignored=header.map((value,i)=>fields.includes(i) ? "" : text(value)).filter(Boolean);
    mapping={columns:header.map(text),chosen,ignored};
    if(!valid || (!selection && ignored.length))
      return {sheet,mapping,needsMapping:true};
    rows=lines.map((values,i)=>({line:i+2,name:text(values[name]),amount:values[amount],sku:text(values[sku])}));
  }
  rows=rows.filter(r=>r.name || r.sku || (r.amount!=null && r.amount!==""));
  if(!rows.length || rows.length>1000) throw Error("Informe de 1 a 1.000 itens.");
  const existingByName=new Map(catalog.filter(x=>x.kind===kind).map(x=>[normalize(x.name),x]));
  const existingBySku=new Map(catalog.filter(x=>x.sku).map(x=>[normalize(x.sku),x]));
  const definitions=new Map();
  const keysOf=row=>["nome:"+normalize(row.name),...(row.sku?["sku:"+normalize(row.sku)]:[])];
  for(const row of rows) {
    const signature=JSON.stringify([normalize(row.name),normalize(row.sku),cents(row.amount,selection?.priceOption)]);
    for(const key of keysOf(row)){
      if(!definitions.has(key)) definitions.set(key,new Set());
      definitions.get(key).add(signature);
    }
  }
  const seen=new Set();
  const items=rows.map(row=>{
    const key=normalize(row.name), sku=normalize(row.sku);
    const priceCents=cents(row.amount,selection?.priceOption);
    const item={line:row.line,name:row.name,sku:row.sku||null,kind,priceCents};
    let issue=row.issue || (!key || row.name.length>160 ? "Confira o nome do item." : null);
    if(priceCents!==null && !Number.isSafeInteger(priceCents)) issue="Confira o preço em reais.";
    if(row.sku?.length>64) issue="Use até 64 caracteres no SKU.";
    if(issue) return {...item,status:"invalid",issue};
    if(keysOf(row).some(k=>definitions.get(k).size>1))
      return {...item,status:"invalid",issue:"Há informações conflitantes nesta lista."};
    if(seen.has(key))return {...item,status:"duplicate",issue:"Linha repetida."};
    const byName=existingByName.get(key), bySku=sku ? existingBySku.get(sku) : null;
    const existing=bySku || byName;
    const conflict=existing && (existing.kind!==kind || (sku && normalize(existing.sku)!==sku) || (byName && bySku && byName.id!==bySku.id) || (bySku && normalize(bySku.name)!==key));
    if(conflict) return {...item,status:"invalid",issue:"Nome e SKU divergem do catálogo."};
    Object.assign(item,{id:existing?.id,version:existing?.version,status:existing ? (existing.priceCents===priceCents ? "duplicate":"update") : "new"});
    seen.add(key);
    return item;
  });
  return {sheet,mapping,items};
}
