"use client";
import {useCallback,useEffect,useState} from 'react';
import {Alert,Button,ChartCard} from '@content-ventures/design-system/v3';
import {useStaffAction} from '../../../lib/staff-client';
import {currentMonth,monthLabel} from '../../../lib/internal-console-rules.mjs';
import {CostReport} from './finance-copy';

function Comparison({saved,copy}){
 if(!saved||!copy)return null;
 const byId=new Map(copy.lines.map(l=>[l.provider,l]));
 const different=saved.lines.filter(l=>{
  const other=byId.get(l.provider);byId.delete(l.provider);
  return !other||['amount','currency','source','basis','recurring','brlCents'].some(k=>l[k]!==other[k]);
 }).length+byId.size;
 const rates=saved.rate!==copy.rate||saved.fee!==copy.fee||saved.fxSource!==copy.fxSource;
 if(!different&&!rates)return <p>Os valores e as fontes conferem com o CSV da V1.</p>;
 return <Alert tone="warning" compact>Confira as diferenças com o CSV da V1. {different} serviço(s) divergente(s). {rates?'O câmbio ou a tarifa também diferem.':''}</Alert>;
}

export function FinanceSync({current,enabled,refresh}){
 const {pending,error,run}=useStaffAction(),[checked,setChecked]=useState(false);
 const {month,connectorImport:saved,costImport:copy}=current,previous=saved?.revision??null;
 const active=enabled&&month<=currentMonth();
 const sync=useCallback(()=>{
  setChecked(false);
  return run('finance/sync','POST',{month,previous},result=>{
   if(result.saved||result.revision!==previous)refresh();
   else setChecked(true);
  });
 },[month,previous,refresh,run]);
 useEffect(()=>{
  if(!active)return;
  const verify=()=>{if(!document.hidden)sync();};
  verify();
  const timer=setInterval(verify,900000);
  document.addEventListener('visibilitychange',verify);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',verify);};
 },[active,sync]);
 if(!active&&!saved)return enabled?null:<p>Coleta automática da V1 desativada. A importação por CSV continua disponível para meses fechados.</p>;
 return <ChartCard titleAs="h2" title="Conectores e planilha" description={'Custos de '+monthLabel(month)+'. O valor manual da V1 substitui a coleta do mesmo serviço. Esses valores ficam separados do caixa.'}
  actions={active?<Button size="sm" variant="secondary" loading={pending} disabled={pending} onClick={sync}>Conferir agora</Button>:null}>
  {!active&&<Alert tone="warning" compact>Coleta desativada. Exibindo a última cópia.</Alert>}
  {error&&<Alert tone="danger" compact>{error}</Alert>}
  {checked&&<p role="status">Conferência concluída sem novas alterações.</p>}
  {saved&&<><p>Última alteração em {new Date(saved.loadedAt).toLocaleString('pt-BR')}.</p>
   <Comparison saved={saved.report} copy={copy?.report}/>
   <CostReport label="Custos dos conectores" report={saved.report}/>
  </>}
 </ChartCard>;
}
