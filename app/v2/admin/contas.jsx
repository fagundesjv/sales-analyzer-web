"use client";
import {useEffect, useState} from "react";
import {Avatar, Button, SearchField, Segmented, Tabs} from "@content-ventures/design-system/v3";
import {Building2, CreditCard, Hourglass, Plus, SearchX, Smartphone, Sparkles, TriangleAlert, UserPlus, UserX, Users, Wallet, X} from "lucide-react";
import {CentralPage} from "./central-page";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useStaffRead} from "../../../lib/staff-client";
import {can, peopleRoles, plural, viewOf, viewsFor, whenAgo} from "../../../lib/staff-rules.mjs";
import {counted, mayOpen, onlyMine} from "../../../lib/staff-roles.mjs";
import {riskRows, shortReais, waitingMoney, walletOf} from "../../../lib/hoje-rules.mjs";
import {boardOf, byTier, cut, healthOf, groups, kindTitle, linesOf, planOf, reais, tierWords, zoeOf} from "../../../lib/painel-rules.mjs";
import {clientAccessRows} from "../../../lib/client-account-search.mjs";
import {peopleText} from "../../../lib/users-rules.mjs";
import {AccountAccess} from "./account-access";
import {NewCompany} from "./accounts";
import {CreateUser} from "./users-create";
import {Failed, Loading} from "./parts";
import {useCounting, useEveryMinute} from "./desk";
import {useDesk, usePeopleFound} from "./scope";
import {Band, Cell, Chip, Columns, Segments, problemIcon} from "./central-charts";
import {CompanyFace} from "./face";
import css from "./contas.module.css";

/** The page of the accounts and its three parts: the companies, everyone who enters them, and who of the team looks after each. */
const parts = [{value:"empresas", label:"Clientes", icon:Building2, href:"contas"}, {value:"pessoas", label:"Pessoas", icon:Users, href:"contas/pessoas"}, {value:"carteiras", label:"Carteiras", icon:Wallet, href:"contas/carteiras"}];
export function AccountsPage({current, role, actions, onMade, children}) {
  const [making, setMaking] = useState(null), [note, setNote] = useState(null), operate = can(role, "operate"), mine = onlyMine(role), open = parts.filter(x => mayOpen(role, x.href));
  return <CentralPage title="Clientes" actions={<>{actions}{operate && <>{!mine && <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setMaking("person")}>Nova pessoa</Button>}<Button size="sm" variant="primary" icon={Plus} onClick={() => setMaking("company")}>Novo cliente</Button></>}</>}
    tabs={open.length > 1 ? <Tabs label="Partes dos clientes" size="sm" value={current} items={open.map(({href, ...x}) => x)} onChange={value => {window.location.hash = parts.find(x => x.value === value).href;}} /> : undefined}>
    {note && <p className={css.note} role="status">{note}</p>}
    {children}
    {making === "company" && <NewCompany close={() => setMaking(null)} />}
    {making === "person" && <CreateUser role={role} close={() => setMaking(null)} done={message => {setNote(message);onMade?.();}} />}
  </CentralPage>;
}

const groupIcon = {whatsapp:Smartphone, zoe:Sparkles, plano:CreditCard, relacao:UserX};
const Dot = ({tone}) => <i className={css.dot} data-tone={tone} aria-hidden="true" />;
/** The address of the board keeps its view, tier, group and search, so a link or a refresh opens the same cut. */
function boardHash({view, tier, group, manager, q}, role) {
  const p = new URLSearchParams();
  if (view && view !== viewOf("", role)) p.set("vista", view);
  if (tier && tier !== "todas") p.set("faixa", tier);
  if (group) p.set("grupo", group);
  if (manager) p.set("gerente", manager);
  if ((q ?? "").trim()) p.set("q", q.trim());
  const s = p.toString();
  return "contas" + (s ? "?" + s : "");
}

