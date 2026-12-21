"use client";
import {useEffect, useState} from "react";
import {Alert, Avatar, Badge, Button, SearchField} from "@content-ventures/design-system/v3";
import {CompanyFace} from "./face";
import {ArrowRight, LogIn} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {Pills} from "../../../src/ui/os/pills";
import {useStaffAction, useStaffRead} from "../../../lib/staff-client";
import {clientAccessMode, clientAccessRows} from "../../../lib/client-account-search.mjs";
import {pagesFound} from "../../../lib/central-menu.mjs";
import {enterSupportTab} from "../../../lib/support-mode";
import {placeAddress, plural} from "../../../lib/staff-rules.mjs";
import {can} from "../../../lib/staff-rules.mjs";
import {Failed, Loading, State} from "./parts";
import {usePeopleFound, useWallet} from "./scope";
import css from "./account-search.module.css";

/** One search for everything: a page of the Central, an account and a person of a client (never the internal Sales Analyzer staff roster). A name opens its file; "Acessar" goes in as that person. */
export function ClientAccountSearch({role:staffRole, close}) {
  const [typed, setTyped] = useState(""), [q, setQ] = useState(""), [role, setRole] = useState(""), [page, setPage] = useState(1);
  const [opening, setOpening] = useState(null), action = useStaffAction();
  useEffect(() => {if (typed.trim() === q) return;const timer = setTimeout(() => {setQ(typed.trim());setPage(1);}, 250);return () => clearTimeout(timer);}, [typed, q]);
  const wallet = useWallet(), read = usePeopleFound({q, role, page});
  const pages = pagesFound(typed, staffRole), accounts = useStaffRead(q.length > 1 ? "companies?q=" + encodeURIComponent(q) : null), found = typed.trim() === q ? (accounts.data?.items ?? []).filter(x => !wallet.ids || wallet.ids.has(x.id)).slice(0, 5) : [];
  const ready = read.ready && typed.trim() === q, data = ready ? read.data : null, rows = clientAccessRows(data?.items ?? [], role);
  // Nobody by that name, but a page or an account was found: the part of the people steps aside.
  const none = ready && !role && rows.length === 0 && (pages.length > 0 || found.length > 0 || Boolean(wallet.ids) && q.length < 2);
  const access = row => {
    setOpening(row.key);
    action.run("support", "POST", {companyId:row.company.id, personId:row.person.id, mode:clientAccessMode(staffRole),
      reason:"Acesso ao dashboard pela busca de clientes", destination:"inicio"}, made => {
      enterSupportTab("/dashboard#contas/" + row.company.id);window.location.assign(placeAddress(made.destination));
    });
  };
  return <ResponsiveDialog open size="lg" title="Buscar" description="Um cliente, uma pessoa ou uma tela da Central." onClose={close}>
    <div className={css.search}>
      <SearchField label="Buscar cliente, pessoa ou tela" placeholder="Cliente, pessoa, e-mail ou tela" value={typed} onValueChange={setTyped} maxLength={120} autoFocus />
      {pages.length > 0 && <section className={css.group} aria-label="Telas"><h3>Telas</h3><ul>{pages.map(page => <li key={page.href}><a className={css.page} href={page.href} onClick={close}>{page.label}<ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul></section>}
      {found.length > 0 && <section className={css.group} aria-label="Clientes"><h3>Clientes</h3><ul>{found.map(company => <li key={company.id}><a className={css.page} href={"#contas/" + company.id} onClick={close}><CompanyFace name={company.name} size="sm" /><b>{company.name}</b><State company={company} /><ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul></section>}
      {none ? null : <><h3 className={css.title}>Pessoas</h3><Pills label="Papel no cliente" value={role} onChange={value => {setRole(value);setPage(1);}} items={[
        {value:"",label:"Todos"}, {value:"manager",label:"Donos / gestores"}, {value:"seller",label:"Vendedores"}]} />
      {can(staffRole, "manage") && <p className={css.note}>Você terá gestão completa do cliente, também na visão do vendedor. O acesso e as alterações ficam registrados.</p>}</>}
      {action.error && <Alert tone="danger" compact role="alert">{action.error}</Alert>}
      <div aria-busy={!ready} aria-live="polite" hidden={none}>
        {read.error ? <Failed error={read.error} retry={read.retry} /> : !ready ? <Loading label="Buscando clientes…" /> : <>
          <p className={css.note}>{plural(data.total, "pessoa encontrada", "pessoas encontradas")}</p>
          {rows.length === 0 ? <p>Ninguém encontrado. Tente outro nome, e-mail ou cliente.</p> : <ul className={css.results} aria-label="Clientes encontrados">{rows.map(row => {
            const manager = row.company.role === "manager", blocked = row.person.account === "blocked";
            return <li key={row.key} className={css.result}>
              <Avatar name={row.person.name} size="sm" decorative />
              <div className={css.person}><strong><a href={"#usuarios/" + row.person.id} onClick={close}>{row.person.name}</a></strong><span><a href={"#contas/" + row.company.id} onClick={close}>{row.company.name}</a> · <Badge>{manager ? "Dono / gestor" : "Vendedor"}</Badge></span><small>{row.person.email}{blocked ? " · Cliente bloqueado" : ""}</small></div>
              <Button size="sm" variant="secondary" icon={LogIn} loading={action.pending && opening === row.key} disabled={blocked || action.pending}
                aria-label={"Entrar como " + row.person.name + " em " + row.company.name} onClick={() => access(row)}>Entrar</Button>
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
