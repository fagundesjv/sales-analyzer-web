import test from 'node:test';
import assert from 'node:assert/strict';
import {can,internalAreaAllowed} from '../lib/staff-rules.mjs';
import {clientAccessMode} from '../lib/client-account-search.mjs';
import {cents,decimal,shiftMonth} from '../lib/internal-console-rules.mjs';
test('internal sellers manage both client roles without company finance or intelligence',()=>{
 for(const role of ['owner','account_manager'])for(const view of ['manager','seller'])assert.equal(clientAccessMode(role,view),'operate');
 assert.equal(clientAccessMode('viewer','seller'),'inspect');
 for(const area of ['financeiro','zoe','erros']){assert.equal(internalAreaAllowed('owner',area),true);assert.equal(internalAreaAllowed('account_manager',area),false);}
 for(const area of ['geral','crm','contas','faturas','ajustes'])assert.equal(internalAreaAllowed('account_manager',area),true);
 assert.equal(can('account_manager','finance'),false);assert.equal(can('owner','finance'),true);
});
test('currency input retains cents and rejects ambiguous or fractional cents',()=>{
 assert.equal(cents('1500,50'),150050);assert.equal(cents('0.10'),10);assert.equal(cents(''),null);assert.equal(cents('0'),0);
 for(const v of ['-1','1.001','1.000,00','1e5','Infinity','1000000001'])assert.ok(Number.isNaN(cents(v)),v);
 assert.equal(decimal('5,2532'),5.2532);assert.equal(shiftMonth('2026-01',-1),'2025-12');
});
