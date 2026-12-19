import test from 'node:test';
import assert from 'node:assert/strict';
import {byUrgency,crmQuery,cutDeals,dealNeed,dueState,focusCounts,monthTotals,nextWork,pagedQuery,safeProposalLink,taskPayload} from '../lib/crm-work-rules.mjs';
import {dealPayload} from '../lib/internal-console-rules.mjs';
test('task deadlines use Brasilia and date-only tasks keep the whole day',()=>{
 const now=new Date('2026-12-04T18:00:00Z');
 assert.equal(dueState('2026-12-04',null,now),'today');assert.equal(dueState('2026-12-04','14:30',now),'overdue');assert.equal(dueState('2026-12-04','16:30',now),'today');assert.equal(dueState('2026-12-03',null,now),'overdue');assert.equal(dueState('2026-12-05',null,now),'later');
 assert.equal(dueState('2026-12-04',null,new Date('2026-12-05T01:00:00Z')),'today');
});
test('commercial fields survive edits and agenda does not overwrite the legacy action',()=>{
 const d={title:'Cliente',contact:'',email:'',phone:'',companyId:null,stage:'account_created',manualStage:'proposal',amountCents:null,responsibleId:null,nextAction:'Ação anterior',dueDay:'2026-12-03',lostReason:'',archived:false,version:4,priority:'high',source:'Indicação',tags:['Piloto'],expectedDay:null,description:'Contexto',nextTask:{title:'Apresentação',dueDay:'2026-12-04',dueTime:null}};
 assert.equal(nextWork(d).label,'Apresentação');const b=dealPayload(d);assert.equal(b.nextAction,'Ação anterior');assert.equal(b.stage,'proposal');assert.deepEqual(b.tags,['Piloto']);assert.equal(b.priority,'high');assert.equal(Object.hasOwn(b,'nextTask'),false);
 assert.equal(taskPayload({title:'Ligação',kind:'call',dueDay:'2026-12-04',dueTime:null,responsibleId:null,status:'done',version:2,dealTitle:'Empresa'}).dealTitle,undefined);
});
test('shared portfolio query supports unassigned, priorities and actionable filters',()=>{
 const query=new URLSearchParams(crmQuery({q:'indicação',responsible:'none',priority:'high',focus:'missing',archived:true,page:2}).split('?')[1]);
 assert.equal(query.get('unassigned'),'true');assert.equal(query.has('responsibleId'),false);assert.equal(query.get('page'),'2');assert.equal(query.get('focus'),'missing');
 for(const url of ['javascript:alert(1)','data:text/html,hello','https://user:password@example.test'])assert.equal(safeProposalLink(url),null);
 assert.equal(safeProposalLink('https://example.test/proposta'),'https://example.test/proposta');
});
test('the board reads what asks for someone, counts it and puts it first',()=>{
 const now=new Date('2026-12-04T15:00:00Z'),d=(id,stage,dueDay,extra={})=>({id,stage,priority:'normal',nextAction:dueDay?'Ligar':'',dueDay,nextTask:null,...extra});
 const items=[d('later','new','2026-12-20'),d('missing','contact',null),d('today','new','2026-12-04'),d('late','proposal','2026-12-01',{priority:'high'}),d('won','won',null)];
 assert.deepEqual(items.map(x=>dealNeed(x,now)),[null,'missing','today','overdue',null]);
 assert.deepEqual(focusCounts(items,now),{overdue:1,today:1,missing:1,high:1});
 assert.deepEqual(byUrgency(items,now).map(x=>x.id),['late','today','missing','later','won']);
 const cut=cutDeals({items,stages:{},total:5},{focus:'',stage:'new'},now);assert.deepEqual([cut.total,cut.stages],[2,{new:2}]);
 const query=new URLSearchParams(pagedQuery({q:'',responsible:'',stage:'',focus:'high',archived:false,page:1}).split('?')[1]);assert.equal(query.get('priority'),'high');assert.equal(query.get('focus')||'','');
});
test('the month adds people up and never makes a percentage out of nothing',()=>{
 const none=monthTotals([{bookedCents:'0',targetCents:null,won:0,lost:0,replies:0,leads:3,firstReplyMinutes:null}]);
 assert.deepEqual([none.target,none.part,none.conversion,none.replyMinutes,none.leads],[null,null,null,null,3]);
 const two=monthTotals([{bookedCents:'50000',targetCents:'100000',won:1,lost:1,replies:1,firstReplyMinutes:10,leads:2},{bookedCents:'25000',targetCents:null,won:1,lost:0,replies:3,firstReplyMinutes:30,leads:4}]);
 assert.deepEqual([two.booked,two.target,two.part,two.conversion,two.replyMinutes,two.leads],[75000,100000,75,67,25,6]);
});
