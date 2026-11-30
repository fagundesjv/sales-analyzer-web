"use client";
import {useEffect, useState} from "react";
import {Button, SearchField, Select} from "@content-ventures/design-system/v3";
import {ArrowUpRight, RefreshCw, SearchX} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {IconAction} from "../../../src/ui/os/icon-action";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffRead} from "../../../lib/staff-client";
import {count, durationText, runKindWords, runStatusWords, runsFromHash, runsHash, runsQuery, stageWords, runCuts, runPeriods} from "../../../lib/panels-rules.mjs";
import {plural, whenAgo} from "../../../lib/staff-rules.mjs";
import {DetailPage} from "../../../src/ui/os/detail";
import {Failed, Loading, TextAction} from "./parts";
import css from "./users.module.css";

const stamp = at => at ? new Date(at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"America/Sao_Paulo"}) : "—";
/** How far a run is: a thin bar and the number, as the V1 draws it. */
const Progress = ({run}) => <span className={css.progress}><i style={{"--done":run.percent + "%"}} data-status={run.status} aria-hidden="true" /><span>{run.percent}%</span></span>;

/** One run, whole: where it stands, what it read, what failed, and the log of accounts and codes (never a conversation, a key or an address). */
function RunDialog({id, close}) {
  const read = useStaffRead("runs/" + id), run = read.data?.run;
  return <ResponsiveDialog open size="md" title={run ? "Processamento de " + run.company : "Processamento"} description={run ? run.line + " · " + runKindWords(run.daily) : undefined} onClose={close}>
    {read.error && !read.data ? <Failed error={read.error} retry={read.retry} /> : !run ? <Loading label="Carregando o processamento…" /> : <div className={css.dialog + " " + css.users}>
      <dl className={css.facts}>
        <div><dt>Situação</dt><dd><i className={css.chip} data-status={run.status}>{runStatusWords[run.status]}</i> · {stageWords[run.stage]} · {run.percent}%</dd></div>
        <div><dt>Conversas</dt><dd>{count(run.conversations)} de {count(run.conversationsTotal)}{run.messages === null ? "" : " · " + count(run.messages) + " mensagens"}</dd></div>
        <div><dt>Tentativas e falhas</dt><dd>{run.attempts} {run.attempts === 1 ? "tentativa" : "tentativas"} · {plural(run.failures, "falha", "falhas")}</dd></div>
        <div><dt>Criada</dt><dd>{stamp(run.createdAt)}{run.finishedAt ? " · terminou " + stamp(run.finishedAt) + " (" + durationText(Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt ?? run.createdAt)) / 1000)) + ")" : ""}</dd></div>
        {run.error && <div><dt>Erro</dt><dd>{run.error}</dd></div>}
      </dl>
      <section aria-label="Registro do processamento"><b>Registro</b><pre className={css.log}>{read.data.log}</pre><p className={css.fine}>O registro traz só contas e códigos: nenhuma conversa, chave ou endereço é lido para montá-lo.</p></section>
      <div className={css.dialogEnd}><a className={css.link} href={"#contas/" + run.companyId}>Abrir a empresa<ArrowUpRight size={12} aria-hidden="true" /></a><TextAction onClick={close}>Fechar</TextAction></div>
    </div>}
  </ResponsiveDialog>;
}

/**
 * The runs of the readings, the V1's "Processamentos" and, with only the ones that need a person, its "Erros e alertas": the three counts of the period (each is a cut), the search,
 * the list of twenty with the progress, and each run open with its log. The address says the cut, the period, the search, the page and the run that is open.
 */
