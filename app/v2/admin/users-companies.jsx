"use client";
import {Avatar, SearchField, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, Building2, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {cutCompanies, loginsText, peopleText, reais, usersHash, zoeCuts, zoeWords} from "../../../lib/users-rules.mjs";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Failed, Loading, TextAction} from "./parts";
import {WonBars} from "./users-charts";
import css from "./users.module.css";

const lowered = label => label.charAt(0).toLowerCase() + label.slice(1);
/** "Do risco ao ganho": what is at risk now and what was won in the period, company by company. The figures are the API's, never sums of the page. */
export function RiskToGain({gains, state}) {
  if (gains.error && !gains.data) return <Failed error={gains.error} retry={gains.retry} />;
  if (!gains.data) return <Loading label="Carregando os ganhos…" />;
  const data = gains.data, label = data.label, ranked = [...data.companies].sort((a, b) => Number(b.wonCents) - Number(a.wonCents) || (b.riskCents ?? 0) - (a.riskCents ?? 0)).slice(0, 3), reading = data.companies.filter(x => x.readingAt).length;
  return <section className={css.gains} aria-label="Do risco ao ganho">
    <header className={css.sectionHead}><h2>Do risco ao ganho</h2><p>Valores atuais da Zoe e vendas confirmadas das empresas desta lista.</p></header>
    <ul className={css.tiles} data-count="3" aria-label="Do risco ao ganho, em números">
      <li className={css.tile}><span className={css.tileHead}>Em risco agora</span><strong className={css.tileValue} data-tone="risk">{reais(data.riskCents)}</strong><span className={css.tileLine}>{reading ? "Última leitura de cada empresa" : "Nenhuma empresa tem leitura"}</span></li>
      <li className={css.tile}><span className={css.tileHead}>Vendas confirmadas</span><strong className={css.tileValue} data-tone="won">{reais(data.wonCents)}</strong><span className={css.tileLine}>{label}</span></li>
      <li className={css.tile}><span className={css.tileHead}>Conversas ganhas</span><strong className={css.tileValue}>{data.sales.toLocaleString("pt-BR")}</strong><span className={css.tileLine}>Cada conversa contada uma vez</span></li>
    </ul>
    <p className={css.fine}>O risco é o de agora: a V2 não guarda o de antes. O ganho tem período próprio e não é conversão direta do risco atual. O que o suporte confirmou é da empresa e de ninguém.</p>
    <div className={css.rhythm}>
      <section className={css.panel} aria-label="Ritmo dos ganhos"><header className={css.panelHead}><div><h3>Ritmo dos ganhos</h3><p>Vendas confirmadas por {data.bucket === "month" ? "mês" : "dia"} · valor em R$ mil</p></div></header><WonBars items={data.daily} bucket={data.bucket} /></section>
      <section className={css.highlight} aria-label="Empresas em destaque"><h3>Empresas em destaque</h3>
        <table className={css.table}><thead><tr><th scope="col">Empresa</th><th scope="col" data-num="">Em risco</th><th scope="col" data-num="">Ganho · {lowered(label)}</th><th scope="col"><span className={css.hidden}>Ação</span></th></tr></thead>
          <tbody>{ranked.map(x => <tr key={x.id}><th scope="row"><a href={"#contas/" + x.id}>{x.name}</a></th><td data-num="" data-tone={x.riskCents ? "risk" : undefined}>{reais(x.riskCents)}</td><td data-num="">{reais(x.wonCents)}</td><td data-end=""><a href={"#" + usersHash({...state, tab:"lista", companyId:x.id, page:1})}>Ver usuários</a></td></tr>)}</tbody></table></section>
    </div>
  </section>;
}

function ZoeCell({company}) {
  return <span className={css.zoeCell}><span><i className={css.dot} data-tone={company.zoe === "ligado" ? "green" : company.zoe === "pausado" ? "amber" : "grey"} aria-hidden="true" />Zoe {zoeWords[company.zoe].toLowerCase()}</span>
    {company.review && <small data-tone="amber">Para revisar</small>}<small>{company.connected ? "WhatsApp conectado" : "Sem WhatsApp conectado"}</small></span>;
}
/** The companies of the clients: who the contact is, how many logins, how many of them came in the last 14 days, and how the Zoe stands. */
export function Companies({data, state, setState}) {
  const all = data.companies, shown = cutCompanies(all, state.zoeCut), counts = Object.fromEntries(zoeCuts.map(x => [x.value, cutCompanies(all, x.value).length]));
  const options = zoeCuts.map(x => ({value:x.value, label:x.label + " · " + counts[x.value]}));
  return <section className={css.directory} aria-label="Empresas">
    <header className={css.sectionHead}><h2>Empresas</h2><p>Cada empresa reúne seus logins e a Zoe.</p></header>
    <div className={css.box}>
      <div className={css.tools}>
        <label className={css.grow}>Buscar empresa ou responsável<SearchField label="Buscar empresa ou responsável" placeholder="Nome ou e-mail" value={state.q} onValueChange={value => setState({q:value})} maxLength={80} /></label>
        <label className={css.narrow}>Situação da Zoe<Select label="Situação da Zoe" value={state.zoeCut} options={options} onChange={value => setState({zoeCut:value})} /></label>
      </div>
      {shown.length === 0 ? <EmptyState size="compact" icon={state.q || state.zoeCut ? SearchX : Building2} title="Nenhuma empresa encontrada" description={state.q || state.zoeCut ? "Tente outro nome ou mostre todas as empresas." : "Quando houver empresas, elas aparecem aqui."} action={state.q || state.zoeCut ? <TextAction onClick={() => setState({q:"", zoeCut:""})}>Limpar filtros</TextAction> : undefined} /> :
        <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Empresa e responsável</th><th scope="col">Logins</th><th scope="col">Zoe</th><th scope="col">Último acesso</th><th scope="col"><span className={css.hidden}>Abrir</span></th></tr></thead>
          <tbody>{shown.map(x => <tr key={x.id}>
            <th scope="row"><span className={css.company}><Avatar name={x.name} decorative /><span><b>{x.name}</b><small>{x.contact ? x.contact.name + " · " + x.contact.email : "Sem gestor"}</small></span></span></th>
            <td><a className={css.logins} href={"#" + usersHash({...state, tab:"lista", companyId:x.id, page:1})}>{loginsText(x)}<ArrowUpRight size={12} aria-hidden="true" /></a><small>{peopleText(x)}</small><small>{x.activeMembers14d === null ? "Sem medição" : x.activeMembers14d + "/" + x.members + " usaram · 14 dias"}</small></td>
            <td><ZoeCell company={x} /></td>
            <td>{x.lastSeenAt ? whenAgo(x.lastSeenAt) : "sem registro"}<small>{x.lastSignInAt ? "login " + whenAgo(x.lastSignInAt) : "nunca entrou"}</small></td>
            <td data-end=""><a href={"#contas/" + x.id} aria-label={"Abrir " + x.name}><ArrowUpRight size={14} aria-hidden="true" /></a></td></tr>)}</tbody></table>}
      <p className={css.fine}>{plural(shown.length, "empresa", "empresas")}{shown.length !== all.length ? " de " + all.length : ""}.</p>
    </div>
  </section>;
}
