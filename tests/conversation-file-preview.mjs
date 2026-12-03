import assert from 'node:assert/strict';
import {test} from 'node:test';
import {conversationDocumentPreview} from '../lib/conversation-file.mjs';

test('PDF attachments are recognized and text attachments stay inert', async()=>{
  assert.deepEqual(await conversationDocumentPreview(new Blob(['%PDF'],{type:'application/pdf'}),'proposta.pdf'),{kind:'pdf'});
  const markup='<script>alert("arquivo")</script>';
  assert.deepEqual(await conversationDocumentPreview(new Blob([markup]),'arquivo.txt'),{kind:'text',text:markup});
  assert.deepEqual(await conversationDocumentPreview(new Blob(['Olá!'],{type:'text/plain'}),'sem-extensao'),{kind:'text',text:'Olá!'});
});
test('unknown, oversized and binary documents remain downloadable without decoding', async()=>{
  assert.equal(await conversationDocumentPreview(new Blob(['office']),'documento.docx'),null);
  assert.equal(await conversationDocumentPreview(new Blob(['a'.repeat(512*1024+1)]),'grande.txt'),null);
  assert.equal(await conversationDocumentPreview(new Blob([new Uint8Array([0,65])]),'binario.txt'),null);
  assert.equal(await conversationDocumentPreview(new Blob([new Uint8Array([255])]),'invalido.txt'),null);
});