export function Runs({route, base, attentionOnly = false}) {
  const [state, setState_] = useState(() => runsFromHash(route, attentionOnly)), [asked, setAsked] = useState(state.q);
  useEffect(() => {setState_(runsFromHash(route, attentionOnly));setAsked(runsFromHash(route, attentionOnly).q);}, [route]);
  useEffect(() => {const target = "#" + runsHash(base, state, attentionOnly);if (target !== window.location.hash) window.history.replaceState(null, "", target);}, [state]);
  useEffect(() => {const wait = setTimeout(() => setAsked(state.q.trim()), 300);return () => clearTimeout(wait);}, [state.q]);
  const set = (patch, keepPage = false) => setState_(old => ({...old, ...patch, ...(keepPage || "page" in patch ? {} : {page:1})}));
  const query = runsQuery({...state, q:asked}), read = useStaffRead(query), [last, setLast] = useState(null);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  const days = state.days, mine = (status) => "runs?status=" + status + "&days=" + days + "&limit=1" + (asked ? "&q=" + encodeURIComponent(asked) : "");
  const active = useStaffRead(mine("active")), done = useStaffRead(mine("completed")), attention = useStaffRead(mine("attention"));
  const data = read.data ?? last, pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1, cuts = attentionOnly ? runCuts.filter(x => x.value === "attention") : runCuts;
  const refresh = () => {read.retry();active.retry();done.retry();attention.retry();};
  const body = <div className={css.users}>
    <ul className={css.tiles} data-count="3" aria-label="Volume dos processamentos">
      {[["active", "Em andamento", active], ["completed", "Concluídas", done], ["attention", "Precisam de atenção", attention]].filter(([id]) => !attentionOnly || id === "attention").map(([id, label, one]) => <li key={id} className={css.tile}>
        <button type="button" className={css.tileButton} aria-pressed={state.status === id} onClick={() => set({status:state.status === id ? "" : id})}><span className={css.tileHead}>{label}</span><strong className={css.tileValue} data-tone={id === "attention" && one.data?.total ? "risk" : undefined}>{one.data ? count(one.data.total) : "—"}</strong><span className={css.tileLine}>{runPeriods.find(x => x.value === String(days)).label}</span></button></li>)}
    </ul>
    <section className={css.directory} aria-label={attentionOnly ? "Erros e alertas" : "Processamentos"}>
      <div className={css.box}>
        <div className={css.tools}>
          <label className={css.grow}>Buscar empresa ou WhatsApp<SearchField label="Buscar empresa ou WhatsApp" placeholder="Nome da empresa ou do número" value={state.q} onValueChange={value => set({q:value})} maxLength={80} /></label>
          {!attentionOnly && <label className={css.narrow}>Situação<Select label="Situação" value={state.status} options={cuts} onChange={value => set({status:value})} /></label>}
          <label className={css.narrow}>Período<Select label="Período" value={String(state.days)} options={runPeriods} onChange={value => set({days:Number(value)})} /></label>
          <IconAction type="button" className={css.refresh} aria-label="Atualizar" onClick={refresh}><RefreshCw size={15} aria-hidden="true" /></IconAction>
        </div>
        {read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando os processamentos…" /> :
          data.items.length === 0 ? <EmptyState size="compact" icon={SearchX} title={attentionOnly ? "Nada precisa de atenção" : "Nenhum processamento encontrado"} description={attentionOnly ? "Não há falhas nem leituras paradas neste período." : "Tente outro nome, outro período ou mostre todas as situações."} action={state.q || state.status ? <TextAction onClick={() => set({q:"", status:""})}>Limpar filtros</TextAction> : undefined} /> :
          <table className={css.table + " " + css.wide} aria-busy={read.loading ? "true" : undefined}><thead><tr><th scope="col">Empresa e WhatsApp</th><th scope="col">Situação</th><th scope="col">Progresso</th><th scope="col" data-num="">Mensagens</th><th scope="col">Criada</th><th scope="col"><span className={css.hidden}>Ações</span></th></tr></thead>
            <tbody>{data.items.map(run => <tr key={run.id} data-open={state.open === run.id ? "" : undefined}>
              <th scope="row"><a href={"#contas/" + run.companyId}>{run.company}</a><small>{run.line} · {runKindWords(run.daily)}</small></th>
              <td><i className={css.chip} data-status={run.status}>{runStatusWords[run.status]}</i>{run.error && <small>{run.error}</small>}</td>
              <td><Progress run={run} /><small>{stageWords[run.stage]} · {count(run.conversations)} de {count(run.conversationsTotal)} conversas</small></td>
              <td data-num="">{run.messages === null ? "—" : count(run.messages)}</td>
              <td>{whenAgo(run.createdAt)}<small>{stamp(run.createdAt)}</small></td>
              <td data-end=""><Button size="sm" variant="secondary" aria-label={"Abrir o processamento de " + run.company + ", " + run.line} onClick={() => set({open:run.id}, true)}>Abrir</Button></td></tr>)}</tbody></table>}
        <nav className={css.pager} aria-label="Páginas dos processamentos"><span>{data ? plural(data.total, "processamento", "processamentos") : "—"} · página {data?.page ?? 1} de {pages}</span>
          <span className={css.pagerButtons}><Button variant="secondary" size="sm" disabled={!data || data.page <= 1} onClick={() => set({page:state.page - 1}, true)}>Anterior</Button><Button variant="secondary" size="sm" disabled={!data || data.page >= pages} onClick={() => set({page:state.page + 1}, true)}>Próxima</Button></span></nav>
      </div>
    </section>
    {state.open && <RunDialog id={state.open} close={() => set({open:""}, true)} />}
  </div>;
  return attentionOnly ? <DetailPage title="Erros e alertas" description="Falhas, leituras paradas e conexões perdidas, das mais recentes para as mais antigas.">{body}</DetailPage> : body;
}
