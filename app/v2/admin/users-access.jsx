"use client";
import {useEffect, useState} from "react";
import {Avatar, Button, Segmented} from "@content-ventures/design-system/v3";
import {ArrowUpRight, SearchX, WifiOff} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffRead} from "../../../lib/staff-client";
import {accessQuery, measuredText} from "../../../lib/users-rules.mjs";
import {accessCuts, accessRows, inCut, lanesOf} from "../../../lib/usage-rules.mjs";
import {peopleRoles, plural} from "../../../lib/staff-rules.mjs";
import {today} from "../../../lib/internal-console-rules.mjs";
import {CompanyFace} from "./face";
import {Failed, Loading} from "./parts";
import {Sheet} from "./central-parts";
import {DayBars, Lanes, Legend} from "./usage-charts";
import css from "./access.module.css";

const roleViews = [{value:"", label:"Todos"}, {value:"manager", label:"Gestores"}, {value:"seller", label:"Vendedores"}];
const bySeries = [{key:"managers", label:"Gestores", tone:"manager"}, {key:"sellers", label:"Vendedores", tone:"seller"}];

/** Who came in to a company in the period: the people by day, and each access drawn on the hours of its day. */
function History({row, state, setState}) {
  const {company, access} = row, read = useStaffRead(accessQuery(state, company.id)), [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast({id:company.id, data:read.data});}, [read.data]);
  const data = read.data ?? (last?.id === company.id ? last.data : null), pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1, series = bySeries.filter(s => !state.role || (state.role === "manager") === (s.key === "managers"));
  return <section className={css.history} aria-label={"Entradas de " + company.name}>
    <header><CompanyFace name={company.name} size="lg" /><div><h2><a href={"#contas/" + company.id}>{company.name}<ArrowUpRight size={15} aria-hidden="true" /></a></h2><p data-kind={access.kind}><i aria-hidden="true" />{access.kind === "online" ? plural(access.people.length, "pessoa online", "pessoas online") : access.text}{company.activeMembers14d !== null && " · " + company.activeMembers14d + " de " + plural(company.members, "pessoa usou", "pessoas usaram") + " em 14 dias"}</p></div>
      <Segmented label="Papel nos acessos" value={state.role} onChange={value => setState({role:value})} options={roleViews} /></header>
    {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando as entradas…" /> : !data.items.length ? <EmptyState size="compact" icon={SearchX} title="Ninguém entrou neste período" description={data.measuredSince ? undefined : "O uso ainda não começou a ser medido."} /> : <>
      <div className={css.block}><div className={css.title}><h3>Pessoas por dia</h3><Legend series={series} /></div>
        <DayBars items={data.timeline} series={series} bucket="day" name="Pessoas com acesso por dia" height={150} /></div>
      <div className={css.block}><div className={css.title}><h3>Horários</h3><span>{plural(data.total, "entrada", "entradas")}</span></div>
        <Lanes days={lanesOf(data.items)} today={today()} roles={peopleRoles} />
        {pages > 1 && <nav className={css.pager} aria-label="Páginas dos acessos do cliente"><span>Página {data.page} de {pages}</span><span><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setState({page:data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => setState({page:data.page + 1}, {keepPage:true})}>Próxima</Button></span></nav>}</div></>}
  </section>;
}
/**
 * Who is in: the people online now on top; under them every company by how it stands (in now, quiet for days, or lately) and, beside it, when its people came in.
 * The signal is the person's own: what our support did is not counted for anyone.
 */
export function AccessTab({state, setState, companies, presence}) {
  const [cut, setCut] = useState("todas"), [sheet, setSheet] = useState(false), [narrow, setNarrow] = useState(false), live = presence.data, online = live?.online ?? [], since = measuredText(live?.since ?? null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 980px)"), change = () => setNarrow(media.matches);
    change();media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  if (presence.error && !live) return <Failed error={presence.error} retry={presence.retry} />;
  if (!live) return <Loading label="Carregando quem está online…" />;
  const rows = accessRows(companies, live, Date.parse(live.at)), shown = rows.filter(r => inCut(r, cut)), chosen = rows.find(r => r.company.id === state.companyId) ?? shown[0] ?? rows[0] ?? null;
  return <div className={css.page} data-fill="">
    <section className={css.now} aria-label="Online agora" title={since ? "Sinal nos últimos dois minutos, medido desde " + since : "O uso ainda não começou a ser medido"}>
      <p className={css.live} data-on={online.length ? "" : undefined}><i aria-hidden="true" /><strong>{online.length}</strong><span>{online.length === 1 ? "pessoa online" : "pessoas online"}</span></p>
      {online.length ? <ul aria-label="Pessoas online">{online.map(x => <li key={x.id + x.companyId}><a href={"#usuarios/" + x.id}><span className={css.face}><Avatar name={x.name} size="sm" decorative /><i aria-hidden="true" /></span><span><b>{x.name}</b><small>{x.company}</small></span></a></li>)}</ul> : <p className={css.nobody}>Ninguém com a plataforma aberta agora.</p>}
    </section>
    {!rows.length ? <Sheet empty={<EmptyState icon={WifiOff} title="Ainda não há clientes" />} /> : <div className={css.frame} data-panes="">
      <div className={css.column}><div className={css.cuts}><Pills size="sm" label="Quais clientes" value={cut} onChange={setCut} items={accessCuts.map(c => ({...c, count:rows.filter(r => inCut(r, c.value)).length}))} /></div>
        {shown.length ? <ol className={css.list} aria-label="Clientes por acesso">{shown.map(({company, access}) => <li key={company.id}><button type="button" aria-current={!narrow && chosen?.company.id === company.id ? "true" : undefined} onClick={() => {setState({companyId:company.id});if (narrow) setSheet(true);}}>
          <CompanyFace name={company.name} size="md" /><span className={css.words}><b>{company.name}</b><span data-kind={access.kind}><i aria-hidden="true" />{access.text}</span></span>
          {company.activeMembers14d !== null && <span className={css.members} title={company.activeMembers14d + " de " + plural(company.members, "pessoa usou", "pessoas usaram") + " em 14 dias"}><span aria-hidden="true">{Array.from({length:Math.min(6, company.members)}, (_, i) => <i key={i} data-on={i < Math.round(Math.min(6, company.members) * company.activeMembers14d / Math.max(1, company.members)) ? "" : undefined} />)}</span><small>{company.activeMembers14d}/{company.members}</small></span>}</button></li>)}</ol> : <p className={css.none}>{cut === "online" ? "Ninguém online agora." : "Nenhum cliente sem acesso há dois dias ou mais."}</p>}</div>
      {!narrow && chosen && <History key={chosen.company.id} row={chosen} state={state} setState={setState} />}</div>}
    {narrow && sheet && chosen && <ResponsiveDialog open size="md" title={chosen.company.name} onClose={() => setSheet(false)}><History key={chosen.company.id} row={chosen} state={state} setState={setState} /></ResponsiveDialog>}
  </div>;
}
