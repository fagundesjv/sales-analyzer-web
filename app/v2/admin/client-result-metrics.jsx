"use client";
import {BarChart,Button,DonutMeter} from '@content-ventures/design-system/v3';
import {ArrowUpRight,ReceiptText,Target,TrendingUp,UsersRound} from 'lucide-react';
import {centsText,whenAgo} from '../../../lib/staff-rules.mjs';
import {usageText} from '../../../lib/users-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {shortReais} from '../../../lib/hoje-rules.mjs';
import {targetVisual} from '../../../lib/client-result-visuals.mjs';
import {Ring,Tile,tiles} from './central-charts';
import {CompanyFace} from './face';
import css from './client-results.module.css';

/** How far the client is from its 3x goal, in one line: a small ring, the share (which goes past 100%) and what is missing. */
export function ClientTargetProgress({target,kind,label}){
 const v=targetVisual(target);
 return <span className={css.targetProgress} data-tone={v.tone} title={v.detail}>
  <span className={css.targetRing} role="img" aria-label={label+': '+v.description}><span aria-hidden="true"><DonutMeter value={v.arc} label={label} size={30} thickness={4} color={v.tone} /></span></span>
  <span className={css.targetWords}><b aria-hidden="true">{v.value}</b><small>{v.caption}</small></span>
 </span>;
}
function TargetCell({company,kind,openTarget}){
 const target=company.billingTargets?.find(t=>t.kind===kind),name=kind==='adhesion'?'adesão':'mensalidade';
 return <Button size="sm" variant="ghost" className={css.targetButton} data-empty={target?undefined:''} title={(target?.label??'Definir meta')+' · '+targetVisual(target).description}
  aria-label={'Ver meta de '+name+' de '+company.name} onClick={()=>openTarget(company,kind)}>
  {target?<ClientTargetProgress target={target} kind={kind} label={'Meta de '+name} />:'Definir'}
 </Button>;
}
/** An amount with its weight against the biggest of the list. */
function Weight({cents,most,tone,title,empty='—'}){
 return cents>0?<span className={css.weight} data-tone={tone} title={title}><b>{shortReais(cents)}</b><span aria-hidden="true"><i style={{width:Math.max(3,100*cents/most)+'%'}} /></span></span>:<span className={css.none} title={title}>{empty}</span>;
}
/** `size`: on a small laptop the columns narrow ("snug"); with the menu open on a tablet ("tight") the time of use, which has its own page, leaves too. Nothing is hidden at the side. */
export function clientResultColumns({owner,items,openSales,openTarget,openUsers,openInvoices,size='wide'}){
 const tight=size==='tight',of=(wide,snug,small)=>({wide,snug,tight:small})[size];
 const risk=Math.max(1,...items.map(c=>c.riskCents??0)),won=Math.max(1,...items.map(c=>Number(c.wonCents)));
 return [
  {key:'name',header:'Cliente',width:of(200,186,168),pinned:true,render:c=><span className={css.company} title={(c.managerName??'Sem responsável')+' · '+(c.syncing?'atualizando':c.readingAt?'leitura '+whenAgo(c.readingAt):'sem leitura')}><CompanyFace name={c.name} size="md" /><a href={'#contas/'+c.id}>{c.name}</a>{(c.stale||!c.readingAt)&&<i className={css.stale} title={c.readingAt?'Leitura antiga':'Sem leitura'} />}</span>},
  {key:'risk',header:'Em risco',width:of(150,120,100),hint:'Da última leitura, sem somar vendas confirmadas.',render:c=><Weight cents={c.riskCents??0} most={risk} tone="red" title={c.riskCents===null?'Sem valor medido':centsText(String(c.riskCents))} />},
  {key:'won',header:'Ganhos',width:of(150,120,100),hint:'Pela data em que a venda foi confirmada.',render:c=><Weight cents={Number(c.wonCents)} most={won} tone="green" empty={c.sales?'Sem valor':'—'} title={centsText(c.wonCents)+' · '+(c.sales===1?'1 venda':c.sales+' vendas')+(c.withoutAmount?', '+c.withoutAmount+' sem valor':'')} />},
  ...(owner?[
   {key:'adhesion',header:'Adesão',width:of(176,150,112),hint:'Meta de 3× o investimento no período contratado. Clique para gerenciar.',render:c=><TargetCell company={c} kind="adhesion" openTarget={openTarget} />},
   {key:'monthly',header:'Mensalidade',width:of(176,150,112),hint:'Meta de 3× o investimento do ciclo contratado. Clique para gerenciar.',render:c=><TargetCell company={c} kind="monthly" openTarget={openTarget} />}
  ]:[]),
  ...(tight?[]:[{key:'users',header:'Uso',hint:'Tempo de uso no período. O botão mostra as pessoas do cliente.',width:of(150,116,0),render:c=><span className={css.usage} title={c.activeUsers==null?'Sem medição':c.activeUsers===1?'1 pessoa ativa':c.activeUsers+' pessoas ativas'}><Button variant="ghost" size="sm" icon={UsersRound} aria-label={'Gerenciar usuários de '+c.name} onClick={()=>openUsers(c)}>{c.memberCount}</Button><span>{usageText(c.usageMs)}</span></span>}]),
  {key:'sales',header:'',width:openInvoices?90:50,render:c=><span className={css.rowActions}>{openInvoices&&<Button variant="ghost" size="sm" icon={ReceiptText} aria-label={'Ver cobranças de '+c.name} onClick={()=>openInvoices(c)} />}<Button variant="ghost" size="sm" icon={ArrowUpRight} aria-label={'Ver ganhos de '+c.name} onClick={()=>openSales(c)} /></span>}
 ];
}
const dayLabel=day=>day.slice(8)+'/'+day.slice(5,7);
/** The result of the cut, drawn: what was won day by day and how the goals of the customers go (only for who sees goals). Where money waits is in "Contas". */
export function ResultPanorama({summary:s,items,whole,daily,owner}){
 const goals=(items??[]).flatMap(c=>c.billingTargets??[]),tones=goals.map(t=>targetVisual(t).tone),count=tone=>tones.filter(t=>t===tone).length,without=(items??[]).filter(c=>!c.billingTargets?.length).length;
 return <section className={tiles} data-columns={owner?2:1} aria-label="Panorama dos resultados">
  <Tile wide icon={TrendingUp} hue="green" label="Ganhos confirmados" value={reais(Number(s.wonCents))} unit={s.sales===1?'1 venda':s.sales+' vendas'}>
   {daily.length?<BarChart label="Ganhos confirmados por dia" height={150} values="none" data={daily.map(p=>({key:p.day,label:dayLabel(p.day),values:{won:Number(p.wonCents)/100}}))} series={[{key:'won',label:'Ganhos (R$)',color:'green'}]} />:<p className={css.quiet}>Nenhuma venda confirmada.</p>}</Tile>
  {owner&&<Tile tall icon={Target} hue="violet" label="Metas de 3×" to="#faturas?ver=meta" note={whole&&without?(without===1?'1 cliente sem meta':without+' clientes sem meta'):undefined}>{whole&&<Ring label="Metas dos clientes" size={132} total={goals.length} unit={goals.length===1?'meta':'metas'} parts={[{id:'green',label:'atingidas',n:count('green'),hue:'green'},{id:'amber',label:'no caminho',n:count('amber'),hue:'amber'}]} />}</Tile>}
 </section>;
}
