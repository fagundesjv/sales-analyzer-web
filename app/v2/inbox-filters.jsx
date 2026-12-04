"use client";
import {useState} from "react";
import {BottomSheet, Popover} from "@content-ventures/design-system/v3";
import {ChevronDown, SlidersHorizontal, X} from "lucide-react";
import {useMedia} from "../../lib/onboarding-view";
import css from "./inbox-filters.module.css";

/**
 * The filters of Conversas: the V1's (components/zoe-conversas/inbox-filter.ts) with the counts of each one, made easier
 * (owner, 30/11): three shortcuts always in sight, the rest in groups behind "Filtros", the chosen one as a chip that
 * closes. The rules and counts come from the API (`filter`, `period`), the same rule for the list and for its number.
 */
export const startFilter = "precisam";
export const filterWords = {
  todas:"Todas", precisam:"Precisam de você", esperando:"Esperando resposta", quentes_esperando:"Quentes esperando", esperando_30:"Há mais de 30 min",
  em_risco:"Em risco", passou_do_corte:"Depois do ponto de corte", follow_up:"Follow-ups para hoje", hoje:"Conversas de hoje", novos_hoje:"Contatos novos hoje",
  vendas_hoje:"Vendas de hoje", vendas:"Vendas", quentes:"Quentes", mornos:"Mornos", frios:"Frios", sem_temperatura:"Sem temperatura",
  ganhos:"Ganhos", perdidos:"Perdidos", resolvidos:"Resolvidos", anexos_cliente:"Enviou PDF ou imagem", pdf_cliente:"Enviou PDF", imagem_cliente:"Enviou imagem",
};
const groups = [
  {label:"Atenção e atendimento", items:["esperando","quentes_esperando","esperando_30","em_risco","passou_do_corte","follow_up"]},
  {label:"Atividade e vendas", items:["hoje","novos_hoje","vendas_hoje","vendas"]},
  {label:"Temperatura", items:["quentes","mornos","frios","sem_temperatura"]},
  {label:"Resultados registrados", items:["ganhos","perdidos","resolvidos"]},
  {label:"Arquivos do cliente", items:["anexos_cliente","pdf_cliente","imagem_cliente"]},
];
export const periodWords = {"24h":"Últimas 24 horas","48h":"Últimas 48 horas","7d":"Últimos 7 dias","30d":"Últimos 30 dias"};
const shortcuts = [["precisam",false],["todas",false],["todas",true]];
const number = value => Number.isInteger(value) ? value.toLocaleString("pt-BR") : null;

/** The address of the list: the filter, the period, the favourites, the line and the search. */
export function inboxPath({filter, period, favorite, line, query}) {
  const params = new URLSearchParams({filter});
  if (period) params.set("period", period);
  if (favorite) params.set("favorite", "true");
  if (line) params.set("connectionId", line);
  if (query) params.set("q", query);
  return "conversations?" + params;
}

export function InboxFilters({state, onChange, counts, lines = [], cutOn, search}) {
  const mobile = useMedia("(max-width: 600px)");
  const [open, setOpen] = useState(false);
  const {filter, period, favorite, line} = state;
  const set = change => onChange({...state, ...change});
  const inGroups = !["precisam","todas"].includes(filter);
  const chips = [inGroups && {key:"filter", label:filterWords[filter], clear:{filter:startFilter}},
    period && {key:"period", label:periodWords[period], clear:{period:null}},
    line && {key:"line", label:lines.find(x => x.id === line)?.name ?? "WhatsApp", clear:{line:null}}].filter(Boolean);
  const shortcutOn = ([id, fav]) => !inGroups && filter === id && favorite === fav;
  const shortcutRow = <div className={css.shortcuts} role="group" aria-label="Atalhos da caixa">
        {shortcuts.map(([id, fav]) => <button key={id + fav} type="button" className={css.shortcut} aria-pressed={shortcutOn([id, fav])}
          onClick={() => set({filter:id, favorite:fav})}>{fav ? "Favoritas" : filterWords[id]}
          {!fav && number(counts?.[id]) && <span className={css.count} data-hot={id === "precisam" && counts[id] > 0 || undefined}>{number(counts[id])}</span>}</button>)}
      </div>;
  const trigger = props => <button type="button" {...props} className={css.open} data-on={chips.length > 0 || undefined}>
    <SlidersHorizontal size={15} aria-hidden="true" />Filtros{chips.length > 0 && <span className={css.badge}>{chips.length}</span>}<ChevronDown size={14} aria-hidden="true" /></button>;
  const content = ({close}) => <div className={css.groups}>
          {groups.map(group => <section key={group.label} aria-label={group.label}><h3>{group.label}</h3>
            {group.items.map(id => {
              // The cut point is always offered (owner, 30/11); before the Zoe measures it, the option says so instead of hiding.
              const waiting = id === "passou_do_corte" && !cutOn;
              return <button key={id} type="button" className={css.option} aria-pressed={filter === id} disabled={waiting}
                data-empty={counts && !counts[id] || undefined} onClick={() => {set({filter:filter === id ? startFilter : id, favorite:false});close();}}>
                <span>{filterWords[id]}{waiting && <small className={css.optionHint}>O ponto de corte ainda não está ativo nesta conta</small>}</span>
                <span className={css.optionCount}>{waiting ? "" : number(counts?.[id]) ?? ""}</span></button>;
            })}</section>)}
          <section aria-label="Período"><h3>Período</h3><div className={css.periods}>
            {[[null,"Tudo"],["24h","24 h"],["48h","48 h"],["7d","7 dias"],["30d","30 dias"]].map(([value,label]) =>
              <button key={label} type="button" aria-pressed={period === value} onClick={() => set({period:value})}>{label}</button>)}</div></section>
          {lines.length > 1 && <section aria-label="WhatsApp"><h3>WhatsApp</h3>
            {[{id:null,name:"Todos os WhatsApps"},...lines].map(x => <button key={x.id ?? "all"} type="button" className={css.option} aria-pressed={line === x.id}
              onClick={() => {set({line:x.id});close();}}><span>{x.name}</span></button>)}</section>}
        </div>;
  return <div className={css.wrap}>
    <div className={css.bar}>
      <div className={css.search}>{search}</div>
      {mobile ? <>
        {trigger({onClick:() => setOpen(true), "aria-expanded":open, "aria-haspopup":"dialog"})}
        <BottomSheet open={open} onClose={() => setOpen(false)} title="Filtros de Conversas">
          {content({close:() => setOpen(false)})}
        </BottomSheet>
      </> : <Popover label="Filtros de Conversas" width={340} align="end" className={css.panel} trigger={trigger}>
        {content}
      </Popover>}
    </div>
    {shortcutRow}
    {chips.length > 0 && <div className={css.chips} aria-label="Filtros ativos">{chips.map(chip => <button key={chip.key} type="button" className={css.chip}
      onClick={() => set(chip.clear)} aria-label={"Tirar o filtro " + chip.label}>{chip.label}<X size={13} aria-hidden="true" /></button>)}
      {chips.length > 1 && <button type="button" className={css.clearAll} onClick={() => set({filter:startFilter, period:null, line:null, favorite:false})}>Limpar tudo</button>}</div>}
  </div>;
}
