export const channels=['WhatsApp','E-mail','Ligação'];
const stages={
 new:['Como o time decide quais contatos responder primeiro?','Posso entender como vocês organizam o atendimento hoje?'],
 contact:['Em qual ponto o time mais perde oportunidades?','Podemos escolher uma situação do dia a dia para a demonstração?'],
 proposal:['O escopo atende às linhas e às pessoas envolvidas?','Conseguiu revisar a proposta? Posso esclarecer o escopo ou ajustar alguma condição?'],
 account_created:['Quem vai conectar a primeira linha da empresa?','Quer ajuda para conectar o WhatsApp e acompanhar a primeira análise?'],
 analysis_done:['Qual oportunidade da primeira análise merece atenção?','Podemos revisar juntos os atendimentos que ficaram sem resposta?'],
 follow_up:['Qual decisão ainda está em aberto?','Podemos retomar nossa conversa ou há uma data melhor para falar?'],
 won:['Quem participa do início da operação?','Podemos combinar os próximos passos e definir quem participa da implantação?'],
 lost:['Qual foi o principal motivo para não avançar?','Agradeço seu tempo. Se puder compartilhar o que pesou na decisão, vou usar o retorno para melhorar nosso atendimento.']
};

export function salesGuide(stage,channel){
 const [question,line]=stages[stage]??stages.new;
 const message=channel==='E-mail'?'Olá!\n\n'+line+'\n\nAgradeço a atenção.\nEquipe Sales Analyzer':
  channel==='Ligação'?'Olá, aqui é da Sales Analyzer. Você tem um minuto? '+question:
  'Olá! '+line;
 return {question,message};
}
