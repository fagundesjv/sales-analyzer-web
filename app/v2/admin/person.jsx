"use client";
import {useState} from "react";
import {Alert, Avatar, Button, Field, Input, Select, Tabs} from "@content-ventures/design-system/v3";
import {ArrowLeft, ArrowUpRight, LogIn, SearchX} from "lucide-react";
import {CentralPage} from "./central-page";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {actionText, can, peopleRoles, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {personQuery, personTabs, stamp, usersHash, zoeWords} from "../../../lib/users-rules.mjs";
import {mayOpen, onlyMine} from "../../../lib/staff-roles.mjs";
import {Buttons, Failed, Loading, NoPermission, State} from "./parts";
import {useWallet} from "./scope";
import {AccountAccess} from "./account-access";
import {PersonActions} from "./people-actions";
import css from "./users.module.css";

const dayWord = days => days === 1 ? "1 dia" : days + " dias";
export function RenameDialog({person, close, done}) {
  const action = useStaffAction(), [name, setName] = useState(person.name);
  return <ResponsiveDialog open size="sm" title={"Nome de " + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("users/" + person.id, "PATCH", {name:name.trim()}, done);}}>
      <Field id="person-name" label="Nome">{() => <Input id="person-name" value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={120} autoComplete="off" />}</Field>
      <p className={css.fine}>O nome muda em todos os clientes da pessoa e fica na auditoria de cada uma. O e-mail não muda aqui.</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={name.trim().length < 2 || name.trim() === person.name} submit="Salvar o nome" close={close} />
    </form>
  </ResponsiveDialog>;
}

function Summary({file, onTab, canEdit, rename}) {
  const person = file.person, companies = person.companies, last = file.records.slice(0, 5);
  return <div className={css.personColumns} data-grow="">
    <div className={css.personMain}>
      <dl className={css.metrics} aria-label="Uso da pessoa">
        <div><dt>Último uso observado</dt><dd>{person.lastSeenAt ? whenAgo(person.lastSeenAt) : "Sem registro"}</dd><small>{person.lastSeenAt ? stamp(person.lastSeenAt) : "A coleta ainda não recebeu o primeiro sinal"}</small></div>
        <div><dt>Dias com uso na plataforma</dt><dd>{file.activeDays ?? "—"}<span> / {dayWord(file.days)}</span></dd><small>{file.wholePeriodMeasured ? "Período inteiro medido" : file.since ? "Medido desde " + stamp(file.since) : "Ainda sem medição"}</small></div>
        <div><dt>Último login</dt><dd>{person.lastSignInAt ? whenAgo(person.lastSignInAt) : "Nunca entrou"}</dd><small>{person.lastSignInAt ? stamp(person.lastSignInAt) : "Nenhuma entrada registrada"}</small></div>
        <div><dt>Sessões abertas</dt><dd>{person.openSessions}</dd><small>{person.openSessions ? "Aparelhos em que a pessoa está entrada" : "Nenhuma agora"}</small></div>
      </dl>
      <section className={css.panel} aria-label="Atividade recente"><header className={css.panelHead}><div><h3>Atividade recente</h3><p>Períodos de acesso observados nos clientes, de São Paulo.</p></div><button type="button" className={css.link} onClick={() => onTab("acessos")}>Ver todos os acessos</button></header>
        {last.length === 0 ? <p className={css.note}>Sem acesso observado neste período.</p> : <ul className={css.timeline}>{last.map(x => <li key={x.id}><b>{x.company ?? "Plataforma"}</b><small>{x.role ? peopleRoles[x.role] + " · " : ""}{stamp(x.startedAt)}</small></li>)}</ul>}
        <p className={css.fine}>Sinais de uso e login são registros separados.</p></section>
    </div>
    <aside className={css.personSide}>
      <section className={css.panel} aria-label="Perfil"><header className={css.panelHead}><div><h3>Perfil</h3></div>{canEdit && <button type="button" className={css.link} onClick={rename}>Editar nome</button>}</header>
        <dl className={css.facts}><div><dt>Nome</dt><dd>{person.name}</dd></div><div><dt>E-mail</dt><dd>{person.email}</dd></div><div><dt>Cadastro</dt><dd>{person.createdAt ? stamp(person.createdAt) : "sem data de cadastro"}</dd></div></dl></section>
      <section className={css.panel} aria-label="Clientes vinculados"><header className={css.panelHead}><div><h3>Clientes vinculados</h3></div><button type="button" className={css.link} onClick={() => onTab("empresas")}>Gerenciar</button></header>
        {companies.length === 0 ? <p className={css.note}>Esta pessoa não está em nenhum cliente.</p> : <ul className={css.companyList}>{companies.map(c => <li key={c.id}><a href={"#contas/" + c.id}>{c.name}<ArrowUpRight size={12} aria-hidden="true" /></a><small>{peopleRoles[c.role]}</small></li>)}</ul>}
        {person.leftCompanies.length > 0 && <p className={css.fine}>Já saiu de {person.leftCompanies.map(x => x.name).join(", ")}.</p>}</section>
    </aside>
  </div>;
}

