// Original files use the same session and expected company as every other conversation request.
export function conversationFilePath(conversationId, messageId) {
  const encoded = Array.from(new TextEncoder().encode(messageId), byte => String.fromCharCode(byte)).join('');
  return 'conversations/' + conversationId + '/media/' + btoa(encoded).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export async function readConversationFile(path, {context, support, signal} = {}) {
  const headers = {'X-V2-Context':context};
  if (support) headers['X-V2-Support']='1';
  const response = await fetch('/api/v2/' + path,{headers,credentials:'same-origin',cache:'no-store',signal});
  if (!response.ok) {
    const data=await response.json().catch(()=>null);
    if (response.status===401 || data?.error?.code==='stale_context') window.dispatchEvent(new Event('sa2-session-changed'));
    if (['evolution_unavailable','evolution_unconfigured','whatsapp_unavailable'].includes(data?.error?.code))
      throw new Error('Não foi possível buscar o original. Se o WhatsApp estiver desconectado, reconecte e tente novamente. A transcrição continua disponível.');
    throw new Error(response.status===404 ? 'O original não foi encontrado no WhatsApp. Tente buscar novamente.' :
      response.status===401 ? 'Entre novamente para abrir este arquivo.' :
      response.status===413 ? 'Este arquivo ultrapassa o limite de 25 MB.' : 'Não foi possível carregar o arquivo. Tente novamente.');
  }
  const blob=await response.blob();
  if (!blob.size) throw new Error('O arquivo chegou vazio. Tente novamente.');
  return blob;
}

// Text files stay inert: they are never interpreted as markup or executable content.
export async function conversationDocumentPreview(blob, name = '') {
  if (blob.type === 'application/pdf') return {kind:'pdf'};
  if (blob.size > 512 * 1024 || !(/\.(txt|csv|json|md|log|xml)$/i.test(name) || blob.type === 'text/plain')) return null;
  try {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await blob.arrayBuffer());
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return null;
    return {kind:'text',text};
  } catch { return null; }
}
