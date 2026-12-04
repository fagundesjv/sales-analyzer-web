"use client";
import {Tabs,Button} from '@content-ventures/design-system/v3';
import {Building2,Target,UsersRound} from 'lucide-react';
import {DetailPage} from '../../../src/ui/os/detail';
import {Results} from './mesa-results';
import {ClientTargets} from './client-targets';
import {NoPermission} from './parts';
export function ClientManagement({session,route}){
 const billing=route.split('?')[0]==='resultados/cobrancas',owner=session.staff.role==='owner';
 if(billing&&!owner)return <NoPermission what="Metas financeiras e cobranças" />;
 return <DetailPage icon={Building2} title="Resultados dos clientes" description="Gerencie as empresas, acompanhe o valor em risco e confira os ganhos confirmados."
  actions={<Button variant="secondary" icon={UsersRound} onClick={()=>{window.location.hash='usuarios/lista';}}>Gerenciar usuários</Button>}
  tabs={<Tabs label="Gestão de resultados dos clientes" value={billing?'billing':'results'} onChange={v=>{window.location.hash=v==='billing'?'resultados/cobrancas':'resultados';}} items={[{value:'results',label:'Resultados das empresas',icon:Building2},...(owner?[{value:'billing',label:'Metas e cobranças',icon:Target}]:[])]} />}>
  {billing?<ClientTargets key={route} companyId={new URLSearchParams(route.split('?')[1]??'').get('empresa')??''} />:<Results dashboard session={session} />}
 </DetailPage>;
}