function Access({file, options, setOptions}) {
  const person = file.person, pages = Math.max(1, Math.ceil(file.total / file.limit)), scoped = options.scope === "companies";
  return <section className={css.panel} data-fill="" aria-label="Acessos da pessoa">
    <header className={css.panelHead}><div><h3>Acessos</h3><p>{scoped ? "Períodos de acesso observados em cada cliente." : "Primeiro e último sinal de cada dia na plataforma."}</p></div></header>
    <div className={css.tools}>
      <label className={css.narrow}>Período<Select label="Período" value={String(options.days)} options={[7, 14, 30, 90].map(x => ({value:String(x), label:"Últimos " + x + " dias"}))} onChange={value => setOptions({days:Number(value), page:1})} /></label>
      <label className={css.narrow}>Tipo de registro<Select label="Tipo de registro" value={options.scope} options={[{value:"companies", label:"Acessos nos clientes"}, {value:"platform", label:"Uso na plataforma"}]} onChange={value => setOptions({scope:value, page:1, companyId:""})} /></label>
      {scoped && person.companies.length > 1 && <label className={css.narrow}>Cliente do acesso<Select label="Cliente do acesso" value={options.companyId} options={[{value:"", label:"Todos os clientes"}, ...person.companies.map(c => ({value:c.id, label:c.name}))]} onChange={value => setOptions({companyId:value, page:1})} /></label>}
    </div>
    {file.records.length === 0 ? <div data-center=""><EmptyState size="compact" icon={SearchX} title="Nenhum acesso neste período" description={file.since ? "A medição começou em " + stamp(file.since) + "." : "A coleta ainda não recebeu o primeiro sinal."} /></div> :
      <table className={css.table + " " + css.wide}><thead><tr><th scope="col">Começou</th>{scoped && <th scope="col">Cliente</th>}{scoped && <th scope="col">Papel</th>}<th scope="col" data-num="">Último sinal</th></tr></thead>
        <tbody>{file.records.map(x => <tr key={x.id}><th scope="row">{stamp(x.startedAt)}</th>{scoped && <td>{x.company ?? "—"}</td>}{scoped && <td>{x.role ? peopleRoles[x.role] : "—"}</td>}<td data-num="">{stamp(x.lastSeenAt)}</td></tr>)}</tbody></table>}
    <nav className={css.pager} data-foot="" aria-label="Páginas dos acessos"><span>{plural(file.total, "registro", "registros")} · página {file.page} de {pages}</span>
      <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={file.page <= 1} onClick={() => setOptions({page:file.page - 1})}>Anterior</Button><Button variant="secondary" size="sm" disabled={file.page >= pages} onClick={() => setOptions({page:file.page + 1})}>Próxima</Button></span></nav>
  </section>;
}

