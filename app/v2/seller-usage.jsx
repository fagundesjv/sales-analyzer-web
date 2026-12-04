"use client";
import {useEffect, useMemo, useState} from "react";
import {CalendarDays, Trophy} from "lucide-react";
import {Avatar, Button, ButtonLink, DataTable, Meter} from "@content-ventures/design-system/v3";
import {inboxHref} from "../../lib/inbox";
import {contactName} from "../../lib/contact-name.mjs";
import {useV2Page, v2Request} from "../../lib/v2-client";
import {DetailSection} from "../../src/ui/os/detail";
import {EmptyState} from "../../src/ui/os/empty-state";
import {DirectoryPager, useDirectoryPage} from "../directory";
import {CursorNav, ReadState} from "./read-state";
import css from "./settings.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const count = value => Number.isSafeInteger(value) && value >= 0;
const cents = value => typeof value === "string" && /^\d+$/.test(value) ? BigInt(value) : null;
function currency(value) {
  const amount = typeof value === "bigint" ? value : cents(value);
  if (amount === null) return "A apurar";
  return "R$ " + integers.format(amount / 100n) + "," + String(amount % 100n).padStart(2,"0");
}
const number = value => count(value) ? integers.format(value) : "A apurar";
const wins = value => count(value) ? integers.format(value) + (value === 1 ? " ganho" : " ganhos") : "A apurar";

function RecordedWins({items, whole}) {
  // The API proves who recorded each sale, never who handled a shared line. Order and bars need the whole team in hand.
  const rows = whole ? [...items].sort((a,b) => {
    const left = cents(a.recordedAmountCents) ?? -1n, right = cents(b.recordedAmountCents) ?? -1n;
    return left === right ? a.name.localeCompare(b.name,"pt-BR") : left < right ? 1 : -1;
  }) : items;
  const best = whole ? Number(cents(rows[0]?.recordedAmountCents) ?? 0n) : 0;
  const list = useDirectoryPage(rows,[10]);
  return <>
    <div className={css.recorded}><DataTable label="Ganhos registrados e confirmados no mês" stack={false} rows={list.rows}
      rowKey={member => member.userId} columns={[
        {key:"person",header:"Registrado por",pinned:true,render:member => <span className={css.person}>
          <Avatar name={member.name} size="sm" decorative /><span><strong>{member.name}</strong><small>{wins(member.recordedWins)}</small></span></span>},
        {key:"wins",header:"Ganhos",numeric:true,render:member => number(member.recordedWins)},
        {key:"amount",header:"Valor confirmado",numeric:true,render:member => <span className={css.amount}>
          <b>{currency(member.recordedAmountCents)}</b>
          {best > 0 && <Meter size="sm" label={"Valor registrado por " + member.name} max={best}
            value={Number(cents(member.recordedAmountCents) ?? 0n)} />}</span>},
      ]} /></div>
    {list.pages > 1 && <DirectoryPager list={list} noun="pessoas" />}
  </>;
}

const day = new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"short",timeZone:"UTC"});
// The API counts months in UTC, and so does this list.
const monthOf = stamp => stamp && Number.isFinite(Date.parse(stamp)) ? new Date(stamp).toISOString().slice(0,7) : null;
const wonPages = 5;

// Won conversations have no month in the API, so all of them are read before any is listed.
function useWonConversations(context) {
  const [tick,setTick] = useState(0);
  const request = useMemo(() => ({context}),[context,tick]);
  const [state,setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      const items = [];
      let cursor = null;
      for (let page = 0; page < wonPages; page++) {
        const result = await v2Request("conversations?outcome=won&limit=100" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
          {context:request.context,signal:controller.signal});
        items.push(...result.items);
        cursor = result.nextCursor;
        if (!cursor) break;
      }
      return {items,whole:!cursor};
    }
    read().then(data => {if (!controller.signal.aborted) setState({request,data});},
      error => {if (!controller.signal.aborted) setState({request,error});});
    return () => controller.abort();
  },[request]);
  const current = state.request === request;
  return {data:current ? state.data : undefined, error:current ? state.error : undefined, loading:!current,
    retry:() => setTick(t => t + 1)};
}

// Only the exact sales counted by the card: recorded by this person, confirmed in this month, same count and same value.
function salesOf(member, period, {items, whole}) {
  if (!whole) return null;
  const sales = items.filter(({outcome}) => outcome?.status === "won" && outcome.recordedBy === member.userId &&
    monthOf(outcome.confirmedAt) === period);
  if (sales.length !== member.recordedWins || !sales.every(({outcome}) => Number.isSafeInteger(outcome.amountCents))) return null;
  const total = sales.reduce((sum,{outcome}) => sum + BigInt(outcome.amountCents),0n);
  return total === cents(member.recordedAmountCents) ?
    sales.sort((a,b) => Date.parse(b.outcome.confirmedAt) - Date.parse(a.outcome.confirmedAt)) : null;
}

