"use client";
import {useState} from "react";
import {Avatar, Badge, Button} from "@content-ventures/design-system/v3";
import {CalendarClock, CalendarDays, Clock3, Hourglass, MessagesSquare, PencilLine, Receipt, Reply, Smartphone, Users} from "lucide-react";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {actorText, auditText, can, dayText, newestFirst, notMeasured, paceStatusText, peopleRoles, plural, stamp, waitText, weekdayName, whenAgo} from "../../../lib/staff-rules.mjs";
import {linesByPerson, peopleInOrder, seatsOf} from "../../../lib/conta-rules.mjs";
import css from "./staff.module.css";
import own from "./conta.module.css";
import {Band, Cell, Columns, Segments, Tile, tiles} from "./central-charts";
import {Block, Reading, State, TextAction} from "./parts";
import {InviteDialog} from "./account-dialogs";
import {PersonActions} from "./people-actions";
import {RenameDialog} from "./person";
import {AccountReport, PeriodPills} from "./reports";
import {Audit} from "./settings";

const lineKinds = {own:"número do vendedor", shared:"número do cliente"};
const lineStates = {connected:["green", "conectado"], connecting:["amber", "conectando"], disconnected:["red", "desconectado"], unknown:["gray", "sem leitura"]};

/** Invitations of the company: the file of an account sends them from its top, so there the block has no button of its own (`invite`). The code goes only to the person's e-mail, and the team never sees it. */
function Invitations({company, role, revision, invite}) {
  const [again, setAgain] = useState(0), read = useStaffRead("companies/" + company.id + "/invitations", revision + again), [dialog, setDialog] = useState(false), action = useStaffAction(), [note, setNote] = useState(null), operate = can(role, "operate");
  const base = "companies/" + company.id + "/invitations/";
  return <Block title="Convites" action={operate && invite && <Button size="sm" variant="secondary" onClick={() => setDialog(true)}>Convidar</Button>}>
    <Reading read={read} label="Carregando os convites…">{data => data.items.length === 0 ? <p className={css.muted}>Nenhum convite aberto.</p> :
      <ul className={css.cardList} aria-label="Convites abertos">{data.items.map(item => <li key={item.id}>
        <span className={css.who2}><b>{item.email}</b><span>{item.role === "manager" ? "gestor" : "vendedor"} · vale até {stamp(item.expiresAt)}{item.byTeam ? " · enviado pela equipe" : ""}</span></span>
        {item.delivered ? <span className={css.muted}>entregue</span> : <State tone="amber" word="ainda não entregue" />}
        {operate && <span className={css.actions}>
          <TextAction disabled={action.pending} onClick={() => action.run(base + item.id + "/resend", "POST", undefined, () => {setNote("Convite reenviado a " + item.email + ". O código antigo deixou de valer.");setAgain(x => x + 1);})}>Reenviar</TextAction>
          <TextAction danger disabled={action.pending} onClick={() => action.run(base + item.id, "DELETE", undefined, () => {setNote("Convite de " + item.email + " cancelado.");setAgain(x => x + 1);})}>Cancelar</TextAction></span>}</li>)}</ul>}</Reading>
    {action.error && <p role="alert" className={css.error}>{action.error}</p>}{note && <p role="status" className={css.ok}>{note}</p>}
    {dialog && <InviteDialog company={company} close={() => setDialog(false)} done={() => {setDialog(false);setNote("Convite enviado.");setAgain(x => x + 1);}} />}</Block>;
}