/** One account in a line. The line opens its file, and each thing in it opens the page of that thing: its people, its WhatsApps, its conversations, its plan. */
function Row({row, now, most, members, onEnter}) {
  const a = row.account, zoe = zoeOf(a), plan = planOf(a, now), health = healthOf(row), risk = a.numbers?.valorEmRiscoCents ?? 0, waiting = a.numbers?.esperando ?? 0, at = tab => "#contas/" + a.id + (tab ? "/" + tab : "");
  return <li className={css.row}>
    <a className={css.who} href={at("")} title={[a.owner.name, a.owner.phone, a.managerName && "responsável: " + a.managerName].filter(Boolean).join(" · ")}><CompanyFace name={a.name} size="md" /><span><b>{a.name}</b><small>{a.owner.name}</small></span></a>
    <span className={css.cell} data-col="saude" title={health.title || undefined}>{row.issues.length ? <><span className={css.icons} aria-hidden="true">{row.issues.slice(0, 3).map(i => <Chip key={i.kind + i.title} size="sm" icon={problemIcon(i.kind)} hue={i.severity === "alta" ? "red" : "amber"} />)}</span><b>{health.word}</b></> : <><Dot tone={health.tone} />{health.word}</>}</span>
    <span className={css.cell} data-col="gerente">{a.managerName ?? <em>sem responsável</em>}</span>
    <a className={css.cell} data-col="pessoas" href={at("pessoas")} aria-label={"Pessoas de " + a.name} title={members ? peopleText(members) + (members.activeMembers14d === null ? "" : " · " + members.activeMembers14d + " usaram em 14 dias") : undefined}><Users size={14} aria-hidden="true" />{members?.members ?? "—"}</a>
    <a className={css.cell} data-col="whatsapp" href={at("whatsapps")} aria-label={"WhatsApps de " + a.name + ": " + linesOf(a).text + " conectados"} title={linesOf(a).text + " conectados"}><span className={css.lines} aria-hidden="true">{a.whatsapps.length ? a.whatsapps.map((w, i) => <i key={i} data-on={w.connected ? "" : undefined} />) : "—"}</span></a>
    <span className={css.cell} data-col="zoe" title={zoe.readingAt ? "Leu " + whenAgo(zoe.readingAt, now) : "Nenhuma leitura"}><Dot tone={zoe.tone} />{zoe.word}</span>
    <a className={css.money} data-col="conversas" href={at("conversas")} aria-label={"Conversas de " + a.name + (risk ? ": " + reais(risk) + " sem resposta" : waiting ? ": " + plural(waiting, "cliente esperando", "clientes esperando") : "")}>{risk ? <><span aria-hidden="true"><i style={{width:100 * risk / most + "%"}} /></span><b>{shortReais(risk)}</b></> : waiting ? <b>{waiting} esperando</b> : <small>{a.numbers ? "nada" : "—"}</small>}</a>
    <a className={css.cell} data-col="plano" href={at("plano")} aria-label={"Plano de " + a.name + ": " + plan.word} title={plan.detail || undefined}><Dot tone={plan.tone} />{plan.word}</a>
    <span className={css.actions}>{a.situation !== "suspended" && <Button size="sm" variant="secondary" aria-label={"Entrar em " + a.name} onClick={() => onEnter({companyId:a.id})}>Entrar</Button>}</span>
  </li>;
}
/** The people a search finds, under the companies it finds: one search for both. */
function FoundPeople({q, onEnter}) {
  const read = usePeopleFound({q}), rows = clientAccessRows(read.data?.items ?? []);
  if (read.error && !read.data) return <Failed error={read.error} retry={read.retry} />;
  if (!read.data) return <Loading label="Procurando pessoas…" />;
  if (!rows.length) return null;
  return <section className={css.list} aria-label="Pessoas encontradas"><h2 className={css.found}>Pessoas <small>{read.data.total}</small></h2>
    <ul className={css.rows}>{rows.map(({key, person, company}) => <li key={key} className={css.personRow}>
      <a className={css.who} href={"#usuarios/" + person.id}><Avatar size="sm" name={person.name} decorative /><span><b>{person.name}</b><small>{person.email}</small></span></a>
      <a className={css.cell} href={"#contas/" + company.id}>{company.name}</a><span className={css.cell}>{peopleRoles[company.role]}</span>
      <span className={css.actions}>{person.account !== "blocked" && <Button size="sm" variant="secondary" aria-label={"Entrar como " + person.name + " em " + company.name} onClick={() => onEnter({companyId:company.id, preset:{place:"inicio", personId:person.id}})}>Entrar</Button>}</span></li>)}</ul></section>;
}

/**
 * The companies: one search for a company or a person, how the wallet stands, what is stopped and where the money waits (each cuts the list), and one line per account.
 * The search is the first line of the list, so what is found shows right under it.
 */
