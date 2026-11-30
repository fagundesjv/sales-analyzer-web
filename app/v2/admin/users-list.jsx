"use client";
import {useState} from "react";
import {Avatar, Button, SearchField, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, SearchX, SlidersHorizontal, Users} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {accountWords, countCuts, filterOptions, hasListCuts, reais, roleCuts, sorts, usersHash} from "../../../lib/users-rules.mjs";
import {peopleRoles, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Failed, Loading, TextAction} from "./parts";
import {WonBars} from "./users-charts";
import css from "./users.module.css";

/** "Ganhos registrados por usuário": what each person confirmed in the period, from the API's own per-person account. */
export function PeopleGains({gains, total}) {
  if (gains.error && !gains.data) return <Failed error={gains.error} retry={gains.retry} />;
  if (!gains.data) return <Loading label="Carregando os ganhos…" />;
  // What these logins registered: the sum of the people the API names. What support confirmed is not here: it is of the company.
  const data = gains.data, sum = data.people.reduce((all, x) => all + Number(x.wonCents), 0), label = data.label;
  return <section className={css.gains} aria-label="Ganhos registrados por usuário">
    <header className={css.sectionHead}><h2>Ganhos registrados por usuário</h2><p>Vendas confirmadas por estes logins; a atribuição usa quem registrou o ganho.</p></header>
    <ul className={css.tiles} data-count="2" aria-label="Ganhos por usuário, em números">
      <li className={css.tile}><span className={css.tileHead}>Registrado por estes usuários</span><strong className={css.tileValue} data-tone="won">{reais(sum)}</strong><span className={css.tileLine}>{label}</span></li>
      <li className={css.tile}><span className={css.tileHead}>Usuários com registro</span><strong className={css.tileValue}>{data.people.length}</strong><span className={css.tileLine}>Entre os {total} usuários dos clientes</span></li>
    </ul>
    <p className={css.fine}>O que o suporte confirmou é da empresa e de ninguém: não entra em nome de pessoa.</p>
    <div className={css.rhythm}>
      <section className={css.panel} aria-label="Ritmo dos ganhos"><header className={css.panelHead}><div><h3>Ritmo dos ganhos</h3><p>Vendas confirmadas por {data.bucket === "month" ? "mês" : "dia"} · valor em R$ mil</p></div></header><WonBars items={data.daily} bucket={data.bucket} /></section>
      <section className={css.highlight} aria-label="Usuários com ganhos"><h3>Usuários com ganhos</h3>
        {data.people.length === 0 ? <p className={css.note}>Ninguém registrou ganho neste período.</p> :
          <table className={css.table}><thead><tr><th scope="col">Usuário</th><th scope="col" data-num="">Vendas registradas · {label.charAt(0).toLowerCase() + label.slice(1)}</th><th scope="col" data-num="">Conversas</th><th scope="col"><span className={css.hidden}>Ação</span></th></tr></thead>
            <tbody>{data.people.map(x => <tr key={x.id}><th scope="row"><b>{x.name}</b></th><td data-num="">{reais(x.wonCents)}</td><td data-num="">{x.sales}</td><td data-end=""><a href={"#usuarios/" + x.id}>Ver usuário</a></td></tr>)}</tbody></table>}
      </section>
    </div>
  </section>;
}

function Filters({state, companies, close, setState}) {
  const options = [{value:"", label:"Todas as empresas"}, ...companies.map(x => ({value:x.id, label:x.name}))];
  const choose = (key, list) => <label key={key}>{list.title}<Select label={list.title} value={state[key]} options={list.options} onChange={value => setState({[key]:value})} /></label>;
  return <ResponsiveDialog open size="sm" title="Filtros" onClose={close}>
    <div className={css.dialog}>
      {choose("account", {title:"Situação do acesso", options:filterOptions.account})}{choose("activity", {title:"Uso no período", options:filterOptions.activity})}{choose("signup", {title:"Cadastro", options:filterOptions.signup})}
      {choose("connection", {title:"WhatsApp da empresa", options:filterOptions.connection})}{choose("zoe", {title:"Zoe da empresa", options:filterOptions.zoe})}{choose("focus", {title:"Atenção da Zoe", options:filterOptions.focus})}
      <label>Empresa<Select label="Empresa" value={state.companyId} options={options} searchable onChange={value => setState({companyId:value})} /></label>
      <div className={css.dialogEnd}><Button variant="primary" onClick={close}>Ver resultados</Button><TextAction onClick={() => setState({account:"", activity:"", signup:"", connection:"", zoe:"", focus:"", companyId:""})}>Limpar filtros</TextAction></div>
    </div>
  </ResponsiveDialog>;
}

