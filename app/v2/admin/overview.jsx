"use client";
import {useEffect, useMemo, useState} from "react";
import {Segmented} from "@content-ventures/design-system/v3";
import {Building2, Check, Handshake, Hourglass, Sparkles} from "lucide-react";
import {can, defaultView, plural} from "../../../lib/staff-rules.mjs";
import {onlyMine} from "../../../lib/staff-roles.mjs";
import {greeting, headline, queueOf, riskRows, shortReais, waitingMoney, walletOf, withFewMissing} from "../../../lib/hoje-rules.mjs";
import {crmStages, today} from "../../../lib/internal-console-rules.mjs";
import {reais} from "../../../lib/painel-rules.mjs";
import {backAt, pendingWhen} from "../../../lib/pendencias-rules.mjs";
import {useStaffAction} from "../../../lib/staff-client";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Pills} from "../../../src/ui/os/pills";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import css from "./hoje.module.css";
import {PageHead, page} from "./central-parts";
import {Band, Cell, Columns, Pulse, Segments, problemIcon} from "./central-charts";
import {CompanyFace} from "./face";
import {Failed, Loading, TextAction} from "./parts";
import {useHoje} from "./hoje-data";
import {Focus} from "./hoje-focus";
import {QuickFix} from "./accounts";
import {AccountAccess} from "./account-access";
import {DealDialog} from "./internal-crm-dialog";
import {healthOf, verdictOf} from "../../../lib/motor-rules.mjs";
import {useSteps} from "./crm-next-step";

const whose = [{value:"equipe", label:"Equipe"}, {value:"minha", label:"Minhas"}];
const openStages = crmStages.filter(s => !["won", "lost"].includes(s.value));
/** What is said once it is solved from here: the client may leave the list at that moment. */
const fixed = {manager:"Responsável salvo", phone:"Telefone salvo", release:"Plano salvo"};
const asleep = item => ({id:"a:" + item.id, kind:"adiada", title:item.company, line:item.title, more:0, tone:"gray", note:"volta " + backAt(item.until), items:[item], companyId:item.companyId, owner:item.owner, managerName:item.managerName});

// The same limits the page of the engine looks at: with no call in the hour and nothing waiting, the Zoe is fine, not stopped.
const motorWords = {green:"Tudo certo", amber:"Atenção", red:"Com problema"};
/** The day in one band: where the money waits, how the wallet stands, the sales by step and the last hour of the Zoe. Each leads to its own page. */
function Facts({data, owner}) {
  const desk = data.desk.data, t = desk?.totals, wallet = desk ? walletOf(desk.items) : null, money = desk ? waitingMoney(desk) : null, crm = data.crm.data, motor = data.motor.data;
  const steps = openStages.map(s => ({id:s.value, label:s.label, n:crm?.stages?.[s.value] ?? 0}));
  return <Band label="O dia em números">
    <Cell alarm icon={Hourglass} hue="red" label="Dinheiro sem resposta" to="#contas" value={!money || money.cents === null ? "—" : money.cents || !t.esperando ? reais(money.cents) : t.esperando} unit={money?.counting ? "contando…" : t ? !money.cents && t.esperando ? t.esperando === 1 ? "cliente esperando, sem valor informado" : "clientes esperando, sem valor informado" : plural(t.esperando ?? 0, "cliente esperando", "clientes esperando") : undefined}>
      {desk && <Columns label="Onde o dinheiro espera" hue="red" numbers={false} items={riskRows(desk.items, 7).map(r => ({id:r.id, n:r.value, label:r.name + ": " + shortReais(r.value), title:r.name + ": " + shortReais(r.value), href:"#contas/" + r.id + "/conversas"}))} />}</Cell>
    <Cell icon={Building2} hue="blue" label="Carteira" to="#contas" value={wallet ? wallet.total : "—"} unit={wallet?.total === 1 ? "cliente" : "clientes"}>
      {wallet && <Segments label="Saúde da carteira" parts={wallet.parts.map(p => ({id:p.id, label:p.label, n:p.n, hue:p.tone, href:"#contas" + (p.id === "parada" ? "" : "?faixa=" + p.id)}))} />}</Cell>
    <Cell icon={Handshake} hue="violet" label="Vendas abertas" to="#crm" value={crm ? reais(Number(crm.openAmountCents ?? 0)) : "—"} unit={crm ? plural(steps.reduce((n, s) => n + s.n, 0), "negociação", "negociações") : undefined}>{crm && <Columns label="Negociações por etapa" numbers={false} items={steps} />}</Cell>
    {owner && <Cell icon={Sparkles} hue={motor && (motor.totals.failed || verdictOf(healthOf(motor)).tone === "red") ? "red" : "teal"} label="Zoe na última hora" to="#zoe/motor" value={!motor ? "—" : motor.totals.failed ? plural(motor.totals.failed, "falha", "falhas") : motorWords[verdictOf(healthOf(motor)).tone]}
      unit={motor ? plural(motor.totals.calls, "chamada", "chamadas") : undefined}>{motor && <Pulse series={motor.series} />}</Cell>}
  </Band>;
}

