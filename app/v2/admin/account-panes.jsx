"use client";
import {useState} from "react";
import {Button, ButtonLink} from "@content-ventures/design-system/v3";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {can, dayText, issueTone, newestFirst, notMeasured, paceStatusText, plural, problemsOf, stamp, waitText, weekdayName, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Block, Failed, Loading, Reading, State, TextAction} from "./parts";
import {AttentionList, DeskTiles, Holders, useEveryMinute} from "./desk";
import {InviteDialog} from "./account-dialogs";
import {PersonActions} from "./people-actions";
import {AccountReport, PeriodPills} from "./reports";
import {Audit} from "./settings";

const lineKinds = {own:"número do vendedor", shared:"número da empresa"};
const lineStates = {connected:["green", "conectado"], connecting:["amber", "conectando"], disconnected:["red", "desconectado"], unknown:["gray", "sem leitura"]};

/** What this account asks of a person: what the desk sees (the V1's keys, with the right way in) and what the team's own pages see (release, renew, the excess, the AI). */
function Problems({company, row, role, onRelease, onEnter, onManager}) {
  // The request has its own banner above; a disconnected WhatsApp is the desk's issue, with its way in.
  const own = problemsOf(company).filter(x => x.kind !== "request" && x.kind !== "lines"), issues = row?.issues ?? [];
  if (!own.length && !issues.length) return null;
  return <Block title="O que pede atenção"><ul className={css.cardList} aria-label="O que pede atenção">
    {issues.map(issue => <li key={issue.id}>
      <span className={css.who2}><b className={css.problem} data-tone={issueTone(issue) === "amber" ? "amber" : undefined}>{issue.title}</b><span>{issue.detail}</span></span>
      {issue.destination ? <Button size="sm" variant="secondary" onClick={() => onEnter({place:issue.destination})}>{issue.actionLabel}</Button> :
        issue.kind === "sem_gerente" ? (can(role, "money") && <Button size="sm" variant="secondary" onClick={onManager}>{issue.actionLabel}</Button>) : <span className={css.muted}>{issue.actionLabel}</span>}</li>)}
    {own.map(problem => <li key={problem.kind}>
      <span className={css.who2}><b className={css.problem} data-tone={problem.tone === "amber" ? "amber" : undefined}>{problem.text}</b>{problem.since && problem.kind !== "expired" && <span>{whenAgo(problem.since)}</span>}</span>
      {problem.action.release ? (can(role, "money") && <Button size="sm" variant="secondary" onClick={onRelease}>{problem.action.label}</Button>) :
        <ButtonLink size="sm" variant="secondary" href={problem.action.hash}>{problem.action.label}</ButtonLink>}</li>)}</ul></Block>;
}

/** The first tab, the desk of the account: who is at risk, who waits, who holds, what asks for attention, and who to talk to. */
export function SummaryPane({file, role, onRelease, onEnter, onManager}) {
  const {company, contact} = file, desk = useStaffRead("desk?scope=equipe&q=" + encodeURIComponent(company.name.slice(0, 80))), row = desk.data?.items.find(x => x.account.id === company.id);
  useEveryMinute(desk);
  return <>
    {desk.error && !desk.data ? <Failed error={desk.error} retry={desk.retry} /> : !desk.data ? <Loading label="Carregando a mesa da conta…" /> : <DeskTiles row={row} />}
    {desk.data && <Holders row={row} />}
    <Problems company={company} row={row} role={role} onRelease={onRelease} onEnter={onEnter} onManager={onManager} />
    <AttentionList company={company} onEnter={conversation => onEnter({place:"conversa", conversation})} />
    <Block title="Contato e cuidado">
      <dl className={css.facts}>
        <div><dt>Contato</dt><dd>{file.contact ? <span data-contact="">{contact.name} · {contact.email} · {contact.phone ?? "sem telefone"}{contact.chosen ? "" : " (o primeiro gestor)"}</span> : <span className={css.muted} data-contact="">Sem contato: a empresa ainda não tem gestor.</span>}</dd></div>
        <div><dt>Quem cuida</dt><dd>{company.accountManager?.name ?? "Ninguém"}</dd></div>
        <div><dt>Plano</dt><dd>{company.paidDay ? "pago até " + dayText(company.paidDay) : company.trialLastDay ? "teste até " + dayText(company.trialLastDay) : "sem prazo"}</dd></div>
      </dl>
    </Block>
  </>;
}

