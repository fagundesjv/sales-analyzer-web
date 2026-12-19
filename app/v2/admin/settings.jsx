"use client";
import {useEffect, useState} from "react";
import {Alert, Avatar, Button, Field, Input, Select, SearchField} from "@content-ventures/design-system/v3";
import {Check, FlaskConical, ScrollText, ShieldCheck, UserCog, Users} from "lucide-react";
import {BarTitle} from "../../../src/ui/os/shell/os-shell";
import {CentralPage} from "./central-page";
import {Pills} from "../../../src/ui/os/pills";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {staffRequest, useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {actionText, can, factorWords, roles, stamp, viewedText} from "../../../lib/staff-rules.mjs";
import {managesPerson, rolesToGive} from "../../../lib/staff-roles.mjs";
import s from "../../settings.module.css";
import css from "./staff.module.css";
import {Block, Buttons, Failed, MoreMenu, NoPermission, Reading, State, TextAction, Why} from "./parts";

const readWays = {conversa:"abriu a conversa", mensagens:"leu as mensagens"};
/** The audit: who, when, which company, as whom and what changed. Never the content of a conversation. */
export function Audit({companyId, revision = 0}) {
  // Of a company, the audit has two readings: what was changed, and who saw a conversation of the desk (never what it said).
  const [view, setView] = useState("changes"), reads = Boolean(companyId) && view === "reads", base = "audit" + (companyId ? "?companyId=" + companyId + (reads ? "&reads=true" : "") : "");
  const read = useStaffRead(base, revision);
  const names = useStaffRead(companyId ? null : "companies");
  const [more, setMore] = useState({cursor:null, items:[], loading:false, error:null});
  useEffect(() => setMore({cursor:null, items:[], loading:false, error:null}), [base, revision]);
  const cursor = more.cursor === null ? read.data?.nextCursor : more.cursor;
  const nameOf = id => id ? names.data?.items.find(x => x.id === id)?.name ?? "—" : "—";
  async function next() {
    setMore(old => ({...old, loading:true, error:null}));
    try {
      const page = await staffRequest(base + (companyId ? "&" : "?") + "cursor=" + encodeURIComponent(cursor));
      setMore(old => ({cursor:page.nextCursor, items:[...old.items, ...page.items], loading:false, error:null}));
    } catch (error) {setMore(old => ({...old, loading:false, error}));}
  }
  const body = <Reading read={read} label="Carregando a auditoria…">{data => {
    const items = [...data.items, ...more.items];
    if (!items.length) return <p className={css.muted}>{reads ? "Ninguém viu conversas deste cliente na mesa." : "Nada registrado ainda."}</p>;
    return <><ul className={css.rows} aria-label="Auditoria">{items.map(item => <li key={item.id}>
      <span className={css.muted}>{stamp(item.at)}</span>
      <span className={css.grow}><b>{item.staff.name}</b> {reads ? "viu uma conversa na mesa · " + (readWays[item.route ?? ""] ?? "a última fala") : actionText(item.action, item.route).toLowerCase()}{!companyId && item.workspaceId ? " · " + nameOf(item.workspaceId) : ""}
        {item.viewed ? <span className={css.muted}> · como {viewedText(item.viewed)}</span> : null}{item.reason ? <span className={css.muted}> — {item.reason}</span> : null}</span></li>)}</ul>
      {cursor && <div className={css.more}><TextAction disabled={more.loading} onClick={next}>{more.loading ? "Carregando…" : "Ver mais"}</TextAction></div>}
      {more.error && <Failed error={more.error} />}</>;
  }}</Reading>;
  const switcher = companyId && <Pills size="sm" label="O que a auditoria mostra" value={view} onChange={setView} items={[{value:"changes", label:"Mudanças"}, {value:"reads", label:"Quem viu conversas"}]} />;
  return companyId ? <>{switcher}{body}</> : <CentralPage title="Auditoria"><div className={css.page}><div className={css.card}>{body}</div></div></CentralPage>;
}

const personState = person => !person.active ? {tone:"gray", word:"Sem acesso"} : !person.activated ? {tone:"amber", word:"Aguardando o código"} : {tone:"green", word:"Ativa"};

/** The code of a person appears once, here, and is not kept anywhere else. */
function CodeDialog({result, close}) {
  const [copied, setCopied] = useState(false);
  return <ResponsiveDialog open size="sm" title={"Código de " + result.person.name} onClose={close}>
    <div className={css.dialog}>
      <p><b>Copie agora.</b> Ele vale 24 horas e não aparece de novo.</p>
      <code className={css.code} aria-label="Código">{result.code}</code>
      <p>Entregue a {result.person.name} junto com o e-mail {result.person.email}. A pessoa ativa o acesso na página de entrada da equipe, em “Tenho um código”.</p>
      <div className={css.buttons}>
        <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(result.code).then(() => setCopied(true), () => {})}>{copied ? "Copiado" : "Copiar código"}</Button>
        <TextAction onClick={close}>Pronto</TextAction>
      </div></div>
  </ResponsiveDialog>;
}
function AddDialog({options, close, done}) {
  const action = useStaffAction(), [role, setRole] = useState("viewer");
  return <ResponsiveDialog open size="sm" title="Adicionar pessoa" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();const form = new FormData(event.currentTarget);
      action.run("team", "POST", {name:String(form.get("name")).trim(), email:String(form.get("email")).trim().toLowerCase(), role}, done);}}>
      <Field id="new-name" label="Nome">{() => <Input id="new-name" name="name" required minLength={2} maxLength={80} autoComplete="off" />}</Field>
      <Field id="new-email" label="E-mail">{() => <Input id="new-email" name="email" type="email" required maxLength={70} autoComplete="off" autoCapitalize="none" spellCheck={false} />}</Field>
      <label>Papel<Select label="Papel" value={role} options={options} onChange={setRole} /></label>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <div className={css.buttons}><Button variant="secondary" onClick={close}>Cancelar</Button><Button type="submit" variant="primary" loading={action.pending}>Criar acesso</Button></div>
    </form>
  </ResponsiveDialog>;
}
function RoleDialog({person, options, close, done}) {
  const action = useStaffAction(), [role, setRole] = useState(person.role);
  return <ResponsiveDialog open size="sm" title={"Papel de " + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("team/" + person.id, "PATCH", {role}, done);}}>
      <p>Mudar o papel encerra o que a pessoa tem aberto: ela entra de novo.</p>
      <label>Papel<Select label="Papel" value={role} options={options} onChange={setRole} /></label>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <div className={css.buttons}><Button variant="secondary" onClick={close}>Cancelar</Button><Button type="submit" variant="primary" loading={action.pending} disabled={role === person.role}>Salvar</Button></div>
    </form>
  </ResponsiveDialog>;
}
function RemoveDialog({person, close, done}) {
  const action = useStaffAction();
  return <ResponsiveDialog open size="sm" title={"Tirar " + person.name} onClose={close}>
    <div className={css.dialog}>
      <p>{person.name} perde o acesso à Central e tudo o que tem aberto é encerrado. Dá para devolver depois.</p>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <div className={css.buttons}><Button variant="secondary" onClick={close}>Cancelar</Button><Button variant="primary" loading={action.pending} onClick={() => action.run("team/" + person.id, "PATCH", {active:false}, done)}>Tirar da equipe</Button></div>
    </div>
  </ResponsiveDialog>;
}