const ZoeFace = () => <span className={css.zoeFace} aria-hidden="true"><svg viewBox="0 0 64 64"><use href="/assets/sales-mark.svg#mark" /></svg></span>;
/** One line of the queue, as a conversation is listed: who, what is wrong in a few words, and since when or how much more there is. */
function Entry({entry, selected, onSelect}) {
  const Icon = entry.kind === "venda" ? Handshake : entry.kind === "zoe" ? Sparkles : problemIcon(entry.items[0].kind);
  return <li><button type="button" className={css.entry} aria-current={selected ? "true" : undefined} onClick={onSelect}>
    {entry.kind === "zoe" ? <ZoeFace /> : <CompanyFace name={entry.title} size="md" />}
    <span className={css.entryText}><b>{entry.title}</b><span data-tone={entry.tone}><Icon size={13} aria-hidden="true" />{entry.line}</span></span>
    <span className={css.entryEnd}>{entry.note ? entry.note : entry.kind === "venda" ? <span data-late={entry.late > 0 ? "" : undefined}>{entry.when}</span> : entry.more > 0 ? <span aria-label={"e mais " + plural(entry.more, "ponto", "pontos")}>+{entry.more}</span> : null}</span>
  </button></li>;
}

/**
 * "Hoje": the first page of the Central. How the day stands in a sentence and four facts, then one queue with everything that waits for a person
 * (the clients, the sales and the Zoe), and the one that is chosen open beside it, ready to be settled.
 */
