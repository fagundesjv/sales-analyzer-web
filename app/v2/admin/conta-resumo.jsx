"use client";
import {Avatar, Button, ButtonLink} from "@content-ventures/design-system/v3";
import {CreditCard, Hourglass, MessageCircleMore, Smartphone, Sparkles, TrendingUp, Users} from "lucide-react";
import {useStaffRead} from "../../../lib/staff-client";
import {can, dayText, peopleRoles, plural, waitText, whenAgo} from "../../../lib/staff-rules.mjs";
import {shortReais, whatsappLink} from "../../../lib/hoje-rules.mjs";
import {peopleInOrder, seatsOf} from "../../../lib/conta-rules.mjs";
import css from "./conta.module.css";
import {Chip, RankBars, Segments, Tile, problemIcon, tiles} from "./central-charts";
import {Hero, useWaitingList} from "./mesa-client";
import {resultParts} from "./reports";

const lineWords = {connected:"conectado", connecting:"conectando", disconnected:"desconectado", unknown:"sem leitura"};
/** What the account asks of a person, each with its one button. Nothing asked, nothing shown. */
function Asks({asks, role, open, enter, to, phone}) {
  const money = can(role, "money");
  const press = ask => ask.act === "enter" ? () => enter({place:ask.place}) : ask.act === "tab" ? () => {window.location.hash = to(ask.place);} : money && ["release", "manager"].includes(ask.act) ? () => open({kind:ask.act}) : null;
  if (!asks.length) return null;
  return <ul className={css.asks} aria-label="O que pede atenção">{asks.map(ask => {const go = press(ask);
    return <li key={ask.id} data-tone={ask.tone} title={ask.detail || undefined}><Chip icon={problemIcon(ask.kind)} hue={ask.tone} />
      <p><b>{ask.title}</b>{(ask.access || ask.at) && <small>{[ask.access && plural(ask.access, "acesso", "acessos"), ask.at && whenAgo(ask.at)].filter(Boolean).join(", ")}</small>}</p>
      {ask.request && money && <Button size="sm" variant="ghost" onClick={() => open({kind:"decline"})}>Recusar</Button>}
      {ask.act === "call" ? whatsappLink(phone) && <ButtonLink size="sm" variant="secondary" href={whatsappLink(phone)} target="_blank" rel="noreferrer">{ask.label}</ButtonLink> : go && <Button size="sm" variant="secondary" onClick={go}>{ask.label}</Button>}</li>;})}</ul>;
}