/** Invitations of the company: the code goes only to the person's e-mail, and the team never sees it. */
function Invitations({company, role, revision}) {
  const [again, setAgain] = useState(0), read = useStaffRead("companies/" + company.id + "/invitations", revision + again), [dialog, setDialog] = useState(false), action = useStaffAction(), [note, setNote] = useState(null), operate = can(role, "operate");
  const base = "companies/" + company.id + "/invitations/";
  return <Block title="Convites" action={operate && <Button size="sm" variant="secondary" onClick={() => setDialog(true)}>Convidar</Button>}>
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

export function PeoplePane({file, role, revision, reload, query='', onRename}) {
  const {company} = file;
  const people = file.people.filter(person => !query || (person.name + ' ' + person.email).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  return <>
    <Block title="Pessoas" meta={plural(file.people.length, "pessoa", "pessoas")}>
      <ul className={css.cardList + " " + css.peopleRows} aria-label="Pessoas da conta">{people.map(person => <li key={person.id}>
        <span className={css.who2}><b>{person.name}</b><span>{person.email} · {person.role === "manager" ? "gestor" : "vendedor"} · {person.occupies ? "ocupa um acesso" : "não ocupa acesso"}</span></span>
        {person.suspended && <State tone="red" word="Suspensa" />}
        {onRename && can(role, 'operate') && <Button size="sm" variant="ghost" onClick={() => onRename(person)} aria-label={'Editar nome de ' + person.name}>Editar nome</Button>}
        <PersonActions person={{id:person.id, name:person.name, email:person.email, suspended:person.suspended}} company={{id:company.id, name:company.name}} memberRole={person.role} role={role} onChanged={reload} /></li>)}</ul>
      {!people.length && <p className={css.muted}>{query ? 'Nenhuma pessoa corresponde à busca.' : 'Nenhuma pessoa vinculada.'}</p>}
    </Block>
    <Invitations company={company} role={role} revision={revision} />
  </>;
}

export function PlanPane({file}) {
  const {company} = file;
  return <>
    <StatTiles label="Acessos da conta" columns={4} items={[
      {id:"hired", label:"Contratados", value:company.access ?? "—"},
      {id:"used", label:"Em uso", value:company.inUse, caption:company.over ? "acima do contratado" : undefined, warn:company.over},
      {id:"reserved", label:"Reservados", value:company.reserved},
    ]} />
    {company.over && <p className={css.problem}>Há mais acessos em uso e reservados do que o contratado. <span className={css.todo}>Libere mais acessos ou tire alguém da empresa.</span></p>}
    <Block title="Pagamentos" meta={company.paidDay ? "pago até " + dayText(company.paidDay) : company.trialLastDay ? "teste até " + dayText(company.trialLastDay) : undefined}>
      {file.payments.length === 0 ? <p className={css.muted}>Nenhum pagamento registrado.</p> : <ul className={css.cardList} aria-label="Pagamentos">{newestFirst(file.payments).map(payment => <li key={payment.id} className={payment.undoneAt ? css.undone : undefined}>
        <span className={css.who2}><b>Até {dayText(payment.paidDay)} · {plural(payment.access, "acesso", "acessos")}</b><span>por {payment.actor} em {stamp(payment.at)}: {payment.reason}{payment.note ? " (" + payment.note + ")" : ""}</span>
          {payment.undoneAt && <span>Desfeito por {payment.undoneBy} em {stamp(payment.undoneAt)}: {payment.undoneReason}</span>}</span></li>)}</ul>}
    </Block>
  </>;
}

export function LinesPane({file}) {
  return <Block title="WhatsApps" meta={plural(file.lines.length, "número", "números")}>
    {file.lines.length === 0 ? <p className={css.muted}>Nenhum número conectado.</p> : <ul className={css.cardList} aria-label="WhatsApps da conta">{file.lines.map(line => <li key={line.id}>
      <span className={css.who2}><b>{line.name}</b><span>{lineKinds[line.type]}, responsável {line.responsible} · última leitura {whenAgo(line.lastReadingAt)}</span></span>
      <State tone={lineStates[line.status][0]} word={lineStates[line.status][1]} /></li>)}</ul>}
  </Block>;
}

export const UsagePane = ({file}) => <AccountReport company={file.company} />;

export function HistoryPane({file, revision}) {
  return <>
    <Block title="Histórico"><ul className={css.cardList} aria-label="Histórico da conta">{file.history.map((item, i) => <li key={i}><span className={css.who2}><b>{item.action}</b><span>{stamp(item.at)} · {item.actor}{item.reason ? " — " + item.reason : ""}</span></span></li>)}</ul></Block>
    <Block title="Auditoria"><Audit companyId={file.company.id} revision={revision} /></Block>
  </>;
}

const quiet = <span className={css.quietValue}>{notMeasured}</span>;
const minutes = value => value === null || value === undefined ? quiet : waitText(Math.max(1, Math.round(value)));
/** The rhythm of the company in the file: how the store writes and how fast it answers. What the V2 does not record stays "ainda não medido". */
export function RhythmPane({file}) {
  const [days, setDays] = useState(30), read = useStaffRead("companies/" + file.company.id + "/attendance?days=" + days);
  return <>
    <div className={css.blockHead}><span /><PeriodPills days={days} onChange={setDays} /></div>
    <Reading read={read} label="Carregando o ritmo da empresa…">{data => {
      const {style, pace, summary, waiting} = data;
      return <>
        <Block title="Ritmo da loja" meta={pace ? paceStatusText(pace.status) : undefined}>
          {!pace ? <p className={css.muted}>Sem o ponto de corte, a V2 ainda não mede o ritmo: {notMeasured}.</p> : <>
            <StatTiles label="Ritmo da loja" items={[
              {id:"first", label:"Primeira resposta", value:minutes(pace.first.median), caption:pace.first.samples ? plural(pace.first.samples, "amostra", "amostras") : "sem amostra"},
              {id:"next", label:"Depois do primeiro retorno", value:minutes(pace.continuation.median), caption:pace.continuation.samples ? plural(pace.continuation.samples, "amostra", "amostras") : "sem amostra"},
              {id:"above", label:"Esperando além do usual", value:waiting ? waiting.above : quiet, warn:(waiting?.above ?? 0) > 0, caption:waiting ? "de " + waiting.total + " que esperam" : undefined},
              {id:"basis", label:"Contado pelo", value:pace.countedBy === "business" ? "horário da loja" : "tempo corrido", caption:pace.timezone}]} />
            {summary?.paragraphs?.length > 0 && <div className={css.stack}>{summary.paragraphs.map((text, i) => <p key={i} className={css.paragraph}>{text}</p>)}</div>}</>}
        </Block>
        <Block title="Retrato do atendimento">
          <StatTiles label="Retrato do atendimento" items={[
            {id:"out", label:"Mensagens enviadas", value:style.outbound, caption:plural(style.outboundDays, "dia com envio", "dias com envio")},
            {id:"in", label:"Mensagens recebidas", value:style.inbound},
            {id:"conv", label:"Conversas", value:style.conversations},
            {id:"burst", label:"Mensagens por bloco", value:style.messagesPerBurst === null ? quiet : style.messagesPerBurst.toLocaleString("pt-BR"), caption:"blocos de dois minutos"},
            {id:"per", label:"Mensagens por conversa", value:style.messagesPerConversation === null ? quiet : style.messagesPerConversation.toLocaleString("pt-BR")},
            {id:"len", label:"Tamanho do texto", value:style.textLength === null ? quiet : Math.round(style.textLength) + " caracteres"},
            {id:"formats", label:"Formatos", value:style.formats === null ? quiet : String(style.formats), caption:style.formats === null ? "a V2 não guarda o formato" : undefined}]} />
          <div className={css.twoLists}>
            <section aria-label="Envios por dia da semana"><h3 className={css.sub}>Envios por dia da semana</h3><dl className={css.facts}>{style.weekdays.map(x => <div key={x.day}><dt>{weekdayName(x.day)}</dt><dd>{x.outbound}</dd></div>)}</dl></section>
            <section aria-label="Envios por hora"><h3 className={css.sub}>Envios por hora ({data.timezone.replace("America/", "").replace("_", " ")})</h3><dl className={css.facts}>{style.hours.map(x => <div key={x.hour}><dt>{String(x.hour).padStart(2, "0")} h</dt><dd>{x.outbound}</dd></div>)}</dl></section>
          </div>
        </Block></>;
    }}</Reading></>;
}
