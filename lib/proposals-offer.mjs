// Porte da V1 (lib/propostas/oferta.ts). Oferta padrão da proposta comercial (deck 16:9). Genérica: serve para qualquer segmento e não cita pessoas.
// Nos textos, **negrito** fica verde, ~~texto~~ fica vermelho, <br> quebra a linha e {cliente} e {validade} são trocados pelo gerador.
// Regras do dono: dados de mercado sempre com fonte; exemplos marcados como exemplo; as metas de venda são meta, não garantia; sem desconto nem "se paga".
// Nenhum valor comercial mora aqui: adesão, mensalidade e metas são campos da proposta, preenchidos pela equipe, e o deck sem um valor não mostra a linha.
export const OFERTA_PADRAO = {
  capa: { acima: "Proposta exclusiva para", abaixo: "Seu comercial às claras" },
  mercado: {
    rotulo: "O que os números dizem",
    titulo: "Quem responde **primeiro**, vende.",
    cards: [
      { valor: "7×", tom: "verde", texto: "mais chance de venda respondendo em **até 1 hora**.", fonte: "Harvard Business Review, 2011" },
      { valor: "42 h", tom: "vermelho", texto: "é quanto as empresas demoram para responder.", fonte: "Harvard Business Review, 2011" },
      { valor: "23%", tom: "vermelho", texto: "**nunca** respondem.", fonte: "Harvard Business Review, 2011" },
      { valor: "93%", tom: "verde", texto: "dos leads que viraram venda foram alcançados **até a 6ª tentativa**.", fonte: "Velocify, 2012" },
      { valor: "80%", tom: "verde", texto: "preferem falar com empresas por mensagem.", fonte: "Meta e BCG, 2024" },
    ],
  },
  zoe: {
    rotulo: "Apresentando",
    titulo: "Esta é a **Zoe**.",
    lead: "Lê cada conversa do seu WhatsApp: texto, áudio, foto e comprovante.",
    // Totais informados pelo dono em 28/10/2026.
    numeros: [
      { valor: "+1 milhão", texto: "de conversas lidas" },
      { valor: "+18 milhões", texto: "de mensagens" },
      { valor: "+2,3 milhões", texto: "de áudios ouvidos" },
      { valor: "+2 milhões", texto: "de fotos e comprovantes" },
    ],
    nota: "Dados da plataforma até 28/10/2026.",
  },
  como: {
    rotulo: "Como funciona",
    titulo: "Do WhatsApp ao **raio-x** em 3 passos.",
    passos: [
      { titulo: "Conecta pelo QR Code", texto: "Sem trocar de número." },
      { titulo: "A Zoe lê tudo", texto: "Texto, áudio, foto e comprovante." },
      { titulo: "Você sabe o que fazer", texto: "Quem espera, quanto vale e a resposta pronta." },
    ],
    notaTela: "Tela da plataforma · dados fictícios",
  },
  time: {
    rotulo: "Cada vendedor, todo dia",
    titulo: "Quem cobra é **o número**.",
    colunas: [
      { titulo: "1ª resposta", campo: "resposta", cor: true },
      { titulo: "Sem resposta", campo: "semResposta", cor: true },
      { titulo: "Follow-ups", campo: "followups" },
      { titulo: "Vendas", campo: "vendas", verde: true },
    ],
    linhas: [
      { nome: "Vendedor A", sigla: "A", resposta: "6 min", semResposta: "2", followups: "58", vendas: "14", tom: "verde" },
      { nome: "Vendedor B", sigla: "B", resposta: "47 min", semResposta: "9", followups: "21", vendas: "8", tom: "amarelo" },
      { nome: "Vendedor C", sigla: "C", resposta: "2 h 10", semResposta: "23", followups: "6", vendas: "4", tom: "amarelo" },
      { nome: "Vendedor D", sigla: "D", resposta: "9 h 30", semResposta: "41", followups: "0", vendas: "1", tom: "vermelho" },
    ],
    nota: "Exemplo.",
  },
  implantacao: {
    rotulo: "Onboarding",
    titulo: "A Zoe começa a ler **na hora**.",
    lead: "Em 3 dias, o onboarding deixa tudo no jeito do seu time.",
    dias: [
      { dia: "Hoje", titulo: "Zoe no ar", itens: ["WhatsApp conectado", "Leitura desde o primeiro minuto"], destaque: true },
      { dia: "D1", titulo: "Grupo e dados", itens: ["Grupo no WhatsApp", "Dados da operação"] },
      { dia: "D2", titulo: "Contrato", itens: ["Assinatura digital do contrato"] },
      { dia: "D3", titulo: "Time pronto", itens: ["Acesso para cada vendedor", "Alertas e follow-up"] },
    ],
  },
  acompanhamento: {
    rotulo: "Acompanhamento",
    titulo: "Todo dia, às **12h e às 18h**, você sabe onde focar.",
    relatorio: {
      hora: "12:00",
      linhas: [
        { rotulo: "Tempo médio de resposta", valor: "14 min" },
        { rotulo: "Clientes sem resposta", valor: "7", tom: "amarelo" },
        { rotulo: "Menos performance", valor: "Vendedor D", tom: "vermelho" },
        { rotulo: "Vendas no turno", valor: "R$ 18.940", tom: "verde" },
        { rotulo: "Vendas no mês", valor: "R$ 312.600", tom: "verde" },
      ],
      feedback: "Foco da tarde: os 7 clientes sem resposta.",
    },
    focoRotulo: "Onde focar",
  },
  investimento: {
    rotulo: "Investimento",
    titulo: "Quanto custa ter a Zoe **no seu time**.",
    // Os valores (adesão, mensalidade) vêm da proposta; aqui só o que cada cartão diz.
    precos: [
      { id: "adesao", rotulo: "Adesão", periodo: "pagamento único", texto: "Onboarding em 3 dias." },
      { id: "mensalidade", rotulo: "Mensalidade", periodo: "por mês", texto: "", destaque: true },
    ],
    extras: [
      { rotulo: "Consumo por uso", texto: "Cobrado à parte.", valor: "À parte" },
      { rotulo: "Closer humano", texto: "Opcional, com a Zoe.", valor: "Sob consulta", opcional: true },
    ],
    incluiTitulo: "Está incluído",
    inclui: [
      "Leitura de texto, áudio, foto e PDF",
      "Fila de quem espera e valor em risco",
      "Resposta pronta no tom do seu time",
      "Acesso por vendedor",
      "Relatórios às 12h e às 18h",
    ],
  },
  retorno: {
    rotulo: "Primeiro, a venda",
    titulo: "A meta é vender **mais do que custa**.",
    metaRotulo: "Meta de vendas",
    pagaRotulo: "Você paga",
    // Meta e valor vêm da proposta; a linha só aparece com os dois.
    linhas: [
      { id: "adesao", rotulo: "Adesão", quando: "no 1º mês", vezesTexto: "a adesão" },
      { id: "mensalidade", rotulo: "Mensalidade", quando: "por mês", vezesTexto: "a mensalidade" },
    ],
    texto: "A Zoe acompanha as suas vendas e avisamos você em cada marco.",
  },
  passos: {
    rotulo: "Próximos passos",
    titulo: "Do **sim** ao time pronto.",
    passos: [
      { titulo: "Aceite", texto: "Você aprova." },
      { titulo: "D1", texto: "Grupo e dados." },
      { titulo: "D2", texto: "Contrato." },
      { titulo: "D3", texto: "Time pronto." },
      { titulo: "Boletos", texto: "Por e-mail ou WhatsApp." },
    ],
    condicoesTitulo: "Condições",
    condicoes: ["Boleto bancário", "Contrato digital", "Válida até {validade}"],
    foraTitulo: "Não está incluído",
    fora: ["Envio automático de mensagens", "Integração sem avaliação técnica", "Estoque, logística e notas fiscais"],
  },
  fechamento: {
    rotulo: "Próximo passo",
    titulo: "Vamos colocar a Zoe **para trabalhar**?",
    lead: "Um **sim** e ela começa a ler hoje.",
  },
};
