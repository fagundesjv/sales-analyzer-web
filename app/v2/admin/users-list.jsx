"use client";
import {useState} from "react";
import {Avatar, Badge, Button, SearchField, Select} from "@content-ventures/design-system/v3";
import {SearchX, SlidersHorizontal, Users} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {accountWords, countCuts, filterOptions, hasListCuts, periods, roleCuts, sorts} from "../../../lib/users-rules.mjs";
import {peopleRoles, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {TextAction} from "./parts";
import css from "./users.module.css";

function Filters({state, companies, close, setState}) {
  const options = [{value:"", label:"Todos os clientes"}, ...companies.map(x => ({value:x.id, label:x.name}))];
  const choose = (key, list) => <label key={key}>{list.title}<Select label={list.title} value={state[key]} options={list.options} onChange={value => setState({[key]:value})} /></label>;
  return <ResponsiveDialog open size="sm" title="Filtros" onClose={close}>
    <div className={css.dialog}>
      {choose("period", {title:"Período", options:periods.filter(x => x.value !== "custom")})}
      {choose("account", {title:"Situação do acesso", options:filterOptions.account})}{choose("activity", {title:"Uso no período", options:filterOptions.activity})}{choose("signup", {title:"Cadastro", options:filterOptions.signup})}
      {choose("connection", {title:"WhatsApp do cliente", options:filterOptions.connection})}{choose("zoe", {title:"Zoe do cliente", options:filterOptions.zoe})}{choose("focus", {title:"Atenção da Zoe", options:filterOptions.focus})}
      <label>Cliente<Select label="Cliente" value={state.companyId} options={options} searchable onChange={value => setState({companyId:value})} /></label>
      <div className={css.dialogEnd}><Button variant="primary" onClick={close}>Ver resultados</Button><TextAction onClick={() => setState({account:"", activity:"", signup:"", connection:"", zoe:"", focus:"", companyId:""})}>Limpar filtros</TextAction></div>
    </div>
  </ResponsiveDialog>;
}

function Status({person}) {
  return <span className={css.status} data-account={person.account}><i aria-hidden="true" />{accountWords[person.account]}</span>;
}
/** The users of the clients: search, role, order and the other cuts; one line per person, ten to a page. */
export function UserList({data, state, setState, reading, onEnter}) {
  const [filters, setFilters] = useState(false), pages = Math.max(1, Math.ceil(data.total / data.limit)), cuts = countCuts(state), active = hasListCuts(state);
  const clear = () => setState({q:"", role:"", account:"", activity:"", signup:"", connection:"", zoe:"", focus:"", companyId:""});
  return <section className={css.directory} data-fill="" aria-label="Pessoas dos clientes">
    <div className={css.box} data-fill="">
      <div className={css.tools}>
        <div className={css.grow}><SearchField label="Buscar pessoa" placeholder="Nome, e-mail ou cliente" value={state.q} onValueChange={value => setState({q:value})} maxLength={80} /></div>
        <div className={css.narrow}><Select label="Papel no cliente" value={state.role} options={roleCuts} onChange={value => setState({role:value})} /></div>
        <div className={css.narrow}><Select label="Ordenar por" value={state.sort} options={sorts} onChange={value => setState({sort:value})} /></div>
        <Button variant="secondary" size="sm" className={css.filterButton} onClick={() => setFilters(true)}><SlidersHorizontal size={14} aria-hidden="true" />Filtros{cuts ? " · " + cuts : ""}</Button>
      </div>
      {data.items.length === 0 ? <EmptyState size="compact" icon={active ? SearchX : Users} title="Nenhuma pessoa encontrada" description={active ? "Tente outro nome, outro cliente ou tire os filtros." : "Quando houver pessoas nos clientes, elas aparecem aqui."} action={active ? <TextAction onClick={clear}>Limpar filtros</TextAction> : undefined} /> :
        <table className={css.table + " " + css.wide + " " + css.stacked} aria-busy={reading ? "true" : undefined}><thead><tr><th scope="col">Pessoa</th><th scope="col">Cliente e papel</th><th scope="col">Situação</th><th scope="col" data-num="">Último acesso</th><th scope="col"><span className={css.hidden}>Entrar</span></th></tr></thead>
          <tbody>{data.items.map(person => <tr key={person.id}>
            <th scope="row"><a className={css.person} href={"#usuarios/" + person.id}><Avatar name={person.name} decorative /><span><b>{person.name}</b><small>{person.email}</small></span></a></th>
            <td>{person.companies.length === 0 ? <small>sem cliente</small> : person.companies.slice(0, 2).map(c => <span key={c.id} className={css.place}><a href={"#contas/" + c.id}>{c.name}</a> <Badge size="sm" tone={c.role === "manager" ? "blue" : "gray"}>{peopleRoles[c.role]}</Badge></span>)}{person.companies.length > 2 && <small>+ {plural(person.companies.length - 2, "cliente", "clientes")}</small>}</td>
            <td><Status person={person} />{person.inactive14d && <small>Parado há 14 dias</small>}</td>
            <td data-num="">{person.lastSeenAt ? whenAgo(person.lastSeenAt) : "sem registro"}<small>{person.lastSignInAt ? "login " + whenAgo(person.lastSignInAt) : "nunca entrou"}</small></td>
            <td data-end="">{person.companies[0] && person.account !== "blocked" && <Button size="sm" variant="secondary" aria-label={"Entrar como " + person.name} onClick={() => onEnter({companyId:person.companies[0].id, preset:{place:"inicio", personId:person.id}})}>Entrar</Button>}</td></tr>)}</tbody></table>}
      <nav className={css.pager} data-foot="" aria-label="Páginas da lista">
        <span>{plural(data.total, "pessoa", "pessoas")} · página {data.page} de {pages}</span>
        <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setState({page:data.page - 1}, {keepPage:true})}>Anterior</Button><Button variant="secondary" size="sm" disabled={data.page >= pages} onClick={() => setState({page:data.page + 1}, {keepPage:true})}>Próxima</Button></span>
      </nav>
    </div>
    {filters && <Filters state={state} companies={data.companies} close={() => setFilters(false)} setState={setState} />}
  </section>;
}
