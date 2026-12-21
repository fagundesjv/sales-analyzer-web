"use client";
import {useState} from "react";
import {Button} from "@content-ventures/design-system/v3";
import {CalendarDays, Trophy} from "lucide-react";
import {money} from "../../lib/operation";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import css from "./overview.module.css";
import p from "./performance.module.css";

/** The sum of one kind of sale over the days, in words: {amount, detail}; null without data. */
export function series(days, key) {
  if (!days.length || !days.every(day => Number.isInteger(day[key]) && Number.isSafeInteger(day[key+"Cents"]))) return null;
  const sum = field => days.reduce((total, d) => total + (d[field] ?? 0), 0);
  const count = sum(key), missing = sum(key+"WithoutAmount");
  const amount = count && missing === count ? "Sem valor" : money(sum(key+"Cents"));
  const detail = count + (count === 1 ? " venda" : " vendas") + (missing ? " · " + missing + " sem valor" : "");
  return {amount, detail, count};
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

const weekday = day => new Date(day + "T12:00:00Z").toLocaleDateString("pt-BR", {weekday:"short", timeZone:"UTC"}).replace(".", "");

/** One cell of the sales table: the amount over the count; a dash on a day without that kind of sale. */
function SaleCell({days, kind}) {
  const sale = series(days, kind);
  if (!sale) return <td><span className={p.none}>sem dados</span></td>;
  if (!sale.count) return <td><span className={p.none} aria-label="Nenhuma">—</span></td>;
  return <td><strong>{sale.amount}</strong><small>{sale.detail}</small></td>;
}

// Owner 21/12: the list broke each value over two lines. Now a table: the day, then what was registered and what was
// confirmed that day, side by side, and the period's total at the foot.
export function DailySales({person}) {
  const [open,setOpen] = useState(false);
  const days = person.days.filter(day => day.wins || day.confirmedWins);
  if (!days.length) return null;
  return <>
    <Button size="sm" variant="secondary" icon={CalendarDays} aria-label={"Vendas por dia de " + person.name} onClick={()=>setOpen(true)}>Vendas por dia</Button>
    {open && <ResponsiveDialog open size="sm" title={"Vendas de " + person.name} onClose={()=>setOpen(false)}
      description="Pela data de cada registro ou confirmação, no horário de Brasília.">
      <table className={p.salesTable}>
        <thead><tr><th scope="col">Dia</th><th scope="col">Registradas</th><th scope="col">Confirmadas</th></tr></thead>
        <tbody>{[...days].reverse().map(day => <tr key={day.day}>
          <th scope="row"><strong>{day.day.slice(8, 10) + "/" + day.day.slice(5, 7)}</strong><small>{weekday(day.day)}</small></th>
          <SaleCell days={[day]} kind="wins" /><SaleCell days={[day]} kind="confirmedWins" /></tr>)}</tbody>
        {days.length > 1 && <tfoot><tr><th scope="row">Total</th><SaleCell days={days} kind="wins" /><SaleCell days={days} kind="confirmedWins" /></tr></tfoot>}
      </table>
    </ResponsiveDialog>}
  </>;
}
