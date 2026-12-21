"use client";
import {useEffect, useState, useRef} from "react";
import {Button, DataTable, SearchField, Select} from "@content-ventures/design-system/v3";
import {RefreshCw, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {useMedia} from "../../../lib/onboarding-view";
import {deskPeriod, deskToday} from "../../../lib/desk-period.mjs";
import {useClientResults} from "../../../lib/client-results-read";
import {can, clock, plural} from "../../../lib/staff-rules.mjs";
import css from "./mesa.module.css";
import {clientResultColumns,ResultPanorama} from "./client-result-metrics";
import visual from "./client-results.module.css";
import {CentralPage} from "./central-page";
import {Failed, Loading, TextAction} from "./parts";
import {ClientResultPanel} from "./client-result-panel";
import {MonthPicker} from "./month-picker";

const periods = [7, 30, 90].map(days => ({value:String(days), label:days + " dias"})).concat({value:"all",label:"Todo o período"});
const shows = [{value:"all", label:"Todos os clientes"}, {value:"risk", label:"Com grana em risco"}, {value:"won", label:"Com vendas confirmadas"}, {value:"stale", label:"Sem leitura recente"}, {value:"syncing", label:"WhatsApp sincronizando"}];
const sorts = [{value:"risk", label:"Maior risco"}, {value:"won", label:"Maior ganho"}, {value:"known", label:"Maior valor na mesa"}, {value:"usage", label:"Maior uso"}, {value:"name", label:"Nome da empresa"}];
/**
 * "Resultados", the V1's "Do risco ao ganho": the totals of the cut, the table of every company (what is on the desk, what is at risk, what was won, the use and the goals),
 * the filters, what opens beside a company and the evolution of the wins.
 */
export function Results({session}) {
  const tight=useMedia("(min-width: 721px) and (max-width: 1240px)"), snug=useMedia("(min-width: 1241px) and (max-width: 1479px)"), today=deskToday(), [choice,setChoice]=useState("30"), [month,setMonth]=useState(() => today.slice(0,7));
  const period=deskPeriod(choice==="month" ? month : choice,today);
  const [typed, setTyped] = useState(""), [q, setQ] = useState(""), [filter, setFilter] = useState("all"), [sort, setSort] = useState("risk"), [manager, setManager] = useState("all");
  const [selected, setSelected] = useState(null), [panelDirty, setPanelDirty] = useState(false);
  const managers = useStaffRead("team/managers");
  useEffect(() => {const wait = setTimeout(() => setQ(typed.trim()), 250);return () => clearTimeout(wait);}, [typed]);
  const query = "desk/results?" + period.query + "&filter=" + filter + "&sort=" + sort + "&direction=" + (sort === "name" ? "asc" : "desc") + (manager !== "all" ? "&manager=" + manager : "") + (q ? "&q=" + encodeURIComponent(q) : ""), read = useClientResults(query, Boolean(selected));
  const {more,updated,next} = read, last = useRef(null);
  if (read.data) last.current = read;
  // While a new cut loads, the lines of the last one stay, dimmed: the page keeps its height and an open filter stays open.
  const stale = !read.data && !read.error && Boolean(last.current), {data,items} = stale ? last.current : read, s = data?.summary, filtered = Boolean(q || manager !== "all" || filter !== "all");
  // The charts need the whole cut: with more pages to bring, they ask for its first hundred by risk, whatever the order of the list.
  const all = Boolean(data) && items.length >= data.total, board = useStaffRead(!read.data || all ? null : query.replace(/&sort=[^&]*&direction=[^&]*/, "&sort=risk&direction=desc") + "&limit=100"), drawn = useRef(null);
  if (all) drawn.current = {items, whole:true};else if (board.data) drawn.current = {items:board.data.items, whole:board.data.items.length >= board.data.total};
  const open = (type, company, kind) => {setPanelDirty(false);setSelected({type,company,kind});};
  const close = () => {setSelected(null);if(panelDirty)read.retry();};
  const reset = () => {setTyped("");setQ("");setManager("all");setFilter("all");};
  const options = [{value:"all", label:"Toda a equipe"}, {value:"unassigned", label:"Sem responsável"}, ...(managers.data?.items ?? []).map(x => ({value:x.id, label:x.name}))];
  return <CentralPage title="Resultados" tabs={<Pills size="sm" label="Período das vendas e do uso" value={choice} onChange={value => {setSelected(null);setChoice(value);}} items={periods}>
      <MonthPicker pill label="Mês da carteira" value={month} max={today.slice(0,7)} chosen={choice==="month"} onChange={value => {setSelected(null);setMonth(value);setChoice("month");}} /></Pills>}><div className={css.results+" "+visual.page} data-fill="">
    {s && <ResultPanorama summary={s} items={drawn.current?.items} whole={drawn.current?.whole} daily={data.daily} owner={can(session.staff.role, "manage")} />}
    <section className={css.listCard} data-fill="" aria-label="Resultados por cliente">
      <div className={visual.filters}><h3>Clientes{data ? " · " + data.total : ""}</h3>
        <div className={visual.search}><SearchField label="Buscar cliente" placeholder="Buscar" value={typed} onValueChange={setTyped} maxLength={80} /></div>
        <Select label="Responsável" value={manager} options={options} onChange={setManager} />
        <Select label="Mostrar" value={filter} options={shows} onChange={setFilter} />
        <Select label="Ordenar por" value={sort} options={sorts} onChange={setSort} />
        <Button variant="ghost" icon={RefreshCw} aria-label="Atualizar resultados" title={updated ? "Atualizado " + clock(updated) : undefined} disabled={read.loading} onClick={read.retry}>Atualizar</Button>
        <span className={visual.hidden} role="status">{read.loading ? "Atualizando…" : updated ? "Atualizado " + clock(updated) : ""}</span></div>
      {filtered && <div className={css.recorte}><span>{data ? plural(data.total, "cliente", "clientes") + " no recorte" : "Aplicando filtros…"}</span><TextAction onClick={reset}>Limpar filtros</TextAction></div>}
      {read.error && data && <Failed error={read.error} retry={read.retry} />}
      {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Consolidando os resultados da carteira…" /> :
        items.length === 0 ? <EmptyState size="compact" icon={SearchX} title="Nenhum cliente neste recorte" description="Ajuste a busca ou os filtros para encontrar outros clientes." action={filtered ? <TextAction onClick={reset}>Limpar filtros</TextAction> : undefined} /> : <>
          <div className={visual.denseResults} data-tight={tight ? "" : undefined} aria-busy={stale}><DataTable variant="plain" density="compact" label="Resultados por cliente" fixed={!tight && !snug} rows={items} rowKey={item => item.id} columns={clientResultColumns({size:tight ? "tight" : snug ? "snug" : "wide",owner:can(session.staff.role, "manage"),items,openSales:c=>open('gains',c),openUsers:c=>open('users',c),openTarget:(c,kind)=>open('targets',c,kind),openInvoices:['owner','account_manager'].includes(session.staff.role)?c=>open('invoices',c):null})} /></div>
          {items.length < data.total && <div className={css.more} data-foot=""><TextAction disabled={more.loading || stale} onClick={next}>{more.loading ? "Carregando…" : "Ver mais"}</TextAction></div>}
          {more.error && <Failed error={more.error} />}</>}
    </section>
    {selected && <ClientResultPanel key={selected.company.id + selected.type + period.query} selection={selected} period={period} role={session.staff.role} close={close} changed={() => setPanelDirty(true)} />}
  </div></CentralPage>;
}
