// Porte da V1 (lib/admin/sales-playbook.ts): roteiros curtos para conversas reais, por situação e por canal (WhatsApp ou reunião). Cada caminho segue o sinal de quem compra e nunca promete resultado não verificado.
// Canais: "whatsapp" | "meeting". Etapas SPIN: S, P, I, N. Grupos: Começar, Retomar, Objeções, Decisão.
export const PLAYBOOK_GROUPS = ["Começar", "Retomar", "Objeções", "Decisão"];

export const SPIN_STEPS = [
  { id: "S", label: "Situação" },
  { id: "P", label: "Problema" },
  { id: "I", label: "Impacto" },
  { id: "N", label: "Valor" },
];

/** Short prompts for real conversations. Each path follows the buyer's signal; it never promises an unverified result. */
export const SALES_PLAYBOOK = [
  {
    id: "first-contact", group: "Começar", label: "Primeiro contato", cue: "Ainda não há uma conversa sobre a operação.",
    rule: "Peça permissão. Se não houver interesse, não empurre uma demonstração.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Sou da Sales Analyzer. Posso te fazer uma pergunta rápida sobre as conversas de venda no WhatsApp?",
        spin: [
          "Como vocês acompanham as conversas que chegam pelo WhatsApp hoje?",
          "Qual parte desse acompanhamento dá mais trabalho?",
          "Quando isso passa despercebido, o que acontece com o atendimento?",
          "Se essas conversas aparecessem priorizadas, o que seria útil para vocês?",
        ],
        close: "Faz sentido eu te mostrar um exemplo da Zoe em 15 minutos? Qual dia funciona?",
      },
      meeting: {
        opening: "Quero entender seu processo antes de mostrar a plataforma. Posso começar pelo WhatsApp?",
        spin: [
          "Como uma conversa entra, ganha responsável e chega até a venda?",
          "Em qual ponto vocês perdem mais visibilidade?",
          "O que a equipe precisa fazer quando isso ocorre?",
          "O que mudaria se o gestor visse as conversas que pedem ação?",
        ],
        close: "Posso mostrar um caso da Zoe ligado ao ponto que você trouxe e definir um teste com seu time?",
      },
    },
  },
  {
    id: "asked-to-see", group: "Começar", label: "Pediu para conhecer", cue: "O contato solicitou informação ou demonstração.",
    rule: "Descubra o motivo do pedido antes de abrir uma apresentação completa.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Vi seu interesse na Sales Analyzer. O que você quer melhorar no acompanhamento das conversas?",
        spin: [
          "Como vocês fazem isso hoje?",
          "O que ainda não consegue enxergar bem?",
          "O que essa falta de visibilidade atrasa na operação?",
          "O que você precisaria ver para saber se a Zoe ajuda?",
        ],
        close: "Te mostro esse ponto num exemplo prático. Podemos reservar 15 minutos?",
      },
      meeting: {
        opening: "O que motivou você a pedir esta conversa agora?",
        spin: [
          "Como o time acompanha essas conversas hoje?",
          "Qual dificuldade você quer resolver primeiro?",
          "O que acontece se ela continuar nas próximas semanas?",
          "Que evidência faria você considerar um teste útil?",
        ],
        close: "Vou mostrar só o fluxo ligado a essa prioridade. Se fizer sentido, quem deve avaliar o teste com você?",
      },
    },
  },
  {
    id: "asked-material", group: "Começar", label: "Pediu material", cue: "O contato quer algo para ler ou encaminhar.",
    rule: "Envie só o que responde à dúvida e combine quando conversar sobre isso.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Te envio algo direto. Qual pergunta esse material precisa responder?",
        spin: [
          "Quem vai ler esse material com você?",
          "O que ainda não ficou claro sobre acompanhar as conversas?",
          "Se essa dúvida continuar, o que impede vocês de decidir?",
          "Que exemplo ajudaria a avaliar se a Zoe serve para o time?",
        ],
        close: "Envio o trecho certo e combinamos 10 minutos para tirar as dúvidas? Quando funciona?",
      },
      meeting: {
        opening: "Qual decisão esse material precisa ajudar vocês a tomar?",
        spin: [
          "Quem vai revisar o conteúdo depois da reunião?",
          "Que ponto do processo ainda precisa ficar claro?",
          "O que acontece se esse ponto continuar sem resposta?",
          "Que exemplo vocês gostariam de ver no material?",
        ],
        close: "Vou enviar só o conteúdo ligado a esse ponto. Quando podemos ouvir o retorno de quem vai avaliar?",
      },
    },
  },
  {
    id: "no-reply", group: "Retomar", label: "Parou de responder", cue: "Houve conversa, mas o contato não voltou.",
    rule: "Retome o assunto real uma vez; ofereça uma saída simples.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Retomando nosso papo sobre acompanhar as conversas de venda: ainda vale olhar isso agora ou prefere que eu encerre por aqui?",
        spin: [
          "O processo de acompanhar o WhatsApp mudou desde nossa conversa?",
          "O ponto que você mencionou ainda dá trabalho?",
          "Se ficar como está, quem precisa absorver esse trabalho?",
          "Valeria ver um exemplo focado nesse ponto?",
        ],
        close: "Se ainda for prioridade, combinamos 15 minutos. Se não, encerro sem problema.",
      },
      meeting: {
        opening: "Na última conversa, você citou uma dificuldade no acompanhamento. Isso ainda merece atenção?",
        spin: [
          "O que mudou no processo desde então?",
          "O problema anterior continua ou surgiu outro mais importante?",
          "Qual impacto ele teve nesse intervalo?",
          "O que tornaria útil retomar a avaliação agora?",
        ],
        close: "Se há prioridade, definimos um teste curto e um responsável. Se não há, qual momento faz sentido para retomar?",
      },
    },
  },
  {
    id: "after-demo", group: "Retomar", label: "Depois da demonstração", cue: "A pessoa viu a Zoe e ainda não definiu um passo.",
    rule: "Peça uma reação concreta. Não repita a apresentação inteira.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Do que vimos na Zoe, o que fez sentido e o que ainda ficou em aberto?",
        spin: [
          "Quem mais viu ou comentou a demonstração?",
          "Qual dúvida impede vocês de avançar?",
          "O que continua acontecendo enquanto essa dúvida não é resolvida?",
          "Que teste ou evidência deixaria a decisão mais segura?",
        ],
        close: "Podemos definir um teste com critério, responsável e data para revisar o resultado?",
      },
      meeting: {
        opening: "Antes de avançar, qual parte da demonstração você usaria e qual parte ainda questiona?",
        spin: [
          "Quem precisa revisar o que mostramos?",
          "Que ponto ainda não ficou provado para vocês?",
          "Qual efeito de deixar esse ponto sem resposta?",
          "Que teste seria suficiente para decidir com segurança?",
        ],
        close: "Vamos definir o critério do teste, quem participa e quando avaliamos juntos?",
      },
    },
  },
  {
    id: "price", group: "Objeções", label: "Perguntou preço", cue: "O valor veio antes do escopo ou do problema.",
    rule: "Não invente preço nem esconda a pergunta. Combine o escopo e encaminhe uma proposta real.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Te passo uma proposta correta. Antes, quantas pessoas e números de WhatsApp entrariam na operação?",
        spin: [
          "Quantos números e vendedores vocês acompanham hoje?",
          "O que falta no processo atual para valer essa avaliação?",
          "Quanto trabalho isso gera para o time ou gestor?",
          "O que uma solução precisaria entregar para justificar o investimento?",
        ],
        close: "Com esse escopo, preparo a proposta e te explico o que está incluído. Quem deve recebê-la com você?",
      },
      meeting: {
        opening: "Vamos chegar ao valor certo para o seu cenário. Primeiro, qual seria o escopo da equipe e dos WhatsApps?",
        spin: [
          "Quantos números e pessoas participariam?",
          "O que precisa funcionar melhor do que funciona hoje?",
          "Qual custo operacional você vê nesse ponto?",
          "Que resultado faria o investimento valer a pena para vocês?",
        ],
        close: "Vou formalizar o escopo e a proposta sem supor valores aqui. Quem participa da decisão e quando revisamos juntos?",
      },
    },
  },
  {
    id: "uses-crm", group: "Objeções", label: "Já usa CRM", cue: "O contato diz que já tem ferramenta ou processo.",
    rule: "Respeite o CRM existente. Procure uma lacuna concreta nas conversas, se houver.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Ótimo que vocês já usam CRM. O que entra nele automaticamente e o que ainda fica só nas conversas?",
        spin: [
          "Como o WhatsApp alimenta o CRM hoje?",
          "Há alguma conversa que exige conferência manual para não ficar parada?",
          "Quando isso acontece, o que o gestor precisa fazer?",
          "Se a Zoe apontasse essas conversas, isso complementaria seu processo?",
        ],
        close: "Se existe essa lacuna, posso mostrar um exemplo sem mexer no CRM de vocês. Vale 15 minutos?",
      },
      meeting: {
        opening: "Quero entender o que o CRM já resolve bem antes de falar da Zoe.",
        spin: [
          "Quais informações do WhatsApp chegam ao CRM sem esforço manual?",
          "O que ainda precisa ser conferido fora dele?",
          "O que acontece quando essa conferência atrasa?",
          "Se essa parte ficasse visível, isso ajudaria a equipe?",
        ],
        close: "Se identificamos uma lacuna, mostro um exemplo pontual. Se o CRM já cobre tudo, não faz sentido duplicar trabalho.",
      },
    },
  },
  {
    id: "no-time", group: "Objeções", label: "Sem tempo agora", cue: "A pessoa está ocupada ou pede para falar depois.",
    rule: "Respeite o tempo. Peça uma escolha objetiva e não inicie um diagnóstico longo.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Sem problema. Prefere que eu te mande um exemplo curto ou volte a falar em outro dia?",
        spin: [
          "Quando você costuma revisar o atendimento do WhatsApp?",
          "O que mais toma tempo nessa revisão?",
          "O que fica sem acompanhamento quando o dia aperta?",
          "Um exemplo de 2 minutos ajudaria a decidir se vale retomar?",
        ],
        close: "Combinado. Retomo no dia que você indicar ou te envio o exemplo agora, como preferir.",
      },
      meeting: {
        opening: "Temos pouco tempo. Qual pergunta sobre a operação vale responder hoje?",
        spin: [
          "Quem acompanha o WhatsApp no dia a dia?",
          "Qual ponto pede mais atenção agora?",
          "O que acontece se ele esperar mais um mês?",
          "Valeria reservar outra conversa só para esse ponto?",
        ],
        close: "Vamos registrar o ponto e marcar uma conversa curta com quem precisa estar nela?",
      },
    },
  },
  {
    id: "decision-maker", group: "Decisão", label: "Precisa alinhar com alguém", cue: "Sócio, gestor ou outra área participa da decisão.",
    rule: "Ajude o contato a levar um problema e um critério claros, não um discurso pronto.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Faz sentido envolver essa pessoa. Qual ponto ela vai querer avaliar primeiro?",
        spin: [
          "Como essa decisão costuma ser tomada aí?",
          "Que dúvida ela provavelmente levantará?",
          "O que pode ficar parado se vocês não alinharem isso?",
          "Que exemplo ou dado ajudaria vocês a decidir juntos?",
        ],
        close: "Podemos fazer 15 minutos com vocês dois e olhar só esse ponto? Quem devo incluir?",
      },
      meeting: {
        opening: "Quem mais precisa confiar nessa mudança para ela avançar?",
        spin: [
          "Como essa pessoa acompanha o processo hoje?",
          "Que objeção ou requisito ela teria?",
          "O que a falta de alinhamento pode atrasar?",
          "Que evidência devemos levar para uma decisão conjunta?",
        ],
        close: "Vamos agendar uma conversa com essa pessoa, o ponto a avaliar e uma data de decisão?",
      },
    },
  },
  {
    id: "proposal-review", group: "Decisão", label: "Proposta em análise", cue: "A proposta foi enviada e ainda não houve decisão.",
    rule: "Busque a dúvida real e a data da decisão. Não faça cobrança vazia.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Sobre a proposta: o que ainda precisa ficar claro para vocês decidirem?",
        spin: [
          "Quem está revisando a proposta com você?",
          "Qual item do escopo ainda gera dúvida?",
          "O que fica parado enquanto isso não é decidido?",
          "Que ajuste ou explicação ajudaria a concluir a avaliação?",
        ],
        close: "Podemos revisar esse ponto com quem decide e combinar uma data de retorno?",
      },
      meeting: {
        opening: "Qual é o principal ponto pendente da proposta para uma decisão?",
        spin: [
          "Quem já analisou o escopo e quem ainda precisa analisar?",
          "Qual requisito ainda não está claro?",
          "O que muda se a decisão for adiada?",
          "Que confirmação deixaria o grupo confortável para decidir?",
        ],
        close: "Vamos registrar a pendência, o responsável por respondê-la e a data da decisão?",
      },
    },
  },
  {
    id: "no-pain", group: "Decisão", label: "Não vê problema", cue: "O contato considera o processo atual suficiente.",
    rule: "Teste uma hipótese com respeito. Se não houver lacuna, encerre bem.",
    scripts: {
      whatsapp: {
        opening: "{saudacao} Se o processo já está funcionando, ótimo. Como vocês confirmam que nenhuma conversa importante ficou sem próximo passo?",
        spin: [
          "Como vocês verificam isso hoje?",
          "Há algum caso que o processo ainda não cobre?",
          "Se esse caso acontecer, qual seria o efeito?",
          "Se não há lacuna, faz sentido deixar esse assunto para outro momento?",
        ],
        close: "Entendi. Não vou forçar uma demonstração. Posso retomar se essa prioridade mudar?",
      },
      meeting: {
        opening: "Pode ser que vocês já tenham isso bem resolvido. Quero entender como conferem o resultado.",
        spin: [
          "Como vocês sabem que todas as conversas relevantes têm próximo passo?",
          "Existe alguma exceção que exige revisão manual?",
          "Se ela passa, qual consequência aparece?",
          "Se não há uma lacuna relevante, concorda que não vale um teste agora?",
        ],
        close: "Se encontramos uma exceção, posso mostrar um exemplo dela. Se não, deixamos registrado e seguimos em contato.",
      },
    },
  },
];

export function personalizePlaybookText(text, contactName) {
  const name = contactName.trim().replace(/\s+/g, " ").slice(0, 80);
  return text.replaceAll("{saudacao}", name ? `Oi, ${name}!` : "Oi!");
}
