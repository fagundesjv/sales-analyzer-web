"use client";
import {useEffect, useState} from "react";
import {Button, Select} from "@content-ventures/design-system/v3";
import {SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useStaffRead} from "../../../lib/staff-client";
import {accessQuery, measuredText, roleCuts, stamp} from "../../../lib/users-rules.mjs";
import {peopleRoles, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Failed, Loading} from "./parts";
import {GrowthChart} from "./users-charts";
import css from "./users.module.css";

/**
 * "Acessos", the V1's: who is in the platform right now (a signal in the last two minutes), and, company by company, who came in and when. The signal is the person's own: what the support did is not counted for anyone.
 * Before the first signal there is nothing to show, and the page says so instead of counting zero.
 */
export function AccessTab({state, setState, companies, presence}) {
  const online = presence.data?.online ?? [], onlineBy = new Map((presence.data?.companies ?? []).map(x => [x.id, x.online]));
  const choice = state.companyId || presence.data?.companies[0]?.id || companies[0]?.id || "", query = accessQuery(state, choice), read = useStaffRead(query), [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  const data = read.data ?? last, since = measuredText(presence.data?.since ?? data?.measuredSince ?? null), pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const options = companies.map(x => ({value:x.id, label:x.name + (onlineBy.get(x.id) ? " · " + onlineBy.get(x.id) + " online" : "")}));
  return <div className={css.gains}>
    <header className={css.sectionHead}><h2>Acessos</h2><p>Quem está na plataforma agora e quem entrou em cada empresa. O que o suporte fez não conta para a pessoa.</p></header>
    <section className={css.panel} aria-label="Online agora"><header className={css.panelHead}><div><h3>Online agora</h3><p>{since ? "Sinal nos últimos dois minutos · medido desde " + since + "." : "Nenhum sinal chegou ainda: o uso não começou a ser medido."}</p></div><b className={css.count}>{online.length}</b></header>
      {presence.error && !presence.data ? <Failed error={presence.error} retry={presence.retry} /> : !presence.data ? <Loading label="Carregando quem está online…" /> : online.length === 0 ? <p className={css.note}>Ninguém online agora.</p> :
        <ul className={css.onlineList} aria-label="Pessoas online">{online.map(x => <li key={x.id}><span className={css.dot} data-tone="green" aria-hidden="true" /><span><a href={"#usuarios/" + x.id}>{x.name}</a><small>{x.company}</small></span><small>{whenAgo(x.lastSeenAt)}</small></li>)}</ul>}</section>
    <section className={css.directory} aria-label="Acessos por empresa">
      <header className={css.sectionHead}><h2>Acessos por empresa</h2><p>Gestores e vendedores que entraram, por dia.</p></header>
      <div className={css.box}>
        <div className={css.tools}>
          <label className={css.grow}>Empresa<Select label="Empresa dos acessos" value={choice} options={options} searchable onChange={value => setState({companyId:value})} /></label>
          <label className={css.narrow}>Papel<Select label="Papel nos acessos" value={state.role} options={roleCuts} onChange={value => setState({role:value})} /></label>
        </div>
        {!choice ? <p className={css.note}>Ainda não há empresas.</p> : read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando os acessos…" /> : <>
          <section className={css.panel} aria-label="Pessoas por dia"><header className={css.panelHead}><div><h3>Pessoas por dia</h3><p>Gestores e vendedores com acesso · {data.label}</p></div></header>
            {data.timeline.every(x => x.managers + x.sellers === 0) ? <p className={css.note}>Ninguém entrou neste período.</p> : <GrowthChart points={data.timeline.map(x => ({day:x.day, value:x.managers + x.sellers, before:null}))} bucket={state.period === "all" ? "day" : "day"} name="Pessoas com acesso" />}</section>
          {data.items.length === 0 ? <EmptyState size="compact" icon={SearchX} title="Nenhum acesso neste período" description={since ? "A medição começou em " + since + "." : "O uso ainda não começou a ser medido."} /> :
            <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Pessoa</th><th scope="col">Papel</th><th scope="col">Começou</th><th scope="col" data-num="">Último sinal</th></tr></thead>
              <tbody>{data.items.map(x => <tr key={x.id}><th scope="row"><a href={"#usuarios/" + x.personId}>{x.name}</a><small>{x.email}</small></th><td>{peopleRoles[x.role]}</td><td>{stamp(x.startedAt)}</td><td data-num="">{stamp(x.lastSeenAt)}</td></tr>)}</tbody></table>}
          <nav className={css.pager} aria-label="Páginas dos acessos da empresa"><span>{plural(data.total, "acesso", "acessos")} · página {data.page} de {pages}</span>
            <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setState({page:data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => setState({page:data.page + 1}, {keepPage:true})}>Próxima</Button></span></nav></>}
      </div>
    </section>
  </div>;
}
