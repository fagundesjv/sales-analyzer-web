"use client";
import {Badge,ButtonLink} from "@content-ventures/design-system/v3";
import {LockKeyhole, Wallet} from "lucide-react";
import {DetailPage,DetailSection,DetailText} from "../../src/ui/os/detail";
import {StatTiles} from "../../src/ui/os/stat-tiles";
import {EmptyState} from "../../src/ui/os/empty-state";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {PlanEstimate} from "../seat-plan";
import planStyles from "../seat-plan.module.css";

const digits=new Intl.NumberFormat("pt-BR");
const date=new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"long",timeZone:"UTC"});

export function ConnectedCredits({session, context}) {
  const manager=session.workspace.role==="manager";
  const read=useV2Read(manager?"credits":null,context);
  const exhausted=read.data?.availableCalls===0;
  return <DetailPage title="Plano e créditos" icon={Wallet}
    status={manager && exhausted ? <Badge tone="red" dot>Saldo esgotado</Badge> : undefined}>
    <div className={planStyles.page}>
      <PlanEstimate count={1} showPublicOffer={false} />
    </div>
    {manager ? <ReadState read={read}>{value=>{
      if(value.workspaceId!==session.workspace.id)
        return <p role="alert">A empresa da consulta mudou. Atualize a página.</p>;
      const reset=date.format(new Date(value.nextCycleStartsOn+"T00:00:00Z")).replace(/^1 /,"1º ");
      return <DetailSection title="Franquia de análises"
        action={<ButtonLink href="#uso" variant="ghost" size="sm">Ver uso da empresa</ButtonLink>}>
        <StatTiles label="Créditos do ciclo mensal" items={[
          {id:"limit",label:"Limite do mês",value:digits.format(value.limitCalls),caption:"Renova em "+reset},
          {id:"used",label:"Usadas",value:digits.format(value.consumedCalls)},
          {id:"reserved",label:"Em análise",value:digits.format(value.reservedCalls)},
          {id:"available",label:"Disponíveis",value:digits.format(value.availableCalls)},
        ]} />
        {exhausted && <DetailText>Novas análises exigem saldo. Leituras já publicadas continuam acessíveis.</DetailText>}
      </DetailSection>;
    }}</ReadState> : <EmptyState icon={LockKeyhole} size="page" preview="usage" title="Plano disponível para gestores"
      description="O gestor acompanha a franquia de análises da empresa. Volte ao Dashboard para seguir com suas conversas."
      action={<ButtonLink href="#dashboard" variant="primary">Abrir Dashboard</ButtonLink>} />}
  </DetailPage>;
}
