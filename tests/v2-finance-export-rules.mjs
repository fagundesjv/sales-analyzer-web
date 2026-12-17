import test from 'node:test';
import assert from 'node:assert/strict';
import {financeExport} from '../lib/finance-export.mjs';

const lines=[
 {provider:'acme',currency:'USD',amount:2.123456,brlCents:1104,basis:'actual',source:'contract',recurring:true},
 {provider:'credito',currency:'BRL',amount:-3,brlCents:-300,basis:'actual',source:'api'},
 {provider:'estimado',currency:'USD',amount:5,brlCents:2600,basis:'estimate',source:'api'},
 {provider:'sem-valor',currency:'USD',amount:null,brlCents:null,basis:'actual',source:'missing'}
];
const report={rate:5,fxSource:'manual',fee:4,lines};
const month={month:'2024-02',entries:[],services:[],costImport:{report},connectorImport:{report},
 settings:{usdBrl:4,fxSource:'ptax',ptax:{date:'2024-02-01'}}};
test('export separates each source and uses the saved exchange and signed credits',()=>{
 for(const source of ['copy','connectors']){
  const all=financeExport(month,source),actual=financeExport(month,source,{status:'actual'});
  assert.equal(all.count,4);assert.equal(all.missing,1);assert.equal(actual.count,2);assert.equal(actual.total,804);
  assert.equal(actual.csv.split('\r\n').length,3);assert.match(actual.csv,/2,123456;"USD";5,00000000;"manual";"";4,0000;11,04/);
  assert.equal(financeExport(month,source,{status:'credit'}).total,-300);
  assert.equal(financeExport(month,source,{q:'SEM'}).missing,1);
  assert.equal(financeExport(month,source,{status:'estimate'}).total,2600);
 }
});
test('quoted cells avoid formulas, avoid disclosing notes, and keep missing conversions blank',()=>{
 const record={day:'2024-02-01',direction:'revenue',description:'\t =1;"x"\r\n',category:'@cmd',amount_cents:'123',currency:'USD',status:'paid',brlCents:492,reference:'not-for-export'};
 const one=financeExport({...month,entries:[record,{...record,description:'omit',status:'void'}]},'entries',{status:'paid'});
 assert.equal(one.count,1);assert.equal(one.csv.charCodeAt(0),0xfeff);assert.equal(one.csv.split('\r\n').length,2);
 assert.ok(one.csv.includes("'  =1;")&&one.csv.includes("'@cmd")&&one.csv.includes('""x""'));
 assert.doesNotMatch(one.csv,/omit|not-for-export/);
 assert.match(one.csv,/4,00000000;"ptax";"2024-02-01"/);
 const service={name:'Computação',category:'@cmd',record:{currency:'USD',amount_cents:123,basis:'estimate'},brlCents:null};
 const result=financeExport({...month,services:[service]},'services',{q:'computacao'});
 assert.equal(result.missing,1);assert.equal(result.count,1);assert.match(result.csv,/;;;"não"/);
});
