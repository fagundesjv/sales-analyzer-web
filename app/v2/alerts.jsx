"use client";
import {useState} from "react";
import {Button, List, ListItem} from "@content-ventures/design-system/v3";
import {Bell, SearchX} from "lucide-react";
import {DetailPage, DetailSection} from "../../src/ui/os/detail";
import {Pills} from "../../src/ui/os/pills";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {EmptyState} from "../../src/ui/os/empty-state";
import {useV2Action, useV2Page, useV2Read} from "../../lib/v2-client";
import {personName} from "../../lib/contact-name.mjs";
import {parseMoney} from "../../lib/operation";
import {ReaisField} from "../operation-fields";
import {RadarEmpty, useRadarEmpty} from "./radar-empty";
import {CursorNav, ReadState} from "./read-state";
import s from "./alerts.module.css";

const signalLabels = {
  risk: "Venda em risco", loss: "Venda perdida", disconnected: "WhatsApp desconectado",
};
const settingsLabels = {
  risk: "Mostrar vendas em risco", loss: "Mostrar perdas registradas",
  disconnected: "Mostrar desconexões confirmadas do WhatsApp",
};
const readingFilters = [
  {value:"all",label:"Todos"}, {value:"false",label:"Não lidos"}, {value:"true",label:"Lidos"},
];
const showDate = new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"});