/** The people of the account, who manages first: each leads to its file. */
function People({file, seen, to, operate, open}) {
  const people = peopleInOrder(file.people), more = people.length - 5;
  return <Tile icon={Users} hue="blue" label="Pessoas" to={"#" + to("pessoas")} value={people.length} unit={seen ? plural(seen.filter(x => !x.inactive14d && x.lastSeenAt).length, "usou", "usaram") + " em 14 dias" : undefined}>
    <ul className={css.mini}>{people.slice(0, 5).map(person => {const use = seen?.find(x => x.id === person.id);
      return <li key={person.id}><a href={"#usuarios/" + person.id} title={person.email}><Avatar name={person.name} size="xs" decorative /><b>{person.name}</b><span>{person.suspended ? "suspensa" : peopleRoles[person.role]}</span><small>{use ? use.lastSeenAt ? whenAgo(use.lastSeenAt) : "nunca entrou" : ""}</small></a></li>;})}</ul>
    {more > 0 ? <a className={css.more} href={"#" + to("pessoas")}>Mais {more}</a> : operate && !people.length && <Button className={css.fix} size="sm" variant="secondary" onClick={() => open({kind:"invite"})}>Convidar a primeira pessoa</Button>}
  </Tile>;
}
function Lines({file, to, enter}) {
  const {lines} = file, on = lines.filter(x => x.status === "connected").length, down = lines.length - on;
  return <Tile icon={Smartphone} hue={down || !lines.length ? "red" : "green"} label="WhatsApps" to={"#" + to("whatsapps")} value={lines.length ? on + " de " + lines.length : 0} unit={lines.length ? "conectados" : "nenhum conectado"}>
    <ul className={css.mini}>{lines.slice(0, 4).map(line => <li key={line.id}><span title={line.responsible}><i className={css.dot} data-tone={line.status === "connected" ? "green" : line.status === "disconnected" ? "red" : "amber"} aria-hidden="true" /><b>{line.name}</b><span />
      <small>{line.status === "connected" ? "leu " + whenAgo(line.lastReadingAt) : lineWords[line.status]}</small></span></li>)}</ul>
    {(down > 0 || !lines.length) && file.company.situation !== "suspended" && <Button className={css.fix} size="sm" variant="secondary" onClick={() => enter({place:"whatsapps"})}>{lines.length ? "Entrar para reconectar" : "Entrar para conectar"}</Button>}
  </Tile>;
}
function Plan({file, to}) {
  const {company} = file, left = company.daysLeft, seats = seatsOf(company), until = company.paidDay ?? company.trialLastDay;
  const value = company.situation === "exempt" ? "Isento" : left === null || left === undefined ? "Sem prazo" : left >= 0 ? plural(left, "dia", "dias") : "Vencido";
  return <Tile icon={CreditCard} hue={left !== null && left < 0 ? "red" : "violet"} label={company.paidDay || company.situation === "exempt" ? "Plano" : "Plano de teste"} to={"#" + to("plano")} value={value} unit={[until && "até " + dayText(until), plural(seats.total, "acesso", "acessos")].filter(Boolean).join(", ")}>
    <Segments label="Acessos do plano" parts={seats.parts} /></Tile>;
}
function Sales({report, to}) {
  const r = report?.results;
  return <Tile icon={TrendingUp} hue="green" label="Vendas em 30 dias" to={"#" + to("uso")} value={r ? shortReais(Number(r.won.amountCents)) : "—"} unit={r ? plural(r.won.count, "confirmada", "confirmadas") : undefined}>
    {r && <Segments label="Conversas com resultado" parts={resultParts(r)} />}</Tile>;
}
function Zoe({row, report, to}) {
  const c = report?.coverage, share = c?.conversations ? Math.round(100 * c.read / c.conversations) : null, at = row?.account.zoe.readingAt ?? c?.lastReadingAt;
  return <Tile icon={Sparkles} hue="teal" label="Zoe" to={"#" + to("ritmo")} value={share === null ? "—" : share + "%"} unit="das conversas lidas">
    {c && <Segments label="Leitura das conversas" parts={[{id:"read", label:"lidas", n:c.read, hue:"teal"}, {id:"never", label:"nunca lidas", n:c.neverRead, hue:"gray"}]} />}
    <p className={css.line}>{at ? "Leu " + whenAgo(at) : "Nenhuma leitura ainda"}</p></Tile>;
}

/** The whole account at a glance: what it asks, its conversations as the wave, and its people, WhatsApps, plan, sales and Zoe, each leading to its page. */
export function Glance({file, row, looking, role, asks, examples, to, open, enter, phone}) {
  const id = file.company.id, n = row?.account.numbers, waiting = useWaitingList(id, Boolean(n)), report = useStaffRead("companies/" + id + "/report?days=30"), users = useStaffRead("users?days=30&companyId=" + id);
  const talks = params => {window.location.hash = to("conversas", params);}, sellers = row?.sellers ?? [];
  return <div className={css.glance} data-fill="">
    <Asks asks={asks} role={role} open={open} enter={enter} to={to} phone={phone} />
    {n ? <div className={css.hero} data-fill=""><Hero row={row} numbers={n} waiting={waiting} examples={examples} active="" selectedId={null} onPick={filter => talks("filtro=" + filter)} onOpen={lead => talks("filtro=esperando&conversa=" + lead.id)} /></div> :
      <p className={css.empty} role="status"><Chip icon={MessageCircleMore} hue="gray" size="sm" />{looking ? "Contando as conversas…" : "Sem conversas para contar ainda."}</p>}
    <div className={tiles} data-columns="3" data-even data-grow="">
      <People file={file} seen={users.data?.items ?? null} to={to} operate={can(role, "operate")} open={open} />
      <Lines file={file} to={to} enter={enter} />
      <Plan file={file} to={to} />
      {sellers.length > 0 && <Tile icon={Hourglass} hue="amber" label="Quem está com clientes esperando" to={"#" + to("conversas", "filtro=esperando")}>
        <RankBars label="Quem está com clientes esperando" hue="amber" rows={sellers.slice(0, 5).map(s => ({id:s.id, name:s.name ?? "Sem nome", value:s.waiting, text:String(s.waiting), title:"a maior espera há " + waitText(s.longest)}))} /></Tile>}
      <Sales report={report.data} to={to} />
      <Zoe row={row} report={report.data} to={to} />
    </div>
  </div>;
}
