"use client";
import {useEffect, useState} from "react";
import {Segmented, Select} from "@content-ventures/design-system/v3";
import {Eye, UserRound} from "lucide-react";
import {useStaffRead} from "../../../lib/staff-client";
import {mayOpen, seeAs} from "../../../lib/staff-roles.mjs";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {TextAction} from "./parts";
import css from "./view-as.module.css";

const kept = "sa-central-view-as";
/** What the owner chose to see as, for this tab only: a new tab, or the next sign in, opens as the owner. */
export function useViewAs(session) {
  const real = session?.staff?.role === "owner", [seen, setSeen] = useState(null);
  useEffect(() => {if (!real) return;try {setSeen(JSON.parse(sessionStorage.getItem(kept)));} catch {setSeen(null);}}, [real]);
  const change = next => {
    const value = !next || next.role === "owner" ? null : next;
    try {value ? sessionStorage.setItem(kept, JSON.stringify(value)) : sessionStorage.removeItem(kept);} catch {/* private window: it lasts until the page is closed */}
    // A page the role does not have would open on "sem permissão": it goes to the first one instead.
    if (value && !mayOpen(value.role, window.location.hash)) window.location.hash = "geral";
    setSeen(value);
  };
  return [real ? seen : null, change];
}
/** The sellers of the team that are in; the choice of one is the first of them until another is picked. */
function useSellers(on) {
  const read = useStaffRead(on ? "team" : null);
  return {loading:on && !read.data && !read.error, items:(read.data?.items ?? []).filter(x => x.role === "account_manager" && x.active && x.activated).map(({id, name}) => ({id, name}))};
}

/** The three ways to see the Central, always in sight over the person's own row. */
export function ViewAs({seen, change}) {
  const sellers = useSellers(true);
  return <div className={css.viewAs}><span><Eye size={14} aria-hidden="true" />Ver como</span>
    <Segmented label="Ver como" value={seen?.role ?? "owner"} options={seeAs} onChange={role => change({role, person:role === "account_manager" ? sellers.items[0] ?? null : null})} /></div>;
}
/** The same choice as lines of the menu of the person, for when the column is put away or on a phone. */
export const viewAsItems = (seen, change) => ({label:"Ver como", items:seeAs.map(x => ({label:x.label, icon:(seen?.role ?? "owner") === x.value ? Eye : UserRound, onSelect:() => change({role:x.value, person:null})}))});

/** Said on every page while the owner sees as someone else: as whom, that what is done is still theirs, and the way back. */
export function ViewAsStrip({seen, change}) {
  const seller = seen.role === "account_manager", sellers = useSellers(seller);
  useEffect(() => {if (seller && !seen.person && sellers.items[0]) change({role:seen.role, person:sellers.items[0]});}, [seller, seen.person, sellers.items.length]);
  return <div className={css.strip} role="status"><Eye size={15} aria-hidden="true" /><span>Você está vendo como <b>{seeAs.find(x => x.value === seen.role).label}</b></span>
    {seller && sellers.items.length > 0 && <div className={css.who}><Select label="Qual vendedor" value={seen.person?.id ?? ""} options={sellers.items.map(x => ({value:x.id, label:x.name}))} onChange={id => change({role:seen.role, person:sellers.items.find(x => x.id === id)})} /></div>}
    <small>O que você fizer aqui fica no seu nome.</small><TextAction onClick={() => change(null)}>Voltar para Dono</TextAction></div>;
}
export const NoSeller = () => <EmptyState icon={UserRound} size="page" title="Ainda não há vendedor na equipe" description="Crie o acesso em Ajustes, Equipe interna. Depois dá para ver a Central como essa pessoa." />;