export function Board({session, here}) {
  const role = session.staff.role, p = here.params, view = viewOf(p.get("vista"), role), tier = p.get("faixa") ?? "todas", group = p.get("grupo") ?? "", manager = p.get("gerente") ?? "";
  const [typed, setTyped] = useState(p.get("q") ?? ""), [asked, setAsked] = useState(typed.trim()), [enter, setEnter] = useState(null);
  useEffect(() => {const wait = setTimeout(() => setAsked(typed.trim()), 250);return () => clearTimeout(wait);}, [typed]);
  const read = useDesk(session, view), views = viewsFor(role), mine = views.length === 1, users = useStaffRead("users?days=30"), membersOf = new Map((users.data?.companies ?? []).map(x => [x.id, x]));
  useEveryMinute(read);useCounting(read, read.data?.pending);
  const data = read.data, rows = data?.items ?? [], now = data ? Date.parse(data.now) : Date.now(), cutTo = next => "#" + boardHash({view, tier, group, manager, q:typed, ...next}, role);
  // The address keeps the search, so coming back from an account comes back to the same list.
  useEffect(() => {const target = cutTo({q:asked});if (window.location.hash !== target) window.history.replaceState(null, "", target);}, [asked]);
  const go = next => {window.location.hash = cutTo(next);};
  const board = boardOf(rows), shown = byTier(cut(rows, {tier, group, manager, q:typed})), wallet = walletOf(rows), risks = riskRows(rows, 5), chosen = groups.find(g => g.id === group), searching = asked.length > 1;
  const money = data ? waitingMoney(data) : null, most = Math.max(1, ...rows.map(r => r.account.numbers?.valorEmRiscoCents ?? 0)), cuts = [tierWords[tier], chosen?.label, manager && "Carteira de " + manager].filter(Boolean);
  return <AccountsPage current="empresas" role={role} onMade={read.retry}>
    {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando os clientes…" /> : <div className={css.page} data-fill="">
      <div className={css.where}><Band label="Onde agir">
        <Cell icon={Building2} hue="blue" label="Carteira" value={wallet.total} unit={wallet.total === 1 ? "cliente" : "clientes"}><Segments label="Saúde da carteira"
          parts={wallet.parts.map(x => ({id:x.id, label:x.label, n:x.n, hue:x.tone, ...(x.id === "parada" ? {} : {on:tier === x.id, off:tier !== "todas" && tier !== x.id, onPick:() => go({tier:tier === x.id ? "todas" : x.id})})}))} /></Cell>
        <Cell span icon={TriangleAlert} hue="amber" label="O que está parado" plain><ul className={css.stuck} aria-label="Clientes por problema">{groups.map(g => {const n = board.byGroup[g.id], kinds = g.kinds.filter(k => board.kinds[k]).map(k => board.kinds[k] + " " + kindTitle[k]).join(", ");
          return <li key={g.id}><a href={cutTo({tier:"todas", group:group === g.id ? "" : g.id})} aria-current={group === g.id ? "true" : undefined} data-none={n ? undefined : ""} title={kinds || "Nenhum cliente"}><Chip icon={groupIcon[g.id]} hue={n ? g.tone : "gray"} /><span>{mine && g.id === "relacao" ? "Cliente sumido" : g.label}</span><b>{n}</b></a></li>;})}</ul></Cell>
        <Cell icon={Hourglass} hue="red" label="Dinheiro sem resposta" value={money.cents === null ? "—" : reais(money.cents)} unit={money.counting ? "contando…" : plural(rows.filter(counted).length, "cliente em operação", "clientes em operação")}><Columns label="Onde o dinheiro espera" hue="red" numbers={false} items={risks.map(r => ({id:r.id, n:r.value, label:r.name + ": " + shortReais(r.value), title:r.name + ": " + shortReais(r.value), href:"#contas/" + r.id + "/conversas"}))} /></Cell>
      </Band></div>
      <section className={css.list} data-fill="" aria-label="Lista de clientes" data-mine={mine ? "" : undefined}>
        <div className={css.toolbar}><div className={css.search}><SearchField label="Buscar cliente ou pessoa" placeholder="Buscar cliente, pessoa ou e-mail" value={typed} onValueChange={setTyped} maxLength={80} /></div>
          {!searching && board.managers.length > 1 && <ol className={css.managers} aria-label="Clientes por responsável">{board.managers.map(m => <li key={m.name}><a href={cutTo({manager:manager === m.name ? "" : m.name})} aria-current={manager === m.name ? "true" : undefined}
            title={m.agir + " agir, " + m.acompanhar + " acompanhar, " + m.em_dia + " em dia"}><b>{m.name} <small>{m.agir + m.acompanhar + m.em_dia}</small></b>
              <span className={css.bar} aria-hidden="true">{["agir", "acompanhar", "em_dia"].map(t => m[t] ? <i key={t} data-tier={t} style={{flexGrow:m[t]}} /> : null)}</span></a></li>)}</ol>}
          {views.length > 1 && <Segmented label="Quais clientes" value={view} onChange={value => go({view:value})} options={views.map(x => ({value:x.id, label:x.label}))} />}</div>
        {searching && <h2 className={css.found}>Clientes <small>{shown.length}</small></h2>}
        {cuts.length > 0 && <p className={css.cut}>{cuts.join(" · ")} · {plural(shown.length, "cliente", "clientes")} <a className={css.textLink} href={cutTo({tier:"todas", group:"", manager:""})}><X size={13} aria-hidden="true" />Tirar o filtro</a></p>}
        {data.pending > 0 && <p className={css.cut} role="status">Contando {plural(data.pending, "cliente", "clientes")}…</p>}
        {shown.length > 0 && <div className={css.head} aria-hidden="true"><span>Cliente</span><span>O que fazer</span><span>Responsável</span><span>Pessoas</span><span>WhatsApps</span><span>Zoe</span><span>Sem resposta</span><span>Plano</span><span /></div>}
        {shown.length ? <ol className={css.rows} aria-label="Clientes">{shown.map(row => <Row key={row.account.id} row={row} now={now} most={most} members={membersOf.get(row.account.id)} onEnter={setEnter} />)}</ol> :
          <div className={css.pad}><EmptyState size="compact" icon={SearchX} title={searching ? "Nenhum cliente com esse nome" : "Nenhum cliente neste recorte"} description={searching ? "Veja abaixo se é o nome de uma pessoa." : "Mude o filtro."} /></div>}
      </section>
      {searching && <FoundPeople q={asked} onEnter={setEnter} />}
    </div>}
    {enter && <AccountAccess {...enter} role={role} close={() => setEnter(null)} />}
  </AccountsPage>;
}
