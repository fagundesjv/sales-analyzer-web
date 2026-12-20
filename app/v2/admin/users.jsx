"use client";
import {useEffect} from "react";
import {Button, Select, Tabs} from "@content-ventures/design-system/v3";
import {RefreshCw} from "lucide-react";
import {CentralPage} from "./central-page";
import {DayRange} from "./day-field";
import {useStaffRead} from "../../../lib/staff-client";
import {can} from "../../../lib/staff-rules.mjs";
import {gainsQuery, periods, tabs, usersHash} from "../../../lib/users-rules.mjs";
import {Failed, Loading} from "./parts";
import {Panorama} from "./users-panorama";
import {UsageTab} from "./users-usage";
import {AccessTab} from "./users-access";
import {Person} from "./person";
import {useUsersState} from "./users-state";
import css from "./users.module.css";

const hints = {
  uso:"Tempo medido só existe depois do primeiro sinal.",
  acessos:"Quem está online é sempre o de agora.",
};
/** The period of a question, with the two days when it is a range of one's own. */
export function Period({state, set, title}) {
  return <section className={css.period} aria-label="Período" title={title}>
    <Select label="Período" value={state.period} options={periods} onChange={value => set({period:value, ...(value === "custom" ? {} : {from:"", to:""})})} />
    {state.period === "custom" && <DayRange from={state.from} to={state.to} onChange={set} />}
  </section>;
}
/**
 * "Uso": how the platform is being used, drawn: the panorama, who uses it and how much, and who is in now. Who the people are is with the accounts (`contas/pessoas`); the file of
 * one person opens here by its address (`usuarios/<id>`).
 */
export function Users({session, route}) {
  const personAt = /^usuarios\/[\da-f]{8}-/i.test(route), {parsed, state, set, data, read, query} = useUsersState(route, {off:personAt}), role = session.staff.role;
  // Who is in now: asked again every thirty seconds, for the number on the tab and for the page of accesses.
  const presence = useStaffRead(personAt ? null : "presence"), gains = useStaffRead(!personAt && state.tab === "panorama" ? gainsQuery(state) : null);
  useEffect(() => {if (personAt) return;const timer = setInterval(() => {if (!document.hidden) presence.retry();}, 30000);return () => clearInterval(timer);}, [personAt, presence.retry]);
  if (parsed.person) return <div className={css.users} data-fill=""><Person key={parsed.person} id={parsed.person} tab={parsed.personTab} session={session} list={state} /></div>;
  return <div className={css.users} data-fill="">
    <CentralPage title="Uso" filters actions={<><Period state={state} set={set} title={hints[state.tab]} /><Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => {read.retry();gains.retry();}}>Atualizar</Button></>}
      tabs={<div className={css.tabs}><Tabs label="Seções do uso" size="sm" value={state.tab} items={tabs.map(x => ({value:x.id, label:x.id === "acessos" && presence.data ? x.label + " " + presence.data.online.length : x.label}))} onChange={value => {window.location.hash = usersHash({...state, tab:value, page:1});}} /></div>}>
      {query === null ? <p className={css.note}>Escolha o primeiro e o último dia do período.</p> : read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando o uso…" /> : <>
        {state.tab === "panorama" && <Panorama data={data} state={state} setState={set} gains={gains.data} />}
        {state.tab === "uso" && <UsageTab state={state} setState={set} owner={can(role, "manage")} />}
        {state.tab === "acessos" && <AccessTab state={state} setState={set} companies={data.companies} presence={presence} />}
      </>}
    </CentralPage>
  </div>;
}
