"use client";
import {Badge,Button,DonutMeter,StatCard,formatBRLCompact} from '@content-ventures/design-system/v3';
import {ArrowUpRight,Building2,Clock3,ReceiptText,TrendingUp,TriangleAlert,UsersRound} from 'lucide-react';
import {centsText,whenAgo} from '../../../lib/staff-rules.mjs';
import {usageText} from '../../../lib/users-rules.mjs';
import {targetVisual} from '../../../lib/client-result-visuals.mjs';
import css from './client-results.module.css';

/** Billing context around the canonical meter. Its upper semicircle represents
 * 0–100% of this client's 3x target; the text retains overachievement above 100%. */
export function ClientTargetProgress({target,kind,label}){
 const v=targetVisual(target);
 return <span className={css.targetProgress} data-tone={v.tone}>
  <span className={css.targetArc} role="img" aria-label={label+': '+v.description}>
   <span className={css.targetArcClip} aria-hidden="true"><DonutMeter value={v.arc} label={label} size={76} thickness={5} color={v.tone} /></span>
   <b className={css.targetPercent} aria-hidden="true">{v.value}</b>
  </span>
  <span className={css.targetCaption}>{v.caption}</span><small className={css.targetDetail}>{v.detail}</small>
 </span>;
}
function TargetCell({company,kind,openTarget}){
 const target=company.billingTargets?.find(t=>t.kind===kind),name=kind==='adhesion'?'adesão':'mensalidade';
 return <Button size="sm" variant="ghost" className={css.targetButton} title={(target?.label??'Definir meta')+' · '+targetVisual(target).description}
  aria-label={'Ver meta de '+name+' de '+company.name} onClick={()=>openTarget(company,kind)}>
  <ClientTargetProgress target={target} kind={kind} label={'Meta de '+name} />
 </Button>;
}
export function clientResultColumns({owner,period,openSales,openTarget,openUsers,openInvoices}){
 return [
  {key:'name',header:'Empresa',width:185,pinned:true,render:c=><span className={css.company}><a href={'#contas/'+c.id}>{c.name}</a><small>{c.managerName??'Sem responsável'}</small><small className={css.reading} data-stale={c.stale||!c.readingAt||undefined}><i aria-hidden="true" />{c.syncing?'Atualizando':c.readingAt?'Zoe · '+whenAgo(c.readingAt):'Sem leitura'}</small></span>},
  {key:'risk',header:'Em risco',width:130,numeric:true,hint:'Valor da última leitura, sem somar vendas confirmadas.',render:c=><span className={css.money} data-tone={(c.riskCents??0)>0?'red':undefined}><b>{c.riskCents===null?'—':centsText(String(c.riskCents))}</b><small>{c.riskCents===null?'Sem valor medido':'Última leitura'}</small></span>},
  {key:'won',header:'Ganhos · '+period.short,width:145,numeric:true,render:c=><span className={css.money} data-tone={c.sales?'green':undefined}><b>{centsText(c.wonCents)}</b><small>{c.sales} vendas{c.withoutAmount?' · '+c.withoutAmount+' sem valor':''}</small></span>},
  ...(owner?[
   {key:'adhesion',header:'Adesão',width:155,align:'center',hint:'Meta de 3× o investimento no período contratado. Clique para gerenciar.',render:c=><TargetCell company={c} kind="adhesion" openTarget={openTarget} />},
   {key:'monthly',header:'Mensalidade',width:155,align:'center',hint:'Meta de 3× o investimento do ciclo contratado. Clique para gerenciar.',render:c=><TargetCell company={c} kind="monthly" openTarget={openTarget} />}
  ]:[]),
  {key:'users',header:'Uso ativo',hint:'Tempo de uso e pessoas ativas no período. O botão mostra o total de usuários cadastrados.',width:114,align:'center',render:c=><span className={css.money}><b>{usageText(c.usageMs)}</b><small>{c.activeUsers==null?'Sem medição':c.activeUsers===1?'1 pessoa ativa':c.activeUsers+' pessoas ativas'}</small><Button variant="ghost" size="sm" icon={UsersRound} aria-label={'Gerenciar usuários de '+c.name} onClick={()=>openUsers(c)}>{c.memberCount}</Button></span>},
  {key:'sales',header:'',width:openInvoices?90:50,render:c=><span className={css.rowActions}>{openInvoices&&<Button variant="ghost" size="sm" icon={ReceiptText} aria-label={'Ver faturas de '+c.name} onClick={()=>openInvoices(c)} />}<Button variant="ghost" size="sm" icon={ArrowUpRight} aria-label={'Ver ganhos de '+c.name} onClick={()=>openSales(c)} /></span>}
 ];
}
export function ResultPanorama({summary:s,period}){
 return <div className={css.panorama} aria-label="Panorama dos resultados">
  <StatCard icon={TriangleAlert} tone="red" title="Grana em risco" value={s.riskCents===null?'—':<span className={css.riskValue}>{formatBRLCompact(Number(s.riskCents)/100)}</span>} footer={(s.riskCents===null?'Sem valor medido':centsText(String(s.riskCents)))+' · '+s.riskAccounts+' de '+s.accounts+' empresas'} period="Última leitura" />
  <StatCard icon={TrendingUp} tone="green" title="Ganhos confirmados" value={<span className={css.gainValue}>{formatBRLCompact(Number(s.wonCents)/100)}</span>} footer={centsText(s.wonCents)+' · '+s.sales+' vendas'} period={period.label} />
  <StatCard icon={Building2} tone="blue" title="Empresas na carteira" value={s.accounts} footer={s.usageMs==null?'Uso sem medição':usageText(s.usageMs)+' de uso ativo'} period={period.label} />
  <StatCard icon={Clock3} tone={s.stale+s.noReading?'amber':'gray'} title="Precisam de leitura" value={s.stale+s.noReading} footer={s.stale+' com leitura antiga'} period="Acompanhamento" />
 </div>;
}
export function TargetLegend(){return <div className={css.legend}><span>Metas de retorno · 3× o investimento</span><Badge tone="green">Meta atingida</Badge><Badge tone="amber">Acompanhando</Badge><Badge tone="gray">Sem meta</Badge></div>;}
