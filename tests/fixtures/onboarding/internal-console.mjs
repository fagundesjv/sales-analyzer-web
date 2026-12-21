// Explicit local-only examples. Never imported by product code or packaged server.
import {createCommercialWork} from './crm-work.mjs';
import {createClientTargets} from './client-targets.mjs';
import {randomUUID} from 'node:crypto';
export function createInternalConsole({json,body,error,staff,companies,gainFor}){
 const goals=new Map(),imports=new Map();
 const links=new Map(staff.map(p=>[p.id,randomUUID()]));
 const deals=new Map(),activities=new Map(),services=new Map(),entries=new Map(),settings=new Map(),costs=new Map();
 const stamp=()=>new Date().toISOString(),month=stamp().slice(0,7),day=stamp().slice(0,10),seller=staff.find(p=>p.role==='account_manager');
 const d={id:randomUUID(),title:'Horizonte Decoração',contact:'Clara (exemplo)',email:'clara@example.test',phone:'',companyId:null,companyName:null,stage:'proposal',manualStage:'proposal',amountCents:'149000',responsibleId:seller.id,responsibleName:seller.name,nextAction:'Retomar apresentação',dueDay:day,lostReason:'',archived:false,version:1,createdAt:stamp(),updatedAt:stamp()};
 deals.set(d.id,d);activities.set(d.id,[]);
 const work=createCommercialWork({deals,activities,staff,json,body,error}),targets=createClientTargets({json,body,error,companies,entries,gainFor});
 const svc={id:randomUUID(),name:'Infraestrutura de exemplo',category:'Infraestrutura',currency:'BRL',archived:false,version:1};services.set(svc.id,svc);
 costs.set(svc.id+month,{service_id:svc.id,month:month+'-01',amount_cents:32000,currency:'BRL',basis:'actual',reference:'Exemplo local',recurring:true,version:1,updated_at:stamp()});
 function list(params){
  const q=(params.get('q')??'').toLowerCase(),responsible=params.get('responsibleId');
  const found=[...deals.values()].filter(x=>x.archived===(params.get('archived')==='true')&&(!q||(x.title+' '+x.contact+' '+x.email+' '+x.source+' '+x.tags.join(' ')).toLowerCase().includes(q))&&(!responsible||x.responsibleId===responsible)&&(!params.has('unassigned')||!x.responsibleId)&&(!params.has('priority')||x.priority===params.get('priority')));
  const stages={};for(const d of found)stages[d.stage]=(stages[d.stage]??0)+1;
  const filtered=found.filter(x=>(!params.has('stage')||x.stage===params.get('stage'))&&(!params.has('focus')||(params.get('focus')==='missing'&&!x.nextAction&&!work.workDeal(x).nextTask)||(params.get('focus')==='today'&&(work.workDeal(x).nextTask?.dueDay??x.dueDay)===day)||(params.get('focus')==='overdue'&&(work.workDeal(x).nextTask?.dueDay??x.dueDay)<day))),offset=(Number(params.get('page')??1)-1)*100;
  const performance={team:[...new Set(found.map(d=>d.responsibleId))].map(id=>({id,name:staff.find(p=>p.id===id)?.name??'Sem responsável',open:found.filter(d=>d.responsibleId===id&&!['won','lost'].includes(d.stage)).length,won:found.filter(d=>d.responsibleId===id&&d.stage==='won').length})),sources:[...new Set(found.map(d=>d.source))].map(name=>({name:name||'Não informada',count:found.filter(d=>d.source===name).length}))};
  return{total:filtered.length,items:filtered.slice(offset,offset+100).map(work.workDeal),stages,performance,missing:found.filter(d=>!d.nextAction&&!work.workDeal(d).nextTask&&!['won','lost'].includes(d.stage)).length,openAmountCents:String(found.filter(x=>!['won','lost'].includes(x.stage)).reduce((n,x)=>n+Number(x.amountCents??0),0)),due:found.filter(x=>x.nextAction&&x.dueDay&&x.dueDay<=day).length,
   team:staff.filter(p=>p.active&&p.role!=='viewer').map(({id,name})=>({id,name})),clients:{companies:companies.size,users:[...companies.values()].reduce((n,c)=>n+c.crew.length,0),connected:[...companies.values()].filter(c=>c.lines.some(l=>l.status==='connected')).length}};
 }
 const automatic=new Map(),quotes=new Map();
 function snapshot(from,to){
  const months=[];for(let m=from;m<=to;){
   const s=settings.get(m)??{version:0,usdBrl:null,budgetCents:null,cardFee:null},ptax=quotes.get(m)??null,fx=s.usdBrl??ptax?.rate??null,convert=(amount,currency)=>currency==='BRL'?amount:fx?Math.round(amount*fx*(1+(s.cardFee??0)/100)):null;
   const rows=[...services.values()].filter(s=>!s.archived).map(service=>{
    const recent=[...costs.values()].filter(c=>c.service_id===service.id&&c.month.slice(0,7)<=m).sort((a,b)=>b.month.localeCompare(a.month))[0];
    const record=recent&&(recent.month.slice(0,7)===m||recent.recurring)?recent:null;
    return{...service,record,carriedFrom:record&&record.month.slice(0,7)!==m?record.month.slice(0,7):null,brlCents:record?convert(record.amount_cents,record.currency):null,ownVersion:recent?.month.slice(0,7)===m?recent.version:0};
   });
   const es=[...entries.values()].filter(e=>e.day.slice(0,7)===m).map(e=>({...e,brlCents:convert(e.amount_cents,e.currency)})),known=rows.filter(s=>s.record);
   const sum=xs=>xs.some(x=>x.brlCents===null)?null:xs.reduce((n,x)=>n+x.brlCents,0);
   months.push({month:m,...(automatic.has(m)?{connectorImport:automatic.get(m)}:{}),...(imports.has(m)?{costImport:imports.get(m)}:{}),settings:{version:s.version,usdBrl:fx,ptax,fxSource:s.usdBrl?'manual':ptax?'ptax':'missing',budgetCents:s.budgetCents,cardFee:s.cardFee,budgetFrom:s.budgetCents===null?null:m,manual:{usdBrl:s.usdBrl,budgetCents:s.budgetCents,cardFee:s.cardFee}},services:rows,entries:es,totals:{costsCents:sum(known),actualCents:sum(known.filter(s=>s.record.basis==='actual')),estimatedCents:sum(known.filter(s=>s.record.basis==='estimate')),revenueCents:sum(es.filter(e=>e.direction==='revenue'&&e.status==='paid')),paidExpensesCents:sum(es.filter(e=>e.direction==='expense'&&e.status==='paid')),missingServices:rows.filter(s=>!s.record).length,missingFx:known.some(s=>s.brlCents===null)}});
   const next=new Date(m+'-01T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);m=next.toISOString().slice(0,7);
  }return{from,to,months,source:'v2_records',automaticConnections:true};
 }
 const handle=async function(req,res,path,url,who){
  if(!/^(crm|finance|client-invoices)(\/|$)/.test(path))return false;
  const deny=()=>error(res,403,'forbidden','Esta área é exclusiva do dono da Sales Analyzer.');
  if(path.startsWith('finance')&&who.role!=='owner'&&!(who.role==='admin'&&path.startsWith('finance/targets'))){deny();return true;}
  if(path.startsWith('client-invoices')&&who.role==='viewer'){deny();return true;}
  if(req.method!=='GET'&&who.role==='viewer'){deny();return true;}
  if(path==='crm/goals'){
   const b=req.method==='PUT'?await body(req):null,m=b?.month??url.searchParams.get('month');
   if(b){
    if(!['owner','admin'].includes(who.role)){deny();return true;}
    const key=m+b.responsibleId;
    if(b.version!==(goals.get(key)?.version??0)){error(res,409,'stale_record','A meta mudou.');return true;}
    goals.set(key,{targetCents:b.targetCents===null?null:String(b.targetCents),version:b.version+1});
   }
   json(res,200,{month:m,items:staff.filter(p=>p.active&&p.role!=='viewer').map(p=>({
    id:p.id,name:p.name,active:true,targetCents:null,version:0,...goals.get(m+p.id),bookedCents:'50000',won:1,lost:1,unpriced:0,
    conversion:50,leads:2,replies:1,firstReplyMinutes:15
   }))});return true;
  }
  if(await work.handle(req,res,path,url,who)||await targets.handle(req,res,path,url,who))return true;
  if(path==='crm'&&req.method==='GET'){json(res,200,{...list(url.searchParams),...(who.role==='viewer'?{}:{signupRef:links.get(who.id)})});return true;}
  const match=/^crm(?:\/([^/]+)(\/activities)?)?$/.exec(path);
  if(match){
   const id=match[1],old=deals.get(id);
   if(req.method==='GET'){json(res,200,{deal:old,activities:activities.get(id)??[]});return true;}
   const b=await body(req);
   if(old&&old.version!==b.version){error(res,409,'stale_record','O registro mudou.');return true;}
   if(match[2]){
    activities.get(id).unshift({id:randomUUID(),kind:b.kind==='first_reply'?'note':b.kind,text:b.kind==='first_reply'?'Primeira resposta · '+b.text:b.text,at:stamp(),staffName:who.name});old.version++;
    if(b.kind==='task_done'){old.nextAction='';old.dueDay=null;}
    json(res,201,{deal:old,activities:activities.get(id)});return true;
   }
   const made={priority:'normal',source:'',tags:[],description:'',expectedDay:null,closedAt:null,...old,...b,id:id??randomUUID(),amountCents:b.amountCents===null?null:String(b.amountCents),companyName:b.companyId?companies.get(b.companyId)?.name:null,responsibleName:staff.find(p=>p.id===b.responsibleId)?.name??null,manualStage:b.stage,stage:b.companyId&&['new','contact','proposal'].includes(b.stage)?'account_created':b.stage,version:(old?.version??0)+1,createdAt:old?.createdAt??stamp(),updatedAt:stamp()};
   deals.set(made.id,made);if(!activities.has(made.id))activities.set(made.id,[]);json(res,id?200:201,made);return true;
  }
  if(path==='finance/sync'&&req.method==='POST'){
   const b=await body(req);
   const line={provider:'servico-teste',currency:'BRL',basis:'actual',amount:-5,brlCents:-500,originalBrlCents:-500,recurring:true,source:'manual'};
   const report={month:b.month,actualCents:-500,estimateCents:null,missing:0,missingFx:false,credits:1,differences:0,lines:[line],rate:null,fee:null,fxSource:'unknown'};
   const revision='b'.repeat(64),saved=!automatic.has(b.month);
   if(saved)automatic.set(b.month,{report,revision,loadedAt:stamp()});
   json(res,200,{revision,saved});return true;
  }
  if(path==='finance/ptax'&&req.method==='POST'){
   const {month}=await body(req),quote={date:month+'-01',rate:5.1234,kind:'monthly_average'};
   quotes.set(month,quote);json(res,200,quote);return true;
  }
  if(path==='finance/import'&&req.method==='POST'){
   const b=await body(req);
   if(!b.csv.includes(b.month)){error(res,400,'invalid_request','Confira o mês.');return true;}
   const line={provider:'servico-teste',currency:'BRL',basis:'actual',amount:-5,brlCents:-500,originalBrlCents:-500,recurring:true,source:'manual'};
   const report={month:b.month,actualCents:-500,estimateCents:null,missing:0,missingFx:false,credits:1,differences:0,lines:[line],rate:null,fee:null,fxSource:'unknown'};
   const revision='a'.repeat(64),saved=b.apply&&!imports.has(b.month);
   if(saved)imports.set(b.month,{report,revision,loadedAt:stamp()});
   json(res,200,{report,revision,saved});return true;
  }
  if(path==='finance'&&req.method==='GET'){const to=url.searchParams.get('to')??month;json(res,200,snapshot(url.searchParams.get('from')??to,to));return true;}
  const b=await body(req);
  if(path==='finance/settings'){const s={...b,version:(settings.get(b.month)?.version??0)+1};settings.set(b.month,s);json(res,200,{month:b.month+'-01',usd_brl:b.usdBrl,budget_cents:b.budgetCents,card_fee:b.cardFee,version:s.version});return true;}
  const f=/^finance\/(services|entries)(?:\/([^/]+)(\/cost)?)?$/.exec(path);
  if(f){
   if(f[3]){const key=f[2]+b.month,s={service_id:f[2],month:b.month+'-01',amount_cents:b.amountCents,currency:b.currency,basis:b.basis,reference:b.reference,recurring:b.recurring,version:(costs.get(key)?.version??0)+1,updated_at:stamp()};costs.set(key,s);json(res,200,s);return true;}
   const map=f[1]==='services'?services:entries,id=f[2]??randomUUID();
   const s=f[1]==='services'?{...b,id,version:(map.get(id)?.version??0)+1}:{id,direction:b.direction,description:b.description,category:b.category,amount_cents:b.amountCents,currency:b.currency,day:b.day,status:b.status,company_id:b.companyId,reference:b.reference,version:(map.get(id)?.version??0)+1,updated_at:stamp()};
   map.set(id,s);json(res,f[2]?200:201,s);return true;
  }return false;
 };
 handle.targets=targets.summary;return handle;
}