export function Overview({session}) {
  const role = session.staff.role, owner = can(role, "intelligence"), only = onlyMine(role), operate = can(role, "operate");
  const [scope, setScope] = useState(defaultView(role) === "minha" ? "minha" : "equipe"), [cut, setCut] = useState("tudo"), [chosen, setChosen] = useState(null), [sheet, setSheet] = useState(false);
  const [narrow, setNarrow] = useState(false), [note, setNote] = useState(null), [enter, setEnter] = useState(null), [fixing, setFixing] = useState(null), [deal, setDeal] = useState(null);
  const data = useHoje(session, scope), action = useStaffAction(), steps = useSteps({staffId:session.staff.id, changed:data.reloadSales}), items = data.pending.data?.items;
  useEffect(() => {
    const media = window.matchMedia("(max-width: 980px)"), change = () => setNarrow(media.matches);
    change();media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {if (!note) return;const t = setTimeout(() => setNote(null), 6000);return () => clearTimeout(t);}, [note]);
  const queue = useMemo(() => queueOf({pending:items ?? [], deals:data.deals, alerts:data.motor.data?.alerts ?? []}, today(), scope === "minha" ? session.staff.id : null), [items, data.deals, data.motor.data, scope]);
  const later = useMemo(() => (items ?? []).filter(i => i.state === "adiada").map(asleep), [items]);
  const of = kind => queue.filter(e => e.kind === kind), cuts = [{id:"tudo", label:"Tudo", list:queue}, {id:"cliente", label:"Clientes", list:of("cliente")}, {id:"venda", label:"Vendas", list:of("venda")},
    ...(owner ? [{id:"zoe", label:"Zoe", list:of("zoe")}] : []), {id:"adiada", label:"Adiadas", list:later}].filter(c => c.id === "tudo" || c.list.length || c.id === cut);
  const {shown:list, rest} = withFewMissing(cuts.find(c => c.id === cut)?.list ?? queue), current = list.find(e => e.id === chosen) ?? list[0] ?? null;
  const move = step => {const i = list.findIndex(e => e.id === current?.id), next = list[Math.min(list.length - 1, Math.max(0, i + step))];if (next) setChosen(next.id);};
  const mark = (item, body) => action.run("desk/pendencias", "POST", {companyId:item.companyId, kind:item.kind, ...body}, entry => {setNote(pendingWhen(item, entry));data.reload();});
  const fix = (kind, item) => setFixing({kind, id:item.companyId, company:item.company});
  const solve = item => {
    if (item.kind === "pedido_liberacao" || item.kind === "plano_vencido" || item.kind === "plano_vencendo") return can(role, "money") ? fix("release", item) : (window.location.hash = "contas/" + item.companyId + "/plano");
    if (["whatsapps", "zoe"].includes(item.destination)) return setEnter({id:item.companyId, place:item.destination});
    if (item.kind === "sem_gerente") return fix("manager", item);
    window.location.hash = "contas/" + item.companyId;
  };
  const focus = current && <Focus key={current.id} entry={current} row={data.desk.data?.items.find(r => r.account.id === current.companyId)} motor={data.motor.data} operate={operate} busy={action.pending || steps.pending} error={action.error ?? steps.error} mark={mark} solve={solve} fix={fix} steps={steps} openDeal={setDeal} noted={text => {setNote(text);data.reload();}} />;
  const loading = !items && !data.pending.error;
  return <div className={page} data-fill="">
    <PageHead before={greeting(session.staff.name)} title={loading ? "Juntando o dia…" : !items ? "A fila não carregou." : headline(queue)}>{!only && <Segmented label="De quem" value={scope} onChange={setScope} options={whose} />}</PageHead>
    <Facts data={data} owner={owner} />
    <section className={css.frame} data-panes="" aria-label="O que resolver">
      {data.pending.error && !items ? <div className={css.alone}><Failed error={data.pending.error} retry={data.pending.retry} /></div> : loading ? <div className={css.alone}><Loading label="Juntando o que espera por você…" /></div> : <>
        <div className={css.column}><div className={css.cuts}><Pills size="sm" label="O que mostrar" value={cut} onChange={value => {setCut(value);setChosen(null);}} items={cuts.map(c => ({value:c.id, label:c.label, count:c.list.length}))} /></div>
          <ol className={css.list} aria-label="Fila" onKeyDown={event => {const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;if (!step) return;event.preventDefault();move(step);
            const at = [...event.currentTarget.querySelectorAll("button")], i = at.indexOf(document.activeElement);at[Math.min(at.length - 1, Math.max(0, i + step))]?.focus();}}>
            {list.map(entry => <Entry key={entry.id} entry={entry} selected={!narrow && entry.id === current?.id} onSelect={() => {setChosen(entry.id);if (narrow) setSheet(true);}} />)}</ol>
          {rest > 0 && <p className={css.more}><a href="#crm">Mais {rest} sem próximo passo no CRM</a></p>}</div>
        {!list.length ? <div className={css.alone}><EmptyState icon={Check} title={cut === "adiada" ? "Nada adiado" : "Nada esperando por você"} action={scope === "minha" && !only ? <TextAction onClick={() => setScope("equipe")}>Ver o que espera pela equipe</TextAction> : undefined} /></div> : !narrow && <div className={css.open}>{focus}</div>}</>}
    </section>
    {narrow && sheet && current && <ResponsiveDialog open size="md" title={current.title} onClose={() => setSheet(false)}><div className={css.inSheet}>{focus}</div></ResponsiveDialog>}
    {note && <p className={css.note} role="status"><Check size={15} aria-hidden="true" />{note}</p>}
    {enter && <AccountAccess companyId={enter.id} role={role} preset={{place:enter.place}} close={() => {setEnter(null);data.reload();}} />}
    {fixing && <QuickFix kind={fixing.kind} id={fixing.id} close={() => setFixing(null)} done={() => {setNote(fixed[fixing.kind] + " em " + fixing.company + ".");setFixing(null);data.reload();}} />}
    {steps.view}
    {deal && <DealDialog key={deal} id={deal} team={data.team} mine={onlyMine(session.staff.role)} staffId={session.staff.id} writable={operate} close={() => setDeal(null)} done={() => {setDeal(null);data.reloadSales();}} onChanged={data.reloadSales} />}
  </div>;
}
