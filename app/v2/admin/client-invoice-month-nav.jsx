"use client";
import {Button,Select} from '@content-ventures/design-system/v3';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {currentMonth} from '../../../lib/internal-console-rules.mjs';
import {invoiceMonths,moveInvoiceMonth} from '../../../lib/client-invoice-rules.mjs';
import css from './client-result-panel.module.css';

const years=Array.from({length:100},(_,i)=>({value:String(2000+i),label:String(2000+i)}));
export function InvoiceMonthNav({month,onChange,actions,min='2000-01',yearLabel='Ano da fatura'}){
 return <nav className={css.monthNav} aria-label="Navegação por mês">
  <div className={css.monthStepper}>
   <Button size="sm" variant="secondary" icon={ChevronLeft} aria-label="Mês anterior" disabled={month<=min} onClick={()=>onChange(moveInvoiceMonth(month,-1))} />
   <div className={css.monthFields}><div><Select size="sm" label="Mês de referência" value={month.slice(5)} options={invoiceMonths} onChange={v=>onChange(month.slice(0,4)+'-'+v)} /><Select size="sm" searchable label={yearLabel} value={month.slice(0,4)} options={years} onChange={v=>onChange(v+month.slice(4))} /></div></div>
   <Button size="sm" variant="secondary" icon={ChevronRight} aria-label="Próximo mês" disabled={month==='2099-12'} onClick={()=>onChange(moveInvoiceMonth(month,1))} />
  </div>
  {month!==currentMonth()&&<Button size="sm" variant="ghost" className={css.currentMonth} onClick={()=>onChange(currentMonth())}>Mês atual</Button>}
  {actions&&<div className={css.monthActions}>{actions}</div>}
 </nav>;
}
