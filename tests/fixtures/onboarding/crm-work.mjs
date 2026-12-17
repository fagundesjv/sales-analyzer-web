// Local-only synthetic commercial work. Production never imports this module.
import {randomUUID} from 'node:crypto';
export function createCommercialWork({deals,activities,staff,json,body,error}){
 const history=[];
 const tasks=new Map(),proposals=new Map(),stamp=()=>new Date().toISOString(),day=stamp().slice(0,10),manager=staff.find(p=>p.role==='account_manager');
 const first=[...deals.values()][0];
 for(const [i,title] of ['Ateliê Aurora','Clínica Horizonte','Estúdio Jardim','Ótica Monte Azul','Escola Caminhos','Mercado da Vila'].entries()){
  const d={...first,id:randomUUID(),title,contact:['Marina','Pedro','Lara'][i%3]+' (exemplo)',stage:['new','contact','proposal','follow_up','won','lost'][i],manualStage:['new','contact','proposal','follow_up','won','lost'][i],amountCents:String((i+2)*50000),source:['Indicação','Prospecção','Instagram'][i%3],priority:i%3===0?'high':'normal',tags:i%2?['Demonstração']:['Indicação'],nextAction:i<4?'Agendar demonstração':'',dueDay:i<4?day:null,lostReason:i===5?'Sem orçamento neste ciclo':''};deals.set(d.id,d);activities.set(d.id,[]);
 }
 for(const d of deals.values())Object.assign(d,{priority:d.priority??'normal',source:d.source??'Indicação',tags:d.tags??[],description:'Negociação sintética para testar a rotina comercial.',expectedDay:day,closedAt:null});
 function task(t){return {...t,responsibleName:staff.find(p=>p.id===t.responsibleId)?.name??null};}
 function workDeal(d){const open=[...tasks.values()].filter(t=>t.dealId===d.id&&t.status==='open').sort((a,b)=>a.dueDay.localeCompare(b.dueDay)||(a.dueTime??'24:00').localeCompare(b.dueTime??'24:00'));return {...d,nextTask:open[0]?task(open[0]):null,openTasks:open.length};}
 const seeded={id:randomUUID(),dealId:first.id,title:'Revisar proposta com o gestor',kind:'call',dueDay:day,dueTime:'09:00',responsibleId:manager.id,status:'open',version:1,createdAt:stamp(),updatedAt:stamp(),completedAt:null};tasks.set(seeded.id,seeded);
 async function handle(req,res,path,url,who){
  const standalone=/^crm\/tasks(?:\/([^/]+))?$/.exec(path);
  if(standalone){
   const b=await body(req),before=tasks.get(standalone[1]);
   if(standalone[1]&&(!before||before.dealId!==null)){error(res,404,'not_found','Tarefa não encontrada.');return true;}
   if(before&&before.version!==b.version){error(res,409,'stale_record','A tarefa mudou.');return true;}
   const t={...b,id:before?.id??randomUUID(),dealId:null,dealTitle:'Sem negociação',version:(before?.version??0)+1,createdAt:before?.createdAt??stamp(),updatedAt:stamp(),completedAt:b.status==='done'?stamp():null};
   tasks.set(t.id,t);json(res,before?200:201,task(t));return true;
  }
  if(path==='crm/agenda'&&req.method==='GET'){
   const p=url.searchParams,q=(p.get('q')??'').toLowerCase(),all=[...tasks.values()].filter(t=>!deals.get(t.dealId)?.archived&&t.status===(p.get('status')??'open')&&(!p.has('responsibleId')||t.responsibleId===p.get('responsibleId'))&&(!p.has('unassigned')||!t.responsibleId)&&(!p.has('from')||t.dueDay>=p.get('from'))&&(!p.has('to')||t.dueDay<=p.get('to'))&&(t.title+' '+(deals.get(t.dealId)?.title??'')).toLowerCase().includes(q)).sort((a,b)=>a.dueDay.localeCompare(b.dueDay)),offset=(Number(p.get('page')??1)-1)*100;
   json(res,200,{total:all.length,items:all.slice(offset,offset+100).map(t=>({...task(t),dealTitle:deals.get(t.dealId)?.title??'Sem negociação',priority:deals.get(t.dealId)?.priority??t.priority}))});return true;
  }
  const m=/^crm\/([^/]+)(?:\/(tasks|proposals)(?:\/([^/]+))?)?$/.exec(path);if(!m)return false;
  const d=deals.get(m[1]);if(!d){error(res,404,'not_found','Negociação não encontrada.');return true;}
  if(!m[2]){if(req.method!=='GET')return false;json(res,200,{deal:workDeal(d),activities:activities.get(d.id)??[],tasks:[...tasks.values()].filter(t=>t.dealId===d.id).map(task),proposalHistory:history.filter(t=>t.dealId===d.id),proposals:[...proposals.values()].filter(t=>t.dealId===d.id)});return true;}
  const b=await body(req),map=m[2]==='tasks'?tasks:proposals,old=map.get(m[3]);
  if(m[3]&&(!old||old.dealId!==d.id)){error(res,404,'not_found','Registro não encontrado.');return true;}
  if(old&&old.version!==b.version){error(res,409,'stale_record','O registro mudou.');return true;}
  const record={...b,id:old?.id??randomUUID(),dealId:d.id,version:(old?.version??0)+1,createdAt:old?.createdAt??stamp(),updatedAt:stamp(),...(m[2]==='tasks'?{completedAt:b.status==='done'?stamp():null}:{amountCents:b.amountCents===null?null:String(b.amountCents)})};
  if(m[2]==='proposals'){
   if(old)history.unshift(old);
   Object.assign(record,{scope:b.scope??'',validUntil:b.validUntil??null,number:old?.number??String(map.size+1),customer:d.contact||d.title,opportunity:d.title});
  }
  map.set(record.id,record);d.version++;d.updatedAt=stamp();
  activities.get(d.id).unshift({id:randomUUID(),kind:'changed',text:(m[2]==='tasks'?'Tarefa: ':'Proposta: ')+record.title+' · '+record.status,at:stamp(),staffName:who.name});
  json(res,old?200:201,m[2]==='tasks'?task(record):record);return true;
 }
 return {handle,workDeal};
}
