"use client";
import {useState} from "react";
import {Avatar, Card, ChartCard, ChartFigures, SearchField, StatCard} from "@content-ventures/design-system/v3";
import {Building2, CreditCard, RefreshCw, SearchX, Smartphone, Sparkles, UserX} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {Pills} from "../../../src/ui/os/pills";
import {clock, deskQuery, deskViews, plural, viewOf, whenAgo} from "../../../lib/staff-rules.mjs";
import {boardOf, byTier, cut, healthOf, filters, groups, kindWords, linesOf, planOf, reais, zoeOf} from "../../../lib/painel-rules.mjs";
import {Failed, Loading, MoreMenu} from "./parts";
import {useEveryMinute} from "./desk";
import {useWholeDesk} from "./mesa";
import css from "./painel.module.css";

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
  return "contas/painel" + (s ? "?" + s : "");
}

/** One account in a line: who it is, its health and the four things the team watches (WhatsApp, Zoe, conversations, plan), then who looks after it. */
function Row({row, now}) {
  const a = row.account, lines = linesOf(a), zoe = zoeOf(a), plan = planOf(a, now), health = healthOf(row), n = a.numbers;
  return <li className={css.row}>
    <a className={css.who} href={"#contas/" + a.id}>
      <Avatar size="sm" name={a.name} />
      <span><b>{a.name}</b><small>{a.owner.name}{a.owner.phone ? " · " + a.owner.phone : ""}</small></span>
    </a>
    <span className={css.cell} data-col="saude" title={health.title || undefined}><Dot tone={health.tone} /><span><b>{health.word}</b><small>{health.detail}</small></span></span>
    <span className={css.cell} data-col="whatsapp"><Dot tone={lines.tone} /><span><b>{lines.text}</b><small>{a.whatsapps.length === 1 ? "WhatsApp" : "WhatsApps"}</small></span></span>
    <span className={css.cell} data-col="zoe"><Dot tone={zoe.tone} /><span><b>{zoe.word}</b><small>{zoe.readingAt ? "leu " + whenAgo(zoe.readingAt, now) : "nenhuma leitura"}</small></span></span>
    <span className={css.cell} data-col="conversas"><span><b className={n?.valorEmRiscoCents ? css.risk : undefined}>{n ? (n.valorEmRiscoCents ? reais(n.valorEmRiscoCents) + " em risco" : plural(n.esperando, "esperando", "esperando")) : "—"}</b>
      <small>{n ? (n.esperandoMais30 ? n.esperandoMais30 + " há mais de 30 min" : plural(n.conversas, "conversa", "conversas") + " no dia") : "sem números ainda"}</small></span></span>
    <span className={css.cell} data-col="plano"><Dot tone={plan.tone} /><span><b>{plan.word}</b><small>{plan.detail || "—"}</small></span></span>
    <span className={css.cell} data-col="gerente"><span><b>{a.managerName ?? "Sem gerente"}</b><small>{"dono: " + whenAgo(a.owner.lastSignInAt, now)}</small></span></span>
    <span className={css.actions}>
      <a className={css.textLink} href={"#contas/" + a.id}>Abrir</a>
      <MoreMenu label={"Ações de " + a.name} sections={[{items:[
        {label:"Ver conversas", onSelect:() => {window.location.hash = "contas/" + a.id;}},
        {label:"Ficha da conta", onSelect:() => {window.location.hash = "contas/" + a.id + "/resumo";}},
        {label:"WhatsApps", onSelect:() => {window.location.hash = "contas/" + a.id + "/whatsapps";}},
        {label:"Plano", onSelect:() => {window.location.hash = "contas/" + a.id + "/plano";}},
        {label:"Pessoas e acesso", onSelect:() => {window.location.hash = "contas/" + a.id + "/pessoas";}},
      ]}]} />
    </span>
  </li>;
}

/**
 * "Painel das contas": the team's board of the Zoe customers. Four cards say where to act (WhatsApp, Zoe, plan, relationship), the chart shows the wallet
 * by health, and the list has one quiet line per account with the things the team watches; a card, a tier or a search cuts the list. Same data as the desk.
 */
