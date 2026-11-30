import {canCreateWhatsApp,isWhatsAppLine} from "../../lib/v2-capabilities";

export function connectionNextStep(manager, connections) {
  const lines = connections.items;
  const selfServe = canCreateWhatsApp(manager,connections);
  const whatsapp = lines.filter(isWhatsAppLine);
  if (whatsapp.some(line => line.status === "connected")) return {
    title:"Sua linha está pronta para a primeira análise",
    description:"Comece a análise. A Zoe lê as conversas da linha e identifica oportunidades de recuperação.",
    label:"Analisar conversas", href:"#config-zoe",
  };
  if (connections.nextCursor) return {
    title:"Confira as linhas da equipe",
    description:"Abra os WhatsApps para escolher uma linha e conferir se ela está pronta para análise.",
    label:"Ver meus WhatsApps", href:"#whatsapps",
  };
  if (whatsapp.length && whatsapp.every(line => line.status === "unavailable")) return {
    title:"Seu WhatsApp está indisponível",
    description:manager ? "Abra a linha para conferir o estado ou conecte outro número." :
      "Peça ao gestor para verificar a linha atribuída à sua conta.",
    label:"Ver meus WhatsApps", href:"#whatsapps",
  };
  if (whatsapp.length) {
    const preparing = whatsapp.every(line => line.status === "provisioning");
    if (preparing) return {
      title:"Seu WhatsApp está em preparação",
      description:selfServe ? "Abra a linha da equipe para continuar a conexão e acessar o QR Code." :
        "Acompanhe o estado da linha. Assim que ela estiver conectada, você poderá iniciar a análise.",
      label:selfServe ? "Continuar conexão" : "Ver meus WhatsApps", href:"#whatsapps",
    };
    return {
      title:"Confira a conexão do WhatsApp",
      description:manager ? "Abra a linha para conferir o estado e escanear o QR Code, se necessário." :
        "Confira sua linha e peça ao gestor para concluir o pareamento, se necessário.",
      label:"Ver meus WhatsApps", href:"#whatsapps",
    };
  }
  if (lines.some(line => line.source === "synthetic")) return {
    title:"Sua primeira leitura de exemplo",
    description:"Comece a análise para explorar como a Zoe organiza as conversas de teste.",
    label:"Analisar conversas", href:"#config-zoe",
  };
  return {
    title:"Toda conversa começa com uma conexão",
    canConnect:selfServe,
    description:manager ? selfServe ?
      "Conecte o WhatsApp da equipe para trazer as conversas e encontrar oportunidades com a Zoe." :
      "A conexão do WhatsApp ainda não está disponível para a sua empresa. Quando estiver, a Zoe identifica vendas a recuperar." :
      "Peça ao gestor para atribuir um WhatsApp à sua conta. Após a primeira análise, suas conversas aparecem aqui.",
    label:manager ? selfServe ? "Conectar WhatsApp" : "Ver WhatsApps" : "Ver meus WhatsApps",
    href:"#whatsapps",
  };
}
