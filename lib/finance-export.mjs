// Each export comes from exactly one source, so a reconciled copy cannot
// double the expenses posted to the ledger.
const header=['Mês','Origem','Dia','Descrição','Categoria','Tipo','Situação','Valor original','Moeda','USD/BRL','Fonte do câmbio','Data da cotação','Tarifa do cartão (%)','Valor BRL','Recorrente','Fonte'];
const labels={actual:'Confirmado',estimate:'Estimativa',missing:'Pendente',paid:'Confirmado',void:'Cancelado',expected:'Previsto'};
const statuses={revenue:'Receita',expense:'Despesa',cost:'Custo',credit:'Crédito'};
const names={entries:'Caixa',services:'Serviços',copy:'CSV da V1',connectors:'Conectores e planilha'};
const text=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const quoted=value=>{
 const clean=String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ');
 const safe=/^[\s\u200b-\u200f]*[=+@\-＝＋＠－]/u.test(clean)?"'"+clean:clean;
 return '"'+safe.replaceAll('"','""')+'"';
};
const number=(value,places)=>value==null?'':Number(value).toFixed(places).replace('.',',');
const cents=value=>value==null?null:Number(value)/100;
const kind=value=>value<0?'credit':'cost';
function records(current,source){
 if(source==='entries')return current.entries.map(e=>({
  name:e.description,category:e.category,direction:e.direction,day:e.day,status:e.status,
  amount:cents(e.amount_cents),currency:e.currency,brl:e.brlCents,origin:'manual'
 }));
 if(source==='services')return current.services.map(s=>({
  name:s.name,category:s.category,direction:'cost',status:s.record?.basis??'missing',
  amount:cents(s.record?.amount_cents),currency:s.record?.currency??s.currency,
  brl:s.brlCents,recurring:s.record?.recurring??false,origin:s.carriedFrom?'recorrente':'manual'
 }));
 const loaded=source==='copy'?current.costImport:source==='connectors'?current.connectorImport:null;
 return (loaded?.report.lines??[]).map(l=>({
  name:l.provider,direction:kind(l.amount),status:l.amount===null?'missing':l.basis,
  amount:l.amount,currency:l.currency,brl:l.brlCents,recurring:l.recurring,origin:l.source
 }));
}
export function financeExport(current,source,{q='',status='all'}={}){
 const term=text(q.trim());
 const rows=records(current,source).filter(r=>(status==='all'||r.status===status||r.direction===status)&&
   (!term||text([r.name,r.category,r.origin,statuses[r.direction],labels[r.status]].join(' ')).includes(term)));
 const historical=source==='copy'||source==='connectors';
 const s=historical?(source==='copy'?current.costImport:current.connectorImport)?.report:current.settings;
 const rate=historical?s?.rate:s?.usdBrl,fee=historical?s?.fee:s?.cardFee;
 const quote=!historical&&s?.fxSource==='ptax'?s.ptax?.date:null;
 const data=rows.map(r=>{
  const usd=r.currency==='USD';
  return [current.month,names[source],r.day,r.name,r.category,statuses[r.direction],labels[r.status]].map(quoted).concat([
   number(r.amount,historical?6:2),quoted(r.currency),usd?number(rate,8):'',quoted(usd?s?.fxSource:null),quoted(usd?quote:null),
   usd?number(fee,4):'',number(cents(r.brl),2),quoted(r.recurring==null?null:r.recurring?'sim':'não'),quoted(r.origin)
  ]).join(';');
 });
 const missing=rows.filter(r=>r.brl==null).length;
 const total=rows.reduce((sum,r)=>sum+Number(r.brl??0),0);
 return {count:rows.length,total,missing,filename:'financeiro-'+source+'-'+current.month+'.csv',
  csv:'\ufeff'+[header.map(quoted).join(';'),...data].join('\r\n')};
}
