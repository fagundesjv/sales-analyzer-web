import test from 'node:test';
import assert from 'node:assert/strict';
import {canReceiveInvoice,invoiceQuery,invoiceStates,invoiceMonths,invoiceMonthLabel,isInvoiceMonth,moveInvoiceMonth} from '../lib/client-invoice-rules.mjs';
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
