"use client";
import {BadgeDollarSign,Filter,Tags,UsersRound} from 'lucide-react';
import {brl,crmStages} from '../../../lib/internal-console-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {Box,RankBars,Ring,Segments,tiles} from './central-charts';
import css from './crm.module.css';

/** The colour of each stage, the same on the board, in the list and in the charts. Green and red are only for the two ends. */
export const stageHue={new:'gray',contact:'blue',proposal:'violet',account_created:'pink',analysis_done:'teal',follow_up:'orange',won:'green',lost:'red'};
export const stageName=value=>crmStages.find(s=>s.value===value)?.label??value;
/** The path of the sales in one line: the money still open and how many negotiations are in each stage. A stage cuts what is below. */
export function CrmSummary({data,stage,pick}){
 const total=Object.values(data.stages).reduce((n,x)=>n+x,0);
 if(!total)return null;
 return <section aria-label="Funil comercial">
  <Segments label="Negociações por etapa" parts={crmStages.map(s=>({id:s.value,label:s.label,n:data.stages[s.value]??0,hue:stageHue[s.value],off:Boolean(stage)&&stage!==s.value,on:stage===s.value,onPick:pick?()=>pick(stage===s.value?'':s.value):undefined}))} />
 </section>;
}
const rainbow=['violet','blue','teal','orange','pink','green'];
/** How the sales go: the path, whose the negotiations are and where they come from. */
export function Performance({data,alone=false}){
 const counts=data.stages,open=crmStages.filter(s=>!['won','lost'].includes(s.value)).reduce((n,s)=>n+(counts[s.value]??0),0),p=data.performance;
 const sources=p?[...p.sources].sort((a,b)=>b.count-a.count):[],shown=sources.length>6?[...sources.slice(0,5),{name:'Outras',count:sources.slice(5).reduce((n,s)=>n+s.count,0)}]:sources;
 return <div className={css.workspace} data-fill="">
  <div className={tiles} data-columns="2" data-half="" data-grow="">
   <Box icon={Filter} hue="violet" label="Funil comercial" value={open} unit={open===1?'negociação aberta':'negociações abertas'}><RankBars label="Negociações por etapa" faces={false} rows={crmStages.map(s=>({id:s.value,name:s.label,value:counts[s.value]??0,text:String(counts[s.value]??0),hue:stageHue[s.value]}))} /></Box>
   <div className={css.stack}>
    <Box icon={BadgeDollarSign} hue="green" label="Contratado" value={counts.won??0} unit={'de '+((counts.won??0)+(counts.lost??0))+' encerradas'}><Segments label="Encerradas" parts={[{id:'won',label:'contratadas',n:counts.won??0,hue:'green'},{id:'lost',label:'perdidas',n:counts.lost??0,hue:'red'}]} /></Box>
    {p&&<Box icon={Tags} hue="blue" label="Origem"><Ring label="Negociações por origem" total={shown.reduce((n,s)=>n+s.count,0)} size={112} parts={shown.map((s,i)=>({id:String(i),label:s.name,n:s.count,hue:rainbow[i]}))} /></Box>}
   </div>
  </div>
  {p&&!alone&&<Box icon={UsersRound} hue="violet" label="Carteira por responsável"><RankBars label="Negociações por responsável" hue="violet" rows={[...p.team].sort((a,b)=>b.open-a.open||b.won-a.won).map(t=>({id:t.id??'none',name:t.name,value:t.open,text:t.open+(t.open===1?' aberta':' abertas')+(t.won?' · '+t.won+(t.won===1?' contratada':' contratadas'):'')}))} /></Box>}
 </div>;
}
