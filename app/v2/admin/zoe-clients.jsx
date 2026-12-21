"use client";
import {useEffect, useState} from "react";
import {DataTable, SearchField, Select} from "@content-ventures/design-system/v3";
import {CompanyFace} from "./face";
import {BookOpenCheck, Inbox, SearchX, Sparkles, TriangleAlert} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {useMedia} from "../../../lib/onboarding-view";
import {useStaffRead} from "../../../lib/staff-client";
import {count} from "../../../lib/panels-rules.mjs";
import {cadenceText, nextText, zoeFromHash, zoeHash, zoeQuery, zoeStateWords, zoeStates, zoeSwitchWords} from "../../../lib/zoe-rules.mjs";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {Columns, Dot, Segments, Tile, tiles} from "./central-charts";
import {Panel} from "./central-parts";
import {Failed, Loading, TextAction} from "./parts";
import css from "./users.module.css";

/** The last fourteen days of readings of a company, as small bars: the height is the share of the busiest day, and a day without a reading is a dot. */
function Days({days, name, tight}) {
  const top = Math.max(1, ...days.map(x => x.readings)), width = tight ? 4 : 5, gap = tight ? 2 : 3, height = 26;
  return <svg className={css.spark} width={days.length * (width + gap)} height={height} viewBox={"0 0 " + days.length * (width + gap) + " " + height} role="img" aria-label={name + ": " + days.reduce((sum, x) => sum + x.readings, 0) + " leituras em " + days.length + " dias"}>
    {days.map((x, i) => x.readings > 0 ? <rect key={x.day} x={i * (width + gap)} y={height - Math.max(3, x.readings / top * height)} width={width} height={Math.max(3, x.readings / top * height)} rx="1.5" className={css.sparkBar} /> : <circle key={x.day} cx={i * (width + gap) + width / 2} cy={height - 2} r="1.6" className={css.sparkDot} />)}
  </svg>;
}