const minuteChoices = [15, 30, 60, 120, 240];
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** The V1's rules (backend migration 099): what to notice, the value floor and hot-only for risk, the "sem resposta" minutes, the lines. */
function RuleForm({value,context,saved,reload}) {
  const action=useV2Action(context);
  const lines=useV2Read("connections?limit=100",context);
  const keys=["risk","loss","disconnected","noReply","noReplyMinutes","minValueCents","onlyHot","connectionIds"];
  const [selected,setSelected]=useState(() => Object.fromEntries(keys.map(key=>[key,value[key] ?? null])));
  const [floor,setFloor]=useState(value.minValueCents ? String(value.minValueCents/100).replace(".",",") : "");
  const floorCents=floor.trim() ? parseMoney(floor) : null;
  const next={...selected,minValueCents:floorCents};
  const changes=Object.fromEntries(keys.filter(key=>!same(next[key],value[key] ?? null)).map(key=>[key,next[key]]));
  const changed=Object.keys(changes).length>0 && (floor.trim()==="" || floorCents!==null);
  const conflict=action.errorCode==="alert_settings_conflict";
  const set=(key,val)=>setSelected(old=>({...old,[key]:val}));
  const list=(lines.data?.items ?? []).filter(x=>x.status!=="archived");
  const chosen=selected.connectionIds;
  return <form className={s.rules} onSubmit={event => {
    event.preventDefault();
    if (!changed || conflict || action.pending) return;
    action.run("alerts/settings","PATCH",{...changes,version:value.version},saved);
  }}>
    <fieldset disabled={action.pending} className={s.fields}>
      <legend>O que avisar</legend>
      {Object.keys(settingsLabels).map(key => <label className="check-row" key={key}>
        <input type="checkbox" checked={selected[key]} onChange={event=>set(key,event.target.checked)} />{settingsLabels[key]}</label>)}
      <label className="check-row"><input type="checkbox" checked={selected.noReply} onChange={event=>set("noReply",event.target.checked)} />
        Cliente sem resposta há mais de
        <select aria-label="Minutos sem resposta" value={selected.noReplyMinutes} disabled={!selected.noReply} onChange={event=>set("noReplyMinutes",Number(event.target.value))}>
          {minuteChoices.map(m=><option key={m} value={m}>{m < 60 ? m + " min" : m / 60 + " h"}</option>)}</select></label>
    </fieldset>
    <fieldset disabled={action.pending || !selected.risk} className={s.fields}>
      <legend>Venda em risco</legend>
      <label>Só a partir de (opcional)<ReaisField aria-label="Valor mínimo da venda em risco" value={floor} onValueChange={setFloor} placeholder="Qualquer valor" /></label>
      {floor.trim() && floorCents===null && <small role="alert">Escreva um valor em reais.</small>}
      <label className="check-row"><input type="checkbox" checked={selected.onlyHot} onChange={event=>set("onlyHot",event.target.checked)} />Só conversas quentes</label>
    </fieldset>
    {list.length > 1 && <fieldset disabled={action.pending} className={s.fields}>
      <legend>WhatsApps</legend>
      <label className="check-row"><input type="radio" name="alert-lines" checked={!chosen} onChange={()=>set("connectionIds",null)} />Todos os WhatsApps</label>
      <label className="check-row"><input type="radio" name="alert-lines" checked={!!chosen} onChange={()=>set("connectionIds",[list[0].id])} />Só os escolhidos</label>
      {chosen && list.map(line=><label className="check-row" key={line.id}><input type="checkbox" checked={chosen.includes(line.id)}
        onChange={event=>{const ids=event.target.checked ? [...chosen,line.id] : chosen.filter(id=>id!==line.id);set("connectionIds",ids.length ? ids : null);}} />{line.name || "WhatsApp"}</label>)}
    </fieldset>}
    {action.error && <div role="alert">
      <p>{action.error}</p>
      {conflict && <Button type="button" variant="secondary" onClick={reload}>Recarregar regras</Button>}
    </div>}
    <Button type="submit" variant="primary" disabled={!changed || conflict || action.pending}>
      {action.pending ? "Salvando…" : "Salvar regras"}
    </Button>
  </form>;
}
/** "Sem resposta há mais de X min": who waits longer than the company's rule, straight into Conversas. */
function NoReply({context}) {
  const rules=useV2Read("alerts/settings",context);
  const waiting=useV2Read("conversations?filter=esperando&limit=100",context);
  if (!rules.data?.noReply || !waiting.data) return null;
  const minutes=rules.data.noReplyMinutes, now=Date.now();
  const late=waiting.data.items.filter(x=>x.waitingSince && now-Date.parse(x.waitingSince)>minutes*60000);
  return <DetailSection title={"Sem resposta há mais de " + (minutes < 60 ? minutes + " min" : minutes / 60 + " h")}>
    {late.length ? <List label="Clientes sem resposta">{late.slice(0,8).map(x=><ListItem key={x.id} title={x.displayName || personName(x.title)}
      description={x.summary} href={"#entrada/todos/"+x.id} />)}</List> : <p className={s.calm}>Ninguém esperando além do limite agora.</p>}
    {late.length > 8 && <a href="#entrada?filtro=esperando">Ver os {late.length} em Conversas</a>}
  </DetailSection>;
}
function Rules({context,close,saved}) {
  const [revision,setRevision]=useState(0);
  const read=useV2Read("alerts/settings",context,revision);
  return <ResponsiveDialog open size="sm" title="Regras de alerta" onClose={close}>
    <ReadState read={read}>{value =>
      <RuleForm key={revision+":"+value.version} value={value} context={context}
        saved={saved} reload={()=>setRevision(old=>old+1)} />}</ReadState>
  </ResponsiveDialog>;
}
function AlertItem({alert,context,changed}) {
  const action=useV2Action(context);
  const [updated,setUpdated]=useState(undefined);
  const readAt=updated===undefined ? alert.readAt : updated;
  const label=readAt ? "Marcar como não lido" : "Marcar como lido";
  const stamp=alert.fromHistory ? "Sinal do histórico" : showDate.format(new Date(alert.raisedAt));
  const href=alert.conversationId ? "#entrada/todos/"+alert.conversationId : "#whatsapps";
  const description=[signalLabels[alert.kind],alert.detail,stamp].filter(Boolean).join(" · ");
  return <ListItem title={alert.conversationId ? personName(alert.title) : alert.title} description={description} href={href} actions={<div className={s.action}>
    <Button variant="ghost" size="sm" disabled={action.pending}
      aria-label={label+" — "+(alert.conversationId ? personName(alert.title) : alert.title)}
      onClick={()=>action.run("alerts/"+alert.id+"/read","PUT",{read:!readAt},receipt=>{
        setUpdated(receipt.readAt);
        changed();
      })}>{action.pending ? "Salvando…" : label}</Button>
    {action.error && <small role="alert">{action.error}</small>}
  </div>} />;
}
export function ConnectedAlerts({session,context}) {
  const [readFilter,setReadFilter]=useState("all");
  const [kind,setKind]=useState("");
  const [rules,setRules]=useState(false);
  const [notice,setNotice]=useState("");
  const manager=session.workspace.role==="manager";
  const params=new URLSearchParams();
  if (readFilter!=="all") params.set("read",readFilter);
  if (kind) params.set("kind",kind);
  const page=useV2Page(params.size ? "alerts?"+params : "alerts",context);
  const baselineEmpty = !params.size && !page.previous && page.data?.items.length === 0;
  const empty = useRadarEmpty(baselineEmpty,session,context,"alerts");
  function saved() {
    setRules(false);
    setNotice("Regras salvas.");
    page.first();
  }
  function openRules() {setNotice("");setRules(true);}
  const dialog = rules && <Rules context={context} close={()=>setRules(false)} saved={saved} />;
  if (!page.confirmed || (!params.size && !page.previous && page.loading && page.previousData?.items.length === 0 && !rules))
    return <ReadState read={page} />;
  if (baselineEmpty && !empty.data) return <ReadState read={empty} />;
  if (baselineEmpty)
    return <><RadarEmpty kind="alerts" step={empty.data.step}
      openRules={manager ? openRules : undefined} notice={notice} />{dialog}</>;
  return <div data-stable-phone-tabs><DetailPage title="Alertas" icon={Bell}
    actions={manager &&
      <Button variant="secondary" onClick={openRules}>Regras de alerta</Button>}>
    {notice && <p role="status">{notice}</p>}
    <NoReply context={context} />
    <DetailSection title="Alertas ativos">
      <div className={s.toolbar}>
        <Pills label="Filtrar por leitura" items={readingFilters} value={readFilter}
          onChange={value=>{setReadFilter(value);setNotice("");}} />
        <label>Tipo de alerta<select aria-label="Tipo de alerta" value={kind}
          onChange={event=>{setKind(event.target.value);setNotice("");}}>
          <option value="">Todos os tipos</option>
          {Object.entries(signalLabels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
        </select></label>
      </div>
      <CursorNav label="Páginas de alertas" page={page} className={s.pager} />
      <ReadState retain read={page}>{data=>data.items.length ? <List label="Lista de alertas">
        {data.items.map(alert=><AlertItem alert={alert} key={alert.id+":"+(alert.readAt??"")} context={context}
          changed={()=>{if (readFilter!=="all") page.retry();}} />)}
      </List> : <EmptyState icon={SearchX}
        title={page.previous ? "Esta página está vazia" : "Nenhum alerta com estes filtros"}
        description={page.previous ? "Volte para a página anterior de alertas." : "Tente outra combinação de leitura e tipo."}
        action={<Button variant="secondary" size="sm" onClick={page.previous || (() => {setReadFilter("all");setKind("");})}>
          {page.previous ? "Página anterior" : "Limpar filtros"}</Button>} />}</ReadState>
    </DetailSection>
    {dialog}
  </DetailPage></div>;
}