/** The second factor of a person who lost it: it goes away with everything she has open, and she enrols another on her next sign in. */
function FactorResetDialog({person, close, done}) {
  const action = useStaffAction(), [reason, setReason] = useState("");
  return <ResponsiveDialog open size="sm" title={"Trocar o segundo fator de " + person.name} onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("team/" + person.id + "/factor-reset", "POST", {reason:reason.trim()}, done);}}>
      <p>O segundo fator de {person.name} é apagado e tudo o que ela tem aberto é encerrado. No próximo login ela cadastra outro. Um código de ativação novo troca a senha, não o segundo fator.</p>
      <Why value={reason} onChange={setReason} />
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
      <Buttons pending={action.pending} disabled={reason.trim().length < 3} submit="Trocar o segundo fator" close={close} />
    </form>
  </ResponsiveDialog>;
}

/** The team inside, and what each one may do: the owner changes anyone, an ADM the sellers and who only looks. */
export function Team({session}) {
  const [revision, setRevision] = useState(0), [dialog, setDialog] = useState(null), [code, setCode] = useState(null);
  const read = useStaffRead("team", revision), action = useStaffAction();
  const reload = () => setRevision(x => x + 1), options = rolesToGive(session.staff.role, read.data?.roles);
  const close = () => setDialog(null);
  return <CentralPage title="Equipe interna" actions={<Button size="sm" variant="primary" onClick={() => setDialog({kind:"add"})}>Adicionar pessoa</Button>}>
    <div className={css.page}><section className={css.card} aria-label="Pessoas da equipe">
    <Reading read={read} label="Carregando a equipe…">{data => <ul className={css.rowsList} aria-label="Equipe">{data.items.map(person => {
      const mine = person.id === session.staff.id, locked = mine || !managesPerson(session.staff.role, person), state = personState(person);
      return <li key={person.id} className={css.rowItem}>
        <span className={css.face}><Avatar name={person.name} decorative /></span>
        <span className={css.who}><span className={css.name}>{person.name}{mine && <span className={css.muted}> · você</span>}</span>
          <small>{person.email} · {roles[person.role]}{person.activated ? " · " + (person.secondFactor ? "segundo fator cadastrado" : "sem segundo fator") : ""}</small></span>
        <span className={css.rowEnd}><State {...state} />
          {!locked && <>
            <Button size="sm" variant="secondary" onClick={() => setDialog({kind:"role", person})}>Mudar papel</Button>
            <MoreMenu label={"Mais ações de " + person.name} sections={[
              {items:[{label:"Código novo", onSelect:() => action.run("team/" + person.id + "/code", "POST", undefined, result => {setCode(result);reload();})},
                person.secondFactor && {label:"Trocar segundo fator", onSelect:() => setDialog({kind:"factor", person})}]},
              {items:[person.active ? {label:"Tirar", danger:true, onSelect:() => setDialog({kind:"remove", person})} : {label:"Devolver", onSelect:() => action.run("team/" + person.id, "PATCH", {active:true}, reload)}]},
            ]} /></>}</span>
      </li>;})}</ul>}</Reading>
    {action.error && <p role="alert" className={css.error}>{action.error}</p>}
    </section></div>
    {dialog?.kind === "add" && <AddDialog options={options} close={close} done={result => {close();setCode(result);reload();}} />}
    {dialog?.kind === "role" && <RoleDialog person={dialog.person} options={options} close={close} done={() => {close();reload();}} />}
    {dialog?.kind === "factor" && <FactorResetDialog person={dialog.person} close={close} done={() => {close();reload();}} />}
    {dialog?.kind === "remove" && <RemoveDialog person={dialog.person} close={close} done={() => {close();reload();}} />}
    {code && <CodeDialog result={code} close={() => setCode(null)} />}
  </CentralPage>;
}

