"use client";
import {Avatar} from "@content-ventures/design-system/v3";
import {Headset} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {useStaffRead} from "../../../lib/staff-client";
import {periodParams, usageText} from "../../../lib/users-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {Failed, Loading} from "./parts";
import css from "./usage.module.css";

/** How long our own team was inside a client to help. Two sessions at the same time count once, and none of it is in the use of the client. */
export function SupportUsage({state}) {
  const range = periodParams(state), read = useStaffRead(range ? "usage/support?" + range.join("&") : null), people = read.data?.items ?? [], most = Math.max(1, ...people.map(p => p.connectedMs));
  if (read.error) return <Failed error={read.error} retry={read.retry} />;
  if (!read.data) return <Loading label="Consultando o suporte…" />;
  if (!people.length) return <EmptyState size="compact" icon={Headset} title="Ninguém da equipe entrou em um cliente neste período" />;
  return <section aria-label="Atividade interna da SA"><div className={css.head} data-kind="equipe" aria-hidden="true"><span>Pessoa da SA</span><span>Dentro de clientes</span><span>Clientes</span><span>Só olhou</span><span>Operou</span><span>Alterações</span></div>
    <ol className={css.rows} data-kind="equipe">{people.map(p => <li key={p.id} className={css.row}><div className={css.line}><span className={css.who}><Avatar name={p.name} size="sm" decorative /><span><b>{p.name}</b><small>{plural(p.sessions, "acesso", "acessos")}</small></span></span>
      <span className={css.time}><b>{usageText(p.connectedMs)}</b><i aria-hidden="true"><i data-plain="" style={{width:Math.max(p.connectedMs > 0 ? 2 : 0, 100 * p.connectedMs / most) + "%"}} /></i></span>
      {[["Clientes", p.accounts], ["Só olhou", p.sessions - p.operatingSessions], ["Operou", p.operatingSessions], ["Alterações", p.actions]].map(([label, n]) => <span key={label} data-num="" data-label={label}><b>{n}</b></span>)}</div></li>)}</ol>
    <p className={css.foot}>Este tempo não entra no uso do cliente.</p></section>;
}
