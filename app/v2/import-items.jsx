"use client";
import {useRef,useState} from "react";
import {Button, Dropzone, FileRow, Select} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {Pills} from "../../src/ui/os/pills";
import {v2Request} from "../../lib/v2-client";
import s from "./settings-forms.module.css";

const labels={new:"Novo",update:"Atualização",duplicate:"Duplicado",invalid:"Revisar"};
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function encodeFile(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(",")+1));
    reader.onerror=()=>reject(Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}
function validBatch(result){
  return uuid.test(result?.id) && Array.isArray(result.items) && result.items.length<=1000 &&
    result.items.every(i=>i && Number.isInteger(i.line) && i.line>0 && typeof i.name==="string" && Object.hasOwn(labels,i.status) &&
      ((i.priceCents===undefined && i.status==="invalid") || i.priceCents===null || Number.isSafeInteger(i.priceCents) && i.priceCents>=0));
}
function pastedTable(text) {
  const lines=text.trim().split(/\r?\n/);
  const first=lines[0].split(/[;\t]/);
  if(first.length>1){
    if(first.some(value=>/^(?:nome|produto|serviço|descrição|preço|valor|sku|código)$/i.test(value.trim()))) return text;
    if(first.length>3) throw Error("Inclua um cabeçalho para identificar as colunas da lista.");
    const separator=lines[0].includes("\t")?"\t":";";
    return ["Nome","Preço",...(first.length===3?["SKU"]:[])].join(separator)+"\n"+text;
  }
  const rows=lines.filter(line=>line.trim()).map((line,index)=>{
    const match=line.trim().match(/^(.+?)\s+(?:R\$\s*)?(\d[\d.,]*)$/);
    if(!match) throw Error("Confira o nome e o preço da linha "+(index+1)+".");
    return '"'+match[1].replaceAll('"','""')+'"\t'+match[2];
  });
  return "Nome\tPreço\n"+rows.join("\n");
}
const supportedFormats=["xlsx","csv","paste"];
function editableMapping(mapping,sheet) {
  const {name=-1,amount=-1,sku=-1,priceOption}=mapping.chosen ?? {};
  return {columns:mapping.columns,sheet,chosen:{name,amount,sku,...(priceOption?{priceOption}:{})}};
}
export function catalogFormats(capabilities){
  if(capabilities?.catalogImport!==true)return [];
  const formats=capabilities.catalogImportFormats;
  if(formats===undefined)return supportedFormats;
  return Array.isArray(formats)?supportedFormats.filter(f=>formats.includes(f)):[];
}
const kinds=[{value:"product",label:"Produtos"},{value:"service",label:"Serviços"}];
// An empty catalog has no tab to inherit the type from, so the dialog asks for it.
export function ImportDialog({context,workspaceId,kind:initialKind,chooseKind,formats,close,finish}) {
  const [kind,setKind]=useState(initialKind);
  const files=formats.filter(f=>f!=="paste");
  const options=[...(files.length?[{value:"file",label:"Arquivo"}]:[]),...(formats.includes("paste")?[{value:"paste",label:"Colar lista"}]:[])];
  const supported=files.map(f=>f.toUpperCase()).join(" ou ");
  const [mode,setMode]=useState(()=>options[0].value),[file,setFile]=useState(null),[paste,setPaste]=useState("");
  const [batch,setBatch]=useState(null),[receipt,setReceipt]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [page,setPage]=useState(0),[issues,setIssues]=useState(false);
  const [mapping,setMapping]=useState(null);
  const [lastSelection,setLastSelection]=useState();
  const intent=useRef(null),lock=useRef(false);
  const [expired,setExpired]=useState(false);
  const applicable=batch?.items.filter(i=>i.status==="new" || i.status==="update").length || 0;
  const invalid=batch?.items.some(i=>i.status==="invalid");
  const rows=batch?.items.filter(i=>!issues || i.status==="invalid") || [];
  const selectedColumns=mapping && [mapping.chosen.name,mapping.chosen.amount,mapping.chosen.sku].filter(index=>index>=0);
  async function prepare(selection){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try {
      const format=mode==="file" ? file.name.split(".").at(-1).toLowerCase() : "paste";
      if(!formats.includes(format) || (mode==="file" && (!file.size || file.size>2*1024*1024)))
        throw Error("Escolha um arquivo "+supported+" de até 2 MB.");
      const source=mode==="file"?file:paste, mappingKey=JSON.stringify(selection);
      if(intent.current?.source!==source || intent.current.mappingKey!==mappingKey)
        intent.current={source,mappingKey,key:crypto.randomUUID()};
      const content=mode==="file"?await encodeFile(file):pastedTable(paste);
      const result=await v2Request("catalog/imports/preview",{context,method:"POST",key:intent.current.key,
        body:{kind,format,content,...(selection?{mapping:selection}:{})}});
      if(result?.workspaceId!==workspaceId)throw Error("A empresa mudou. Reabra a importação.");
      if((result.mapping || result.needsMapping) && !Array.isArray(result.mapping?.columns))throw Error("Confira as colunas da planilha.");
      if(result.needsMapping){setBatch(null);setExpired(false);setMapping(editableMapping(result.mapping,result.sheet));return;}
      if(!validBatch(result))throw Error("Não foi possível confirmar as linhas da importação.");
      setMapping(null);setLastSelection(selection);setExpired(false);setBatch(result);
      setPage(0);setIssues(false);
    }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
  }
  async function confirm(){
    if(lock.current || expired || invalid)return;
    lock.current=true;setBusy(true);setError("");
    try {
      const result=await v2Request("catalog/imports/"+batch.id+"/confirm",{context,method:"POST",body:{},key:batch.id});
      if(result.workspaceId!==workspaceId || result.importId!==batch.id ||
        ![result.created,result.updated,result.skipped].every(x=>Number.isSafeInteger(x) && x>=0) ||
        result.created+result.updated+result.skipped!==batch.items.length)throw Error("Não foi possível confirmar o recibo. Tente novamente.");
      setReceipt(result);
    } catch(e){
      const stale=["catalog_import_conflict","catalog_import_expired"].includes(e.code);
      setExpired(stale);
      if(e.status===504)setError("O recibo ainda não chegou. Clique em Aplicar novamente para conferir o mesmo lote.");
      else if(e.code==="catalog_import_expired")setError("A prévia expirou. Atualize a prévia para conferir os preços atuais.");
      else if(e.code==="catalog_import_conflict")setError("Um item do catálogo mudou depois da revisão. Atualize a prévia para conferir a alteração.");
      else setError(e.message);
      if(stale)intent.current=null;
    } finally{lock.current=false;setBusy(false);}
  }
  const noun=kind==="service"?"serviços":"produtos";
  return <ResponsiveDialog open size="md" title={receipt?"Importação concluída":batch?"Revisar importação":mapping?"Conferir colunas":"Importar itens"}
    description={"Catálogo de "+noun} onClose={()=>!busy && (receipt?finish(kind):close())}
    footer={receipt ? <Button variant="primary" onClick={()=>finish(kind)}>Ver catálogo</Button> :
      batch ? <><Button variant="secondary" disabled={busy} onClick={()=>{setBatch(null);setError("");}}>Voltar</Button>
        {expired ? <Button variant="primary" disabled={busy} onClick={()=>prepare(lastSelection)}>{busy?"Atualizando…":"Atualizar prévia"}</Button> :
          <Button variant="primary" disabled={busy || invalid || !applicable} onClick={confirm}>{busy?"Aplicando itens…":"Aplicar "+applicable+" "+(applicable===1?"item":"itens")}</Button>}</> :
      mapping ? <><Button variant="secondary" disabled={busy} onClick={()=>{setMapping(null);setError("");}}>Voltar</Button>
        <Button variant="primary" onClick={()=>prepare(mapping.chosen)} disabled={busy || mapping.chosen.name<0 || mapping.chosen.amount<0 ||
          new Set(selectedColumns).size!==selectedColumns.length}>{busy?"Lendo linhas…":"Revisar linhas"}</Button></> :
      <Button variant="primary" disabled={busy || (mode==="file"?!file:!paste.trim())} onClick={()=>prepare()}>{busy?"Lendo itens…":"Revisar itens"}</Button>}>
    <div className={s.stack} aria-busy={busy}>{busy && <span role="status">{batch && !expired?"Aguardando confirmação do catálogo…":"Preparando a prévia…"}</span>}{receipt ? <div role="status"><strong>{receipt.created} {receipt.created===1?"criado":"criados"} · {receipt.updated} {receipt.updated===1?"atualizado":"atualizados"}</strong>
      <p>{receipt.skipped} linhas ignoradas. As mudanças estão disponíveis no catálogo da empresa.</p></div> :
      batch ? <><strong>{batch.sheet}</strong>{batch.mapping && <div className={s.mappingSummary}><small>Nome: {batch.mapping.columns[batch.mapping.chosen.name]} · Preço: {batch.mapping.columns[batch.mapping.chosen.amount]}
        {batch.mapping.chosen.priceOption==="AV"?" (à vista)":batch.mapping.chosen.priceOption==="AP"?" (a prazo)":""}
        {batch.mapping.chosen.sku>=0?" · SKU: "+batch.mapping.columns[batch.mapping.chosen.sku]:""}</small>
        <Button size="sm" variant="ghost" disabled={busy} onClick={()=>{setMapping(editableMapping(batch.mapping,batch.sheet));setBatch(null);setError("");}}>Ajustar colunas</Button></div>}
      <div className={s.counts}>{Object.entries(labels).map(([key,label])=>{
        const count=batch.items.filter(i=>i.status===key).length;
        return count>0 && <span key={key}><strong>{count}</strong> {label}</span>;
      })}</div>
      <label className={s.check}><input type="checkbox" checked={issues} onChange={e=>{setIssues(e.target.checked);setPage(0);}} />Mostrar só pendências</label>
      <ol className={s.rows} aria-label="Linhas da importação">{rows.slice(page*8,(page+1)*8).map(item=><li key={item.line}>
        <div><small>Linha {item.line} · {labels[item.status]}</small><strong>{item.name || "Sem nome"}</strong><small>{item.issue || item.sku}</small></div>
        <span>{item.priceCents==null?"—":money.format(item.priceCents/100)}</span></li>)}</ol>
      {rows.length===0 && <p>Nenhuma pendência.</p>}{rows.length>8 && <nav className={s.pager} aria-label="Páginas da importação">
        <Button disabled={!page} onClick={()=>setPage(page-1)}>Anterior</Button><span>{page+1} / {Math.ceil(rows.length/8)}</span>
        <Button disabled={(page+1)*8>=rows.length} onClick={()=>setPage(page+1)}>Próxima</Button></nav>}
      <small>{invalid ? "Corrija as linhas marcadas para revisão e envie a lista novamente." : "Linhas duplicadas serão ignoradas."}</small></> :
      mapping ? <><strong>{mapping.sheet}</strong><p>Escolha as colunas que vão para o catálogo. Para preços à vista e a prazo, selecione o preço que a equipe deve consultar.</p>
        <div className={s.form}>{[["name","Nome do item"],["amount","Preço do catálogo"],["sku","Código (SKU)"]].map(([key,label])=><label key={key}>{label}
          <Select label={label} value={String(mapping.chosen[key])} disabled={busy}
            options={[{value:"-1",label:key==="sku"?"Sem SKU":"Selecionar coluna"},...mapping.columns.map((title,i)=>({value:String(i),label:title || "Coluna "+(i+1)}))]}
            onChange={value=>setMapping({...mapping,chosen:{...mapping.chosen,[key]:Number(value)}})} /></label>)}
          <label>Valores na mesma célula<Select label="Valores na mesma célula" value={mapping.chosen.priceOption || ""} disabled={busy}
            options={[{value:"",label:"Usar preço único"},{value:"AV",label:"Usar preço à vista (AV)"},{value:"AP",label:"Usar preço a prazo (AP)"}]}
            onChange={value=>{
              const chosen={...mapping.chosen};
              if(value)chosen.priceOption=value;else delete chosen.priceOption;
              setMapping({...mapping,chosen});
            }} /></label></div>
        <small>Colunas fora da importação: {mapping.columns.filter((_,i)=>!selectedColumns.includes(i)).join(", ") || "nenhuma"}.</small></> :
      <>{chooseKind && <Pills label="Tipo de item" items={kinds} value={kind} onChange={value=>{if(busy)return;setKind(value);setError("");intent.current=null;}} />}
      {options.length>1 && <Pills label="Origem dos itens" items={options} value={mode} onChange={value=>{if(busy)return;setMode(value);setError("");}} />}
      {mode==="file" ? <div className={s.file}>{file ? <FileRow name={file.name} size={file.size} status="done"
          message="Pronta para revisar" onRemove={()=>{if(busy)return;setFile(null);setError("");}} /> :
        <Dropzone title="Arraste a planilha aqui ou escolha um arquivo" accept={files.map(f=>"."+f).join(",")} maxSize={2*1024*1024}
          spec={supported+" · até 2 MB"} disabled={busy} onFiles={([next],[rejected])=>{
            setFile(next || null);
            setError(next || !rejected ? "" : "Escolha um arquivo "+supported+" de até 2 MB.");
          }} />}
        <small>Na primeira aba, use as colunas Nome, Preço e, se houver, SKU.</small></div> :
        <label className={s.paste}>Lista de itens<textarea rows={6} disabled={busy} maxLength={200000} placeholder={"Luminária Sol 149,90\nVaso Oliva 89,00"} value={paste}
          onChange={e=>setPaste(e.target.value)} /><small>Um nome e um preço por linha. Também aceita colunas copiadas de uma planilha.</small></label>}</>}
      {error && <p role="alert">{error}</p>}
    </div>
  </ResponsiveDialog>;
}
