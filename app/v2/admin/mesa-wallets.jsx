"use client";
import {useState} from "react";
import {Button, SearchField} from "@content-ventures/design-system/v3";
import {ArrowRightLeft, Plus, SearchX, Wallet} from "lucide-react";
import {EmptyState} from "../../../src/ui/os/empty-state";
import {Menu} from "../../../src/ui/os/menu";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can, plural} from "../../../lib/staff-rules.mjs";
import {deskInitials} from "../../../lib/desk-rules.mjs";
import {CompanyFace} from "./face";
import css from "./mesa.module.css";
import {Failed, Loading} from "./parts";
import {Sheet} from "./central-parts";
import {useEveryMinute} from "./desk";

const loose = "sem_gerente", keyOf = wallet => wallet.manager?.id ?? loose, first = name => name.split(" ")[0];
const clients = count => plural(count, "cliente", "clientes");
/** What a client is doing, in the words of the V1's wallets. */
const stats = company => !company.operational ? "fora de operação" : !company.online ? "sem WhatsApp conectado" : (company.leadsEmRisco ?? 0) + " em risco · " + (company.esperando ?? 0) + " esperando";
const Face = ({company}) => <CompanyFace name={company.name} />;

/**
 * "Carteiras", the V1's: who of the team looks after which client. The people on the left, one at a time on the right: their clients (open one, move it
 * to someone else or take it out) and every other client to add, the ones without a manager first. A change is one `PATCH` of the company.
 */
