"use client";
import {useEffect, useState} from "react";
import {Button, SearchField, Select} from "@content-ventures/design-system/v3";
import {SearchX, Users} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useStaffRead} from "../../../lib/staff-client";
import {reais, measuredText, minutesAxis, usageCompaniesQuery, usageQuery, usageSorts, usageText} from "../../../lib/users-rules.mjs";
import {count} from "../../../lib/panels-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {Failed, Loading, TextAction} from "./parts";
import {VolumeBars} from "./users-charts";
import css from "./users.module.css";

/** A read that keeps the last answer on the screen while the next one comes, so the search keeps its focus. */
function useKept(read) {
  const [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  return {...read, data:read.data ?? last};
}

/**
 * "Uso e foco", the V1's: what the people of the clients did in the platform in the period: time of use and of focus, focus rounds, conversations opened, sent and concluded, what they won.
 * Nothing is measured before the first signal: those figures are a dash, never a zero, and the page says since when it measures. It is not a measure of anyone's productivity, and says so.
 */
export function UsageTab({state, setState}) {
  const people = useKept(useStaffRead(usageQuery(state))), companies = useKept(useStaffRead(usageCompaniesQuery(state)));
  if (usageQuery(state) === null) return <p className={css.note}>Escolha o primeiro e o último dia do período.</p>;
  if (people.error && !people.data) return <Failed error={people.error} retry={people.retry} />;
  if (!people.data) return <Loading label="Carregando o uso…" />;
  const data = people.data, s = data.summary, since = measuredText(data.measuredSince), monthly = data.bucket === "month", pages = Math.max(1, Math.ceil(data.total / data.limit)), chosen = state.who ? data.items.find(x => x.id === state.who) : null;
  const tiles = [["Tempo de uso", usageText(s.usageMs), s.activeUsers === null ? "Ainda sem medição" : s.activeUsers + " de " + plural(s.users, "pessoa", "pessoas") + " com uso"], ["Tempo em foco", usageText(s.focusMs), s.rounds + " " + (s.rounds === 1 ? "rodada" : "rodadas") + ", " + s.completed + " concluídas"],
    ["Conversas abertas", count(s.opened), count(s.sent) + " respostas enviadas"], ["Conversas concluídas", count(s.concluded), "Ganhos " + reais(s.wonCents)]];
  return <div className={css.gains}>
    <header className={css.sectionHead}><h2>Uso e foco</h2><p>O que as pessoas dos clientes fizeram na plataforma no período. Não é medida de produtividade.</p></header>
    <ul className={css.tiles} aria-label="Uso e foco em números">{tiles.map(([label, value, line]) => <li key={label} className={css.tile}><span className={css.tileHead}>{label}</span><strong className={css.tileValue}>{value}</strong><span className={css.tileLine}>{line}</span></li>)}</ul>
    <p className={css.fine}>{since ? "Medido desde " + since + ". Antes disso não há medição: o tempo vem como traço, nunca como zero." : "O uso ainda não começou a ser medido: nenhum sinal chegou."}</p>
    <section className={css.panel} aria-label="Tempo de uso por dia"><header className={css.panelHead}><div><h3>Tempo de uso por {monthly ? "mês" : "dia"}</h3><p>Soma de todas as pessoas · {data.label}</p></div></header>
      {data.daily.every(x => !x.usageMs) ? <p className={css.note}>Nenhum uso medido neste período.</p> : <VolumeBars items={data.daily.map(x => ({day:x.day, value:Math.round((x.usageMs ?? 0) / 60000)}))} bucket={data.bucket} name="Tempo de uso, em minutos" format={minutesAxis} />}</section>

    <section className={css.directory} aria-label="Uso por pessoa">
      <header className={css.sectionHead}><h2>Pessoas</h2><p>Quem usou, por quanto tempo, e o que fez.</p></header>
      <div className={css.box}>
        <div className={css.tools}>
          <label className={css.grow}>Buscar pessoa<SearchField label="Buscar pessoa" placeholder="Nome ou e-mail" value={state.q} onValueChange={value => setState({q:value, cpage:1})} maxLength={80} /></label>
          <label className={css.narrow}>Ordenar por<Select label="Ordenar o uso por" value={state.usort} options={usageSorts} onChange={value => setState({usort:value})} /></label>
        </div>
        {data.items.length === 0 ? <EmptyState size="compact" icon={state.q ? SearchX : Users} title="Nenhuma pessoa encontrada" description="Tente outro nome ou e-mail." action={state.q ? <TextAction onClick={() => setState({q:""})}>Limpar a busca</TextAction> : undefined} /> :
          <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Pessoa</th><th scope="col" data-num="">Uso</th><th scope="col" data-num="">Foco</th><th scope="col" data-num="">Rodadas</th><th scope="col" data-num="">Abertas</th><th scope="col" data-num="">Enviadas</th><th scope="col" data-num="">Concluídas</th><th scope="col" data-num="">Ganhos</th><th scope="col"><span className={css.hidden}>Rodadas</span></th></tr></thead>
            <tbody>{data.items.map(x => <tr key={x.id} data-open={state.who === x.id ? "" : undefined}>
              <th scope="row"><a href={"#usuarios/" + x.id}>{x.name}</a><small>{x.email}</small></th>
              <td data-num="">{usageText(x.usageMs)}</td><td data-num="">{usageText(x.focusMs)}</td><td data-num="">{x.completed}/{x.rounds}</td><td data-num="">{x.opened}</td><td data-num="">{x.sent}</td><td data-num="">{x.concluded}</td><td data-num="">{reais(x.wonCents)}</td>
              <td data-end=""><Button size="sm" variant="secondary" aria-label={"Ver as rodadas de " + x.name} aria-pressed={state.who === x.id} onClick={() => setState({who:state.who === x.id ? "" : x.id}, {keepPage:true})}>Rodadas</Button></td></tr>)}</tbody></table>}
        <nav className={css.pager} aria-label="Páginas do uso"><span>{plural(data.total, "pessoa", "pessoas")} · página {data.page} de {pages}</span>
          <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setState({page:data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => setState({page:data.page + 1}, {keepPage:true})}>Próxima</Button></span></nav>
        {chosen && <section className={css.panel} aria-label={"Rodadas de " + chosen.name}><header className={css.panelHead}><div><h3>Rodadas de foco de {chosen.name}</h3><p>As últimas, com a empresa e o tempo ativo.</p></div><TextAction onClick={() => setState({who:""}, {keepPage:true})}>Fechar</TextAction></header>
          {data.rounds.length === 0 ? <p className={css.note}>Nenhuma rodada de foco neste período.</p> : <table className={css.table}><thead><tr><th scope="col">Empresa</th><th scope="col">Começou</th><th scope="col" data-num="">Tempo ativo</th><th scope="col" data-num="">Abertas</th></tr></thead>
            <tbody>{data.rounds.map(round => <tr key={round.id}><th scope="row">{round.company}</th><td>{new Date(round.startedAt).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"})}</td><td data-num="">{usageText(round.activeMs)}</td><td data-num="">{round.opened}</td></tr>)}</tbody></table>}</section>}
      </div>
    </section>

    {companies.data && <section className={css.directory} aria-label="Uso por empresa">
      <header className={css.sectionHead}><h2>Empresas</h2><p>O tempo de uma pessoa é o de tudo; o de uma empresa é só o dela. Os dois não se somam.</p></header>
      <div className={css.box}>
        <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Empresa</th><th scope="col" data-num="">Pessoas com uso</th><th scope="col" data-num="">Uso</th><th scope="col" data-num="">Foco</th><th scope="col" data-num="">Abertas</th><th scope="col" data-num="">Concluídas</th><th scope="col" data-num="">Ganhos</th></tr></thead>
          <tbody>{companies.data.items.map(c => <tr key={c.id}><th scope="row"><a href={"#contas/" + c.id}>{c.name}</a><small>{plural(c.memberCount, "pessoa", "pessoas")}</small></th>
            <td data-num="">{c.activeUsers === null ? "—" : c.activeUsers + " de " + c.memberCount}</td><td data-num="">{usageText(c.usageMs)}</td><td data-num="">{usageText(c.focusMs)}</td><td data-num="">{c.opened}</td><td data-num="">{c.concluded}</td><td data-num="">{reais(c.wonCents)}</td></tr>)}</tbody></table>
        <nav className={css.pager} aria-label="Páginas do uso por empresa"><span>{plural(companies.data.total, "empresa", "empresas")} · página {companies.data.page} de {Math.max(1, Math.ceil(companies.data.total / companies.data.limit))}</span>
          <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={companies.data.page <= 1} onClick={() => setState({cpage:companies.data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={companies.data.page >= Math.ceil(companies.data.total / companies.data.limit)} onClick={() => setState({cpage:companies.data.page + 1}, {keepPage:true})}>Próxima</Button></span></nav>
      </div>
    </section>}
  </div>;
}
