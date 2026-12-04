import {today} from './internal-console-rules.mjs';
export const taskKinds=[{value:'call',label:'Ligação'},{value:'email',label:'E-mail'},{value:'meeting',label:'Reunião'},{value:'other',label:'Tarefa'}];
export const proposalStatuses=[{value:'draft',label:'Rascunho'},{value:'sent',label:'Enviada'},{value:'accepted',label:'Aceita'},{value:'rejected',label:'Recusada'},{value:'canceled',label:'Cancelada'}];
export const dateLabel=value=>value?value.split('-').reverse().join('/'):'Sem data';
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
