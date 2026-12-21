"use client";
import {useEffect,useState} from 'react';
import {ChartFigures,Drawer,SearchField} from '@content-ventures/design-system/v3';
import {useStaffRead} from '../../../lib/staff-client';
import {can,centsText,clock,dateText} from '../../../lib/staff-rules.mjs';
import {PeoplePane} from './account-panes';
import {RenameDialog} from './person';
import {ClientTargetPanel} from './client-target-panel';
import {ClientInvoiceHistory} from './client-invoices';
import {Failed,Loading,Reading,TextAction} from './parts';
import {personName} from '../../../lib/contact-name.mjs';
import css from './client-result-panel.module.css';
import mesa from './mesa.module.css';

function ClientPeople({company,role,changed,blocking}){
 const [query,setQuery]=useState(''),[revision,setRevision]=useState(0),[editing,setEditing]=useState(null),read=useStaffRead('companies/'+company.id,revision);
 useEffect(()=>{blocking(Boolean(editing));return()=>blocking(false);},[editing,blocking]);
 const reload=()=>{setRevision(x=>x+1);changed();};
 return <div className={css.stack}>
  <SearchField label="Buscar pessoa neste cliente" placeholder="Nome ou e-mail" value={query} onValueChange={setQuery} />
  <Reading read={read}>{file=><PeoplePane file={file} role={role} revision={revision} reload={reload} query={query} onRename={setEditing} />}</Reading>
  {editing&&<RenameDialog person={editing} close={()=>setEditing(null)} done={()=>{setEditing(null);reload();}} />}
 </div>;
}
function ClientGains({company,period}){
 const [page,setPage]=useState(1),[items,setItems]=useState([]),read=useStaffRead('companies/'+company.id+'/sales?'+period.query+(page>1?'&page='+page:''));
 useEffect(()=>{if(read.data)setItems(old=>page===1?read.data.items:[...old,...read.data.items]);},[read.data]);
 const total=read.data?.total??0;
 return <div className={css.stack}>
  <ChartFigures items={[{label:'Ganhos confirmados',value:centsText(company.wonCents),color:'green'},{label:'Vendas',value:company.sales},{label:'Sem valor informado',value:company.withoutAmount}]} />
  {read.error&&<Failed error={read.error} retry={read.retry} />}
  {!read.data&&!read.error?<Loading label="Carregando as vendas…" />:read.data&&total===0?<p className={css.note}>Nenhuma venda confirmada neste período.</p>:
   <ul className={mesa.sales} aria-label="Vendas confirmadas">{items.map(sale=><li key={sale.conversationId}><span className={mesa.saleWho}><b>{personName(sale.contact)}</b><small>{sale.line} · confirmada {dateText(sale.confirmedAt)} {clock(sale.confirmedAt)}{sale.confirmedBy?' por '+sale.confirmedBy:''}</small></span><span className={mesa.saleValue}>{sale.amountCents===null?<small>sem valor</small>:centsText(sale.amountCents)}</span></li>)}</ul>}
  {items.length<total&&<TextAction disabled={read.loading} onClick={()=>setPage(x=>x+1)}>{read.loading?'Carregando…':'Ver mais vendas'}</TextAction>}
  <p className={css.note}>Vendas confirmadas pelo cliente · {period.label}. Esses ganhos não são receita da Sales Analyzer.</p>
 </div>;
}

/** Local selection keeps Results and its search, loaded pages and scroll mounted. */
export function ClientResultPanel({selection,period,role,close,changed}){
 const [blocked,setBlocked]=useState(false),{company,type,kind}=selection;
 const title=(type==='targets'?'Meta e cobrança de ':type==='users'?'Usuários de ':type==='invoices'?'Cobranças de ':'Ganhos de ')+company.name;
 const financial=type==='targets';
 if(financial&&!can(role,'manage'))return null;
 return <Drawer open size="lg" title={title} description={type==='gains'?'Vendas confirmadas · '+period.label:'Gestão do cliente sem sair dos resultados'} dismissible={!blocked} onClose={()=>{if(!blocked)close();}}>
  {financial?<ClientTargetPanel company={company} initialKind={kind} changed={changed} blocking={setBlocked} />:type==='invoices'?<ClientInvoiceHistory company={company} role={role} changed={changed} blocking={setBlocked} />:type==='users'?<ClientPeople company={company} role={role} changed={changed} blocking={setBlocked} />:<ClientGains company={company} period={period} />}
 </Drawer>;
}