function Status({person}) {
  return <span className={css.status} data-account={person.account}><i aria-hidden="true" />{accountWords[person.account]}</span>;
}
/** The users of the clients: search, role, order and the other cuts; one line per person, ten to a page. */
export function UserList({data, state, setState, reading}) {
  const [filters, setFilters] = useState(false), pages = Math.max(1, Math.ceil(data.total / data.limit)), cuts = countCuts(state), active = hasListCuts(state);
  const clear = () => setState({q:"", role:"", account:"", activity:"", signup:"", connection:"", zoe:"", focus:"", companyId:""});
  return <section className={css.directory} aria-label="Usuários dos clientes">
    <header className={css.sectionHead}><h2>Usuários dos clientes</h2><p>Cada pessoa tem acesso próprio. Zoe e relatórios são configurados por empresa.</p></header>
    <div className={css.box}>
      <div className={css.tools}>
        <label className={css.grow}>Buscar clientes<SearchField label="Buscar clientes" placeholder="Nome, e-mail ou empresa" value={state.q} onValueChange={value => setState({q:value})} maxLength={80} /></label>
        <label className={css.narrow}>Papel na empresa<Select label="Papel na empresa" value={state.role} options={roleCuts} onChange={value => setState({role:value})} /></label>
        <label className={css.narrow}>Ordenar por<Select label="Ordenar por" value={state.sort} options={sorts} onChange={value => setState({sort:value})} /></label>
        <Button variant="secondary" size="sm" className={css.filterButton} onClick={() => setFilters(true)}><SlidersHorizontal size={14} aria-hidden="true" />Filtros{cuts ? " · " + cuts : ""}</Button>
      </div>
      {data.items.length === 0 ? <EmptyState size="compact" icon={active ? SearchX : Users} title="Nenhuma pessoa encontrada" description={active ? "Tente outro nome, outra empresa ou tire os filtros." : "Quando houver pessoas nas empresas, elas aparecem aqui."} action={active ? <TextAction onClick={clear}>Limpar filtros</TextAction> : undefined} /> :
        <table className={css.table + " " + css.wide} aria-busy={reading ? "true" : undefined}><thead><tr><th scope="col">Usuário</th><th scope="col">Empresa e papel</th><th scope="col">Situação</th><th scope="col" data-num="">Último acesso</th><th scope="col"><span className={css.hidden}>Abrir</span></th></tr></thead>
          <tbody>{data.items.map(person => <tr key={person.id}>
            <th scope="row"><a className={css.person} href={"#usuarios/" + person.id}><Avatar name={person.name} decorative /><span><b>{person.name}</b><small>{person.email}</small></span></a></th>
            <td>{person.companies.length === 0 ? <small>sem empresa</small> : person.companies.slice(0, 2).map(c => <span key={c.id} className={css.place}><a href={"#contas/" + c.id}>{c.name}</a><small>{peopleRoles[c.role]} · {c.review ? "Zoe para revisar" : c.zoe === "ligado" ? "Zoe ligada" : c.zoe === "pausado" ? "Zoe pausada" : "sem Zoe"}</small></span>)}{person.companies.length > 2 && <small>+ {plural(person.companies.length - 2, "empresa", "empresas")}</small>}</td>
            <td><Status person={person} />{person.inactive14d && <small>Parado há 14 dias</small>}</td>
            <td data-num="">{person.lastSeenAt ? whenAgo(person.lastSeenAt) : "sem registro"}<small>{person.lastSignInAt ? "login " + whenAgo(person.lastSignInAt) : "nunca entrou"}</small></td>
            <td data-end=""><a href={"#usuarios/" + person.id} aria-label={"Abrir " + person.name}><ArrowUpRight size={14} aria-hidden="true" /></a></td></tr>)}</tbody></table>}
      <nav className={css.pager} aria-label="Páginas da lista">
        <span>{plural(data.total, "pessoa", "pessoas")} · página {data.page} de {pages}</span>
        <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setState({page:data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => setState({page:data.page + 1}, {keepPage:true})}>Próxima</Button></span>
      </nav>
    </div>
    {filters && <Filters state={state} companies={data.companies} close={() => setFilters(false)} setState={setState} />}
  </section>;
}