/** The person's own access: what she is, and the state of her second factor. */
export function Security({session}) {
  const spare = session.secondFactor?.reserveLeft;
  return <CentralPage title="Segurança"><div className={css.page}><Block title="O seu acesso">
    <dl className={css.facts}>
      <div><dt>Pessoa</dt><dd>{session.staff.name} · {session.staff.email}</dd></div>
      <div><dt>Papel</dt><dd>{roles[session.staff.role]}</dd></div>
      <div><dt>Segundo fator</dt><dd>{factorWords(session)}</dd></div>
      {typeof spare === "number" && <div><dt>Códigos de reserva</dt><dd>{spare === 1 ? "1 restante" : spare + " restantes"}</dd></div>}
    </dl>
    <p className={css.muted}>{can(session.staff.role, "team") ? "Para trocar o segundo fator de alguém, abra Equipe interna." : "Para trocar o seu segundo fator, peça ao dono da equipe."}</p>
  </Block></div></CentralPage>;
}

/** The readings of the trials: running, paused, and the one switch that stops them all (with its reason). */
export function Trials() {
  const [revision, setRevision] = useState(0), [asking, setAsking] = useState(false), [reason, setReason] = useState("");
  const read = useStaffRead("trials", revision), action = useStaffAction();
  const paused = read.data?.paused;
  return <CentralPage title="Leituras dos testes"><div className={css.page}><div className={css.card}>
    <Reading read={read} label="Carregando…">{data => <>
      <p><State tone={data.paused ? "amber" : "green"} word={data.paused ? "Pausadas" : "Rodando"} /> <span className={css.muted}>· {data.trials} testes · {data.running} lendo agora · {data.waiting} esperando</span></p>
      <div className={css.actions}><TextAction onClick={() => {action.clear();setReason("");setAsking(true);}}>{data.paused ? "Retomar as leituras de todos os testes" : "Pausar as leituras de todos os testes"}</TextAction></div></>}</Reading></div></div>
    {asking && <ResponsiveDialog open size="sm" title={paused ? "Retomar as leituras" : "Pausar as leituras"} onClose={() => setAsking(false)}>
      <form className={css.dialog} onSubmit={event => {event.preventDefault();action.run("trials", "POST", {paused:!paused, reason:reason.trim()}, () => {setAsking(false);setRevision(x => x + 1);});}}>
        <p>{paused ? "As leituras dos testes voltam a rodar." : "As leituras de todos os testes param. Os testes continuam valendo."}</p>
        <Field id="trials-why" label="Motivo">{() => <Input id="trials-why" value={reason} onChange={e => setReason(e.target.value)} required minLength={3} maxLength={200} autoComplete="off" />}</Field>
        {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
        <div className={css.buttons}><Button type="submit" variant="primary" loading={action.pending} disabled={reason.trim().length < 3}>{paused ? "Retomar" : "Pausar"}</Button><TextAction onClick={() => setAsking(false)}>Cancelar</TextAction></div>
      </form></ResponsiveDialog>}
  </CentralPage>;
}

const sections = [
  {id:"equipe", title:"Equipe interna", group:"Equipe e acesso", icon:UserCog, owner:true},
  {id:"seguranca", title:"Segurança", group:"Equipe e acesso", icon:ShieldCheck},
  {id:"auditoria", title:"Auditoria", group:"Equipe e acesso", icon:ScrollText, owner:true},
  {id:"testes", title:"Leituras dos testes", group:"Operação", icon:FlaskConical, owner:true},
];
const pages = {equipe:Team, seguranca:Security, auditoria:Audit, testes:Trials};

/** Settings, as the customer's: its own list of sections on the left, and the section on the right. */
export function Settings({session, route}) {
  const owner = can(session.staff.role, "team"), allowed = sections.filter(x => owner || !x.owner), asked = route.split("?")[0].split("/")[1] || allowed[0].id;
  const section = sections.find(x => x.id === asked), Page = section && pages[asked];
  const groups = [...new Set(allowed.map(x => x.group))];
  return <div data-settings-screen={asked} className="settings-layout">
    <BarTitle><span className={s.desktopTitle}>{section?.title ?? "Ajustes"}</span></BarTitle>
    <aside className={s.rail}>
      <div className={s.title}>Ajustes</div>
      <nav className={s.navigation} aria-label="Seções de Ajustes">
        {groups.map(group => <div className={s.group} key={group}><span>{group}</span>
          {allowed.filter(x => x.group === group).map(({id, title, icon: Icon}) => <a key={id} href={"#ajustes/" + id} aria-current={id === asked ? "page" : undefined}><Icon size={17} aria-hidden="true" />{title}</a>)}</div>)}
      </nav>
    </aside>
    <div className="settings-content" key={asked}>{!Page ? <NoPermission what="Esta seção" /> : section.owner && !owner ? <NoPermission what={section.title} /> : <Page session={session} />}</div>
  </div>;
}
