"use client";
import {useEffect, useState} from "react";
import {Alert, Avatar, Badge, Button, SearchField} from "@content-ventures/design-system/v3";
import {LogIn} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {accountSearchQuery, clientAccessMode, clientAccessRows} from "../../../lib/client-account-search.mjs";
import {enterSupportTab} from "../../../lib/support-mode";
import {placeAddress, plural} from "../../../lib/staff-rules.mjs";
import {Failed, Loading} from "./parts";
import css from "./account-search.module.css";

/** Search customer memberships, never the internal Sales Analyzer staff roster. */
export function ClientAccountSearch({role:staffRole, close}) {
  const [typed, setTyped] = useState(""), [q, setQ] = useState(""), [role, setRole] = useState(""), [page, setPage] = useState(1);
  const [opening, setOpening] = useState(null), action = useStaffAction();
  useEffect(() => {if (typed.trim() === q) return;const timer = setTimeout(() => {setQ(typed.trim());setPage(1);}, 250);return () => clearTimeout(timer);}, [typed, q]);
  const read = useStaffRead(accountSearchQuery({q, role, page}));
  const ready = read.ready && typed.trim() === q, data = ready ? read.data : null, rows = clientAccessRows(data?.items ?? [], role);
  const access = row => {
    setOpening(row.key);
    action.run("support", "POST", {companyId:row.company.id, personId:row.person.id, mode:clientAccessMode(staffRole, row.company.role),
      reason:"Acesso ao dashboard pela busca de contas de clientes", destination:"inicio"}, made => {
      enterSupportTab("/dashboard#contas/" + row.company.id);window.location.assign(placeAddress(made.destination));
    });
  };
  return <ResponsiveDialog open size="lg" title="Acessar conta de um cliente" description="Busque o dono, gestor ou vendedor pelo nome, e-mail ou empresa." onClose={close}>
    <div className={css.search}>
      <SearchField label="Buscar pessoa ou empresa" placeholder="Nome, e-mail ou empresa" value={typed} onValueChange={setTyped} maxLength={120} autoFocus />
      <Pills label="Papel na empresa cliente" value={role} onChange={value => {setRole(value);setPage(1);}} items={[
        {value:"",label:"Todos"}, {value:"manager",label:"Donos / gestores"}, {value:"seller",label:"Vendedores"}]} />
      {staffRole === "owner" && <p className={css.note}>Você terá gestão completa da empresa, também na visão do vendedor. O acesso e as alterações ficam registrados.</p>}
      {action.error && <Alert tone="danger" compact role="alert">{action.error}</Alert>}
      <div aria-busy={!ready} aria-live="polite">
        {read.error ? <Failed error={read.error} retry={read.retry} /> : !ready ? <Loading label="Buscando contas de clientes…" /> : <>
          <p className={css.note}>{plural(data.total, "pessoa encontrada", "pessoas encontradas")}</p>
          {rows.length === 0 ? <p>Nenhuma conta encontrada. Tente outro nome, e-mail ou empresa.</p> : <ul className={css.results} aria-label="Contas de clientes encontradas">{rows.map(row => {
            const manager = row.company.role === "manager", blocked = row.person.account === "blocked";
            return <li key={row.key} className={css.result}>
              <Avatar name={row.person.name} size="sm" decorative />
              <div className={css.person}><strong>{row.person.name}</strong><span>{row.company.name} · <Badge>{manager ? "Dono / gestor" : "Vendedor"}</Badge></span><small>{row.person.email}{blocked ? " · Conta bloqueada" : ""}</small></div>
              <Button size="sm" variant="secondary" icon={LogIn} loading={action.pending && opening === row.key} disabled={blocked || action.pending}
                aria-label={"Acessar " + row.person.name + " em " + row.company.name} onClick={() => access(row)}>Acessar</Button>
            </li>;
          })}</ul>}
          {data.total > data.limit && <nav className={css.pages} aria-label="Páginas da busca de contas">
            <Button size="sm" variant="secondary" disabled={page === 1 || action.pending} onClick={() => setPage(value => value - 1)}>Anterior</Button>
            <span>Página {page} de {Math.ceil(data.total / data.limit)}</span>
            <Button size="sm" variant="secondary" disabled={page * data.limit >= data.total || action.pending} onClick={() => setPage(value => value + 1)}>Próxima</Button>
          </nav>}
        </>}
      </div>
    </div>
  </ResponsiveDialog>;
}
