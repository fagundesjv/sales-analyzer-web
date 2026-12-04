import test from 'node:test';
import assert from 'node:assert/strict';
import {targetVisual} from '../lib/client-result-visuals.mjs';
import {runProgress} from '../lib/run-progress-rules.mjs';
const target={progressPercent:66.67,status:'tracking',eligible:false,gainCents:'100000',targetCents:'150000',remainingCents:'50000'};
test('return indicators retain overachievement, unconfigured targets and exact remaining values',()=>{
 const waiting=targetVisual(target);assert.equal(waiting.tone,'amber');assert.equal(waiting.value,'66,67%');assert.equal(waiting.arc,33.335);assert.match(waiting.caption,/500,00/);assert.equal(waiting.detail,'33,33% restante');
 const reached=targetVisual({...target,progressPercent:133.33,eligible:true,remainingCents:'0'});assert.equal(reached.value,'133,33%');assert.equal(reached.arc,50);assert.equal(reached.tone,'green');assert.equal(reached.caption,'Pronta para cobrar');
 assert.equal(targetVisual(null).value,'—');assert.equal(targetVisual({...target,progressPercent:0}).value,'0%');
 assert.equal(targetVisual({...target,status:'void'}).tone,'gray');assert.equal(targetVisual({...target,status:'paid'}).caption,'Recebido');
});
test('completed readings with zero counters do not claim active classification',()=>{
 const p=runProgress({status:'completed',stage:'analyze',percent:100,conversations:0,conversationsTotal:0});
 assert.equal(p.completed,true);assert.equal(p.label,'Leitura concluída');assert.equal(p.conversations,'Sem conversas contabilizadas');assert.equal(p.conversations.includes('0 de 0'),false);
 const work=runProgress({status:'running',stage:'analyze',percent:14,conversations:8,conversationsTotal:163});assert.equal(work.value,14);assert.equal(work.tone,'blue');assert.equal(work.conversations,'8 de 163 conversas');
 const finishing=runProgress({status:'running',stage:'analyze',percent:100,conversations:0,conversationsTotal:0});assert.equal(finishing.value,undefined);assert.equal(finishing.label,'Finalizando leitura');
 assert.equal(runProgress({status:'failed',percent:14,conversations:8,conversationsTotal:163}).tone,'red');
 assert.equal(runProgress({status:'queued',percent:0,conversations:0,conversationsTotal:0}).label,'Na fila');
});
