import test from 'node:test';
import assert from 'node:assert/strict';
import {crmQuery,dueState,nextWork,safeProposalLink,taskPayload} from '../lib/crm-work-rules.mjs';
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