function Companies({file, role, single, reload}) {
  const zoe = useStaffRead("users?days=30&q=" + encodeURIComponent(file.person.email)), states = new Map((zoe.data?.items.find(x => x.id === file.person.id)?.companies ?? []).map(x => [x.id, x]));
  return <section className={css.panel} data-fill="" aria-label="Clientes e Zoe da pessoa"><header className={css.panelHead}><div><h3>Clientes e Zoe</h3><p>O papel da pessoa em cada cliente, os números que atende e como está a Zoe do cliente.</p></div></header>
    {file.person.companies.length === 0 ? <p className={css.note}>Esta pessoa não está em nenhum cliente.</p> :
      <ul className={css.cardList} aria-label="Clientes da pessoa">{file.person.companies.map(c => {
        const z = states.get(c.id);
        return <li key={c.id}>
          <span className={css.who}><b><a href={"#contas/" + c.id}>{c.name}</a></b>
            <span>{peopleRoles[c.role].toLowerCase()} · {c.lines.length ? "atende " + plural(c.lines.length, "número", "números") + ": " + c.lines.map(x => x.name).join(", ") : "não atende por nenhum número"}</span>
            <small>{z ? "Zoe " + zoeWords[z.zoe].toLowerCase() + (z.review ? " · para revisar" : "") + " · " + (z.connected ? "WhatsApp conectado" : "sem WhatsApp conectado") : "Zoe: lendo…"}</small></span>
          <PersonActions person={single} company={{id:c.id, name:c.name}} memberRole={c.role} role={role} onChanged={reload} scope="membership" /></li>;
      })}</ul>}
    {file.person.leftCompanies.length > 0 && <p className={css.fine}>Já saiu de {file.person.leftCompanies.map(x => x.name).join(", ")}.</p>}</section>;
}

function Security({file, role, single, reload}) {
  const suspended = !!file.person.suspendedAt;
  return <div className={css.personColumns} data-grow="" data-even="">
    <section className={css.panel} aria-label="Segurança da conta"><header className={css.panelHead}><div><h3>Segurança da conta</h3><p>Confira o alcance da ação antes de alterar o acesso.</p></div></header>
      <ul className={css.actionRows}>
        <li><span><b>Acesso por e-mail</b><small>Envia um e-mail para a pessoa escolher outra senha.</small></span></li>
        <li><span><b>Sessões abertas</b><small>{file.person.openSessions ? plural(file.person.openSessions, "aparelho entrado", "aparelhos entrados") + ". Encerrar exige que a pessoa entre de novo." : "Nenhum aparelho entrado agora."}</small></span></li>
        <li><span><b>{suspended ? "Devolver o acesso" : "Suspender o acesso"}</b><small>{suspended ? "A pessoa volta a poder entrar, em todos os clientes." : "Encerra as sessões da pessoa em todos os clientes. A suspensão é reversível e preserva os vínculos e o histórico."}</small></span></li>
        <li><span><b>Desvincular de um cliente</b><small>Em Clientes e Zoe, use Tirar do cliente. O acesso termina só naquele cliente. Os outros vínculos e o histórico permanecem.</small></span></li>
        <li><span><b>Excluir a identidade</b><small>A exclusão elimina o login da pessoa para todos os clientes. A Central não executa essa operação. Suspender ou desvincular mantém a identidade.</small></span></li>
      </ul>
      {can(role, "operate") ? <PersonActions person={single} role={role} onChanged={reload} scope="person" variant="buttons" /> : <p className={css.note}>O seu papel só visualiza.</p>}</section>
    <section className={css.panel} aria-label="Alterações administrativas"><header className={css.panelHead}><div><h3>Alterações administrativas</h3><p>As dez mais recentes nesta pessoa, com responsável e horário.</p></div></header>
      {file.changes.length === 0 ? <p className={css.note}>Nenhuma alteração registrada.</p> : <ul className={css.timeline}>{file.changes.map(x => <li key={x.id}><b>{actionText(x.action, x.route)}</b><small>{x.actor} · {stamp(x.at)}{x.reason ? " · " + x.reason : ""}</small></li>)}</ul>}</section>
  </div>;
}