/** Everyone who enters this account: who they are, the numbers they answer, when they came in last, and the way in as them. The name leads to the person's file. */
export function PeoplePane({file, role, revision, reload, query = "", onRename, onEnter, invite = true}) {
  const {company} = file, needle = query.trim().toLocaleLowerCase("pt-BR"), people = peopleInOrder(file.people).filter(x => !needle || (x.name + " " + x.email).toLocaleLowerCase("pt-BR").includes(needle)), answers = linesByPerson(file.lines), [renaming, setRenaming] = useState(null), operate = can(role, "operate");
  const use = useStaffRead("users?days=30&companyId=" + company.id), seen = new Map((use.data?.items ?? []).map(x => [x.id, x]));
  return <>
    <Block fill title="Pessoas" meta={plural(file.people.length, "pessoa", "pessoas")}>
      {people.length ? <div className={own.peopleBox}><ul className={own.people} aria-label="Pessoas do cliente">{people.map(person => {const at = seen.get(person.id), lines = answers.get(person.id) ?? [];
        return <li key={person.id}>
          <a className={own.person} href={"#usuarios/" + person.id}><Avatar name={person.name} decorative /><span><b>{person.name}</b><small>{person.email}</small></span></a>
          <span data-col="role"><Badge tone={person.role === "manager" ? "blue" : "gray"}>{peopleRoles[person.role]}</Badge></span>
          <span className={own.answers} data-col="lines" title={lines.join(", ") || undefined}>{lines.length ? <><Smartphone size={14} aria-hidden="true" />{lines.length === 1 ? lines[0] : lines.length + " números"}</> : "sem número"}</span>
          <span data-col="seen">{person.suspended ? <State tone="red" word="Suspensa" /> : <small>{at ? at.lastSeenAt ? whenAgo(at.lastSeenAt) : "nunca entrou" : ""}</small>}</span>
          <span className={own.tools}>{onEnter && !person.suspended && <Button size="sm" variant="secondary" aria-label={"Entrar como " + person.name} onClick={() => onEnter(person)}>Entrar</Button>}
            <PersonActions person={{id:person.id, name:person.name, email:person.email, suspended:person.suspended}} company={{id:company.id, name:company.name}} memberRole={person.role} role={role} onChanged={reload} onRename={operate ? () => (onRename ?? setRenaming)(person) : undefined} /></span></li>;})}</ul></div> :
        <p className={css.muted}>{needle ? "Nenhuma pessoa corresponde à busca." : "Nenhuma pessoa vinculada."}</p>}
    </Block>
    <Invitations company={company} role={role} revision={revision} invite={invite} />
    {renaming && <RenameDialog person={renaming} close={() => setRenaming(null)} done={() => {setRenaming(null);reload();}} />}
  </>;
}

export function PlanPane({file}) {
  const {company} = file, seats = seatsOf(company), left = company.daysLeft, until = company.paidDay ?? company.trialLastDay;
  const paid = newestFirst(file.payments).find(x => !x.undoneAt);
  return <>
    <Band label="O plano do cliente">
      <Cell icon={CalendarClock} hue={left !== null && left !== undefined && left < 0 ? "red" : "green"} alarm={left !== null && left !== undefined && left < 0} label={company.paidDay || company.situation === "exempt" ? "Prazo" : "Teste"}
        value={company.situation === "exempt" ? "Isento" : left === null || left === undefined ? "Sem prazo" : left < 0 ? "Vencido" : plural(left, "dia", "dias")} unit={until ? "até " + dayText(until) : "sem data marcada"} />
      <Cell icon={Users} hue={company.over ? "red" : "violet"} label="Acessos" value={seats.total} unit={company.access === null || company.access === undefined ? "em uso" : seats.total === 1 ? "contratado" : "contratados"}><Segments label="Acessos do cliente" parts={seats.parts} /></Cell>
      <Cell icon={Receipt} hue="green" label="Último pagamento" value={paid ? dayText(paid.at.slice(0, 10)) : "—"} unit={file.payments.length ? plural(file.payments.length, "pagamento registrado", "pagamentos registrados") : "Nenhum pagamento registrado"} />
    </Band>
    {company.over && <p className={css.problem}>Há mais acessos em uso e reservados do que o contratado. <span className={css.todo}>Libere mais acessos ou tire alguém do cliente.</span></p>}
    <Block fill title="Pagamentos">{!file.payments.length ? <p className={css.muted}>Nenhum pagamento registrado.</p> :
      <ul className={css.cardList} aria-label="Pagamentos">{newestFirst(file.payments).map(payment => <li key={payment.id} className={payment.undoneAt ? css.undone : undefined}>
        <span className={css.who2}><b>Até {dayText(payment.paidDay)} · {plural(payment.access, "acesso", "acessos")}</b><span>por {actorText(payment.actor)} em {stamp(payment.at)}: {payment.reason}{payment.note ? " (" + payment.note + ")" : ""}</span>
          {payment.undoneAt && <span>Desfeito por {payment.undoneBy} em {stamp(payment.undoneAt)}: {payment.undoneReason}</span>}</span></li>)}</ul>}
    </Block>
  </>;
}

export function LinesPane({file, onConnect}) {
  return <Block fill title="WhatsApps" meta={plural(file.lines.length, "número", "números")} action={onConnect && <Button size="sm" variant="secondary" onClick={onConnect}>Conectar número</Button>}>
    {file.lines.length === 0 ? <p className={css.muted}>Nenhum número conectado.</p> : <ul className={css.cardList} aria-label="WhatsApps do cliente">{file.lines.map(line => <li key={line.id}>
      <span className={css.who2}><b>{line.name}</b><span>{lineKinds[line.type]}, responsável {line.responsible} · última leitura {whenAgo(line.lastReadingAt)}</span></span>
      <State tone={lineStates[line.status][0]} word={lineStates[line.status][1]} />
      {onConnect && line.status === "disconnected" && <Button size="sm" variant="secondary" aria-label={"Reconectar " + line.name} onClick={onConnect}>Reconectar</Button>}</li>)}</ul>}
  </Block>;
}

