"use client";
import {createContext, useCallback, useContext, useEffect, useMemo, useState} from "react";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {deskOf, invoicesOf, onlyMine} from "../../../lib/staff-roles.mjs";
import {deskQuery, viewOf} from "../../../lib/staff-rules.mjs";
import {accountSearchQuery} from "../../../lib/client-account-search.mjs";
import {invoiceQuery} from "../../../lib/client-invoice-rules.mjs";
import {useWholeDesk} from "./mesa";

/**
 * The desk of the accounts for who is looking. "Minha" is cut by the API for the person of the session; when the owner sees as a seller, the session is still the owner's,
 * so the whole desk comes and the cut is made here.
 */
export function useDesk(session, view, {off = false} = {}) {
  const role = session.staff.role, asked = viewOf(view, role), borrowed = Boolean(session.viewing) && asked === "minha";
  const read = useWholeDesk(off ? null : borrowed ? deskQuery({view:"todas", q:""}, "owner") : deskQuery({view:asked, q:""}, role));
  return borrowed && read.data ? {...read, data:deskOf(read.data, session.staff.id)} : read;
}
/** What waits for a person, in the same cut. */
export function usePendings(session, scope, state) {
  const borrowed = Boolean(session.viewing) && scope === "minha", read = useStaffRead("desk/pendencias?estado=" + state + "&scope=" + (borrowed ? "equipe" : scope));
  const data = useMemo(() => borrowed && read.data ? {...read.data, items:read.data.items.filter(x => x.managerId === session.staff.id)} : read.data, [borrowed, read.data, session.staff.id]);
  return {...read, data};
}

/** The companies of a seller, for every place that names a company or a person: `ids` is null for who sees them all. */
export function useWalletOf(session) {
  const id = onlyMine(session.staff.role) ? session.staff.id : null, [state, setState] = useState({id:undefined, items:[], error:null}), [tick, setTick] = useState(0);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    (async () => {
      const items = [];let cursor = "";
      do {
        const page = await staffRequest("companies?accountManagerId=" + id + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""), {signal:controller.signal});
        items.push(...page.items);cursor = page.nextCursor ?? "";
      } while (cursor);
      setState({id, items, error:null});
    })().catch(error => {if (error.name !== "AbortError") setState(old => ({id:old.id === id ? id : undefined, items:old.id === id ? old.items : [], error}));});
    return () => controller.abort();
  }, [id, tick]);
  const retry = useCallback(() => setTick(x => x + 1), []);
  return useMemo(() => {
    if (id === null) return {ids:null, items:null, ready:true, error:null, retry};
    const ready = id === "" || state.id === id, items = ready ? state.items : [];
    return {ids:new Set(items.map(x => x.id)), items, ready, error:ready ? null : state.error, retry};
  }, [id, state, retry]);
}
export const Wallet = createContext({ids:null, items:null, ready:true, error:null, retry:() => {}});
export const useWallet = () => useContext(Wallet);

/**
 * The people a search finds. For a seller the pages of the API are walked and only who is in one of their companies stays, so the count said is the count shown;
 * it waits for two letters, as nobody is listed before that.
 */
export function usePeopleFound({q, role = "", page = 1}) {
  const wallet = useWallet(), mine = wallet.ids !== null, plain = useStaffRead(mine ? null : accountSearchQuery({q, role, page}));
  const [own, setOwn] = useState({key:null, data:null, error:null}), [tick, setTick] = useState(0), key = mine && wallet.ready && q.length > 1 ? q + "|" + role + "|" + wallet.ids.size : null;
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    (async () => {
      const items = [];let at = 1, total = 0;
      do {
        const read = await staffRequest(accountSearchQuery({q, role, page:at}), {signal:controller.signal});
        items.push(...read.items.map(p => ({...p, companies:p.companies.filter(c => wallet.ids.has(c.id))})).filter(p => p.companies.length));
        total = Math.ceil(read.total / read.limit);at++;
      } while (at <= total && items.length < 50);
      setOwn({key, data:{items, total:items.length, page:1, limit:50}, error:null});
    })().catch(error => {if (error.name !== "AbortError") setOwn({key, data:null, error});});
    return () => controller.abort();
  }, [key, tick]);
  const retry = useCallback(() => setTick(x => x + 1), []);
  if (!mine) return plain;
  const waiting = key !== null && own.key !== key, data = key === null ? {items:[], total:0, page:1, limit:50} : own.key === key ? own.data : null;
  return {loading:waiting, data, error:own.key === key ? own.error : null, ready:Boolean(data) && !waiting, retry};
}

/** The invoices of a month. For a seller every page comes and only those of their companies stay, in one list, as the API has no cut by who looks after the company. */
export function useInvoices(asked, revision) {
  const wallet = useWallet(), mine = wallet.ids !== null && !asked.companyId, query = invoiceQuery(asked), plain = useStaffRead(mine ? null : query, revision);
  const [own, setOwn] = useState({key:null, data:null, error:null}), [tick, setTick] = useState(0), key = mine && wallet.ready ? invoiceQuery({...asked, page:1}) + "|" + wallet.ids.size : null;
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    (async () => {
      const items = [];let page = 1, total = 0;
      do {const read = await staffRequest(invoiceQuery({...asked, page}), {signal:controller.signal});items.push(...read.items);total = read.total;page++;} while (items.length < total && page <= 100);
      setOwn({key, data:invoicesOf(items, wallet.ids), error:null});
    })().catch(error => {if (error.name !== "AbortError") setOwn(old => ({key, data:old.key === key ? old.data : null, error}));});
    return () => controller.abort();
  }, [key, tick, revision]);
  const retry = useCallback(() => setTick(x => x + 1), []);
  if (!mine) return {...plain, data:plain.path === query ? plain.data : null};
  return {data:own.key === key ? own.data : null, error:wallet.error ?? (own.key === key ? own.error : null), loading:own.key !== key, retry:wallet.error ? wallet.retry : retry};
}
