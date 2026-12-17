"use client";
import {useState} from 'react';
import {Button,ChartCard,Input,Select} from '@content-ventures/design-system/v3';
import {Download} from 'lucide-react';
import {brl,monthLabel} from '../../../lib/internal-console-rules.mjs';
import {financeExport} from '../../../lib/finance-export.mjs';
import css from './console.module.css';

function download(report){
 const href=URL.createObjectURL(new Blob([report.csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=href;link.download=report.filename;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(href),1000);
}
export function FinanceExport({current}){
 const [source,choose]=useState('entries'),[status,filter]=useState('all'),[q,search]=useState('');
 const options=[{value:'entries',label:'Lançamentos de caixa'},{value:'services',label:'Planilha de serviços'}];
 if(current.costImport)options.push({value:'copy',label:'Histórico da V1'});
 if(current.connectorImport)options.push({value:'connectors',label:'Conectores e planilha'});
 const categories=source==='entries'?[['paid','Confirmados'],['expected','Previstos'],['void','Cancelados'],['revenue','Receitas'],['expense','Despesas']]:
  [['actual','Confirmados'],['estimate','Estimativas'],['missing','Pendentes'],...(source==='services'?[]:[['credit','Créditos']])];
 const report=financeExport(current,source,{q,status});
 return <ChartCard titleAs="h2" title="Exportar CSV" description={'Selecione uma origem de '+monthLabel(current.month)+'. A soma considera os valores em reais de cada linha, inclusive créditos.'}
  footer="A soma das linhas inclui todas as situações selecionadas. Ela pode diferir do saldo de caixa e de um fechamento arredondado só no total.">
  <div className={css.form}>
   <div className={css.toolbar}>
    <label>Origem<Select label="Origem do CSV" value={source} onChange={v=>{choose(v);filter('all');search('');}} options={options}/></label>
    <label>Filtro<Select label="Filtro do CSV" value={status} onChange={filter} options={[{value:'all',label:'Todos'},...categories.map(([value,label])=>({value,label}))]}/></label>
    <label>Buscar no CSV<Input value={q} onChange={e=>search(e.target.value)} placeholder="Descrição ou serviço"/></label>
   </div>
   <div className={css.toolbar}>
    <span role="status">{report.count} {report.count===1?'linha':'linhas'} · {report.count===report.missing?'Sem valor':brl(report.total)}{report.missing?' · '+report.missing+' sem valor em reais':''}</span>
    <Button icon={Download} disabled={!report.count} onClick={()=>download(report)}>Baixar CSV</Button>
   </div>
  </div>
 </ChartCard>;
}
