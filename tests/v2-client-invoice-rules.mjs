import test from 'node:test';
import assert from 'node:assert/strict';
import {canReceiveInvoice,chargeDefaults,chargesToDo,chargeStep,dueWord,invoiceQuery,invoiceStates,invoiceMonths,invoiceMonthLabel,isInvoiceMonth,moveInvoiceMonth} from '../lib/client-invoice-rules.mjs';
import {internalAreaAllowed} from '../lib/staff-rules.mjs';
test('customer receipts are shared operations without opening general finance',()=>{
 for(const role of ['owner','account_manager'])assert.equal(internalAreaAllowed(role,'faturas'),true);
 assert.equal(internalAreaAllowed('viewer','faturas'),false);assert.equal(internalAreaAllowed('account_manager','financeiro'),false);
 for(const state of Object.keys(invoiceStates))assert.equal(canReceiveInvoice({state,balanceCents:'100'}),['ready','open','partial'].includes(state));
 assert.equal(canReceiveInvoice({state:'partial',balanceCents:'0'}),false);
});
test('invoice history filters a complete competence month before pagination',()=>{
 const query=invoiceQuery({companyId:'sample',month:'2025-12',q:'Móveis & Cia',state:'partial',page:2}),p=new URLSearchParams(query.split('?')[1]);assert.equal(p.get('month'),'2025-12');assert.equal(p.has('year'),false);assert.equal(p.get('companyId'),'sample');assert.equal(p.get('q'),'Móveis & Cia');assert.equal(p.get('state'),'partial');assert.equal(p.get('page'),'2');assert.equal(p.has('receivedDay'),false);
});
test('monthly navigation crosses years and stays inside supported competence dates',()=>{
 assert.equal(moveInvoiceMonth('2026-12',1),'2027-01');assert.equal(moveInvoiceMonth('2026-01',-1),'2025-12');
 assert.equal(moveInvoiceMonth('2000-01',-1),'2000-01');assert.equal(moveInvoiceMonth('2099-12',1),'2099-12');
 for(const value of ['2026-00','2026-13','2026-1','2026-12-01','1999-12','2100-01',''])assert.equal(isInvoiceMonth(value),false,value);
});
test('invoice competence is displayed in Portuguese independently of native date controls',()=>{
 assert.equal(invoiceMonthLabel('2026-11'),'Novembro de 2026');assert.equal(invoiceMonthLabel('2027-01'),'Janeiro de 2027');assert.equal(invoiceMonths.length,12);assert.equal(invoiceMonths[0].label,'Janeiro');assert.equal(invoiceMonths[11].value,'12');
});
test('each charge asks for one thing at a time, and only of who may do it',()=>{
 const v=state=>({state,balanceCents:'100'});
 assert.deepEqual(['ready','open','partial','tracking','paid'].map(s=>chargeStep(v(s),true)),['charge','receive','receive','edit','see']);
 assert.equal(chargeStep(v('tracking'),false),'see','quem não gerencia não edita');
});
test('what to do now comes first: what is late, then what can be charged',()=>{
 const row=(id,state,dueDay)=>({id,state,dueDay,balanceCents:'100',referenceMonth:'2026-11',target:{id,companyName:id}});
 const order=chargesToDo([[row('cobrar','ready',null)],[row('em-dia','open','2026-12-30'),row('vencida','open','2026-12-01')]],'2026-12-19').map(x=>x.id);
 assert.equal(order.length,3);assert.equal(order[0],'vencida');
 assert.deepEqual([dueWord(row('x','open','2026-12-01'),'2026-12-19'),dueWord(row('y','ready','2026-12-01'),'2026-12-19')],[{late:true,text:'venceu há 18 dias'},null]);
});
test('a new charge is named and dated by its kind and month',()=>{
 const m=chargeDefaults('monthly','2026-12','2026-12-19');assert.match(m.label,/Mensalidade/);assert.deepEqual([m.fromDay,m.toDay],['2026-12-01','2026-12-31']);
 assert.match(chargeDefaults('adhesion','2026-12','2026-12-19').label,/Adesão/);
});