/** The person of a client, as the V1's file: the summary, the accesses, the companies with the Zoe, and the security with its changes. */
export function Person({id, tab, session, list}) {
  const role = session.staff.role, [options, setOptions_] = useState({days:30, scope:"companies", page:1, companyId:""}), [dialog, setDialog] = useState(false), [entering, setEntering] = useState(false), [note, setNote] = useState(null);
  const setOptions = patch => setOptions_(old => ({...old, ...patch})), read = useStaffRead(personQuery(id, options)), file = read.data, wallet = useWallet();
  const back = !mayOpen(role, "contas/pessoas") ? <a className={css.back} href="#contas"><ArrowLeft size={15} aria-hidden="true" />Clientes</a> : <a className={css.back} href={"#" + usersHash({...list, tab:"lista"})}><ArrowLeft size={15} aria-hidden="true" /> Pessoas</a>;
  // The API answers a seller 404 for who is not in their companies: trying again would not change it.
  const other = <>{back}<CentralPage title="Pessoa"><NoPermission what="Uma pessoa de outra carteira" /></CentralPage></>;
  if (onlyMine(role) && read.error?.status === 404) return other;
  if (read.error && !file) return <>{back}<CentralPage title="Pessoa"><Failed error={read.error} retry={read.retry} /></CentralPage></>;
  if (!file || !wallet.ready) return <>{back}<CentralPage title="Pessoa"><Loading label="Carregando a pessoa…" /></CentralPage></>;
  if (wallet.ids && !file.person.companies.some(c => wallet.ids.has(c.id))) return other;
  const person = file.person, suspended = !!person.suspendedAt, single = {id:person.id, name:person.name, email:person.email, suspended};
  return <>{back}
    <CentralPage leading={<Avatar name={person.name} decorative />} title={person.name} description={<>{person.email}{person.companies.map(c => <span key={c.id}> · <a className={css.link} href={"#contas/" + c.id}>{c.name}</a></span>)}</>} status={suspended ? <State tone="red" word="Suspensa" /> : <State tone="green" word="Ativa" />}
      actions={<>{person.companies[0] && !suspended && <Button size="sm" variant="primary" icon={LogIn} onClick={() => setEntering(true)}>Entrar como {person.name.split(" ")[0]}</Button>}<PersonActions person={single} role={role} onChanged={read.retry} scope="person" /></>}
      tabs={<div className={css.tabs}><Tabs label="Seções da pessoa" size="sm" value={tab} items={personTabs.map(x => ({value:x.id, label:x.label}))} onChange={value => {window.location.hash = usersHash(list, {person:id, personTab:value});}} /></div>}>
      {note && <p className={css.ok} role="status">{note}</p>}
      <div role="tabpanel" data-fill="" aria-label={personTabs.find(x => x.id === tab).label}>
        {tab === "resumo" && <Summary file={file} onTab={value => {window.location.hash = usersHash(list, {person:id, personTab:value});}} canEdit={can(role, "operate")} rename={() => setDialog(true)} />}
        {tab === "acessos" && <Access file={file} options={options} setOptions={setOptions} />}
        {tab === "empresas" && <Companies file={file} role={role} single={single} reload={read.retry} />}
        {tab === "seguranca" && <Security file={file} role={role} single={single} reload={read.retry} />}
      </div>
    </CentralPage>
    {entering && <AccountAccess companyId={person.companies[0].id} role={role} preset={{place:"inicio", personId:person.id}} close={() => setEntering(false)} />}
    {dialog && <RenameDialog person={person} close={() => setDialog(false)} done={() => {setDialog(false);setNote("Nome atualizado.");read.retry();}} />}
  </>;
}
