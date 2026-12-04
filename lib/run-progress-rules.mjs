import {count,stageWords} from './panels-rules.mjs';
/** Completion is a run state. Missing/zero counters never imply 100% classified. */
export function runProgress(run){
 const completed=run.status==='completed',failed=run.status==='failed',stalled=run.status==='stalled',queued=run.status==='queued';
 const measured=Number.isFinite(run.conversationsTotal)&&run.conversationsTotal>0;
 const percent=Number.isFinite(run.percent)?Math.max(0,Math.min(100,run.percent)):null;
 const conversations=measured?count(run.conversations)+' de '+count(run.conversationsTotal)+' conversas':completed?'Sem conversas contabilizadas':queued?'Aguardando início':'Contagem de conversas não disponível';
 const finalizing=!completed&&!failed&&!stalled&&!queued&&percent===100;
 return {completed,failed,stalled,queued,percent,conversations,finalizing,
  value:percent===null||finalizing?undefined:percent,
  label:completed?'Leitura concluída':failed?'Leitura com falha':stalled?'Leitura parada':queued?'Na fila':finalizing?'Finalizando leitura':stageWords[run.stage]??'Processando',
  tone:completed?'green':failed?'red':stalled?'amber':queued?'gray':'blue'};
}
