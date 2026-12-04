import {brl} from './internal-console-rules.mjs';
export const pct=value=>Number(value).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
export function targetVisual(target){
 if(!target)return {known:false,tone:'gray',percent:null,arc:0,value:'—',caption:'Sem meta',detail:'Definir investimento',description:'Meta não configurada'};
 const percent=Number(target.progressPercent),remaining=Math.max(0,100-percent);
 const tone=target.status==='void'?'gray':target.status==='paid'||target.eligible?'green':'amber';
 const state=target.status==='paid'?'Recebido':target.status==='expected'?'Cobrança registrada':target.status==='void'?'Cancelada':target.eligible?'Pronta para cobrar':null;
 return {known:true,tone,percent,arc:Math.min(100,Math.max(0,percent))/2,value:pct(percent),caption:state??'Faltam '+brl(target.remainingCents),detail:state?'Meta de '+brl(target.targetCents):pct(remaining)+' restante',
  description:pct(percent)+' atingido; ganhos '+brl(target.gainCents)+' de uma meta de '+brl(target.targetCents)+'; faltam '+brl(target.remainingCents)+' ('+pct(remaining)+'). '+(state??'Em acompanhamento')};
}
