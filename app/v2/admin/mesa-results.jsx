"use client";
import {useEffect, useState} from "react";
import {BarChart, Button, ChartCard, ChartState, DataTable, Input, SearchField, Select} from "@content-ventures/design-system/v3";
import {ChartColumn, RefreshCw, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {Pills} from "../../../src/ui/os/pills";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffRead} from "../../../lib/staff-client";
import {deskPeriod, deskToday} from "../../../lib/desk-period.mjs";
import {usageText} from "../../../lib/users-rules.mjs";
import {useClientResults} from "../../../lib/client-results-read";
import {centsText, clock, notMeasured, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./mesa.module.css";
import {clientResultColumns,ResultPanorama,TargetLegend} from "./client-result-metrics";
import visual from "./client-results.module.css";
import {Failed, Loading, TextAction} from "./parts";
import {ClientResultPanel} from "./client-result-panel";

const quiet = <span className={css.quietValue}>{notMeasured}</span>;
const periods = [7, 30, 90].map(days => ({value:String(days), label:days + " dias"})).concat([{value:"month",label:"Mês"}, {value:"all",label:"Todo o período"}]);
const shows = [{value:"all", label:"Todos os clientes"}, {value:"risk", label:"Com grana em risco"}, {value:"won", label:"Com vendas confirmadas"}, {value:"stale", label:"Sem leitura recente"}, {value:"syncing", label:"WhatsApp sincronizando"}];
const sorts = [{value:"risk", label:"Maior risco"}, {value:"won", label:"Maior ganho"}, {value:"known", label:"Maior valor na mesa"}, {value:"usage", label:"Maior uso"}, {value:"name", label:"Nome da empresa"}];
const dayLabel = day => day.slice(8) + "/" + day.slice(5, 7);

/** The value confirmed each day, as bars: the V1's "Evolução das vendas confirmadas", drawn here and listed for who reads by words. */
function Evolution({daily,period}) {
 return <ChartCard title="Evolução dos ganhos confirmados" description={'Vendas confirmadas por dia · '+period.label}>
  {!daily.length?<ChartState kind="empty" title="Nenhuma venda confirmada neste período" />:<BarChart label="Ganhos confirmados por dia" height={260} data={daily.map(p=>({key:p.day,label:dayLabel(p.day),values:{won:Number(p.wonCents)/100}}))} series={[{key:'won',label:'Ganhos confirmados (R$)',color:'green'}]} />}
 </ChartCard>;
}

/**
 * "Resultados", the V1's "Do risco ao ganho": the totals of the cut, the table of every company (what is on the desk, what is at risk, what was won),
 * the filters, the sales of a company and the evolution of the wins. What the V2 does not record (time of use) says so.
 */
export function Results({dashboard=false,session=null}) {
  const today=deskToday(), [choice,setChoice]=useState("30"), [month,setMonth]=useState(() => today.slice(0,7));
  const period=deskPeriod(choice==="month" ? month : choice,today);
  const [typed, setTyped] = useState(""), [q, setQ] = useState(""), [filter, setFilter] = useState("all"), [sort, setSort] = useState("risk"), [manager, setManager] = useState("all");
  const [selected, setSelected] = useState(null), [panelDirty, setPanelDirty] = useState(false), [chart, setChart] = useState(false);
  const managers = useStaffRead("team/managers");
  useEffect(() => {const wait = setTimeout(() => setQ(typed.trim()), 250);return () => clearTimeout(wait);}, [typed]);
  const query = "desk/results?" + period.query + "&filter=" + filter + "&sort=" + sort + "&direction=" + (sort === "name" ? "asc" : "desc") + (manager !== "all" ? "&manager=" + manager : "") + (q ? "&q=" + encodeURIComponent(q) : ""), read = useClientResults(query, Boolean(selected));
  const {data,items,more,updated,next} = read, s = data?.summary, filtered = Boolean(q || manager !== "all" || filter !== "all");
  const open = (type, company, kind) => {setPanelDirty(false);setSelected({type,company,kind});};
  const close = () => {setSelected(null);if(panelDirty)read.retry();};
  const reset = () => {setTyped("");setQ("");setManager("all");setFilter("all");};
  const options = [{value:"all", label:"Toda a equipe"}, {value:"unassigned", label:"Sem responsável"}, ...(managers.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <div className={css.resPage+(dashboard?" "+css.results:"")}>
    <header className={css.resHead}><div><p className={css.eyebrow}>Resultado da carteira</p><h2>Do risco ao ganho</h2><p>Resultados de todas as empresas. Use os filtros para acompanhar um recorte da carteira.</p></div>
      <Pills size="sm" label="Período das vendas e do uso" value={choice} onChange={value => {setSelected(null);setChoice(value);}} items={periods} />
      {choice==="month" && <label className={css.filterLabel}>Mês da carteira<Input type="month" value={month} min="2000-01" max={today.slice(0,7)} onChange={e=>{
        const value=e.target.value;
        if (/^20\d\d-(0[1-9]|1[0-2])$/.test(value) && value<=today.slice(0,7)) setMonth(value);
      }} /></label>}
    </header>
    {s && (dashboard?<ResultPanorama summary={s} period={period} />:<StatTiles label="Totais de todos os clientes do recorte" columns={4} items={[
      {id:"risk", label:"Grana em risco", value:s.riskCents === null ? quiet : centsText(String(s.riskCents)), warn:(s.riskCents ?? 0) > 0, caption:plural(s.riskAccounts, "cliente", "clientes") + " de " + s.accounts + " com valor medido"},
      {id:"won", label:"Vendas confirmadas", value:centsText(s.wonCents), caption:plural(s.sales, "venda", "vendas") + " · " + period.label},
      {id:"use", label:"Uso ativo dos clientes", value:usageText(s.usageMs), caption:s.usageMs==null?"Sem medição no período":period.label},
      {id:"accounts", label:"Clientes no recorte", value:s.accounts, caption:s.noReading + " sem leitura · " + s.stale + " com leitura antiga"},
    ]} />)}
    <section className={css.listCard} aria-label="Resultados por empresa">
      <div className={css.listHeader}><div><h3>Empresas{data ? " · " + data.total : ""}</h3><p>Priorize pelo risco, confira os ganhos e acompanhe a adoção.</p></div>
        <div className={css.tools}><span className={css.updated} role="status">{read.loading ? "Atualizando…" : updated ? "Atualizado " + clock(updated) : ""}</span>
          <IconAction type="button" className={css.barIcon} aria-label="Atualizar resultados" disabled={read.loading} onClick={read.retry}><RefreshCw size={15} /></IconAction></div></div>
      <div className={css.filters}>
        <div className={css.filterSearch}><SearchField label="Buscar empresa" placeholder="Nome da empresa" value={typed} onValueChange={setTyped} maxLength={80} /></div>
        <label className={css.filterLabel}>Responsável<Select label="Responsável" value={manager} options={options} onChange={setManager} /></label>
        <label className={css.filterLabel}>Mostrar<Select label="Mostrar" value={filter} options={shows} onChange={setFilter} /></label>
        <label className={css.filterLabel}>Ordenar por<Select label="Ordenar por" value={sort} options={sorts} onChange={setSort} /></label>
      </div>
      {dashboard&&session?.staff.role==='owner'&&<TargetLegend />}
      {filtered && <div className={css.recorte}><span>{data ? plural(data.total, "empresa", "empresas") + " no recorte" : "Aplicando filtros…"} · indicadores e gráfico seguem os mesmos filtros</span><TextAction onClick={reset}>Limpar filtros</TextAction></div>}
      {read.error && data && <Failed error={read.error} retry={read.retry} />}
      {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Consolidando os resultados da carteira…" /> :
        items.length === 0 ? <EmptyState size="compact" icon={SearchX} title="Nenhuma empresa neste recorte" description="Ajuste a busca ou os filtros para encontrar outros clientes." action={filtered ? <TextAction onClick={reset}>Limpar filtros</TextAction> : undefined} /> : <>
          <div className={css.tableScroll+" "+(dashboard?visual.denseResults:"")}><DataTable density={dashboard?"compact":"comfortable"} label="Resultados por empresa" fixed={dashboard} stack={false} rows={items} rowKey={item => item.id} columns={dashboard?clientResultColumns({owner:session?.staff.role==='owner',period,openSales:c=>open('gains',c),openUsers:c=>open('users',c),openTarget:(c,kind)=>open('targets',c,kind),openInvoices:['owner','account_manager'].includes(session?.staff.role)?c=>open('invoices',c):null}):[
            {key:"name", header:"Empresa", width:210, pinned:true, render:item => <span className={css.company}><a href={"#contas/" + item.id}><b>{item.name}</b></a><small>{item.managerName ?? "Sem responsável"}</small>
              <small data-stale={item.stale || !item.readingAt ? "" : undefined}>{item.syncing ? "Atualizando agora" : !item.readingAt ? "Sem leitura da Zoe" : (item.stale ? "Leitura antiga · " : "Zoe · ") + whenAgo(item.readingAt)}</small></span>},
            {key:"known", header:"Na mesa", width:140, numeric:true, render:item => item.knownCents === null ? quiet : centsText(String(item.knownCents))},
            {key:"risk", header:"Em risco", width:145, numeric:true, render:item => <span className={css.figureCell}><b data-risk={(item.riskCents ?? 0) > 0 ? "" : undefined}>{item.riskCents === null ? quiet : centsText(String(item.riskCents))}</b><small>Última leitura</small></span>},
            {key:"won", header:"Ganho · " + period.short, width:180, numeric:true, render:item => <span className={css.figureCell}><b data-won={item.sales ? "" : undefined}>{centsText(item.wonCents)}</b><small>{plural(item.sales, "venda", "vendas")}{item.withoutAmount ? " · " + item.withoutAmount + " sem valor" : ""}</small></span>},
            {key:"use", header:"Uso ativo", width:150, numeric:true, render:item => <span className={css.figureCell}><b>{usageText(item.usageMs)}</b><small>{item.activeUsers==null?'Sem medição':item.activeUsers+' de '+item.memberCount+' ativos'}</small><Button variant="ghost" size="sm" aria-label={'Gerenciar usuários de '+item.name} onClick={()=>open('users',item)}>Gerenciar usuários</Button></span>},
            {key:"detail", header:"Vendas", width:110, render:item => <Button size="sm" variant="ghost" aria-label={"Ver ganhos de " + item.name} onClick={() => open('gains',item)}>Ver ganhos</Button>},
          ]} /></div>
          {items.length < data.total && <div className={css.more}><TextAction disabled={more.loading} onClick={next}>{more.loading ? "Carregando…" : "Ver mais"}</TextAction></div>}
          {more.error && <Failed error={more.error} />}</>}
    </section>
    <div className={css.afterTable}><Button variant="secondary" type="button" className={css.action} aria-expanded={chart} aria-controls="results-chart" onClick={() => setChart(value => !value)}><ChartColumn size={15} aria-hidden="true" />{chart ? "Ocultar evolução dos ganhos" : "Ver evolução dos ganhos"}</Button>
      <p>“Na mesa” inclui risco e valores conhecidos aguardando resposta. Risco é a última leitura; ganhos seguem o período selecionado.</p></div>
    <div id="results-chart" hidden={!chart}>{chart && data && <Evolution daily={data.daily} period={period} />}</div>
    {dashboard&&session?.staff.role==='owner'&&<p className={visual.tableHint}>As metas de adesão e mensalidade seguem o período contratado. Clique no indicador para conferir o investimento, o ganho e a cobrança.</p>}
    <p className={css.method}>Os ganhos seguem a data de confirmação. O uso considera pessoas com tempo ativo no período, no horário de Brasília. “Sem medição” indica que a coleta ainda não havia começado.</p>
    {selected && <ClientResultPanel key={selected.company.id + selected.type + period.query} selection={selected} period={period} role={session?.staff.role??'viewer'} close={close} changed={() => setPanelDirty(true)} />}
  </div>;
}
