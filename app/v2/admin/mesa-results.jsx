"use client";
import {useEffect, useState} from "react";
import {Button, DataTable, SearchField, Select} from "@content-ventures/design-system/v3";
import {ChartColumn, RefreshCw, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {Pills} from "../../../src/ui/os/pills";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {centsText, clock, dateText, notMeasured, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {fullMoney} from "../../../lib/desk-rules.mjs";
import css from "./mesa.module.css";
import {Failed, Loading, TextAction} from "./parts";
import {useEveryMinute} from "./desk";

const quiet = <span className={css.quietValue}>{notMeasured}</span>;
const periods = [7, 30, 90].map(days => ({value:String(days), label:days + " dias"}));
const shows = [{value:"all", label:"Todos os clientes"}, {value:"risk", label:"Com grana em risco"}, {value:"won", label:"Com vendas confirmadas"}, {value:"stale", label:"Sem leitura recente"}, {value:"syncing", label:"WhatsApp sincronizando"}];
const sorts = [{value:"risk", label:"Maior risco"}, {value:"won", label:"Maior ganho"}, {value:"known", label:"Maior valor na mesa"}, {value:"name", label:"Nome da empresa"}];
const dayLabel = day => day.slice(8) + "/" + day.slice(5, 7);

/** The sales a company confirmed in the period, one line each; the conversation of a sale opens from the company's own desk. */
function ResultSales({row, days, close}) {
  const [page, setPage] = useState(1), [items, setItems] = useState([]), read = useStaffRead("companies/" + row.id + "/sales?days=" + days + (page > 1 ? "&page=" + page : ""));
  useEffect(() => {if (read.data) setItems(old => page === 1 ? read.data.items : [...old, ...read.data.items]);}, [read.data]);
  const total = read.data?.total ?? 0;
  return <ResponsiveDialog open size="md" title={"Ganhos de " + row.name} description={"Vendas confirmadas · últimos " + days + " dias"} onClose={close}>
    {read.error && !read.data ? <Failed error={read.error} retry={read.retry} /> : !read.data ? <Loading label="Carregando as vendas…" /> : total === 0 ? <p className={css.emptyNote}>Nenhuma venda confirmada neste período.</p> :
      <ul className={css.sales} aria-label="Vendas confirmadas">{items.map(sale => <li key={sale.conversationId}>
        <span className={css.saleWho}><b>{sale.contact}</b><small>{sale.line} · confirmada {dateText(sale.confirmedAt)} {clock(sale.confirmedAt)}{sale.confirmedBy ? " por " + sale.confirmedBy : ""}</small></span>
        <span className={css.saleValue}>{sale.amountCents === null ? <small>sem valor</small> : centsText(sale.amountCents)}</span></li>)}</ul>}
    {items.length < total && <p><TextAction disabled={read.loading} onClick={() => setPage(x => x + 1)}>{read.loading ? "Carregando…" : "Ver mais"}</TextAction></p>}
    <div className={css.dialogEnd}><a className={css.action} data-main="" href={"#contas/" + row.id}>Abrir {row.name}</a></div>
  </ResponsiveDialog>;
}

/** The value confirmed each day, as bars: the V1's "Evolução das vendas confirmadas", drawn here and listed for who reads by words. */
function Evolution({daily, days}) {
  const values = daily.map(point => Number(point.wonCents) / 100), top = Math.max(1, ...values), width = 720, height = 180, gap = 6, bar = Math.max(4, (width - gap * (values.length - 1)) / Math.max(1, values.length));
  return <section className={css.chart} aria-label="Evolução das vendas confirmadas">
    <header><h3>Evolução das vendas confirmadas</h3><small>Valor por dia · últimos {days} dias</small></header>
    <svg viewBox={"0 0 " + width + " " + (height + 22)} role="img" aria-label={"Valor confirmado por dia nos últimos " + days + " dias, de " + fullMoney(0) + " a " + fullMoney(top * 100)}>
      {values.map((value, i) => <rect key={daily[i].day} x={i * (bar + gap)} y={height - value / top * height} width={bar} height={Math.max(1, value / top * height)} rx="3" className={css.bar} />)}
      {daily.map((point, i) => (i === 0 || i === daily.length - 1 || i % Math.ceil(daily.length / 8) === 0) && <text key={point.day} x={i * (bar + gap) + bar / 2} y={height + 16} textAnchor="middle" className={css.barLabel}>{dayLabel(point.day)}</text>)}
    </svg>
    <ul className={css.srOnly}>{daily.map(point => <li key={point.day}>{dayLabel(point.day)}: {plural(point.sales, "venda", "vendas")}, {centsText(point.wonCents)}</li>)}</ul>
  </section>;
}

/**
 * "Resultados", the V1's "Do risco ao ganho": the totals of the cut, the table of every company (what is on the desk, what is at risk, what was won),
 * the filters, the sales of a company and the evolution of the wins. What the V2 does not record (time of use) says so.
 */
export function Results() {
  const [days, setDays] = useState(30), [typed, setTyped] = useState(""), [q, setQ] = useState(""), [filter, setFilter] = useState("all"), [sort, setSort] = useState("risk"), [manager, setManager] = useState("all");
  const [more, setMore] = useState({items:[], page:1, loading:false, error:null}), [selected, setSelected] = useState(null), [chart, setChart] = useState(false), [updated, setUpdated] = useState(null);
  const managers = useStaffRead("team/managers");
  useEffect(() => {const wait = setTimeout(() => setQ(typed.trim()), 250);return () => clearTimeout(wait);}, [typed]);
  const query = "desk/results?days=" + days + "&filter=" + filter + "&sort=" + sort + "&direction=" + (sort === "name" ? "asc" : "desc") + (manager !== "all" ? "&manager=" + manager : "") + (q ? "&q=" + encodeURIComponent(q) : ""), read = useStaffRead(query);
  useEffect(() => setMore({items:[], page:1, loading:false, error:null}), [query]);
  useEffect(() => {if (read.data) setUpdated(new Date().toISOString());}, [read.data]);
  useEveryMinute(read);
  async function next() {
    setMore(old => ({...old, loading:true}));
    try {const page = await staffRequest(query + "&page=" + (more.page + 1));setMore(old => ({items:[...old.items, ...page.items], page:old.page + 1, loading:false, error:null}));}
    catch (error) {setMore(old => ({...old, loading:false, error}));}
  }
  const data = read.data, items = [...(data?.items ?? []), ...more.items], s = data?.summary, filtered = Boolean(q || manager !== "all" || filter !== "all");
  const reset = () => {setTyped("");setQ("");setManager("all");setFilter("all");};
  const options = [{value:"all", label:"Toda a equipe"}, {value:"none", label:"Sem responsável"}, ...(managers.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <div className={css.resPage}>
    <header className={css.resHead}><div><p className={css.eyebrow}>Resultado da carteira</p><h2>Do risco ao ganho</h2><p>Resultados de todas as empresas. Use os filtros para acompanhar um recorte da carteira.</p></div>
      <Pills size="sm" label="Período das vendas e do uso" value={String(days)} onChange={value => {setSelected(null);setDays(Number(value));}} items={periods} /></header>
    {s && <StatTiles label="Totais de todos os clientes do recorte" columns={4} items={[
      {id:"risk", label:"Grana em risco", value:s.riskCents === null ? quiet : centsText(String(s.riskCents)), warn:(s.riskCents ?? 0) > 0, caption:plural(s.riskAccounts, "cliente", "clientes") + " de " + s.accounts + " com valor medido"},
      {id:"won", label:"Vendas confirmadas", value:centsText(s.wonCents), caption:plural(s.sales, "venda", "vendas") + " · últimos " + days + " dias"},
      {id:"use", label:"Uso ativo dos clientes", value:quiet, caption:"A V2 ainda não mede o tempo no app"},
      {id:"accounts", label:"Clientes no recorte", value:s.accounts, caption:s.noReading + " sem leitura · " + s.stale + " com leitura antiga"},
    ]} />}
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
      {filtered && <div className={css.recorte}><span>{data ? plural(data.total, "empresa", "empresas") + " no recorte" : "Aplicando filtros…"} · indicadores e gráfico seguem os mesmos filtros</span><TextAction onClick={reset}>Limpar filtros</TextAction></div>}
      {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Consolidando os resultados da carteira…" /> :
        items.length === 0 ? <EmptyState size="compact" icon={SearchX} title="Nenhuma empresa neste recorte" description="Ajuste a busca ou os filtros para encontrar outros clientes." action={filtered ? <TextAction onClick={reset}>Limpar filtros</TextAction> : undefined} /> : <>
          <div className={css.tableScroll}><DataTable label="Resultados por empresa" stack={false} rows={items} rowKey={item => item.id} columns={[
            {key:"name", header:"Empresa", pinned:true, render:item => <span className={css.company}><a href={"#contas/" + item.id}><b>{item.name}</b></a><small>{item.managerName ?? "Sem responsável"}</small>
              <small data-stale={item.stale || !item.readingAt ? "" : undefined}>{item.syncing ? "Atualizando agora" : !item.readingAt ? "Sem leitura da Zoe" : (item.stale ? "Leitura antiga · " : "Zoe · ") + whenAgo(item.readingAt)}</small></span>},
            {key:"known", header:"Na mesa", numeric:true, render:item => item.knownCents === null ? quiet : centsText(String(item.knownCents))},
            {key:"risk", header:"Em risco", numeric:true, render:item => <span className={css.figureCell}><b data-risk={(item.riskCents ?? 0) > 0 ? "" : undefined}>{item.riskCents === null ? quiet : centsText(String(item.riskCents))}</b><small>Última leitura</small></span>},
            {key:"won", header:"Ganho · " + days + " dias", numeric:true, render:item => <span className={css.figureCell}><b data-won={item.sales ? "" : undefined}>{centsText(item.wonCents)}</b><small>{plural(item.sales, "venda", "vendas")}{item.withoutAmount ? " · " + item.withoutAmount + " sem valor" : ""}</small></span>},
            {key:"use", header:"Uso · " + days + " dias", numeric:true, render:() => <span className={css.figureCell}>{quiet}<small>{notMeasured}</small></span>},
            {key:"detail", header:"Vendas", render:item => <Button size="sm" variant="ghost" aria-label={"Ver ganhos de " + item.name} onClick={() => setSelected(item)}>Ver ganhos</Button>},
          ]} /></div>
          {items.length < data.total && <div className={css.more}><TextAction disabled={more.loading} onClick={next}>{more.loading ? "Carregando…" : "Ver mais"}</TextAction></div>}
          {more.error && <Failed error={more.error} />}</>}
    </section>
    <div className={css.afterTable}><button type="button" className={css.action} aria-expanded={chart} aria-controls="results-chart" onClick={() => setChart(value => !value)}><ChartColumn size={15} aria-hidden="true" />{chart ? "Ocultar evolução dos ganhos" : "Ver evolução dos ganhos"}</button>
      <p>“Na mesa” inclui risco e valores conhecidos aguardando resposta. Risco é a última leitura; ganhos seguem o período selecionado.</p></div>
    <div id="results-chart" hidden={!chart}>{chart && data && <Evolution daily={data.daily} days={days} />}</div>
    <p className={css.method}>Os ganhos são vendas registradas, sem atribuição automática ao risco atual. O tempo de uso e as pessoas com uso a V2 ainda não mede: aparecem como “{notMeasured}”, nunca como zero.</p>
    {selected && <ResultSales key={selected.id + days} row={selected} days={days} close={() => setSelected(null)} />}
  </div>;
}
