"use client";
import {useEffect, useState} from "react";
import {Avatar, Button} from "@content-ventures/design-system/v3";
import {Pills} from "../../../src/ui/os/pills";
import {StatTiles} from "../../../src/ui/os/stat-tiles";
import {useStaffRead} from "../../../lib/staff-client";
import {centsText, notMeasured, plural, waitText} from "../../../lib/staff-rules.mjs";
import css from "./staff.module.css";
import {Block, Failed, Loading, TextAction} from "./parts";

const quiet = <span className={css.quietValue}>{notMeasured}</span>;
/** The desk asks again every minute while the screen is in sight, as the V1's does. */
export function useEveryMinute(read) {
  useEffect(() => {
    const again = () => {if (document.visibilityState === "visible") read.retry();};
    const timer = setInterval(again, 60000);
    return () => clearInterval(timer);
  }, [read.retry]);
}
/** While the API still counts, the page says so and asks again soon. */
export function useCounting(read, pending) {
  useEffect(() => {
    if (!(pending > 0)) return;
    const timer = setTimeout(read.retry, 3000);
    return () => clearTimeout(timer);
  }, [pending, read.data]);
}

/** The numbers of one account on the desk, as the cards of the Panorama: who is at risk, who waits, who waits long, who answered, who holds. */
export function DeskTiles({row}) {
  const n = row?.account.numbers, sellers = row?.sellers ?? [], first = sellers[0];
  if (!row) return null;
  if (!n) return <p className={css.muted}>A mesa ainda não tem números desta conta: sem WhatsApp conectado não há conversa para contar.</p>;
  return <StatTiles label="Mesa da conta" columns={5} items={[
    {id:"risk", label:"Em risco", value:n.valorEmRiscoCents === null ? quiet : centsText(String(n.valorEmRiscoCents)), caption:n.leadsEmRisco === null ? undefined : plural(n.leadsEmRisco, "conversa", "conversas") + (n.semValor ? " · " + n.semValor + " sem valor" : ""), warn:(n.leadsEmRisco ?? 0) > 0},
    {id:"waiting", label:"Esperando", value:n.esperando === null ? quiet : n.esperando, caption:n.respostaMediana === null ? undefined : "resposta mediana " + waitText(Math.round(n.respostaMediana))},
    {id:"long", label:"Há mais de 30 min", value:n.esperandoMais30 === null ? quiet : n.esperandoMais30, warn:(n.esperandoMais30 ?? 0) > 0, caption:row.account.longestWait ? "a maior espera: " + waitText(row.account.longestWait) : undefined},
    {id:"hot", label:"Quentes", value:n.quentesEsperando === null ? quiet : n.quentesEsperando, caption:n.quentesEsperando === null ? "a V2 ainda não mede" : undefined},
    {id:"answered", label:"Respondidas", value:n.respondidas === null ? quiet : Math.round(n.respondidas * 100) + "%", caption:n.conversas ? plural(n.conversas, "conversa", "conversas") : undefined},
  ]} />;
}
export function Holders({row}) {
  const sellers = row?.sellers ?? [];
  return <Block title="Quem segura" meta={sellers.length ? plural(sellers.length, "pessoa", "pessoas") : undefined}>
    {sellers.length === 0 ? <p className={css.muted}>Ninguém está com conversa esperando.</p> :
      <ul className={css.cardList} aria-label="Quem segura">{sellers.map(seller => <li key={seller.id}>
        <span className={css.who2}><b>{seller.name ?? "Sem nome"}</b><span>{plural(seller.waiting, "esperando", "esperando")} · a maior há {waitText(seller.longest)}{seller.atRiskCents ? " · " + centsText(String(seller.atRiskCents)) + " em risco" : ""}</span></span></li>)}</ul>}
  </Block>;
}

const filters = [{value:"todos", label:"Todas"}, {value:"mais30", label:"Há mais de 30 min"}, {value:"risco", label:"Em risco"}, {value:"valor", label:"Com valor"}];
/** The conversations that ask for attention in one account, as the list of Conversas has them: who, why, how long, how much; "Entrar" opens the reason. */
export function AttentionList({company, onEnter}) {
  const [filter, setFilter] = useState("todos"), [page, setPage] = useState(1), [items, setItems] = useState([]);
  const path = "desk/conversations?companyId=" + company.id + "&filter=" + filter + "&limit=25" + (page > 1 ? "&page=" + page : ""), read = useStaffRead(path);
  useEffect(() => {setPage(1);setItems([]);}, [filter, company.id]);
  const shown = page === 1 ? read.data?.items ?? [] : [...items, ...(read.data?.items ?? [])], total = read.data?.total ?? 0;
  useEffect(() => {if (read.data && page === 1) setItems(read.data.items);}, [read.data]);
  return <Block title="Conversas que pedem atenção" meta={read.data ? plural(total, "conversa", "conversas") : undefined}>
    <Pills size="sm" label="Filtro das conversas" value={filter} onChange={setFilter} items={filters} />
    {read.error && !read.data ? <Failed error={read.error} retry={read.retry} /> : !read.data ? <Loading label="Carregando as conversas…" /> :
      total === 0 ? <p className={css.emptyLine}>Nenhuma conversa esperando neste recorte.</p> :
      <><ul className={css.rowsList} aria-label="Conversas que pedem atenção">{shown.map(item => <li key={item.id} className={css.rowItem}>
        <span className={css.face}><Avatar name={item.contact} decorative /></span>
        <span className={css.who}><span className={css.name}>{item.contact}</span>
          <small>{item.why}</small>
          {item.lastMessage && <small className={css.quote}>“{item.lastMessage}”</small>}
          <small><span className={item.atRisk ? css.problem : undefined} data-tone="amber">esperando há {waitText(item.waitMinutes)}</span> · {item.seller}{item.valueCents !== null ? " · " + centsText(String(item.valueCents)) : ""}</small></span>
        <span className={css.rowEnd}>{onEnter && <Button size="sm" variant="secondary" aria-label={"Entrar na conversa de " + item.contact} onClick={() => onEnter(item)}>Entrar</Button>}</span></li>)}</ul>
        {shown.length < total && <p className={css.emptyLine}><TextAction disabled={read.loading} onClick={() => {setItems(shown);setPage(x => x + 1);}}>{read.loading ? "Carregando…" : "Ver mais"}</TextAction></p>}</>}
  </Block>;
}
