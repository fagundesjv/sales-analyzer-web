"use client";
import {useEffect, useState} from "react";
import {SearchField, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffRead} from "../../../lib/staff-client";
import {count} from "../../../lib/panels-rules.mjs";
import {cadenceText, zoeFromHash, zoeHash, zoeQuery, zoeStateWords, zoeStates, zoeSwitchWords} from "../../../lib/zoe-rules.mjs";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Failed, Loading, TextAction} from "./parts";
import css from "./users.module.css";

/** The last fourteen days of readings of a company, as small bars: the height is the share of the busiest day, and a day without a reading is a dot. */
function Days({days, name}) {
  const top = Math.max(1, ...days.map(x => x.readings)), width = 5, gap = 3, height = 26;
  return <svg className={css.spark} width={days.length * (width + gap)} height={height} viewBox={"0 0 " + days.length * (width + gap) + " " + height} role="img" aria-label={name + ": " + days.reduce((sum, x) => sum + x.readings, 0) + " leituras em " + days.length + " dias"}>
    {days.map((x, i) => x.readings > 0 ? <rect key={x.day} x={i * (width + gap)} y={height - Math.max(3, x.readings / top * height)} width={width} height={Math.max(3, x.readings / top * height)} rx="1.5" className={css.sparkBar} /> : <circle key={x.day} cx={i * (width + gap) + width / 2} cy={height - 2} r="1.6" className={css.sparkDot} />)}
  </svg>;
}

/**
 * "Clientes da Zoe", the V1's radar: every company with its switch, the state of its readings, how often it reads, when it read and reads next, its WhatsApps, how many readings and calls it made,
 * and its last fourteen days. Totals first; the search, the state and the open requests cut the list. The numbers are the API's: nothing here is about what the Zoe read.
 */
export function ZoeClients({route}) {
  const [state, setState_] = useState(() => zoeFromHash(route)), [asked, setAsked] = useState(state.q);
  useEffect(() => {const next = zoeFromHash(route);setState_(next);setAsked(next.q);}, [route]);
  useEffect(() => {const target = "#" + zoeHash(state);if (target !== window.location.hash) window.history.replaceState(null, "", target);}, [state]);
  useEffect(() => {const wait = setTimeout(() => setAsked(state.q.trim()), 300);return () => clearTimeout(wait);}, [state.q]);
  const read = useStaffRead(zoeQuery({...state, q:asked})), [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  const data = read.data ?? last, set = patch => setState_(old => ({...old, ...patch}));
  if (read.error && !data) return <Failed error={read.error} retry={read.retry} />;
  if (!data) return <Loading label="Carregando os clientes da Zoe…" />;
  const t = data.totals, active = state.q || state.state || state.view;
  return <div className={css.users}>
    <ul className={css.tiles} data-count="6" aria-label="Números da Zoe">
      {[["Empresas", t.companies], ["Com a Zoe ligada", t.on], ["Leituras em 24 h", t.readings24h], ["Chamadas de IA em 24 h", t.ai24h], ["Precisam de atenção", t.attention], ["Pedidos abertos", t.requests]].map(([label, value]) => <li key={label} className={css.tile}><span className={css.tileHead}>{label}</span><strong className={css.tileValue} data-tone={["Precisam de atenção", "Pedidos abertos"].includes(label) && value ? "risk" : undefined}>{count(value)}</strong></li>)}
    </ul>
    <section className={css.directory} aria-label="Clientes da Zoe">
      <header className={css.sectionHead}><h2>Clientes da Zoe</h2><p>Cada empresa com a Zoe ligada ou não, como estão as leituras e quando é a próxima.</p></header>
      <div className={css.box}>
        <div className={css.tools}>
          <label className={css.grow}>Buscar empresa ou gerente<SearchField label="Buscar empresa ou gerente" placeholder="Nome da empresa ou do gerente" value={state.q} onValueChange={value => set({q:value})} maxLength={80} /></label>
          <label className={css.narrow}>Situação da Zoe<Select label="Situação da Zoe" value={state.state} options={zoeStates} onChange={value => set({state:value})} /></label>
          <Pills size="sm" label="O que listar" value={state.view} onChange={value => set({view:value})} items={[{value:"", label:"Todas"}, {value:"pedidos", label:"Pedidos"}]} />
        </div>
        {data.items.length === 0 ? <EmptyState size="compact" icon={SearchX} title="Nenhuma empresa encontrada" description={state.view === "pedidos" ? "Nenhuma empresa pediu liberação agora." : "Tente outro nome ou mostre todas as situações."} action={active ? <TextAction onClick={() => set({q:"", state:"", view:""})}>Limpar filtros</TextAction> : undefined} /> :
          <table className={css.table + " " + css.wide} aria-busy={read.loading ? "true" : undefined}><thead><tr><th scope="col">Empresa e gerente</th><th scope="col">Zoe</th><th scope="col">Frequência</th><th scope="col">Última e próxima leitura</th><th scope="col">WhatsApps</th><th scope="col" data-num="">Leituras 24 h · 30 d</th><th scope="col" data-num="">IA 24 h · 30 d</th><th scope="col">14 dias</th><th scope="col"><span className={css.hidden}>Abrir</span></th></tr></thead>
            <tbody>{data.items.map(x => <tr key={x.id}>
              <th scope="row"><a href={"#contas/" + x.id}>{x.name}</a><small>{x.managerName ?? "Sem gerente"}{x.requestedAt ? " · pediu liberação " + whenAgo(x.requestedAt) : ""}</small></th>
              <td><span className={css.zoeCell}><span><i className={css.dot} data-tone={x.switch === "ligado" ? "green" : x.switch === "pausado" ? "amber" : "grey"} aria-hidden="true" />{zoeSwitchWords[x.switch]}</span><small data-tone={x.needsAttention ? "amber" : undefined}>{zoeStateWords[x.state]}{x.failingSince ? " · desde " + whenAgo(x.failingSince).replace("há ", "") : ""}</small></span></td>
              <td>{cadenceText(x.cadenceMinutes)}<small>janela de {x.windowDays} dias</small></td>
              <td>{x.lastReadingAt ? whenAgo(x.lastReadingAt) : "sem leitura"}<small>{x.nextReadingAt ? "próxima em " + whenAgo(x.nextReadingAt).replace("há ", "") : "sem próxima"}</small></td>
              <td>{x.whatsappsConnected} de {x.whatsapps}<small>{plural(x.whatsappsConnected, "conectado", "conectados")}</small></td>
              <td data-num="">{count(x.readings24h)} · {count(x.readings30d)}</td><td data-num="">{count(x.ai24h)} · {count(x.ai30d)}</td>
              <td><Days days={x.days} name={"Leituras de " + x.name} /></td>
              <td data-end=""><a href={"#contas/" + x.id} aria-label={"Abrir " + x.name}><ArrowUpRight size={14} aria-hidden="true" /></a></td></tr>)}</tbody></table>}
        <p className={css.fine}>{plural(data.items.length, "empresa", "empresas")}{data.items.length !== t.companies ? " de " + t.companies : ""}.</p>
      </div>
    </section>
  </div>;
}
