"use client";
import {useState} from "react";
import {Button} from "@content-ventures/design-system/v3";
import {Trophy} from "lucide-react";
import {money} from "../../lib/operation";
import {DetailRows} from "../../src/ui/os/detail";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import css from "./overview.module.css";

function series(days, key) {
  if (!days.length || !days.every(day => Number.isInteger(day[key]) && Number.isSafeInteger(day[key+"Cents"]))) return null;
  const sum = field => days.reduce((total, d) => total + (d[field] ?? 0), 0);
  const count = sum(key), missing = sum(key+"WithoutAmount");
  const amount = count && missing === count ? "Sem valor" : money(sum(key+"Cents"));
  const detail = count + (count === 1 ? " venda" : " vendas") + (missing ? " · " + missing + " sem valor" : "");
  return {amount, detail};
}

function describe(series) {
  return series ? series.amount + " (" + series.detail + ")" : "sem dados";
}

export function saleActivity(days) {
  return "Registros " + describe(series(days,"wins")) + " · Confirmações " + describe(series(days,"confirmedWins"));
}

export function PerformanceSales({days}) {
  const registered = series(days,"wins"), confirmed = series(days,"confirmedWins");
  return <article className={css.card}>
    <p className={css.cardLabel}><span className={css.icon} data-tone="green"><Trophy size={15} aria-hidden="true" /></span>Vendas confirmadas</p>
    <strong className={css.big}>{confirmed?.amount ?? "—"}</strong>
    <small>{confirmed?.detail ?? "Sem dados de confirmação"}</small>
    <small>Registradas · {describe(registered)}</small>
  </article>;
}

export function DailySales({person}) {
  const [open,setOpen] = useState(false);
  const days = person.days.filter(day => day.wins || day.confirmedWins);
  if (!days.length) return null;
  return <>
    <Button size="sm" variant="ghost" aria-label={"Vendas por dia de " + person.name} onClick={()=>setOpen(true)}>Vendas por dia</Button>
    {open && <ResponsiveDialog open size="sm" title={"Vendas de " + person.name} onClose={()=>setOpen(false)}
      description="Registros e confirmações feitos por esta pessoa na data de cada ação, no horário de Brasília.">
      <DetailRows items={days.reverse().map(day => ({
        label:day.day.split("-").reverse().join("/"),
        value:<><div>Registradas · {describe(series([day],"wins"))}</div>
          <div>Confirmadas · {describe(series([day],"confirmedWins"))}</div></>,
      }))} />
    </ResponsiveDialog>}
  </>;
}
