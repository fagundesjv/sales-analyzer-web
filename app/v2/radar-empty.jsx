"use client";
import {Button, ButtonLink} from "@content-ventures/design-system/v3";
import {Bell, Handshake, Radar} from "lucide-react";
import {useV2Read} from "../../lib/v2-client";
import {isWhatsAppLine} from "../../lib/v2-capabilities";
import {FirstAccess} from "../../src/ui/os/empty-state";
import {connectionNextStep} from "./connection-next-step";

const sections = {
  radar: {
    icon: Radar, title: "Veja quais conversas retomar primeiro",
    quiet: "Nenhuma conversa para priorizar",
    onboarding: "Conecte o WhatsApp para a Zoe identificar quais clientes precisam de uma resposta primeiro.",
    purpose: "A Zoe prioriza conversas com sinais de venda em risco.",
    description: "Nenhuma conversa entrou na fila de recuperação. Você pode acompanhar os atendimentos na caixa de entrada.",
  },
  deals: {
    icon: Handshake, title: "Acompanhe suas primeiras negociações",
    quiet: "Nenhuma negociação identificada",
    onboarding: "Conecte o WhatsApp para a Zoe encontrar pedidos de orçamento, objeções e sinais de compra nas conversas.",
    purpose: "A Zoe identifica pedidos de orçamento, objeções e sinais de compra.",
    description: "As conversas analisadas seguem disponíveis na caixa de entrada. As negociações aparecem aqui quando a Zoe encontra um sinal comercial.",
  },
  alerts: {
    icon: Bell, title: "Receba alertas da sua operação",
    quiet: "Nenhum alerta por enquanto",
    onboarding: "Conecte o WhatsApp para acompanhar riscos de perda e interrupções da conexão.",
    purpose: "Acompanhe vendas em risco, perdas e interrupções do WhatsApp.",
    description: "Os alertas aparecem quando há sinais de perda, vendas em risco ou uma desconexão do WhatsApp.",
  },
};

const readingStatus = {
  queued: ["Leitura na fila", "A Zoe recebeu a solicitação. As conversas aparecem quando a leitura terminar.", "Abrir conversas"],
  running: ["A Zoe está analisando as conversas", "Os resultados aparecem quando a leitura termina.", "Abrir conversas"],
  failed: ["A última leitura foi interrompida", "A próxima leitura tenta de novo.", "Abrir conversas"],
};

export function useRadarEmpty(enabled, session, context, kind) {
  const summary = useV2Read(enabled ? "summary" : null,context);
  const needsLines = enabled && summary.data?.conversations === 0;
  const connections = useV2Read(needsLines ? "connections?limit=100" : null,context);
  const lines = connections.data?.items;
  // Only a real WhatsApp makes the company ready. A sample line can still have a reading in progress.
  const ready = lines?.some(line => isWhatsAppLine(line) && line.status === "connected");
  const needsReading = needsLines && kind !== "alerts" && lines?.some(line => line.status === "connected");
  const history = useV2Read(needsReading ? "diagnostics?limit=1" : null,context);
  if (!summary.data) return summary;
  if (!needsLines) return {data:{step:null}};
  if (!connections.data) return connections;
  if (ready && kind === "alerts") return {data:{step:null}};
  if (needsReading && !history.data) return history;
  const job = history.data?.items[0];
  if (job && lines.some(line => line.id === job.connectionId && line.status === "connected")) {
    const status = readingStatus[job.status];
    const href = "#entrada";
    if (status) return {data:{step:{heading:status[0],description:status[1],label:status[2],href}}};
    if (job.status === "completed") return {data:{step:{
      heading:sections[kind].quiet,description:"A última leitura foi concluída e não achou conversas no período escolhido. Você pode aumentar o período.",
      label:session.workspace.role === "manager" ? "Mudar período da análise" : "Abrir conversas",href:session.workspace.role === "manager" ? "#config-zoe" : href,
    }}};
  }
  const manager = session.workspace.role === "manager";
  if (connections.data.nextCursor && !ready) return {data:{step:{
    heading:"Confira as linhas disponíveis",description:"Consulte os WhatsApps para conferir o estado das demais linhas.",
    label:manager ? "Ver WhatsApps" : "Ver meus WhatsApps",href:"#whatsapps",
  }}};
  const step = connectionNextStep(manager,connections.data);
  if (!lines.length && !step.canConnect) {
    const guidance = manager ? "A conexão do WhatsApp ainda não está disponível para a sua empresa." :
      "Peça ao gestor para atribuir um WhatsApp à sua conta.";
    return {data:{step:{...step,description:sections[kind].purpose+" "+guidance}}};
  }
  return {data:{step}};
}

export function RadarEmpty({kind, step, openRules, notice}) {
  const section = sections[kind];
  const description = step?.canConnect ? section.onboarding : step?.description || section.description;
  return <FirstAccess notice={notice} headingId={kind+"-empty-title"} preview={kind} icon={section.icon}
    tools={openRules && step && <Button variant="ghost" size="sm" onClick={openRules}>Regras de alerta</Button>}
    title={step?.heading || (step ? section.title : section.quiet)} description={description}
    action={openRules && !step ? <Button variant="primary" shape="pill" onClick={openRules}>Regras de alerta</Button> :
      <ButtonLink variant="primary" shape="pill" href={step?.href || "#entrada"}>
        {step?.label || "Abrir conversas"}</ButtonLink>} />;
}
