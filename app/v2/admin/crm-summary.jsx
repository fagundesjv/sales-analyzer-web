"use client";
import {BarChart,ChartCard,ChartFigures,ChartState} from "@content-ventures/design-system/v3";
import {brl,crmStages} from "../../../lib/internal-console-rules.mjs";
export function CrmSummary({data}) {
 const counts=data.stages,open=Object.entries(counts).filter(([key])=>!['won','lost'].includes(key)).reduce((n,[,value])=>n+value,0);
 return <ChartCard titleAs="h2" title="Funil comercial" description="Carteira compartilhada da Sales Analyzer" figures={<ChartFigures items={[{label:'Negociações abertas',value:open,color:'green'},{label:'Contratadas',value:counts.won??0},{label:'Ações até hoje',value:data.due,color:data.due?'amber':'gray'},{label:'Valor aberto informado',value:brl(data.openAmountCents)}]} />}>
  {Object.values(counts).reduce((n,x)=>n+x,0)===0?<ChartState kind="empty" title="O pipeline começa com o primeiro lead" />:<BarChart label="Negociações por etapa" orientation="horizontal" height={260} values="all" data={crmStages.map(s=>({key:s.value,label:s.label,values:{deals:counts[s.value]??0}}))} series={[{key:'deals',label:'Negociações',color:'green'}]} />}
 </ChartCard>;
}
