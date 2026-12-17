"use client";
import {useState} from "react";
import {Activity, CalendarDays, ChevronLeft, ChevronRight, LockKeyhole} from "lucide-react";
import {Alert, Badge, Button, ButtonLink, IconButton} from "@content-ventures/design-system/v3";
import {DetailPage,DetailSection} from "../../src/ui/os/detail";
import {EmptyState} from "../../src/ui/os/empty-state";
import {useV2Read} from "../../lib/v2-client";
import {SellerUsage} from "./seller-usage";
import {ReadState} from "./read-state";
import s from "./settings.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const monthName = new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"});
const monthShort = new Intl.DateTimeFormat("pt-BR",{month:"short",timeZone:"UTC"});
const monthDay = new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"long",timeZone:"UTC"});
const monthStart = (period,offset = 0) => {
  const [year,month] = period.split("-").map(Number);
  return new Date(Date.UTC(year,month - 1 + offset,1));
};
const shift = (period,offset) => monthStart(period,offset).toISOString().slice(0,7);
const capital = text => text[0].toUpperCase() + text.slice(1);
const monthLabel = period => capital(monthName.format(monthStart(period)));
const shortLabel = period => capital(monthShort.format(monthStart(period)).replace(".","")) + " " + period.slice(0,4);

function MonthPicker({value, max, onChange}) {
  return <div className={s.month} role="group" aria-label="Mês de referência">
    <IconButton icon={ChevronLeft} label="Mês anterior" variant="ghost" size="sm" disabled={value <= shift(max,-36)}
      onClick={() => onChange(shift(value,-1))} />
    <span aria-live="polite"><b>{monthLabel(value)}</b><i aria-hidden="true">{shortLabel(value)}</i></span>
    <IconButton icon={ChevronRight} label="Próximo mês" variant="ghost" size="sm" disabled={value >= max}
      onClick={() => onChange(shift(value,1))} />
  </div>;
}

function Quota({commercial, period, current}) {
  const {limitCalls,consumedCalls,reservedCalls} = commercial;
  const limited = limitCalls > 0;
  const balance = limitCalls === null ? null : Math.max(0,limitCalls - consumedCalls - reservedCalls);
  const used = limited ? Math.min(consumedCalls / limitCalls,1) : 0;
  const reserved = limited ? Math.min(reservedCalls / limitCalls,1 - used) : 0;
  const share = Math.round((used + reserved) * 100);
  const level = !limited ? null : balance === 0 ? "over" : share >= 80 ? "warn" : null;
  const amounts = [["consumed","Usadas",consumedCalls], ["reserved","Em análise",reservedCalls], ["available","Disponíveis",balance]];
  return <section className={s.quota} aria-labelledby="analysis-quota" data-level={level || undefined}>
    <div className={s.quotaHead}><h2 id="analysis-quota">Análises da empresa</h2>
      {level ? <Badge tone={level === "over" ? "red" : "amber"} dot>{level === "over" ? "Limite atingido" : "Perto do limite"}</Badge> :
        current && limited && <small>Renova em {monthDay.format(monthStart(period,1)).replace(/^1 /,"1º ")}</small>}</div>
    <div className={s.quantity}><strong>{integers.format(consumedCalls)}</strong>
      <span>{limitCalls === null ? "análises usadas" : "de " + integers.format(limitCalls) + " no mês"}</span>
      {limited && <b>{share}%</b>}</div>
    {limited && <div aria-hidden="true" className={s.meter}>
      <i data-tone="consumed" style={{width:(used * 100) + "%"}} />
      <i data-tone="reserved" style={{width:(reserved * 100) + "%"}} />
    </div>}
    <dl className={s.legend}>{amounts.map(([tone,label,value]) => <div key={tone}>
      <dt><i aria-hidden="true" data-tone={tone} />{label}</dt><dd>{value === null ? "Sem limite definido" : integers.format(value)}</dd>
    </div>)}</dl>
  </section>;
}

// Provider cost and tariffs belong to the platform. The company sees its own analyses.
function readingIssue(data, period, workspaceId) {
  if (data.workspaceId !== workspaceId || data.period !== period)
    return "A leitura recebida corresponde a outra empresa ou período. Consulte o mês novamente.";
  if (!["provider_metered","local_simulated"].includes(data.mode) || data.scope !== "diagnostic_analysis")
    return "O modo ou o escopo desta leitura de uso é incompatível.";
  return null;
}
const isIdle = data => !data.commercial.consumedCalls && !data.commercial.reservedCalls && !data.cost?.blockedReason;

function UsageResult({data, period, currentMonth, workspaceId, showCurrent}) {
  const issue = readingIssue(data,period,workspaceId);
  if (issue) return <p role="alert">{issue}</p>;
  const {commercial,cost} = data;
  const past = period < currentMonth;
  if (isIdle(data)) return past ? <EmptyState size="page" icon={CalendarDays} preview="usage" title="Sem uso registrado neste mês"
      description="Nenhuma conversa foi analisada nesse período."
      action={<Button variant="primary" onClick={showCurrent}>Ver mês atual</Button>} /> :
    <EmptyState size="page" icon={Activity} preview="usage" title="Nenhuma análise neste mês"
      description={(commercial.limitCalls > 0 ? "Sua empresa tem " + integers.format(commercial.limitCalls) + " análises disponíveis. " : "") +
        "O consumo aparece aqui quando a Zoe lê as conversas da equipe."}
      action={<ButtonLink href="#entrada" variant="primary">Abrir conversas</ButtonLink>} />;
  return <>
    {cost?.blockedReason === "provider_usage_above_cap" && <Alert tone="attention" role="status" title="Novas análises pausadas neste mês">
      O consumo passou do limite autorizado para a empresa. O que já foi lido continua disponível.</Alert>}
    <Quota commercial={commercial} period={period} current={!past} />
  </>;
}

export function BudgetUsage({session,context}) {
  const currentMonth = new Date().toISOString().slice(0,7);
  const [period,setPeriod] = useState(currentMonth);
  const manager = session.workspace.role === "manager";
  const usage = useV2Read(manager ? "budget/usage?period=" + period : null,context,0,"budget/usage");
  return <DetailPage title="Uso de análises" icon={Activity}>
    {manager && <div><MonthPicker value={period} max={currentMonth} onChange={setPeriod} /></div>}
    {manager ? <ReadState read={usage}>{data => <UsageResult data={data} period={period}
      currentMonth={currentMonth} workspaceId={session.workspace.id} showCurrent={() => setPeriod(currentMonth)} />}</ReadState> :
      <EmptyState icon={LockKeyhole} size="page" preview="usage" title="Uso disponível para gestores"
        description="O gestor acompanha o consumo de análises da empresa."
        action={<ButtonLink href="#performance" variant="primary">Ver minha performance</ButtonLink>} />}
    {manager && <ButtonLink href="#performance" variant="ghost">Ver atividade e vendas da equipe</ButtonLink>}
  </DetailPage>;
}

export function MonthlySales({session,context}){
  const currentMonth=new Date().toISOString().slice(0,7);
  const [period,setPeriod]=useState(currentMonth);
  return <DetailSection title="Ganhos por mês">
    <MonthPicker value={period} max={currentMonth} onChange={setPeriod}/>
    <SellerUsage key={period} period={period} context={context} session={session}
      past={period<currentMonth} showCurrent={()=>setPeriod(currentMonth)}/>
  </DetailSection>;
}
