"use client";
import {useState} from "react";
import {Avatar, Button, ButtonLink} from "@content-ventures/design-system/v3";
import {LayoutDashboard} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffRead} from "../../../lib/staff-client";
import {accessText, can, dollars, linesText, needsByAccount, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Failed, Loading, State} from "./parts";
import {QuickRelease} from "./accounts";
import {OverviewPanels} from "./overview-panels";

/** The right action for a problem, in its row: release or renew in a dialog, or the page where it is settled. */
function Remedy({item, role, onRelease}) {
  return item.action.release ? (can(role, "money") && <Button size="sm" variant="secondary" onClick={() => onRelease(item.companyId)}>{item.action.label}</Button>) :
    <ButtonLink size="sm" variant="secondary" href={item.action.hash}>{item.action.label}</ButtonLink>;
}
const sinceOf = item => item.since && item.kind !== "expired" ? " · " + whenAgo(item.since) : "";

/** What needs a person: one line per account, with the problem that settles the most; the others behind a "+N". The most costly to wait first. */
function Needs({groups, role, onRelease}) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = id => setOpen(old => {const next = new Set(old);next.has(id) ? next.delete(id) : next.add(id);return next;});
  return <section className={css.card} aria-label="Precisam de você">
    <header className={css.cardHead}><h2>Precisam de você</h2><small>{plural(groups.length, "conta", "contas")}</small></header>
    {groups.length === 0 ? <p className={css.emptyLine}>Nada pedindo você agora. As contas estão em dia.</p> :
      <ul className={css.rowsList} aria-label="Contas que precisam de você">{groups.map(group => <li key={group.companyId} className={css.groupItem}>
        <div className={css.rowItem}>
          <span className={css.face}><Avatar name={group.company} decorative /></span>
          <span className={css.who}><a className={css.name} href={"#contas/" + group.companyId}>{group.company}</a>
            <small><span className={css.problem} data-tone={group.primary.tone === "amber" ? "amber" : undefined}>{group.primary.text}</span>{sinceOf(group.primary)}</small></span>
          <span className={css.rowEnd}>
            {group.others.length > 0 && <Button size="sm" variant="ghost" aria-expanded={open.has(group.companyId)} aria-label={"Mais " + plural(group.others.length, "problema", "problemas") + " de " + group.company} onClick={() => toggle(group.companyId)}>+{group.others.length}</Button>}
            <Remedy item={group.primary} role={role} onRelease={onRelease} /></span>
        </div>
        {open.has(group.companyId) && <ul className={css.subList} aria-label={"Outros problemas de " + group.company}>{group.others.map(item => <li key={item.id} className={css.subRow}>
          <span className={css.who}><small><span className={css.problem} data-tone={item.tone === "amber" ? "amber" : undefined}>{item.text}</span>{sinceOf(item)}</small></span>
          <span className={css.rowEnd}><Remedy item={item} role={role} onRelease={onRelease} /></span></li>)}</ul>}
      </li>)}</ul>}
  </section>;
}

function Panorama({session}) {
  const everyone = useStaffRead("companies"), attention = useStaffRead("attention"), [quick, setQuick] = useState(null), role = session.staff.role;
  const list = everyone.data?.items ?? [], partial = !!everyone.data?.nextCursor;
  if (everyone.error && !everyone.data) return <Failed error={everyone.error} retry={everyone.retry} />;
  if (!everyone.data) return <Loading label="Carregando a visão geral…" />;
  const count = situation => list.filter(x => x.situation === situation).length;
  const connected = list.reduce((sum, x) => sum + x.lines.connected, 0), total = list.reduce((sum, x) => sum + x.lines.total, 0), out = total - connected;
  const spent = list.reduce((sum, x) => sum + Number(x.ai.spentMicros), 0), groups = needsByAccount(list, attention.data), asked = groups.filter(group => group.primary.kind === "request").length;
  return <div className={css.page}>
    {quick && <QuickRelease id={quick} close={() => setQuick(null)} done={() => {setQuick(null);everyone.retry();attention.retry();}} />}
    <StatTiles label="Operação das contas" columns={4} items={[
      {id:"companies", label:"Empresas", value:list.length + (partial ? "+" : ""), caption:[count("trial") + " em teste", count("invoiced") + " faturadas", count("expired") + " vencidas"].join(" · "), href:"#contas?vista=todas"},
      {id:"lines", label:"WhatsApps conectados", value:total ? connected + " de " + total : "nenhum", caption:out > 0 ? plural(out, "desconectado", "desconectados") : "todos conectados", warn:out > 0, href:"#contas"},
      {id:"needs", label:"Pedidos e problemas", value:groups.length, caption:groups.length ? plural(asked, "pedido", "pedidos") + " · " + plural(groups.length - asked, "com problema", "com problemas") : "contas em dia", warn:groups.length > 0},
      {id:"ai", label:"IA no mês", value:dollars(String(spent)), caption:partial ? "nas primeiras 50 contas" : "soma das contas"},
    ]} />
    <Needs groups={groups} role={role} onRelease={setQuick} />
    <section className={css.card} aria-label="Contas">
      <header className={css.cardHead}><h2>Contas</h2><small>{list.length}{partial ? "+" : ""} {list.length === 1 ? "conta" : "contas"}</small></header>
      <ul className={css.rowsList} aria-label="Lista de contas da visão geral">{list.slice(0, 8).map(company => <li key={company.id}>
        <a className={css.rowItem} href={"#contas/" + company.id}>
          <span className={css.face}><Avatar name={company.name} decorative /></span>
          <span className={css.who}><span className={css.name}>{company.name}</span><small>{accessText(company)} acessos · {linesText(company)} WhatsApps · IA {dollars(company.ai.spentMicros)}</small></span>
          <span className={css.rowEnd}><State company={company} /></span></a></li>)}</ul>
      <p className={css.emptyLine}><a href="#contas?vista=todas">Ver todas as contas</a></p>
    </section>
  </div>;
}

/**
 * The overview of the operation, the V1's (the period, the numbers, the health now, the volume, the composition, what runs, what happened), and under it what the V2 keeps for the
 * accounts: the four numbers of the companies, what needs a person, and the accounts. The results of every account are in Contas.
 */
export function Overview({session, route = ""}) {
  return <DetailPage icon={LayoutDashboard} title="Visão geral" description="Atualizado agora.">
    <OverviewPanels route={route} />
    <h2 className={css.sectionTitle}>Contas da equipe</h2>
    <Panorama session={session} />
  </DetailPage>;
}
