import {today} from './internal-console-rules.mjs';
const closedStages=['won','lost'];
export const taskKinds=[{value:'call',label:'Ligação'},{value:'email',label:'E-mail'},{value:'meeting',label:'Reunião'},{value:'other',label:'Tarefa'}];
export const proposalStatuses=[{value:'draft',label:'Rascunho'},{value:'sent',label:'Enviada'},{value:'accepted',label:'Aceita'},{value:'rejected',label:'Recusada'},{value:'canceled',label:'Cancelada'}];
export const dateLabel=value=>value?value.split('-').reverse().join('/'):'Sem data';
/** A day as it is said: today, tomorrow, yesterday, or the day and month (with the year when it is another one). */
export function dayWord(day,now=new Date()){
 if(!day)return 'sem data';
 const local=n=>new Date(now.getTime()+n*864e5).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}),near={[local(0)]:'hoje',[local(1)]:'amanhã',[local(-1)]:'ontem'}[day];
 if(near)return near;const [y,m,d]=day.split('-');return d+'/'+m+(y===local(0).slice(0,4)?'':'/'+y);
}
/** The day that comes `n` days after today, in Brasília. */
export const dayFrom=(n,now=new Date())=>new Date(now.getTime()+n*864e5).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
/** The kind of a step, read from what was written: nobody is asked for it. */
export const kindOf=text=>/\b(lig|telefon)/i.test(text)?'call':/\be-?mail/i.test(text)?'email':/\b(visit|apresenta|reuni|demonstra)/i.test(text)?'meeting':'other';
/** Finishing the open step of this negotiation leaves it with nothing to do: no other task, no action written on it, and it is still open. */
export const leavesEmpty=d=>!closedStages.includes(d.stage)&&(d.openTasks??(d.nextTask?1:0))<=1&&!(d.nextTask&&d.nextAction);
export const nextWork=d=>d.nextTask?{label:d.nextTask.title,day:d.nextTask.dueDay,time:d.nextTask.dueTime}:d.nextAction?{label:d.nextAction,day:d.dueDay,time:null}:null;
export function dueState(day,time=null,now=new Date()){
 if(!day)return 'later';
 const local=now.toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
 if(day<local)return 'overdue';if(day>local)return 'later';
 if(time&&now.toLocaleTimeString('en-GB',{timeZone:'America/Sao_Paulo',hour12:false}).slice(0,5)>time)return 'overdue';
 return 'today';
}
export function taskPayload(t){return {title:t.title,kind:t.kind,dueDay:t.dueDay,dueTime:t.dueTime,responsibleId:t.responsibleId,status:t.status,version:t.version};}
export function crmQuery(f){
 const p=new URLSearchParams({q:f.q??'',page:String(f.page??1)});
 if(f.archived)p.set('archived','true');if(f.responsible==='none')p.set('unassigned','true');else if(f.responsible)p.set('responsibleId',f.responsible);
 for(const k of ['stage','priority','focus'])if(f[k])p.set(k,f[k]);
 return 'crm?'+p;
}
export const blankTask=staffId=>({title:'',kind:'call',dueDay:today(),dueTime:null,responsibleId:staffId,status:'open'});
export const safeProposalLink=url=>{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}};
/** What a negotiation asks for now: it is late, it is for today, it has no next step, or nothing. A closed one asks for nothing. */
export function dealNeed(d,now=new Date()){
 if(closedStages.includes(d.stage))return null;
 const next=nextWork(d);if(!next)return 'missing';
 const due=dueState(next.day,next.time,now);return due==='later'?null:due;
}
export const focusCuts=[{value:'',label:'Todas'},{value:'overdue',label:'Atrasadas'},{value:'today',label:'Para hoje'},{value:'missing',label:'Sem próximo passo'},{value:'high',label:'Alta prioridade'}];
export const dealMatches=(d,focus,now=new Date())=>!focus||(focus==='high'?d.priority==='high':dealNeed(d,now)===focus);
export const focusCounts=(items,now=new Date())=>Object.fromEntries(focusCuts.filter(c=>c.value).map(c=>[c.value,items.filter(d=>dealMatches(d,c.value,now)).length]));
/** What asks for someone comes first; inside each group the order of the API stays. */
export function byUrgency(items,now=new Date()){
 const rank=d=>({overdue:0,today:1,missing:2}[dealNeed(d,now)]??3);
 return [...items].sort((a,b)=>rank(a)-rank(b));
}
/** Whole days since the last change, for a negotiation nobody touched. */
export const quietDays=(d,now=new Date())=>d.updatedAt?Math.max(0,Math.floor((now-new Date(d.updatedAt))/864e5)):0;
/** The list cut here, when every negotiation is already on the page: the cut and the count of each stage, as the API answers them. */
export function cutDeals(data,{focus,stage},now=new Date()){
 const cut=data.items.filter(d=>dealMatches(d,focus,now)),items=cut.filter(d=>!stage||d.stage===stage),stages={};
 for(const d of items)stages[d.stage]=(stages[d.stage]??0)+1;
 return {...data,items,total:items.length,stages};
}
/** The month of the people in the cut, added up. Without a goal or a closed negotiation there is no percentage: null, never zero. */
export function monthTotals(rows){
 const sum=key=>rows.reduce((n,r)=>n+Number(r[key]??0),0),won=sum('won'),lost=sum('lost'),replies=sum('replies'),target=sum('targetCents'),booked=sum('bookedCents');
 return {won,lost,replies,booked,target:target||null,part:target?Math.round(100*booked/target):null,leads:sum('leads'),conversion:won+lost?Math.round(100*won/(won+lost)):null,
  replyMinutes:replies?Math.round(rows.reduce((n,r)=>n+Number(r.firstReplyMinutes??0)*Number(r.replies??0),0)/replies):null};
}
/** The query of the CRM when there are more negotiations than one page: the cut goes to the API, where priority is its own field. */
export const pagedQuery=f=>crmQuery(f.focus==='high'?{...f,focus:'',priority:'high'}:f);
