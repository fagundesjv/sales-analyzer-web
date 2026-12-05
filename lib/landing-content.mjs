import {terms} from "./seat-pricing.js";

const n = value => value.toLocaleString("pt-BR");

export const productDefinition = "A Zoe é a assistente de vendas com IA do Sales Analyzer para equipes que atendem pelo WhatsApp.";
export const productSummary = "A Zoe, assistente de vendas com IA do Sales Analyzer, lê as conversas da sua equipe no WhatsApp, mostra quem ficou sem resposta e prepara a próxima mensagem. Você revisa e envia.";
export const planFeatures = ["Leitura das conversas do WhatsApp","Radar de quem espera resposta","Vendas e valores em R$","Próxima mensagem pronta para enviar","Conexão pelo QR Code"];

// The visible FAQ, structured data and text summary share the public product facts.
export const landingQuestions = [
  ["O que é a Zoe do Sales Analyzer?", productDefinition + " Ela identifica conversas sem resposta, mostra valores em risco e sugere como retomar a venda."],
  ["A Zoe envia mensagens automaticamente?", "Não. A Zoe sugere a próxima mensagem. A pessoa que atende revisa e envia a resposta ao cliente."],
  ["Como a Zoe se conecta ao WhatsApp?", "A conexão é feita pelo QR Code, como um aparelho conectado ao WhatsApp. Você pode desconectar pelo celular quando quiser."],
  ["Quanto custa a Zoe?", `O plano custa R$ ${n(terms.seatPrice / 100)} por acesso e por mês, com ${n(terms.included)} mensagens analisadas por acesso a cada mês. A equipe escolhe quantos acessos contratar.`],
  ["O que é um acesso?", "É o login de uma pessoa que atende no WhatsApp. Você contrata quantos acessos a equipe precisa e pode mudar depois."],
  ["O que conta como mensagem analisada?", `Cada mensagem das conversas de venda que a Zoe lê. Cada acesso traz ${n(terms.included)} por mês, que somam no limite da equipe e renovam todo mês.`],
  ["E se o limite acabar?", `A Zoe para de ler mensagens novas até o mês renovar, ou até você colocar mais ${n(terms.packSize)} mensagens por R$ ${n(terms.packPrice / 100)}. O que ela já leu continua lá.`],
  ["Como funciona o teste?", "São 7 dias, contados a partir da conexão do WhatsApp pelo QR Code. Depois, você escolhe quantos acessos quer manter."],
];
