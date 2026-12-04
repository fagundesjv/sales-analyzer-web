"use client";
import {Badge,Progress} from '@content-ventures/design-system/v3';
import {runProgress} from '../../../lib/run-progress-rules.mjs';
import css from './client-results.module.css';
export function RunProgress({run}){
 const p=runProgress(run),stopped=p.completed||p.failed||p.stalled||p.queued;
 return <div className={css.runProgress}>
  {stopped?<span><Badge tone={p.tone}>{p.label}</Badge></span>:<Progress size="sm" value={p.value} valueText={p.finalizing?'Finalizando':p.percent===null?'Em andamento':p.percent+'%'} aria-label={'Progresso de '+run.company} />}
  <small>{!stopped&&!p.finalizing?p.label+' · ':''}{p.conversations}</small>
 </div>;
}
