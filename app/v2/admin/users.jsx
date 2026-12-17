"use client";
import {useEffect, useState} from "react";
import {Button, Input, Select, Tabs} from "@content-ventures/design-system/v3";
import {Plus, RefreshCw} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {IconAction} from "../../../src/ui/os/icon-action";
import {useStaffRead} from "../../../lib/staff-client";
import {can} from "../../../lib/staff-rules.mjs";
import {gainsQuery, periods, tabs, usersFromHash, usersHash, usersQuery} from "../../../lib/users-rules.mjs";
import {Failed, Loading} from "./parts";
import {Companies, RiskToGain} from "./users-companies";
import {CreateUser} from "./users-create";
import {PeopleGains, UserList} from "./users-list";
import {Panorama} from "./users-panorama";
import {SupportUsage} from "./support-usage";
import {UsageTab} from "./users-usage";
import {AccessTab} from "./users-access";
import {Person} from "./person";
import css from "./users.module.css";

const hints = {
  panorama:"O período selecionado se aplica aos indicadores do panorama.",
  uso:"O período selecionado se aplica ao uso e ao foco. Tempo medido só existe depois do primeiro sinal.",
  empresas:"O período se aplica aos resultados exibidos. Os filtros da lista continuam independentes.",
  lista:"O período se aplica aos resultados exibidos. Os filtros da lista continuam independentes.",
  acessos:"O período se aplica aos acessos da empresa escolhida. Quem está online é sempre o de agora.",
};
/**
 * "Usuários" of the Central, the V1's: the panorama of the people of the clients, the companies with their risk and gain, and the people with their file.
 * The address says everything (the tab, the period, the cuts, the person), so a link is the same page for whoever opens it.
 */
export function Users({session, route}) {
  const parsed = usersFromHash(route), [state, setState_] = useState(parsed.state), [made, setMade] = useState(false), [note, setNote] = useState(null), [asked, setAsked] = useState(parsed.state.q.trim());
  const personId = parsed.person, role = session.staff.role;
  // Who is in now: asked again every thirty seconds, for the number on the tab and for the page of accesses.
  const presence = useStaffRead(personId ? null : "presence");
  useEffect(() => {if (personId) return;const timer = setInterval(() => {if (!document.hidden) presence.retry();}, 30000);return () => clearInterval(timer);}, [personId, presence.retry]);
  // A link (the menu, a tile, a person) changes the address: the page follows it. What the page itself writes does not come back as news.
  useEffect(() => {setState_(parsed.state);setAsked(parsed.state.q.trim());}, [route]);
  useEffect(() => {
    if (personId) return;
    const target = "#" + usersHash(state);
    if (target !== window.location.hash) window.history.replaceState(null, "", target);
  }, [state]);
  const set = (patch, {keepPage = false} = {}) => setState_(old => ({...old, ...patch, ...(keepPage || "page" in patch ? {} : {page:1})}));
  // The search waits for the typing to stop; the page asks the API once.
  useEffect(() => {const wait = setTimeout(() => setAsked(state.q.trim()), 300);return () => clearTimeout(wait);}, [state.q]);
  const query = usersQuery({...state, q:asked}), read = useStaffRead(personId ? null : query), reading_ = useStaffRead(!personId && state.tab !== "panorama" ? gainsQuery(state) : null);
  // While a new question is answered the page keeps the last answer on the screen: the search keeps its focus and the dialogs stay open.
  const [last, setLast] = useState({users:null, gains:null});
  useEffect(() => {if (read.data) setLast(old => ({...old, users:read.data}));}, [read.data]);
  useEffect(() => {if (reading_.data) setLast(old => ({...old, gains:reading_.data}));}, [reading_.data]);
  const data = read.data ?? last.users, gains = {...reading_, data:reading_.data ?? last.gains};
  const period = <section className={css.period} aria-label="Período">
    <label>Período<Select label="Período" value={state.period} options={periods} onChange={value => set({period:value, ...(value === "custom" ? {} : {from:"", to:""})})} /></label>
    {state.period === "custom" && <span className={css.range}><label>De<Input type="date" value={state.from} max={state.to || undefined} onChange={event => set({from:event.target.value})} aria-label="De" /></label><label>Até<Input type="date" value={state.to} min={state.from || undefined} onChange={event => set({to:event.target.value})} aria-label="Até" /></label></span>}
    <p>{hints[state.tab]}</p>
  </section>;
  if (personId) return <div className={css.users}><Person key={personId} id={personId} tab={parsed.personTab} session={session} list={state} /></div>;
  const total = data?.insights.total;
  return <div className={css.users}>
    <DetailPage title="Usuários" description={state.tab === "lista" && total !== undefined ? total + " usuários clientes" : "Atualizado agora."}
      actions={<><IconAction type="button" className={css.refresh} aria-label="Atualizar" onClick={() => {read.retry();gains.retry();}}><RefreshCw size={15} aria-hidden="true" /></IconAction>
        {can(role, "operate") && <Button variant="primary" size="sm" onClick={() => setMade(true)}><Plus size={15} aria-hidden="true" />Criar usuário</Button>}</>}
      tabs={<div className={css.tabs}><Tabs label="Seções de usuários" size="sm" value={state.tab} items={tabs.map(x => ({value:x.id, label:x.id === "acessos" && presence.data ? x.label + " · " + presence.data.online.length : x.label}))} onChange={value => {window.location.hash = usersHash({...state, tab:value, page:1});}} /></div>}>
      {note && <p className={css.ok} role="status">{note}</p>}
      {period}
      {query === null ? <p className={css.note}>Escolha o primeiro e o último dia do período.</p> : read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando os usuários…" /> : <>
        {state.tab === "panorama" && <Panorama data={data} state={state} setState={set} />}
        {state.tab === "uso" && <>
          <UsageTab state={state} setState={set} />
          {role === "owner" && <SupportUsage state={state} />}
        </>}
        {state.tab === "acessos" && <AccessTab state={state} setState={set} companies={data.companies} presence={presence} />}
        {state.tab === "empresas" && <><RiskToGain gains={gains} state={state} /><Companies data={data} state={state} setState={set} /></>}
        {state.tab === "lista" && <><PeopleGains gains={gains} total={data.insights.total} /><UserList data={data} state={state} setState={set} reading={read.loading} /></>}
      </>}
    </DetailPage>
    {made && <CreateUser role={role} close={() => setMade(false)} done={message => {setNote(message);read.retry();}} />}
  </div>;
}
