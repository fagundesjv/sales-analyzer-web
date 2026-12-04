"use client";
import {useState} from 'react';
import {Alert,Badge,BarChart,Button,ChartCard,ChartFigures,DataTable,Field,Input,Select} from '@content-ventures/design-system/v3';
import {ExternalLink,Plus} from 'lucide-react';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,cents,currentMonth,editAmount,monthLabel,shiftMonth,today} from '../../../lib/internal-console-rules.mjs';
import {dateLabel,safeProposalLink} from '../../../lib/crm-work-rules.mjs';
import {Reading} from './parts';
import {ClientTargetProgress} from './client-result-metrics';
import {Discard} from './crm-work-items';
import {InvoiceReceiptDialog} from './client-invoice-receipt';
import css from './crm.module.css';

const stateOf=t=>t.status==='paid'?'Recebido':t.status==='expected'?'Cobrança registrada':t.status==='void'?'Cobrança cancelada':t.eligible?'Pronta para cobrar':'Acompanhando meta';
export function TargetForm({item,company,defaultKind='adhesion',defaultMonth=currentMonth(),scoped=false,invoice=false,close,done}){
 const [f,setF]=useState(()=>item?{...item,referenceMonth:item.referenceMonth??item.fromDay.slice(0,7),investment:editAmount(item.investmentCents)}:{companyId:company?.id??'',kind:defaultKind,label:invoice?'Mensalidade · '+monthLabel(defaultMonth):'',investment:'',referenceMonth:defaultMonth,fromDay:invoice?defaultMonth+'-01':today(),toDay:invoice?new Date(Date.parse(shiftMonth(defaultMonth,1)+'-01T12:00:00Z')-86400000).toISOString().slice(0,10):null,reference:'',invoiceUrl:''}),[q,setQ]=useState(''),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState(false),action=useStaffAction();
 const companies=useStaffRead(scoped?null:'companies?q='+encodeURIComponent(q)),set=(k,v)=>{setDirty(true);setF(x=>({...x,[k]:v}));},rows=companies.data?.items??[],amount=cents(f.investment),options=rows.map(c=>({value:c.id,label:c.name}));
 if(company&&!options.some(c=>c.value===company.id))options.push({value:company.id,label:company.name});
 if(item&&!options.some(c=>c.value===item.companyId))options.push({value:item.companyId,label:item.companyName});
 const valid=f.companyId&&f.label.trim().length>=2&&Number.isFinite(amount)&&amount>0&&f.fromDay&&(!f.toDay||f.toDay>=f.fromDay)&&(f.kind!=='monthly'||f.toDay)&&(!f.invoiceUrl||safeProposalLink(f.invoiceUrl));
 function submit(e){e.preventDefault();const b={companyId:f.companyId,kind:f.kind,label:f.label,referenceMonth:f.referenceMonth,investmentCents:amount,fromDay:f.fromDay,toDay:f.toDay,reference:f.reference,invoiceUrl:f.invoiceUrl};if(item)b.version=item.version;action.run('finance/targets'+(item?'/'+item.id:''),item?'PUT':'POST',b,done);}
 return <><ResponsiveDialog open size="md" title={item?'Editar meta':invoice?'Nova fatura do cliente':'Nova meta de retorno'} description="Adesão e mensalidade: cobrança após ganhos confirmados de 3× o investimento." onClose={()=>dirty?setDiscard(true):close()}><form className={css.form} onSubmit={submit}>
  {scoped?<p>{company.name}</p>:<><Field id="target-company-q" label="Buscar empresa">{()=> <Input id="target-company-q" type="search" value={q} maxLength={80} onChange={e=>setQ(e.target.value)} />}</Field><Select label="Empresa da meta" value={f.companyId} options={[{value:'',label:'Selecione a empresa'},...options]} onChange={v=>set('companyId',v)} /></>}
  <div className={css.fields}><label>Tipo<Select label="Tipo de investimento" value={f.kind} options={[{value:'adhesion',label:'Adesão'},{value:'monthly',label:'Mensalidade'}]} onChange={v=>set('kind',v)} /></label><Field id="target-investment" label="Investimento contratado (R$)">{()=> <Input id="target-investment" inputMode="decimal" value={f.investment} onChange={e=>set('investment',e.target.value)} required placeholder="Valor a cobrar" />}</Field></div>
  <Field id="target-label" label="Nome / competência">{()=> <Input id="target-label" value={f.label} onChange={e=>set('label',e.target.value)} minLength={2} maxLength={100} required placeholder="Adesão ou Mensalidade — dezembro" />}</Field>
  <Field id="target-month" label="Mês de referência da fatura">{()=> <Input id="target-month" type="month" required value={f.referenceMonth} onChange={e=>set('referenceMonth',e.target.value)} />}</Field>
  <Alert tone="info" compact>Meta de ganhos: {amount>0?brl(amount*3):'informe o investimento'} · 3× o valor contratado.</Alert>
  <div className={css.fields}><Field id="target-from" label="Contar ganhos a partir de">{()=> <Input id="target-from" type="date" value={f.fromDay} required onChange={e=>set('fromDay',e.target.value)} />}</Field><Field id="target-to" label={f.kind==='monthly'?'Até (fim do ciclo)':'Até (opcional)'}>{()=> <Input id="target-to" type="date" value={f.toDay??''} required={f.kind==='monthly'} onChange={e=>set('toDay',e.target.value||null)} />}</Field></div>
  <p className={css.muted}>Ganhos são vendas confirmadas da V2 dentro destas datas, no horário de Brasília. Ciclos do mesmo tipo não podem se sobrepor. Adesão e mensalidade acompanham suas próprias metas.</p>
  <Field id="target-reference" label="Referência do contrato">{()=> <Input id="target-reference" value={f.reference} maxLength={240} onChange={e=>set('reference',e.target.value)} />}</Field><Field id="target-invoice" label="Link de cobrança (opcional)">{()=> <Input id="target-invoice" type="url" value={f.invoiceUrl} maxLength={1000} onChange={e=>set('invoiceUrl',e.target.value)} placeholder="Link gerado no seu meio de pagamento" />}</Field>
  {(action.error||companies.error)&&<Alert tone="danger" compact>{action.error??companies.error.message}</Alert>}
  <div className={css.actions}><Button variant="secondary" onClick={()=>dirty?setDiscard(true):close()}>Cancelar</Button><Button type="submit" loading={action.pending} disabled={!valid}>Salvar meta</Button></div>
 </form></ResponsiveDialog>{discard&&<Discard close={()=>setDiscard(false)} discard={close} />}</>;
}
export function ChargeForm({item,close,done}){
 const receive=item.status==='expected',action=useStaffAction(),[day,setDay]=useState(today()),[reference,setReference]=useState(item.reference);
 if(receive)return <InvoiceReceiptDialog id={item.id} close={close} done={done} />;
 return <ResponsiveDialog open size="md" title={receive?'Confirmar recebimento':'Registrar cobrança'} description={item.companyName+' · '+item.label} onClose={close}><form className={css.form} onSubmit={e=>{e.preventDefault();action.run('finance/targets/'+item.id+'/charge','POST',{action:receive?'receive':'charge',day,reference,version:item.version,entryVersion:item.entryVersion},done);}}>
  <ChartFigures items={[{label:'Valor a '+(receive?'confirmar':'cobrar'),value:brl(item.investmentCents)},{label:'Ganhos confirmados',value:brl(item.gainCents)},{label:'Meta atingida',value:item.progressPercent+'%'}]} />
  <Alert tone="info" compact>{receive?'Confirme somente após conferir que o pagamento foi recebido. Isso confirma a receita já vinculada no Financeiro.':'Registra uma receita prevista no Financeiro. O envio da cobrança é feito pela equipe no meio de pagamento escolhido.'}</Alert>
  {!receive&&safeProposalLink(item.invoiceUrl)&&<a href={safeProposalLink(item.invoiceUrl)} target="_blank" rel="noopener noreferrer">Abrir link de cobrança <ExternalLink size={14} /></a>}
  <Field id="charge-day" label={receive?'Dia do recebimento':'Vencimento da cobrança'}>{()=> <Input id="charge-day" type="date" value={day} max={receive?today():undefined} required onChange={e=>setDay(e.target.value)} />}</Field><Field id="charge-reference" label={receive?'Referência do comprovante':'Referência da cobrança'}>{()=> <Input id="charge-reference" value={reference} maxLength={240} onChange={e=>setReference(e.target.value)} />}</Field>
  {action.error&&<Alert tone="danger" compact>{action.error}</Alert>}<div className={css.actions}><Button variant="secondary" onClick={close}>Cancelar</Button><Button type="submit" loading={action.pending} disabled={!day}>{receive?'Confirmar recebimento':'Registrar cobrança'}</Button></div>
 </form></ResponsiveDialog>;
}
export function ClientTargets({companyId=''}){
 const [q,setQ]=useState(''),[state,setState]=useState(''),[page,setPage]=useState(1),[editing,setEditing]=useState(null),[charging,setCharging]=useState(null),read=useStaffRead('finance/targets?'+new URLSearchParams({q,page:String(page),...(companyId?{companyId}:{}),...(state?{state}:{})}));
 const company=useStaffRead(companyId?'companies/'+companyId:null);
 const changed=()=>{setEditing(null);setCharging(null);read.retry();};
 return <div className={css.workspace}><div className={css.sectionHead}><div><h2>Do resultado à cobrança</h2><p className={css.muted}>Adesão e mensalidade só ficam prontas para cobrar após 3× o investimento.</p></div><Button icon={Plus} onClick={()=>setEditing('new')}>Nova meta</Button></div>
  {companyId&&<div className={css.sectionHead}><p className={css.muted}>{company.data?.company.name??'Empresa selecionada'}</p><Button size="sm" variant="secondary" onClick={()=>{window.location.hash='resultados/cobrancas';}}>Todas as empresas</Button></div>}
  <div className={css.filters}><label>Buscar empresa ou competência<Input type="search" value={q} maxLength={120} onChange={e=>{setQ(e.target.value);setPage(1);}} /></label><label>Situação<Select label="Situação da meta" value={state} onChange={v=>{setState(v);setPage(1);}} options={[{value:'',label:'Todas'},{value:'tracking',label:'Acompanhando meta'},{value:'eligible',label:'Prontas para cobrar'},{value:'expected',label:'Cobrança registrada'},{value:'paid',label:'Recebidas'},{value:'void',label:'Canceladas'}]} /></label></div>
  <Reading read={read}>{data=><>
   <ChartFigures items={[{label:'Acompanhando meta',value:data.summary.tracking},{label:'Prontas para cobrar',value:data.summary.eligible,color:'green'},{label:'Cobranças em aberto',value:brl(data.summary.expectedCents)},{label:'Recebido',value:brl(data.summary.paidCents),color:'green'}]} />
   <ChartCard title="Progresso até 3× o investimento" description="Percentual atingido por meta exibida. Valores acima de 100% são preservados."><BarChart label="Progresso das metas de retorno" orientation="horizontal" height={Math.max(220,Math.min(700,data.items.length*45))} format={v=>v+'%'} data={data.items.slice(0,15).map(t=>({key:t.id,label:t.companyName+' · '+t.label,values:{progress:Number(t.progressPercent)}}))} series={[{key:'progress',label:'Meta atingida',color:'green'}]} /></ChartCard>
   <DataTable label="Retorno e cobrança por empresa" rows={data.items} rowKey={t=>t.id} empty={<p className={css.empty}>Nenhuma meta neste recorte. Cadastre o investimento e o período de cada cliente para começar.</p>} columns={[
    {key:'company',header:'Empresa / ciclo',render:t=><span className={css.cell}><a href={'#contas/'+t.companyId}><b>{t.companyName}</b></a><small>{t.label} · {t.kind==='adhesion'?'Adesão':'Mensalidade'}</small><small>{dateLabel(t.fromDay)} → {t.toDay?dateLabel(t.toDay):'em acompanhamento'}</small></span>},
    {key:'investment',header:'Investimento / meta',numeric:true,render:t=><span className={css.cell}><b>{brl(t.investmentCents)}</b><small>Meta: {brl(t.targetCents)}</small></span>},
    {key:'gain',header:'Ganhos confirmados',numeric:true,render:t=><span className={css.cell}><b>{brl(t.gainCents)}</b><small>{t.sales} vendas{t.withoutAmount?' · '+t.withoutAmount+' sem valor':''}</small></span>},
    {key:'remaining',header:'Progresso da meta',align:'center',render:t=><ClientTargetProgress target={t} label={'Meta de '+t.companyName+' · '+t.label} />},
    {key:'state',header:'Situação',render:t=><Badge tone={t.status==='paid'||t.eligible?'green':'gray'}>{stateOf(t)}</Badge>},
    {key:'actions',header:'',render:t=><div className={css.actions}>{t.status==='tracking'&&<Button size="sm" variant="secondary" onClick={()=>setEditing(t)}>Editar</Button>}{(t.status==='expected'||t.status==='tracking'&&t.eligible)&&<Button size="sm" onClick={()=>setCharging(t)}>{t.status==='expected'?'Confirmar recebimento':'Registrar cobrança'}</Button>}</div>}
   ]} />
   <div className={css.pageEnd}><p className={css.muted}>{data.total} metas · página {page}</p><div className={css.actions}><Button size="sm" variant="secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button size="sm" variant="secondary" disabled={page*100>=data.total} onClick={()=>setPage(page+1)}>Próxima</Button></div></div>
  </>}</Reading>
  <p className={css.muted}>Só vendas confirmadas contam para a meta. Risco e orçamentos não contam. Vendas sem valor ficam sinalizadas. Os ganhos de clientes não são receita da Sales Analyzer; a receita é o investimento efetivamente recebido. Histórico da V1 ainda não importado.</p>
  {editing&&<TargetForm company={company.data?.company} item={editing==='new'?null:editing} close={()=>setEditing(null)} done={changed} />}{charging&&<ChargeForm item={charging} close={()=>setCharging(null)} done={changed} />}
 </div>;
}
