"use client";
import {ButtonLink,ChartCard,ChartFigures,ChartState,DonutChart} from '@content-ventures/design-system/v3';
import {useStaffRead} from '../../../lib/staff-client';
import {today} from '../../../lib/internal-console-rules.mjs';
import {CrmSummary} from './internal-crm';
import {Reading} from './parts';
import css from './console.module.css';

export function CommercialDashboard(){
 const read=useStaffRead('crm');
 return <Reading read={read}>{data=>{
  const clients=data.clients,tasks=data.items.filter(d=>d.nextAction&&!['won','lost'].includes(d.stage)).sort((a,b)=>(a.dueDay??'9999').localeCompare(b.dueDay??'9999')).slice(0,6);
  return <div className={css.dashboard}>
   <div className={css.pair}>
    <ChartCard titleAs="h2" title="Carteira de clientes" description="Todas as empresas da operação" actions={<ButtonLink href="#contas" variant="ghost" size="sm">Gerenciar contas</ButtonLink>}
     figures={<ChartFigures items={[{label:'Empresas',value:clients.companies},{label:'Usuários dos clientes',value:clients.users},{label:'Empresas conectadas',value:clients.connected,color:'green'}]} />}>
     {clients.companies===0?<ChartState kind="empty" title="Nenhum cliente cadastrado" />:<DonutChart label="Empresas com e sem WhatsApp conectado" centerValue={Math.round(clients.connected/clients.companies*100)+'%'} centerLabel="conectadas" size={180} legend="bottom" data={[{key:'connected',label:'Conectadas',value:clients.connected,color:'green'},{key:'other',label:'Sem conexão',value:Math.max(0,clients.companies-clients.connected),color:'gray'}]} />}
    </ChartCard>
    <ChartCard titleAs="h2" title="Próximas ações da equipe" description="Carteira compartilhada · até 100 negociações recentes" actions={<ButtonLink href="#crm" variant="ghost" size="sm">Abrir CRM</ButtonLink>}>
     {!tasks.length?<ChartState kind="empty" title="Nenhuma próxima ação definida" />:<ul className={css.taskList}>{tasks.map(d=><li key={d.id}><span><b>{d.title}</b><small>{d.nextAction}</small><small>{d.responsibleName??'Sem responsável'}{d.dueDay?' · '+d.dueDay.split('-').reverse().join('/'):''}{d.dueDay&&d.dueDay<today()?' · Atrasada':''}</small></span></li>)}</ul>}
    </ChartCard>
   </div>
   <CrmSummary data={data} />
  </div>;
 }}</Reading>;
}
