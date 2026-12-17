"use client";
import {Button} from "@content-ventures/design-system/v3";
import {CheckCheck, RotateCcw} from "lucide-react";
import {useV2Action, useV2Read} from "../../lib/v2-client";

export function QueueProgress({queue}) {
  if(!queue) return null;
  return <small role="status" aria-label="Progresso da fila">
    {queue.partial ? "Amostra parcial" : "Neste filtro"} · {queue.pending} {queue.pending===1?"pendente":"pendentes"} · {queue.resolved} {queue.resolved===1?"resolvida":"resolvidas"}
    {queue.returned>0 && " · "+queue.returned+" após 24h"}
  </small>;
}

export function QueueAction({conversationId,context,refresh,revision}) {
  const path="conversations/"+conversationId+"/queue";
  const read=useV2Read(path,context,revision), action=useV2Action(context);
  const current=read.data;
  if(read.error) return <Button size="sm" variant="ghost" onClick={read.retry}>Atualizar fila</Button>;
  if(!current || current.id!==conversationId) return null;
  const closed=current.state==="resolved";
  const toggle=()=>action.run(path,"PUT",{state:closed?"pending":"resolved",version:current.version},()=>{
    read.retry();
    refresh();
  },{onFailure:err=>{if(err.status===409) read.retry();}});
  return <section aria-label="Atendimento na fila">
    <small>{closed?"Conversa resolvida":current.returned?"Cliente retomou após 24h":current.reopened?"Conversa reaberta":"Atendimento pendente"}</small>
    <div><Button variant="secondary" size="sm" icon={closed?RotateCcw:CheckCheck} loading={action.pending} onClick={toggle}>
      {closed?"Reabrir atendimento":"Concluir atendimento"}
    </Button></div>
    <small>Altera apenas a fila. Vendas e retornos agendados ficam como estão.</small>
    {action.error && <p role="alert">{action.error}</p>}
  </section>;
}
