"use client";
import {useEffect, useMemo, useState} from "react";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can, defaultView} from "../../../lib/staff-rules.mjs";
import {onlyMine} from "../../../lib/staff-roles.mjs";
import {crmQuery} from "../../../lib/crm-work-rules.mjs";
import {clientEntries} from "../../../lib/hoje-rules.mjs";
import {useDesk, usePendings} from "./scope";
import {useCounting, useEveryMinute} from "./desk";

/** Said when someone settles or marks something, so the number of the menu follows at once. */
export const workChanged = "sa-central-work";
/** What waits for a person, for the menu: the clients nobody warned yet. */
export function useWaiting(session) {
  const read = usePendings(session, defaultView(session.staff.role) === "minha" ? "minha" : "equipe", "abertas");
  useEveryMinute(read);
  useEffect(() => {window.addEventListener(workChanged, read.retry);return () => window.removeEventListener(workChanged, read.retry);}, [read.retry]);
  return useMemo(() => ({hoje:clientEntries(read.data?.items ?? []).filter(e => !e.warned).length}), [read.data]);
}

/** A cut of the CRM, whole: the API gives a hundred negotiations at a time, and a late one cannot stay on the second page. */
function useDeals(focus, responsible) {
  const first = useStaffRead(crmQuery({focus, responsible})), data = first.data, [more, setMore] = useState({of:null, items:[]});
  useEffect(() => {
    if (!data || data.total <= data.items.length) return;
    let alive = true;
    (async () => {
      const items = [];
      for (let page = 2; page <= Math.ceil(data.total / 100); page++) items.push(...(await staffRequest(crmQuery({focus, responsible, page}))).items);
      if (alive) setMore({of:data, items});
    })().catch(() => {});
    return () => {alive = false;};
  }, [data]);
  return {items:useMemo(() => [...(data?.items ?? []), ...(data && more.of === data ? more.items : [])], [data, more]), retry:first.retry};
}

/** Everything "Hoje" reads, each part on its own: one that fails does not take the others with it. */
export function useHoje(session, scope) {
  const role = session.staff.role, mine = onlyMine(role) ? session.staff.id : "", pending = usePendings(session, scope, "todas"), desk = useDesk(session, scope === "minha" ? "minha" : "todas");
  const crm = useStaffRead(crmQuery({responsible:mine})), overdue = useDeals("overdue", mine), due = useDeals("today", mine), missing = useDeals("missing", mine), motor = useStaffRead(can(role, "intelligence") ? "motor?span=1h" : null);
  useEveryMinute(pending);useEveryMinute(desk);useEveryMinute(motor);useCounting(desk, desk.data?.pending);
  const deals = useMemo(() => [...new Map([...overdue.items, ...due.items, ...missing.items].map(d => [d.id, d])).values()], [overdue.items, due.items, missing.items]);
  const reloadSales = () => {crm.retry();overdue.retry();due.retry();missing.retry();};
  return {pending, desk, crm, motor, deals, team:(crm.data?.team ?? []).filter(x => !mine || x.id === mine), reloadSales, reload:() => {pending.retry();desk.retry();reloadSales();window.dispatchEvent(new Event(workChanged));}};
}
