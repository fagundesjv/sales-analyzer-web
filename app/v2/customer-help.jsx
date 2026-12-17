"use client";
import {Button,ButtonLink} from "@content-ventures/design-system/v3";
import {BookOpen} from "lucide-react";
import {DetailPage,DetailSection,DetailText} from "../../src/ui/os/detail";
import {startTour} from "./onboarding/tour";

const common=[
  ["Como retomar um atendimento?", "Em Conversas, abra o contato e confira o histórico antes de escolher a próxima ação. Para lembrar de voltar, agende um retorno e consulte a agenda em Retornos.", "Ver retornos","tarefas"],
  ["Por que um WhatsApp está desconectado?", "Abra a linha sinalizada e confira o estado da conexão. Se o aparelho estiver desconectado, use a opção de reconexão disponível para seu acesso ou peça ajuda ao gestor.", "Ver WhatsApps","whatsapps"],
  ["Onde vejo uma venda registrada?", "Em Ganhos, confira o pedido e o valor. A venda registrada e a confirmada aparecem em momentos diferentes. A confirmação cabe ao gestor.", "Ver ganhos","resultados"],
];
const management=[
  ["Como conferir a atividade da equipe?", "Em Performance, selecione o período e abra a atividade por dia. Abrir uma conversa no Foco e concluir um atendimento são ações distintas.", "Ver performance","performance"],
  ["Onde consulto a franquia?", "Uso de análises mostra as leituras usadas, as que estão em andamento e o saldo do mês selecionado.", "Ver uso de análises","uso"],
  ["Como mudar o expediente?", "Abra Empresa e confira o fuso, os dias de atendimento e as pausas antes de salvar a alteração.", "Ver empresa","empresa"],
];
const sales=[
  ["Por que não vejo todas as conversas?", "Seu acesso depende das linhas disponíveis para você. Confira os seus WhatsApps e peça ao gestor para revisar o vínculo se faltar uma linha.", "Ver minhas linhas","whatsapps"],
  ["Como acompanho meus resultados?", "Abra sua performance para consultar o tempo de uso, as conversas e os ganhos registrados por você.", "Ver minha performance","performance"],
];

export function CustomerHelp({context,manager}){
  return <DetailPage title="Ajuda e tour" icon={BookOpen}>
    <DetailSection title="Primeiros passos">
      <DetailText>Reveja como escolher uma conversa, preparar o retorno e registrar um ganho. Você pode sair do tour a qualquer momento.</DetailText>
      <Button variant="primary" onClick={()=>{startTour(context);window.location.hash="entrada";}}>Reabrir tour</Button>
    </DetailSection>
    <DetailSection title={manager?"Dúvidas da gestão":"Dúvidas do vendedor"}>
      {[...(manager?management:sales),...common].map(([question,answer,action,page])=>
        <details key={page+question}>
          <summary>{question}</summary>
          <DetailText>{answer}</DetailText>
          <ButtonLink variant="ghost" size="sm" href={"#"+page}>{action}</ButtonLink>
        </details>)}
    </DetailSection>
  </DetailPage>;
}