export const UsagePane = ({file}) => <AccountReport company={file.company} />;

export function HistoryPane({file, revision}) {
  return <>
    <Block title="Histórico"><ul className={css.cardList} aria-label="Histórico do cliente">{file.history.map((item, i) => <li key={i}><span className={css.who2}><b>{auditText(item).text}</b><span>{stamp(item.at)} · {actorText(item.actor)}{auditText(item).why ? " — " + auditText(item).why : ""}</span></span></li>)}</ul></Block>
    <Block fill title="Auditoria"><Audit companyId={file.company.id} revision={revision} /></Block>
  </>;
}

const minutes = value => value === null || value === undefined ? "—" : waitText(Math.max(1, Math.round(value))), decimal = value => value === null || value === undefined ? "—" : value.toLocaleString("pt-BR");
const sampled = n => n ? plural(n, "amostra", "amostras") : notMeasured;
/** The rhythm of the company in the file: how the store writes and how fast it answers. What the V2 does not record stays "ainda não medido". */
export function RhythmPane({file}) {
  const [days, setDays] = useState(30), read = useStaffRead("companies/" + file.company.id + "/attendance?days=" + days);
  return <>
    <div className={css.blockHead}><span /><PeriodPills days={days} onChange={setDays} /></div>
    <Reading read={read} label="Carregando o ritmo do cliente…">{data => {
      const {style, pace, summary, waiting} = data;
      return <>
        {!pace ? <p className={css.muted}>Sem o ponto de corte, a V2 ainda não mede o ritmo: {notMeasured}.</p> : <section className={css.stack} aria-label="Ritmo da loja">
          <Band label="Ritmo da loja">
            <Cell icon={Reply} hue="blue" label="Primeira resposta" value={minutes(pace.first.median)} unit={sampled(pace.first.samples)} />
            <Cell icon={Clock3} hue="blue" label="Depois do primeiro retorno" value={minutes(pace.continuation.median)} unit={sampled(pace.continuation.samples)} />
            <Cell icon={Hourglass} hue="amber" alarm={(waiting?.above ?? 0) > 0} label="Esperando além do usual" value={waiting ? waiting.above : "—"} unit={waiting ? "de " + waiting.total + " que esperam" : notMeasured}>
              {waiting?.total > 0 && <Segments label="Quem espera" parts={[{id:"above", label:"além do usual", n:waiting.above, hue:"amber"}, {id:"usual", label:"no ritmo", n:Math.max(0, waiting.total - waiting.above), hue:"gray"}]} />}</Cell>
          </Band>
          <p className={css.note2}>{["Ritmo da loja: " + paceStatusText(pace.status).toLocaleLowerCase("pt-BR"), "contado no " + (pace.countedBy === "business" ? "horário da loja" : "tempo corrido")].join(", ")}. {summary?.paragraphs?.join(" ")}</p></section>}
        <section className={css.stack} data-fill="" aria-label="Retrato do atendimento">
          <Band label="Retrato do atendimento">
            <Cell span icon={MessagesSquare} hue="green" label="Mensagens" value={(style.outbound + style.inbound).toLocaleString("pt-BR")} unit={"em " + plural(style.conversations, "conversa", "conversas")} wide><Segments label="Mensagens" parts={[{id:"out", label:"enviadas", n:style.outbound, hue:"green"}, {id:"in", label:"recebidas", n:style.inbound, hue:"blue"}]} /></Cell>
            <Cell icon={MessagesSquare} hue="violet" label="Por conversa" value={decimal(style.messagesPerConversation)} unit="mensagens" />
            <Cell icon={PencilLine} hue="violet" label="Tamanho do texto" value={style.textLength === null ? "—" : Math.round(style.textLength)} unit={"caracteres, " + decimal(style.messagesPerBurst) + " mensagens por vez"} />
          </Band>
          <div className={tiles} data-columns="2" data-half data-grow="">
            <Tile icon={CalendarDays} hue="blue" label="Envios por dia da semana"><Columns label="Envios por dia da semana" hue="blue" items={style.weekdays.map(x => ({id:x.day, label:weekdayName(x.day), short:weekdayName(x.day).slice(0, 3), n:x.outbound}))} /></Tile>
            <Tile icon={Clock3} hue="blue" label="Envios por hora" note={"Horário de " + data.timezone.replace("America/", "").replace("_", " ")}><Columns label="Envios por hora" hue="blue" numbers={style.hours.length < 15} items={style.hours.map(x => ({id:x.hour, label:String(x.hour).padStart(2, "0") + " h", short:style.hours.length < 15 || x.hour % 3 === 0 ? String(x.hour) : "", n:x.outbound}))} /></Tile>
          </div>
        </section></>;
    }}</Reading></>;
}
