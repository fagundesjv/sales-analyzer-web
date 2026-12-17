import {randomUUID} from "node:crypto";
import {pathToFileURL} from "node:url";
import {json,startFixtureWeb} from "../web-bff.mjs";
import {fixtureSchedule} from "../diagnostic-schedule.mjs";
import {reviewImport} from "./import.mjs";
import {dayKeys,validateProfile} from "../../../lib/company-profile.mjs";

const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const normalize=value=>String(value??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const first=["Ana","Caio","Luísa","Davi","Marina","Gabriel","Sofia"];
const last=["Santos","Lopes","Souza","Lima","Menezes"];
const products=["Poltrona","Luminária","Vaso","Tapete","Aparador","Espelho","Mesa","Cadeira","Estante","Pendente"];
const finishes=["Sol","Oliva","Ágata","Quartzo","Lua","Areia","Rio","Íris","Brisa","Cedro"];
const services=["Consultoria de interiores","Instalação","Montagem","Manutenção","Transporte","Projeto de iluminação"];
function store(name,large) {
  const members=range(large?35:2,i=>({id:randomUUID(),name:first[i%7]+" "+last[Math.floor(i/7)],
    role:i===0?"manager":"seller",assignedConnectionCount:0}));
  const lines=range(large?50:1,i=>{
    const owner=members[i%members.length];
    owner.assignedConnectionCount++;
    return {id:randomUUID(),name:"Comercial "+String(i+1).padStart(2,"0"),channel:"whatsapp",source:"whatsapp",
      status:i%9===0?"disconnected":"connected",ownerId:owner.id};
  });
  const catalog=range(large?130:3,i=>({id:randomUUID(),name:i<100?products[i%10]+" "+finishes[Math.floor(i/10)]:
    services[(i-100)%6]+" · "+["Essencial","Completo","Express","Personalizado","Empresarial"][Math.floor((i-100)/6)],
    sku:"SA-"+String(i+1).padStart(3,"0"),kind:i<100?"product":"service",priceCents:(i+5)*1900,version:1,
    aliases:[],availability:i%11===0?"on_request":"available",category:i<100?"Casa":"Atendimento",billingUnit:null}));
  const profile={version:1,contact:{name,cnpj:"",phone:"(11) 3000-0000",email:"comercial@example.test"},
    online:{website:"https://example.test",instagram:"@aurora.exemplo",facebook:"",linkedin:""},
    address:{cep:"01001-000",street:"Rua das Acácias",number:"100",extra:"",district:"Centro",city:"São Paulo",uf:"SP"},
    about:{about:"Móveis e projetos de interiores para casas e escritórios."},
    hoursConfigured:large,hours:large?{timezone:"America/Sao_Paulo",days:Object.fromEntries(dayKeys.map((key,i)=>[key,{open:i<6,start:"09:00",end:i===5?"13:00":"18:00",pause:i<5,pauseStart:"12:00",pauseEnd:"13:00"}]))}:null};
  // The seller of the preview: the same three sales counted by usage/sellers, one waiting and one recorded by the manager.
  const month=new Date().toISOString().slice(0,7),at=(daysAgo,hour)=>month+"-"+String(Math.max(1,new Date().getUTCDate()-daysAgo)).padStart(2,"0")+"T"+hour+":00:00Z";
  const sales=!large?[]:[["Marina Costa","Mesa de jantar e seis cadeiras",1,89000,true],["Rafael Nunes","Luminárias da recepção",1,61000,true],
    ["Bianca Rocha","Tapete sob medida",1,37500,true],["Paulo Siqueira","Aparador para o hall",1,42000,false],
    ["Helena Prado","Projeto de iluminação",0,150000,true]].map(([title,summary,author,amountCents,confirmed],i)=>({
    id:randomUUID(),connectionId:lines[1].id,externalId:"conversa-"+i,title,summary,priority:"normal",revision:"1",source:"synthetic",
    pendingRevision:false,evidenceIds:[],favorite:false,
    outcome:{status:"won",recordedBy:members[author].id,recordedAt:at(3+i*4,"10"),amountCents,lossReason:null,
      confirmedBy:confirmed?members[0].id:null,confirmedAt:confirmed?at(2+i*4,String(11+i)):null},
    evidence:[{externalId:"mensagem-"+i,direction:"inbound",occurredAt:at(3+i*4,"09"),text:"Fechado! Pode emitir o pedido."}]}));
  return {id:randomUUID(),members,lines,catalog,profile,sales,receipts:new Map(),batches:new Map(),schedules:new Map(),large};
}
export function companies(){return [store("Aurora Casa · demonstração",true),store("Estúdio Norte · demonstração",false)];}
async function bytes(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>3*1024*1024)throw Error("Use até 2 MB.");chunks.push(chunk);}
  return Buffer.concat(chunks);
}
function paginate(items,params){
  const cursor=params.get("cursor");
  const start=cursor?items.findIndex(x=>x.id===cursor)+1:0;
  const page=items.slice(start,start+Number(params.get("limit") || 25));
  return {items:page,nextCursor:start+page.length<items.length?page.at(-1)?.id:null};
}
export async function startSettingsReview(bundle,{role="manager",port=0,reviewHost,tenants=companies(),settingsEnabled=true}={}){
  let current=tenants[0];
  const manager=role==="manager";
  const user={id:tenants[0].members[manager?0:1].id,name:manager?"Gestora de demonstração":"Vendedor de demonstração",email:role+"@example.test"};
  const work=t=>({id:t.id,name:t.profile.contact.name,role});
  const session=()=>({user,workspace:work(current),workspaces:tenants.map(work),...(settingsEnabled?{capabilities:{settings:{companyProfileRead:true,companyProfileWrite:manager,catalogImport:manager,catalogImportFormats:manager?["csv","xlsx","paste"]:[],sellerUsage:true}}}:{})});
  const forbidden=res=>json(res,403,{error:{code:"forbidden",message:"Acesso restrito."},message:"Acesso restrito."});
  const unavailable=res=>json(res,404,{error:{code:"not_found",message:"Operação indisponível nesta prévia."}});
  const settings=async(req,res,path)=>{
    const ctx=current;
    const fail=(status,code,message)=>json(res,status,{error:{code,message}});
    const profile=()=>({...ctx.profile,workspaceId:ctx.id});
    if(path==="company/profile" && req.method==="GET")return json(res,200,profile());
    if(!manager)return forbidden(res);
    if(path==="company/profile" && req.method==="PATCH"){
      const body=(await bytes(req)).toString();
      const key=user.id+"/"+req.headers["idempotency-key"];
      const receipt=ctx.receipts.get(key);
      if(receipt) return receipt.body===body ? json(res,200,receipt.value) :
        fail(409,"idempotency_mismatch","A solicitação foi alterada.");
      const {section,data,version}=JSON.parse(body);
      if(version!==ctx.profile.version)return fail(409,"company_profile_conflict","O perfil foi atualizado. Seu rascunho está disponível para conferência.");
      const issue=validateProfile(section,data);
      if(issue)return fail(422,"invalid_profile",issue);
      ctx.profile={...ctx.profile,[section]:data,version:version+1,...(section==="hours"?{hoursConfigured:true}:{})};
      const value=profile();
      ctx.receipts.set(key,{body,value});
      return json(res,200,value);
    }
    if(path==="catalog/imports/preview" && req.method==="POST"){
      try {
        const {content,kind,format,mapping}=JSON.parse(await bytes(req));
        const batch=await reviewImport(Buffer.from(content,format==="paste"?"utf8":"base64"),format,kind,ctx.catalog,mapping);
        batch.workspaceId=ctx.id;
        if(batch.needsMapping)return json(res,200,batch);
        batch.id=randomUUID();ctx.batches.set(batch.id,batch);return json(res,200,batch);
      }catch(e){return fail(422,"invalid_import",e.message);}
    }
    const batch=ctx.batches.get(path.split("/")[2]);
    if(batch && path==="catalog/imports/"+batch.id+"/confirm" && req.method==="POST"){
      if(batch.receipt)return json(res,200,batch.receipt);
      const changes=batch.items.filter(x=>["new","update"].includes(x.status));
      for(const item of changes){
        const itemName=normalize(item.name),sku=normalize(item.sku);
        const existing=ctx.catalog.find(x=>(x.kind===item.kind && normalize(x.name)===itemName) || (sku && normalize(x.sku)===sku));
        if(item.status==="new"?existing:!existing || existing.id!==item.id || existing.version!==item.version)
          return fail(409,"catalog_import_conflict","O catálogo mudou. Volte e revise o lote novamente.");
      }
      let created=0,updated=0;
      for(const item of changes){
        if(item.status==="new"){ctx.catalog.push({id:randomUUID(),name:item.name,kind:item.kind,sku:item.sku,priceCents:item.priceCents,
          version:1,category:null,billingUnit:null,aliases:[],availability:"on_request"});created++;}
        else {const old=ctx.catalog.find(x=>x.id===item.id);old.priceCents=item.priceCents;old.version++;updated++;}
      }
      batch.receipt={workspaceId:ctx.id,importId:batch.id,created,updated,skipped:batch.items.length-changes.length};return json(res,200,batch.receipt);
    }
    return unavailable(res);
  };
  return startFixtureWeb(bundle,port,async(req,res,path)=>{
    if(path==="session")return json(res,200,session());
    if(req.headers["x-v2-context"]!==user.id+"/"+current.id)return forbidden(res);
    if(path==="company/profile" || path.startsWith("catalog/imports/"))
      return settingsEnabled?settings(req,res,path):unavailable(res);
    if(path==="session/workspace" && req.method==="PUT"){
      const {workspaceId}=JSON.parse(await bytes(req));const next=tenants.find(x=>x.id===workspaceId);
      if(!next)return forbidden(res);current=next;return json(res,200,session());
    }
    const params=new URL(req.url,"http://localhost").searchParams;
    if(path==="usage/sellers" && settingsEnabled){
      const requested=params.get("period"), active=requested===new Date().toISOString().slice(0,7) && current.large;
      const sellers=current.members.slice(1);
      const rows=sellers.map((member,i)=>{
        const wins=active ? (i+3)%5 : 0;
        return {id:member.id,userId:member.id,name:member.name,consumedCalls:null,
          reservedCalls:null,limitCalls:null,confirmedWins:null,confirmedAmountCents:null,
          recordedWins:wins,recordedAmountCents:String(wins && wins*62500+i*13700)};
      });
      const page=paginate(manager?rows:[{...rows[0],id:user.id,userId:user.id}],params);
      return json(res,200,{workspaceId:current.id,period:requested,attribution:{calls:"unavailable",wins:"recorded_by"},...page});
    }
    if(path==="team")return manager?json(res,200,paginate(current.members,params)):forbidden(res);
    const visible=manager?current.lines:current.lines.filter(x=>x.ownerId===current.members[1].id);
    if(path==="connections" && req.method==="GET")return json(res,200,{...paginate(visible,params),capabilities:{whatsappSelfServe:false}});
    if(path.startsWith("connections/")){
      const [,id,op]=path.split("/");const line=visible.find(x=>x.id===id);
      if(!line)return unavailable(res);
      if(op==="status")return json(res,200,{connectionId:id,status:line.status,channel:line.channel,source:line.source});
      if(op==="diagnostic-schedule"){const schedules=current.schedules;if(!schedules.has(id))schedules.set(id,fixtureSchedule(id,role));
        if(!manager && req.method!=="GET")return forbidden(res);
        return schedules.get(id).handle(req,res);}
    }
    if(path==="catalog/items" && req.method==="GET"){
      const items=current.catalog.filter(x=>(!params.get("kind") || x.kind===params.get("kind")) &&
        (params.get("status")?x.availability===params.get("status"):x.availability!=="archived") &&
        normalize([x.name,x.sku,...x.aliases].join(" ")).includes(normalize(params.get("q"))));
      return json(res,200,paginate(items,params));
    }
    if((path==="catalog/items" && req.method==="POST") || (path.startsWith("catalog/items/") && req.method==="PATCH")){
      if(!manager)return forbidden(res);const data=JSON.parse(await bytes(req));
      if(req.method==="POST"){const item={...data,id:randomUUID(),version:1};current.catalog.push(item);return json(res,201,item);}
      const old=current.catalog.find(x=>x.id===path.split("/").at(-1));
      if(!old || data.version!==old.version)return json(res,409,{error:{code:"catalog_version_conflict"}});
      Object.assign(old,data,{version:old.version+1});return json(res,200,old);
    }
    const now=new Date(),period=now.toISOString().slice(0,7),query=params.get("period");
    const limit=current.large?12000:600, consumed=current.large?8630:0, reserved=current.large?420:0;
    if(path==="performance")return json(res,200,{since:null,people:[]});
    if(path==="budget/usage"){
      if(!manager)return forbidden(res);const past=period!==query;
      return json(res,200,{workspaceId:current.id,period:query,scope:"diagnostic_analysis",mode:"provider_metered",
        commercial:{limitCalls:past?null:limit,consumedCalls:past?0:consumed,reservedCalls:past?0:reserved},
        cost:{currency:"USD",limitMicros:past?null:"90000000",settledMicros:past||!consumed?"0":"42001234",reservedMicros:past||!reserved?"0":"1505000",
          indeterminateMicros:"0",authorizedCount:past?0:reserved,settledCount:past?0:consumed,indeterminateCount:0,availableMicros:past?null:(consumed?"46493766":"90000000")},
        currentTariff:null});
    }
    if(path==="credits")return manager?json(res,200,{workspaceId:current.id,limitCalls:limit,consumedCalls:consumed,reservedCalls:reserved,
      availableCalls:limit-consumed-reserved,nextCycleStartsOn:new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1)).toISOString().slice(0,10)}):forbidden(res);
    if(!manager && path==="conversations"){
      const items=current.sales.map(({evidence,...item})=>item).filter(x=>(!params.get("outcome") || x.outcome.status===params.get("outcome")) &&
        normalize(x.title+" "+x.summary).includes(normalize(params.get("q"))));
      return json(res,200,paginate(items,params));
    }
    const sale=!manager && current.sales.find(x=>path.split("/")[0]==="conversations" && path.split("/")[1]===x.id);
    if(sale && path==="conversations/"+sale.id)return json(res,200,sale);
    if(sale && path.endsWith("/attendance"))return json(res,200,{available:false,messages:[]});
    if(path==="focus")return json(res,200,{round:null});
    if(!manager && path==="summary" && current.sales.length){
      const sum=confirmed=>current.sales.filter(x=>!!x.outcome.confirmedAt===confirmed).reduce((all,x)=>({count:all.count+1,amountCents:String(Number(all.amountCents)+x.outcome.amountCents)}),{count:0,amountCents:"0"});
      return json(res,200,{conversations:current.sales.length,opportunities:0,pendingWins:sum(false),confirmedWins:sum(true)});
    }
    if(path==="summary")return json(res,200,{conversations:0,opportunities:0,pendingWins:{count:0,amountCents:"0"},confirmedWins:{count:0,amountCents:"0"}});
    if(["radar","conversations","alerts","diagnostics","returns","zoe/history"].includes(path))return json(res,200,{items:[],nextCursor:null});
    return unavailable(res);
  },{reviewHost});
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const tenants=companies();
  for(const [role,port,reviewHost] of [["manager",51421,"ajustes-gestor.localhost"],["seller",51422,"ajustes-vendedor.localhost"]]){
    const web=await startSettingsReview(process.argv[2],{role,port,reviewHost,tenants});console.log(role,web.origin,web.revision);
  }
}