export function Wallets({session}) {
  const read = useStaffRead("desk/wallets"), money = can(session.staff.role, "manage"), [chosen, setChosen] = useState(null), [query, setQuery] = useState(""), [busy, setBusy] = useState(null), [said, setSaid] = useState(null), [failed, setFailed] = useState(null);
  useEveryMinute(read);
  if (read.error && !read.data) return <div className={css.inboxEmpty}><Failed error={read.error} retry={read.retry} /></div>;
  if (!read.data) return <div className={css.inboxEmpty}><Loading label="Carregando as carteiras…" /></div>;
  const wallets = read.data.items, me = read.data.me;
  if (!wallets.length) return <Sheet empty={<EmptyState icon={Wallet} title="Nenhuma carteira" description="Quando houver clientes, eles aparecem aqui, por quem atende cada um." />} />;
  const wallet = wallets.find(item => keyOf(item) === chosen) ?? wallets.find(item => item.manager?.id === me) ?? wallets[0], owner = wallet.manager;
  const team = wallets.filter(item => item.manager && item.active).map(item => item.manager);
  const needle = query.trim().toLocaleLowerCase("pt-BR"), candidates = !owner ? [] : wallets.flatMap(item => item.companies.map(company => ({company, from:item.manager}))).filter(item => item.from?.id !== owner.id)
    .filter(item => !needle || (item.company.name + " " + (item.from?.name ?? "")).toLocaleLowerCase("pt-BR").includes(needle)).sort((a, b) => Number(Boolean(a.from)) - Number(Boolean(b.from)) || a.company.name.localeCompare(b.company.name, "pt-BR"));
  async function move(company, from, to) {
    if (busy) return;
    setBusy(company.id);setFailed(null);
    try {
      await staffRequest("companies/" + company.id, {method:"PATCH", body:{accountManagerId:to?.id ?? null}});
      setSaid(to ? company.name + " agora está com " + first(to.name) + "." + (from && from.id !== to.id ? " Saiu da carteira de " + first(from.name) + "." : "") : company.name + " ficou sem responsável.");
      read.retry();
    } catch (error) {setFailed(error.message);}
    finally {setBusy(null);}
  }
  return <section className={css.wallets} data-panes="" aria-label="Carteiras da equipe">
    <nav className={css.team} aria-label="Pessoas da equipe">
      <p className={css.kicker}>Equipe</p>
      {wallets.map(item => {
        const key = keyOf(item), active = key === keyOf(wallet);
        return <button key={key} type="button" className={css.member} data-active={active} aria-pressed={active} onClick={() => {setChosen(key);setQuery("");setSaid(null);}}>
          <span className={css.memberFace} data-loose={!item.manager}>{item.manager ? deskInitials(item.manager.name) : "?"}</span>
          <span className={css.memberText}><b>{item.manager ? item.manager.name : "Sem responsável"}{item.manager?.id === me && <em> · você</em>}{item.manager && !item.active && <em> · saiu da equipe</em>}</b>
            <small>{clients(item.clients)}{(item.leadsEmRisco ?? 0) > 0 && <> · <i>{item.leadsEmRisco} em risco</i></>}</small></span>
        </button>;
      })}
    </nav>
    <div className={css.editor}>
      <header className={css.walletHead}><h2>{owner ? "Carteira de " + owner.name : "Clientes sem responsável"}</h2>
        <p>{clients(wallet.clients)} · {wallet.leadsEmRisco ?? 0} em risco · {wallet.esperando ?? 0} esperando</p></header>
      {said && <p className={css.notice} role="status">{said}</p>}{failed && <p className={css.notice} data-bad="" role="alert">{failed}</p>}
      <div className={css.columns} data-single={!owner}>
        <section className={css.column} aria-label={owner ? "Na carteira" : "Sem responsável"}>
          <h3>{owner ? "Na carteira" : "Esperando um responsável"}<span>{wallet.companies.length}</span></h3>
          <ul className={css.walletList}>
            {wallet.companies.map(company => <li key={company.id} className={css.walletRow}>
              <a className={css.walletClient} href={"#contas/" + company.id} aria-label={"Abrir " + company.name}><Face company={company} /><span className={css.walletText}><b>{company.name}</b><small>{stats(company)}</small></span></a>
              {money && <Menu label={"Mover " + company.name} side="bottom" width={240} sections={[{items:[
                ...team.filter(person => person.id !== owner?.id).map(person => ({label:person.name, onSelect:() => move(company, owner, person)})),
              ]}, ...(owner ? [{items:[{label:"Tirar da carteira", danger:true, onSelect:() => move(company, owner, null)}]}] : [])]}
              trigger={trigger => <button type="button" className={css.action} disabled={Boolean(busy)} aria-label={(owner ? "Mover " : "Dar para ") + company.name} {...trigger}><ArrowRightLeft size={13} aria-hidden="true" />{owner ? "Mover" : "Dar para"}</button>} />}
            </li>)}
            {!wallet.companies.length && <li className={css.walletEmpty}>{owner ? first(owner.name) + " ainda não tem clientes. Escolha em Adicionar clientes." : "Todos os clientes têm responsável."}</li>}
          </ul>
        </section>
        {owner && <section className={css.column} aria-label="Adicionar clientes">
          <h3>Adicionar clientes</h3>
          {money ? <>
            <SearchField label="Buscar cliente" placeholder="Cliente ou responsável atual" value={query} onValueChange={setQuery} maxLength={80} />
            <ul className={css.walletList}>
              {candidates.map(({company, from}) => <li key={company.id} className={css.walletRow}>
                <span className={css.walletClient}><Face company={company} /><span className={css.walletText}><b>{company.name}</b><small data-loose={!from ? "" : undefined}>{from ? "com " + from.name : "sem responsável"} · {stats(company)}</small></span></span>
                <Button size="sm" variant="secondary" loading={busy === company.id} disabled={Boolean(busy)} aria-label={"Adicionar " + company.name} onClick={() => move(company, from, owner)}><Plus size={13} aria-hidden="true" />Adicionar</Button>
              </li>)}
              {!candidates.length && <li className={css.walletEmpty}>{query ? <><SearchX size={14} aria-hidden="true" /> Nenhum cliente com esse nome.</> : "Todos os clientes já estão com " + first(owner.name) + "."}</li>}
            </ul></> : <p className={css.emptyNote}>O seu papel só vê as carteiras: mudar o responsável é de quem libera contas.</p>}
        </section>}
      </div>
    </div>
  </section>;
}
