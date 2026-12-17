"use client";
import {useState} from "react";
import {Button, Select} from "@content-ventures/design-system/v3";
import {useStaffRead} from "../../../lib/staff-client";
import {usageText, periodParams} from "../../../lib/users-rules.mjs";
import {DetailRows} from "../../../src/ui/os/detail";
import {Failed, Loading} from "./parts";
import css from "./users.module.css";

export function SupportUsage({state}) {
  const [visible,setVisible] = useState(false);
  const [person,setPerson] = useState("all");
  const range = periodParams(state);
  const read = useStaffRead(visible && range ? "usage/support?" + range.join("&") : null);
  const people = read.ready ? read.data.items : [];
  const selected = people.some(p => p.id===person) ? person : "all";
  const shown = people.filter(p => selected==="all" || p.id===selected);
  return <section className={css.panel} aria-label="Atividade interna da SA">
    <header className={css.panelHead}>
      <div><h3>Atividade interna da SA</h3><p>Tempo conectado em acesso assistido. As sessões simultâneas da mesma pessoa contam uma vez. Esse tempo fica fora do uso do cliente.</p></div>
      <Button size="sm" variant="secondary" aria-expanded={visible} onClick={()=>setVisible(!visible)}>{visible ? "Ocultar suporte" : "Ver suporte"}</Button>
    </header>
    {visible && (read.error ? <Failed error={read.error} retry={read.retry} /> : !read.ready ? <Loading label="Consultando o suporte…" /> :
      <>
        <label className={css.narrow}>Pessoa da SA<Select label="Pessoa da SA" value={selected} onChange={setPerson}
          options={[{value:"all",label:"Toda a equipe"},...people.map(item=>({value:item.id,label:item.name}))]} /></label>
        <p className={css.fine}>{read.data.label} · As alterações são as ações registradas na auditoria durante o suporte.</p>
        {shown.map(item=><section key={item.id} aria-label={item.name}>
          <h4>{item.name}</h4>
          <DetailRows items={[
            {label:"Tempo conectado",value:usageText(item.connectedMs)},
            {label:"Empresas",value:item.accounts},
            {label:"Sessões de consulta",value:item.sessions-item.operatingSessions},
            {label:"Sessões de operação",value:item.operatingSessions},
            {label:"Alterações",value:item.actions}
          ]} />
        </section>)}
        {!shown.length && <p className={css.note}>Nenhuma pessoa encontrada para o período.</p>}
      </>)}
  </section>;
}
