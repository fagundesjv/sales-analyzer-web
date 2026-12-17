import test from 'node:test';
import assert from 'node:assert/strict';
import {crmStages} from '../lib/internal-console-rules.mjs';
import {channels,salesGuide} from '../lib/crm-playbook.mjs';
test('cada etapa oferece sua própria pergunta e três textos',()=>{
 assert.equal(new Set(crmStages.map(s=>salesGuide(s.value,'WhatsApp').question)).size,crmStages.length);
 for(const s of crmStages){
  const texts=channels.map(c=>salesGuide(s.value,c).message);
  assert.equal(new Set(texts).size,3);
  for(const text of texts)assert.doesNotMatch(text,/https?:|12h|18h/);
 }
});
