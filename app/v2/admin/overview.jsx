"use client";
import {useState} from "react";
import {Avatar, BarChart, Button, ButtonLink, ChartCard, ChartFigures} from "@content-ventures/design-system/v3";
import {LayoutDashboard, Search} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can, dollars, needsByAccount, plural, whenAgo} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Failed, Loading} from "./parts";
import {QuickRelease} from "./accounts";
import {CommercialDashboard} from "./commercial-dashboard";
import {OwnerFinanceSummary} from "./internal-finance";
import {OverviewPanels} from "./overview-panels";
import {portfolioChartData} from "../../../lib/admin-dashboard.mjs";
import {clientAccountSearch} from "../../../lib/client-account-search.mjs";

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

// Publish totals and actions atomically only when both cursor chains are complete.
async function readPortfolio(path, {signal}) {
  async function pages(resource) {
    const items = new Map(), seen = new Set();
    let cursor = null;
    do {
      const page = await staffRequest(resource + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""), {signal});
      for (const row of page.items) items.set(row.id, row);
      cursor = page.nextCursor;
      if (cursor !== null && (typeof cursor !== "string" || !cursor || seen.has(cursor))) {
        throw new Error("Não foi possível carregar a carteira completa.");
      }
      seen.add(cursor);
    } while (cursor);
    return {items:[...items.values()]};
  }
  const [accounts, attention] = await Promise.all([pages(path), pages("attention")]);
  return {accounts, attention};
}

function Panorama({session}) {
  const portfolio = useStaffRead("companies", 0, readPortfolio), [quick, setQuick] = useState(null), role = session.staff.role;
  if (portfolio.error) return <Failed error={portfolio.error} retry={portfolio.retry} />;
  if (!portfolio.data || portfolio.loading) return <Loading label="Carregando a visão geral…" />;
  const {accounts:{items:list},attention} = portfolio.data;
  const spent = list.reduce((sum, x) => sum + Number(x.ai.spentMicros), 0), groups = needsByAccount(list, attention);
  return <div className={css.page}>
    {quick && <QuickRelease id={quick} close={() => setQuick(null)} done={() => {setQuick(null);portfolio.retry();}} />}
    <ChartCard titleAs="h2" title="Situação das contas" description="Distribuição atual da carteira de clientes"
      actions={<ButtonLink size="sm" variant="ghost" href="#contas?vista=todas">Ver todas as contas</ButtonLink>}
      figures={<ChartFigures items={[{label:"Empresas na carteira",value:list.length}, {label:"Pedidos e problemas",value:groups.length,color:groups.length ? "amber" : "green"}, {label:"IA no mês",value:dollars(String(spent))}]} />}>
      <BarChart label="Empresas por situação da conta" data={portfolioChartData(list)} series={[{key:"companies",label:"Empresas",color:"green"}]} orientation="horizontal" height={240} values="all" format={value => value.toLocaleString("pt-BR")} />
    </ChartCard>
    <Needs groups={groups} role={role} onRelease={setQuick} />
  </div>;
}

/** Graphs describe the operation; account issues retain their direct resolution actions. */
export function Overview({session, route = ""}) {
  return <DetailPage icon={LayoutDashboard} title="Visão geral" description={session.staff.role === "owner" ? "Resultados da empresa, financeiro, CRM e operação da Zoe." : "Sua central de gestão de clientes e do CRM compartilhado da equipe."}
    actions={<Button icon={Search} variant="secondary" onClick={() => window.dispatchEvent(new Event(clientAccountSearch))}>Acessar conta de um cliente</Button>}>
    <CommercialDashboard />
    {session.staff.role === "owner" && <><OwnerFinanceSummary /><OverviewPanels route={route} /><Panorama session={session} /></>}
  </DetailPage>;
}