function SalesTable({rows}) {
  const list = useDirectoryPage(rows,[10]);
  return <>
    <div className={css.recorded}><DataTable label="Vendas que registrei, confirmadas no mês" stack={false} rows={list.rows}
      rowKey={item => item.id} columns={[
        {key:"conversation",header:"Conversa",pinned:true,render:item => <a className={css.sale} href={inboxHref(item.id)}>
          <strong>{contactName(item)}</strong><small>{day.format(new Date(item.outcome.confirmedAt))}</small></a>},
        {key:"date",header:"Confirmada em",render:item => day.format(new Date(item.outcome.confirmedAt))},
        {key:"amount",header:"Valor",numeric:true,render:item => <span className={css.amount}>
          <b>{currency(BigInt(item.outcome.amountCents))}</b></span>},
      ]} /></div>
    {list.pages > 1 && <DirectoryPager list={list} noun="vendas" />}
  </>;
}

function OwnSales({member, period, context}) {
  const read = useWonConversations(context);
  return <ReadState read={read}>{data => {
    const rows = salesOf(member,period,data);
    return rows ? <SalesTable rows={rows} /> :
      <div><ButtonLink href="#resultados" variant="secondary" size="sm">Ver vendas em Ganhos</ButtonLink></div>;
  }}</ReadState>;
}

function OwnUsage({member, period, context, past, showCurrent}) {
  if (member.recordedWins === 0) return past ? <EmptyState size="page" icon={CalendarDays} preview="gains"
      title="Sem ganhos confirmados neste mês" description="Nenhuma venda registrada por você foi confirmada nesse período."
      action={<Button variant="primary" onClick={showCurrent}>Ver mês atual</Button>} /> :
    <EmptyState size="page" icon={Trophy} preview="gains" title="Nenhum ganho confirmado neste mês"
      description="Registre a venda na conversa. Ela aparece aqui depois que o gestor confirma."
      action={<ButtonLink href="#entrada" variant="primary">Abrir conversas</ButtonLink>} />;
  return <DetailSection title="Meus ganhos registrados">
    <dl className={css.ownWins} aria-label="Meus resultados no mês">
      <div><dt>Valor confirmado</dt><dd>{currency(member.recordedAmountCents)}</dd></div>
      <div><dt>Ganhos confirmados</dt><dd>{number(member.recordedWins)}</dd></div>
    </dl>
    <OwnSales member={member} period={period} context={context} />
  </DetailSection>;
}

export function SellerUsage({session, context, period, quiet, past, showCurrent}) {
  const manager = session.workspace.role === "manager";
  const page = useV2Page("usage/sellers?period=" + period,context,0,100);
  const valid = result => result?.workspaceId === session.workspace.id && result.period === period &&
    result.attribution?.wins === "recorded_by" && Array.isArray(result.items) && result.items.every(member =>
      member && typeof member.userId === "string" && typeof member.name === "string" && (manager || member.userId === session.user.id));
  const items = page.data && valid(page.data) ? page.data.items : [];
  const whole = !page.previous && !page.next;
  // A month without analyses shows one empty state. Wins recorded by hand still deserve their list,
  // and only a confirmed read of the whole team can tell there were none.
  const unread = page.error || (page.data && !valid(page.data));
  if (quiet && whole && !unread && !items.some(member => member.recordedWins > 0)) return null;
  const total = whole && items.length > 0 && items.every(member => count(member.recordedWins) && cents(member.recordedAmountCents) !== null) ?
    items.reduce((sum,member) => ({wins:sum.wins + member.recordedWins,amount:sum.amount + cents(member.recordedAmountCents)}),
      {wins:0,amount:0n}) : null;
  const mismatch = <p role="alert">Não foi possível confirmar a atribuição destes dados.</p>;
  if (!manager) return <ReadState read={page}>{result => !valid(result) ? mismatch :
    !result.items[0] ? <p className={css.note}>Nenhum registro disponível para você neste mês.</p> :
    <OwnUsage member={result.items[0]} period={period} context={context} past={past} showCurrent={showCurrent} />}</ReadState>;
  return <DetailSection title="Ganhos registrados pela equipe"
    meta={total ? currency(total.amount) + " confirmados · " + wins(total.wins) : undefined}>
    <ReadState read={page}>{result => !valid(result) ? mismatch :
      result.items.length ? <RecordedWins items={result.items} whole={whole} /> :
        <p className={css.note}>Nenhuma pessoa visível neste período.</p>}</ReadState>
    <CursorNav page={page} label="Páginas de uso por vendedor" />
  </DetailSection>;
}