const byDay = items => (items[0]?.days ?? []).map((day, i) => ({id:day.day, label:day.day.slice(8) + "/" + day.day.slice(5, 7), n:items.reduce((sum, x) => sum + (x.days[i]?.readings ?? 0), 0)}));
/** The first companies behind a number, each leading to its account. */
function Who({items}) {
  return <ul className={css.who}>{items.slice(0, 3).map(x => <li key={x.id}><a href={"#contas/" + x.id}><CompanyFace name={x.name} size="xs" />{x.name}</a></li>)}</ul>;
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
  // On a tablet the calls of IA leave the list (the total is on top): the rest fits without sliding.
  const [all, setAll] = useState(null), tight = useMedia("(min-width: 721px) and (max-width: 1180px)");
  useEffect(() => {if (read.data && !state.q && !asked && !state.state && !state.view) setAll(read.data.items);}, [read.data, state.q, asked, state.state, state.view]);
  if (read.error && !data) return <Failed error={read.error} retry={read.retry} />;
  if (!data) return <Loading label="Carregando os clientes da Zoe…" />;
  const t = data.totals, active = state.q || state.state || state.view;
  return <div className={css.users} data-fill="">
    <section className={tiles} aria-label="Números da Zoe">
      <Tile icon={BookOpenCheck} hue="teal" label="Leituras em 24 h" value={count(t.readings24h)} unit={plural(t.ai24h, "chamada", "chamadas") + " de IA"}>{all && <Columns label="Leituras por dia" hue="teal" numbers={false} items={byDay(all)} />}</Tile>
      <Tile icon={Sparkles} hue="green" label="Com a Zoe ligada" value={t.on} unit={"de " + plural(t.companies, "cliente", "clientes")}><Segments label="Clientes" legend={false} parts={[{id:"on", label:"com a Zoe ligada", n:t.on, hue:"green"}, {id:"off", label:"sem a Zoe", n:t.companies - t.on, hue:"gray", off:true}]} /></Tile>
      <Tile icon={TriangleAlert} hue={t.attention ? "red" : "gray"} alarm={t.attention > 0} label="Precisam de atenção" value={t.attention} to="#zoe?situacao=atencao">{all && <Who items={all.filter(x => x.needsAttention)} />}</Tile>
      <Tile icon={Inbox} hue={t.requests ? "amber" : "gray"} label="Pedidos abertos" value={t.requests} to="#zoe?ver=pedidos">{all && <Who items={all.filter(x => x.requestedAt)} />}</Tile>
    </section>
    <Panel fill label="Clientes da Zoe">
      <div className={css.tools}>
        <div className={css.grow}><SearchField label="Buscar cliente ou responsável" placeholder="Cliente ou responsável" value={state.q} onValueChange={value => set({q:value})} maxLength={80} /></div>
        <div className={css.narrow}><Select label="Situação da Zoe" value={state.state} options={zoeStates.map(x => x.value ? x : {...x, label:"Todas as situações"})} onChange={value => set({state:value})} /></div>
        <Pills size="sm" label="O que listar" value={state.view} onChange={value => set({view:value})} items={[{value:"", label:"Todos"}, {value:"pedidos", label:"Pedidos"}]} />
      </div>
      <DataTable variant="plain" label="Zoe por cliente" rows={data.items} rowKey={x => x.id} empty={<EmptyState size="compact" icon={SearchX} title="Nenhum cliente encontrado" description={state.view === "pedidos" ? "Nenhum cliente pediu liberação agora." : "Tente outro nome ou mostre todas as situações."} action={active ? <TextAction onClick={() => set({q:"", state:"", view:""})}>Limpar filtros</TextAction> : undefined} />} columns={[
        {key:"name", header:"Cliente", pinned:true, render:x => <span className={css.company}><CompanyFace name={x.name} size="md" /><span className={css.two}><a href={"#contas/" + x.id}>{x.name}</a>{x.requestedAt ? <small data-tone="amber">pediu liberação {whenAgo(x.requestedAt)}</small> : <small>{x.managerName ?? "Sem responsável"}</small>}</span></span>},
        {key:"zoe", header:"Zoe", render:x => <span className={css.two}><Dot hue={x.needsAttention ? "red" : x.switch === "ligado" ? "green" : x.switch === "pausado" ? "amber" : "gray"}>{zoeSwitchWords[x.switch]}</Dot>
          {zoeStateWords[x.state] !== zoeSwitchWords[x.switch] && <small data-tone={x.needsAttention ? "risk" : undefined}>{zoeStateWords[x.state]}{x.failingSince ? " há " + whenAgo(x.failingSince).replace("há ", "") : ""}</small>}</span>},
        {key:"last", header:"Última leitura", render:x => <span className={css.two}><span>{x.lastReadingAt ? whenAgo(x.lastReadingAt) : "sem leitura"}</span><small title={"janela de " + x.windowDays + " dias"}>{x.cadenceMinutes ? cadenceText(x.cadenceMinutes) + ", " : ""}{nextText(x.nextReadingAt)}</small></span>},
        {key:"lines", header:"WhatsApps", hint:"Conectados, do total do cliente.", render:x => x.whatsapps ? <span className={css.lines}><i aria-hidden="true">{Array.from({length:Math.min(5, x.whatsapps)}, (_, i) => <b key={i} data-on={i < x.whatsappsConnected ? "" : undefined} />)}</i>{x.whatsappsConnected + " de " + x.whatsapps}</span> : <small>0 de 0</small>},
        {key:"readings", header:"Leituras", hint:"Os últimos 14 dias; ao lado, em 24 horas e em 30 dias.", render:x => <span className={css.readings}><Days days={x.days} name={"Leituras de " + x.name} tight={tight} /><span className={css.two}><b>{count(x.readings24h)}</b><small>{count(x.readings30d)} em 30 d</small></span></span>},
        {key:"ai", header:"Chamadas de IA", numeric:true, hint:"Em 24 horas e em 30 dias.", render:x => <span className={css.two} data-end=""><b>{count(x.ai24h)}</b><small>{count(x.ai30d)} em 30 d</small></span>},
      ].filter(x => !tight || x.key !== "ai")} />
    </Panel>
  </div>;
}
