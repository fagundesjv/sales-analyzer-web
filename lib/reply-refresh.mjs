import {whatsappError} from './whatsapp-names.mjs';

export const readingActive = job => ['queued','running'].includes(job?.status);
const limits = new Set(['monthly_call_limit','ai_cost_limit','account_trial_limit','trial_limit','no_quota']);
const holds = {
  line_without_member:'Este WhatsApp está sem uma pessoa responsável. Confira a equipe antes de atualizar.',
  line_number_unknown:'O número deste WhatsApp ainda está sendo conferido. Aguarde a confirmação da conexão.',
  trial_paused:'As leituras do teste estão em pausa. Tente mais tarde.',
  account_trial_paused:'As leituras do teste estão em pausa. Tente mais tarde.',
  paywall:'O plano da empresa precisa ser ativado para fazer uma nova leitura.',
  canceled:'O plano da empresa precisa ser ativado para fazer uma nova leitura.',
  suspended:'As leituras desta empresa estão suspensas.',
};

// A changed revision does not prove that a worker is running. Use the actual job and connection.
export function replyRefreshView({stale,reply,job,line,paused,starting,error,errorCode,readOnly,manager}) {
  if (!stale) return null;
  if (readOnly) return {blocked:true,message:'Esta visão é só de leitura. A atualização deve ser pedida pela equipe da empresa.'};
  if (starting) return {pending:true,title:'Pedindo atualização',message:'Enviando o pedido de leitura desta linha…'};
  if (paused) return {blocked:true,title:'Leituras pausadas',message:'Retome a Zoe para atualizar a leitura e gerar uma nova sugestão.',href:'#config-zoe',label:'Ver configuração da Zoe'};
  if (['disconnected','pairing','provisioning','unavailable'].includes(line?.status)) return {
    blocked:true,title:'WhatsApp desconectado',message:manager
      ? 'O histórico continua disponível. Reconecte este WhatsApp para atualizar a leitura e gerar uma nova sugestão.'
      : 'O histórico continua disponível. Peça ao gestor para reconectar este WhatsApp e atualizar a leitura.',
    href:'#whatsapps/'+line.id,label:manager?'Reconectar WhatsApp':'Ver WhatsApp',
  };
  const code = errorCode || (readingActive(job) ? job.hold : job?.status==='failed' ? job.error : null);
  if (limits.has(code) || reply?.state==='no_quota') return {blocked:true,title:'Limite de leitura atingido',
    message:'A atualização aguarda disponibilidade no limite de análise da empresa.',...(manager?{href:'#uso/ajustes',label:'Conferir uso'}:{})};
  if (holds[code]) return {blocked:true,title:'Leitura aguardando liberação',message:holds[code]};
  if (code==='ai_cost_indeterminate') return {blocked:true,title:'Consumo em conferência',message:'Aguarde a conferência do consumo desta leitura antes de pedir outra atualização.'};
  if (error) return {title:'Não foi possível atualizar',message:error};
  if (readingActive(job)) return {pending:true,title:'Atualizando sugestão',message:job.providerDelay
    ? 'A leitura está aguardando o serviço de análise. A sugestão aparece aqui quando estiver pronta.'
    : 'A Zoe está atualizando a leitura desta linha. A sugestão aparece aqui quando estiver pronta.'};
  if (job?.status==='failed') return {title:'A última leitura não terminou',message:whatsappError(job.error)
    ? 'Não foi possível ler o WhatsApp. Confira a conexão e tente atualizar novamente.'
    : 'A última análise não foi concluída. Peça uma nova leitura para atualizar a sugestão.'};
  return {message:'Há uma leitura mais recente pendente. Peça a atualização para gerar uma sugestão com as mensagens atuais.'};
}
