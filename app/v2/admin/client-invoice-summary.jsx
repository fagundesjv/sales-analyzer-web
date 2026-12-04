import {ChartFigures,StatCard,formatBRLCompact} from '@content-ventures/design-system/v3';
import {BadgeCheck,Clock3,Wallet} from 'lucide-react';
import {brl} from '../../../lib/internal-console-rules.mjs';
import {invoiceMonthLabel} from '../../../lib/client-invoice-rules.mjs';
import css from './client-result-panel.module.css';

export function InvoiceSummary({summary:s,month,compact=false}){
 if(compact)return <ChartFigures items={[{label:'Recebido no mês',value:brl(s.receivedCents),color:'green'},{label:'Saldo em cobrança',value:brl(s.balanceCents)},{label:'Faturas pagas',value:s.paid}]} />;
 const period=invoiceMonthLabel(month),money=v=>formatBRLCompact(Number(v)/100);
 return <div className={css.invoiceSummary} aria-label="Resumo das faturas do mês">
  <StatCard icon={Wallet} tone="green" title="Recebido no mês" period={period} value={money(s.receivedCents)} footer={brl(s.receivedCents)+' recebidos nas faturas do mês'} />
  <StatCard icon={Clock3} tone={Number(s.balanceCents)>0?'amber':'gray'} title="Em cobrança" period={period} value={money(s.balanceCents)} footer={brl(s.balanceCents)+' de saldo em aberto'} />
  <StatCard icon={BadgeCheck} tone="blue" title="Faturas pagas" period={period} value={s.paid} footer={s.partial?s.partial+' com recebimento parcial':'Nenhum recebimento parcial'} />
 </div>;
}