export function Painel({session, here}) {
  const role = session.staff.role, p = here.params, view = viewOf(p.get("vista"), role), tier = p.get("faixa") ?? "todas", group = p.get("grupo") ?? "", manager = p.get("gerente") ?? "";
  const [typed, setTyped] = useState(p.get("q") ?? "");
  const read = useWholeDesk(deskQuery({view, q:""}, role));
  useEveryMinute(read);
  const data = read.data, rows = data?.items ?? [], now = data ? Date.parse(data.now) : Date.now();
  const go = next => {window.location.hash = boardHash({view, tier, group, manager, q:typed, ...next}, role);};
  const board = boardOf(rows), shown = byTier(cut(rows, {tier, group, manager, q:typed}));
  const chosen = groups.find(g => g.id === group);
  return <DetailPage icon={Building2} title="Painel das contas"
    description={data ? plural(board.total, "conta", "contas") + " · atualizado às " + clock(data.now) + " · se atualiza a cada minuto" : "Saúde, WhatsApp, Zoe e plano de cada cliente"}
    actions={<IconAction type="button" aria-label="Atualizar o painel" disabled={read.loading} onClick={read.retry}><RefreshCw size={15} aria-hidden="true" /></IconAction>}
    tabs={<div className={css.scroll}><Pills size="sm" label="Carteira" value={view} onChange={value => go({view:value})} items={deskViews.map(x => ({value:x.id, label:x.label}))} /></div>}>
    {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando as contas…" /> : <div className={css.page}>
      <section className={css.cards} aria-label="Onde agir">
        {groups.map(g => {
          const Icon = groupIcon[g.id], count = board.byGroup[g.id];
          return <StatCard key={g.id} icon={Icon} tone={count ? g.tone : "gray"} title={g.label} value={String(count)}
            breakdown={g.kinds.filter(k => board.kinds[k]).slice(0, 2).map(k => ({label:kindWords[k], value:board.kinds[k]}))} href={"#" + boardHash({view, tier:"todas", group:group === g.id ? "" : g.id, manager, q:typed}, role)}
            footer={count ? (group === g.id ? "Mostrando na lista · tirar o filtro" : "Ver " + plural(count, "conta", "contas")) : "Nenhuma conta"} />;
        })}
      </section>
      <section className={css.hero}>
        <ChartCard title="Saúde da carteira" titleAs="h2" description="Agir agora tem algo grave; acompanhar tem algo pendente. Clique num gerente para ver a carteira dele."
          figures={<ChartFigures items={[
            {label:"Agir agora", value:String(board.tiers.agir), color:"red"},
            {label:"Acompanhar", value:String(board.tiers.acompanhar), color:"amber"},
            {label:"Em dia", value:String(board.tiers.em_dia), color:"green"},
          ]} />}>
          <ol className={css.managers} aria-label="Contas por gerente">
            {board.managers.map(m => {
              const total = m.agir + m.acompanhar + m.em_dia;
              return <li key={m.name}><a href={"#" + boardHash({view, tier, group, manager:manager === m.name ? "" : m.name, q:typed}, role)} aria-current={manager === m.name ? "true" : undefined}>
                <Avatar size="sm" name={m.name} />
                <span className={css.mName}><b>{m.name}</b><small>{plural(total, "conta", "contas")}</small></span>
                <span className={css.bar} aria-hidden="true">{["agir", "acompanhar", "em_dia"].map(t => m[t] ? <i key={t} data-tier={t} style={{flexGrow:m[t]}} /> : null)}</span>
                <span className={css.mNums}><b className={m.agir ? css.risk : undefined}>{m.agir}</b> agir · {m.acompanhar} acompanhar · {m.em_dia} em dia</span>
              </a></li>;
            })}
          </ol>
        </ChartCard>
        <Card padding="lg" className={css.talk}>
          <span className={css.kicker}>Conversas agora</span>
          <b className={css.big}>{reais(board.atRiskCents)}</b>
          <small className={css.muted}>em risco em {plural(board.atRisk, "conversa", "conversas")} das contas em operação</small>
          <ul className={css.facts}>
            <li><span>Clientes esperando resposta</span><b>{board.waiting}</b></li>
            <li><span>Esperando há mais de 30 min</span><b className={board.late ? css.risk : undefined}>{board.late}</b></li>
            <li><span>Contas em operação</span><b>{board.live} de {board.total}</b></li>
            <li><span>Contas sem leitura ainda</span><b>{board.unread}</b></li>
          </ul>
        </Card>
      </section>
      <Card padding="none" className={css.list}>
        <div className={css.toolbar}>
          <div className={css.scroll}><Pills size="sm" label="Faixa" value={tier} onChange={value => go({tier:value})}
            items={filters.map(f => ({value:f.value, label:f.label + " · " + (f.value === "todas" ? board.total : board.tiers[f.value])}))} /></div>
          <SearchField size="sm" label="Buscar conta" placeholder="Empresa, dono ou gerente" value={typed} onValueChange={setTyped} maxLength={80} />
        </div>
        {manager ? <p className={css.cut}>Carteira de {manager} · {plural(shown.length, "conta", "contas")} <a className={css.textLink} href={"#" + boardHash({view, tier, group, q:typed}, role)}>Tirar o filtro</a></p> : null}
        {chosen ? <p className={css.cut}><Dot tone={chosen.tone} /> {chosen.label} · {plural(shown.length, "conta", "contas")} <a className={css.textLink} href={"#" + boardHash({view, tier, group:"", manager, q:typed}, role)}>Tirar o filtro</a></p> : null}
        <div className={css.head} aria-hidden="true"><span>Conta</span><span>Saúde</span><span>WhatsApp</span><span>Zoe</span><span>Conversas</span><span>Plano</span><span>Gerente</span><span /></div>
        {shown.length ? <ol className={css.rows} aria-label="Contas">{shown.map(row => <Row key={row.account.id} row={row} now={now} />)}</ol> :
          <div className={css.pad}><EmptyState icon={SearchX} title="Nenhuma conta neste recorte" description="Mude a faixa, o filtro ou a busca." /></div>}
      </Card>
    </div>}
  </DetailPage>;
}
