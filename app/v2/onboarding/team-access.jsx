"use client";
import sheet from "../member-sheet.module.css";
import {useRef, useState} from "react";
import {Alert, Avatar, Badge, Button, ButtonLink, Checkbox, DataTable, Meter, SwitchRow} from "@content-ventures/design-system/v3";
import {ChevronRight, Users} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useV2Action, v2Request} from "../../../lib/v2-client";
import {asksConfirmation, useLines} from "../../../lib/v2-lines";
import {DirectoryPager, useDirectoryPage} from "../../directory";
import {AdaptiveButton} from "../adaptive-button";
import {InviteSeller} from "../invitations";
import a from "./account.module.css";

const integers = new Intl.NumberFormat("pt-BR");
const expires = new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const states = {active:["green","Em uso"],invited:["amber","Convite pendente"],none:["gray","Não usa acesso"]};
const stateOf = item => states[item.invitation ? "invited" : item.occupies ? "active" : "none"];
const lineText = line => line.type === "own" ? "Próprio" : line.attends ? line.name : line.name + ", só cuida";
const names = item => (item.lines ?? []).map(lineText);
/** One name fits beside the state on a phone. More than one is a count, and the dialog has the names. */
const brief = item => item.lines?.length > 1 ? integers.format(item.lines.length) + " números" : names(item)[0];
const first = name => name.split(" ")[0];
/** The refusal of a full company, with the numbers the API gave. */
export const seatText = error => "Todos os acessos estão em uso." + (Number.isSafeInteger(error.accessLimit) ? " São " + error.accessLimit + ", com " + error.inUse + " em uso" + (error.reserved > 0 ? " e " + error.reserved + " em convite." : ".") : "");

/** Joining a shared number opens every conversation in it, so the choice says it before saving. */
export function PersonDialog({person, self, lines, context, close, refresh, remove}) {
  const shared = lines.filter(line => line.type === "shared");
  const had = new Set(shared.filter(line => line.members.some(member => member.id === person.id)).map(line => line.connectionId));
  const [on,setOn] = useState(had);
  const [pending,setPending] = useState(false);
  const [failure,setFailure] = useState(null);
  const busy = useRef(false);
  const added = shared.filter(line => on.has(line.connectionId) && !had.has(line.connectionId));
  const removed = shared.filter(line => !on.has(line.connectionId) && had.has(line.connectionId));
  const own = lines.filter(line => line.type === "own" && line.members.some(member => member.id === person.id));
  const name = first(person.name), last = asksConfirmation(failure?.error);
  async function save() {
    if (busy.current) return;
    busy.current = true;setPending(true);
    const confirmed = last ? failure.id : null;
    setFailure(null);
    let at = null;
    try {
      for (const line of added) {at = line.connectionId;await v2Request("lines/" + at + "/members/" + person.id,{method:"PUT",context,key:crypto.randomUUID(),body:{}});}
      for (const line of removed) {at = line.connectionId;await v2Request("lines/" + at + "/members/" + person.id + (confirmed === at ? "?confirm=true" : ""),{method:"DELETE",context});}
      refresh();close();
    } catch (error) {setFailure({id:at,error});refresh();}
    finally {busy.current = false;setPending(false);}
  }
  return <ResponsiveDialog open size="sm" title={person.name} description={own.length ? "Próprio: " + own.map(line => line.name).join(", ") : "Sem número próprio"} dismissible={!pending} onClose={close}
    footer={<>{!self && <Button variant="ghost" disabled={pending} onClick={remove}>Remover da equipe</Button>}
      <Button variant="primary" disabled={!added.length && !removed.length} loading={pending} onClick={save}>{last ? "Tirar mesmo assim" : "Salvar números"}</Button></>}>
    <div className={a.dialog}>
      {shared.length ? shared.map(line => <SwitchRow key={line.connectionId} label={line.name} description={line.members.length === 1 ? "1 pessoa atende" : line.members.length + " pessoas atendem"}
        checked={on.has(line.connectionId)} disabled={pending} onCheckedChange={value => {setFailure(null);setOn(old => {
          const next = new Set(old);
          if (value) next.add(line.connectionId);else next.delete(line.connectionId);
          return next;
        });}} />) : <p>Nenhum número da equipe. Para dividir um número, abra-o em WhatsApps e marque Número da equipe.</p>}
      {added.length > 0 && <Alert tone="attention" role="status">{name} passa a ver todas as conversas de {added.map(line => line.name).join(" e ")}.</Alert>}
      {removed.length > 0 && <Alert tone="info" role="status">{name} deixa de ver as conversas de {removed.map(line => line.name).join(" e ")}.</Alert>}
      {failure && (last ? <Alert tone="attention" role="alert">{name} é a última pessoa deste número. A leitura para até alguém atender por ele.</Alert> :
        <Alert tone="danger" role="alert" compact>{failure.error.code === "seat_unavailable" ? seatText(failure.error) : failure.error.message}</Alert>)}
    </div>
  </ResponsiveDialog>;
}

const outcome = {disconnected:"desconectado",kept:"continua conectado",pending:"o WhatsApp ainda não confirmou a saída. Continuamos tentando"};
/** The access ends at once. Only their own numbers are a question, and by default they leave with the person. */
export function RemoveDialog({person, lines, context, close, refresh}) {
  const own = lines.filter(line => line.type === "own" && line.members.some(member => member.id === person.id) && ["connected","waiting_scan"].includes(line.state));
  const [keep,setKeep] = useState(new Set());
  const [receipt,setReceipt] = useState(null);
  const action = useV2Action(context);
  const name = first(person.name);
  if (receipt) return <ResponsiveDialog open size="sm" title={name + " saiu da equipe"} onClose={close} footer={<Button variant="primary" onClick={close}>Concluir</Button>}>
    <div className={a.dialog}><p>O acesso acabou. Conversas, vendas e retornos ficam com você.</p>
      {receipt.lines.length > 0 && <ul className={a.pending}>{receipt.lines.map(line => <li key={line.connectionId}><span>{line.name}: {outcome[line.state] || outcome.pending}.</span></li>)}</ul>}</div>
  </ResponsiveDialog>;
  return <ResponsiveDialog open size="sm" title={"Remover " + person.name} dismissible={!action.pending} onClose={close}
    footer={<Button variant="danger" loading={action.pending} onClick={() => action.run("team/" + person.id + "/removal","POST",keep.size ? {keepConnected:[...keep]} : {},value => {setReceipt(value);refresh();})}>Remover da equipe</Button>}>
    <div className={a.dialog}><p>{name} perde o acesso agora. Conversas, vendas e retornos ficam com você.</p>
      {own.map(line => <div key={line.connectionId} className={a.own}><strong>{line.name}</strong><Checkbox label="Este WhatsApp é da empresa: manter conectado" checked={keep.has(line.connectionId)} disabled={action.pending} onChange={event => setKeep(old => {
        const next = new Set(old);
        if (event.target.checked) next.add(line.connectionId);else next.delete(line.connectionId);
        return next;
      })} /></div>)}
      {own.length > 0 && <p>Sem marcar, o WhatsApp é desconectado.</p>}
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}</div>
  </ResponsiveDialog>;
}

function CancelInvitation({item, context, refresh, className}) {
  const action = useV2Action(context), resend = useV2Action(context);
  // "Reenviar convite": a new invitation to the same address, the old one canceled first, so only one link is valid.
  return <span className={className}><Button size="sm" variant="ghost" loading={resend.pending} disabled={action.pending}
      onClick={() => resend.run("team/invitations/" + item.id,"DELETE",undefined,() => resend.run("team/invitations","POST",{email:item.email},refresh))}>Reenviar convite</Button>
    <Button size="sm" variant="secondary" loading={action.pending} disabled={resend.pending} onClick={() => action.run("team/invitations/" + item.id,"DELETE",undefined,refresh)}>Cancelar convite</Button>
    {(action.error || resend.error) && <small role="alert">{action.error || resend.error}</small>}</span>;
}
function NoAccess({data, context, close, refresh}) {
  return <ResponsiveDialog open size="sm" title={data.overLimit ? "A equipe passou do contratado" : "Todos os acessos estão em uso"} onClose={close}
    footer={<ButtonLink variant="primary" href="#acesso">Contratar mais acessos</ButtonLink>}>
    <div className={a.dialog}>{data.overLimit && <p>Ninguém sai. Para convidar de novo, a equipe precisa caber em {integers.format(data.accessLimit)} {data.accessLimit === 1 ? "acesso" : "acessos"}.</p>}
      {data.invitations.length > 0 ? <><p>{data.overLimit ? "Cancelar um convite também libera lugar." : "Ou libere um acesso cancelando um convite pendente."}</p>
      <ul className={a.pending}>{data.invitations.map(item => <li key={item.id}><span>{item.email}</span><CancelInvitation className={a.cancel} item={item} context={context} refresh={() => {refresh();close();}} /></li>)}</ul></> :
      !data.overLimit && <p>Contrate mais um acesso para convidar outra pessoa.</p>}</div>
  </ResponsiveDialog>;
}

export function TeamAccess({data, session, context, refresh}) {
  const lines = useLines(context,session.capabilities?.lines === true);
  const [open,setOpen] = useState(null);
  const [removing,setRemoving] = useState(null);
  const [full,setFull] = useState(false);
  const rows = [...data.people,...data.invitations.map(item => ({...item,invitation:true,name:item.email,lines:[]}))];
  const list = useDirectoryPage(rows,[25]);
  const person = open && data.people.find(item => item.id === open);
  const all = () => {refresh();lines.retry();};
  const limited = data.accessLimit !== null, room = !limited || (data.free > 0 && !data.overLimit);
  return <DetailPage title="Equipe" icon={Users} actions={<InviteSeller compact workspace={session.workspace} context={context} onSent={refresh} full={room ? undefined : () => setFull(true)} />}>
    <section className={a.access} aria-labelledby="team-access"><div>
      <strong id="team-access">{integers.format(data.inUse)} {limited ? <>de {integers.format(data.accessLimit)} {data.accessLimit === 1 ? "acesso em uso" : "acessos em uso"}</> : data.inUse === 1 ? "acesso em uso" : "acessos em uso"}</strong>
      {limited && <Meter label="Acessos em uso" max={Math.max(1,data.accessLimit)} value={Math.min(data.inUse,data.accessLimit)} />}
      {data.reserved > 0 && <p>{data.reserved === 1 ? "1 convite pendente reserva um acesso." : data.reserved + " convites pendentes reservam acessos."}</p>}
      {data.overLimit && <p role="status">A equipe passou do contratado. Ninguém sai, mas não dá para convidar até caber.</p>}</div>
      {limited && <ButtonLink variant="secondary" href="#acesso">Contratar mais</ButtonLink>}</section>
    <div className={a.people}><DataTable label="Equipe comercial" stack={false} rows={list.rows} rowKey={item => item.id} columns={[
      {key:"person",header:"Pessoa",pinned:true,render:item => <span className={a.person}><Avatar name={item.name} decorative /><span>
        {item.invitation ? <strong>{item.name}</strong> : <a className={sheet.name} href={"#equipe/" + item.id}><strong>{item.name}</strong></a>}<small className={a.role}>{item.role === "manager" ? "Gestor" : item.invitation ? "Vale até " + expires.format(new Date(item.expiresAt)) : "Vendedor"}</small>
        <small className={a.narrow}>{[item.role === "manager" ? "Gestor" : stateOf(item)[1],brief(item)].filter(Boolean).join(" · ")}</small>
        {item.invitation && <CancelInvitation className={a.narrow} item={item} context={context} refresh={refresh} />}</span></span>},
      {key:"state",header:"Acesso",render:item => <Badge variant="text" tone={stateOf(item)[0]}>{stateOf(item)[1]}</Badge>},
      {key:"lines",header:"Números",render:item => item.lines.length ? <span className={a.lines}>{item.lines.map(line => <Badge key={line.id} tone="gray">{lineText(line)}</Badge>)}</span> : ""},
      {key:"open",header:"",name:"Ações",align:"end",render:item => item.invitation ? <CancelInvitation className={a.wide} item={item} context={context} refresh={refresh} /> :
        <AdaptiveButton variant="secondary" shortVariant="ghost" size="sm" shortIcon={ChevronRight} text="Abrir" label={"Abrir " + item.name} onClick={() => setOpen(item.id)} />},
    ]} /></div>
    {list.pages > 1 && <DirectoryPager list={list} noun="pessoas" />}
    {person && lines.data && !removing && <PersonDialog key={person.id + lines.lines.length} person={person} self={person.id === session.user.id} lines={lines.lines} context={context} refresh={all} close={() => setOpen(null)} remove={() => setRemoving(person)} />}
    {removing && <RemoveDialog person={removing} lines={lines.lines} context={context} refresh={all} close={() => {setRemoving(null);setOpen(null);}} />}
    {full && <NoAccess data={data} context={context} refresh={refresh} close={() => setFull(false)} />}
  </DetailPage>;
}
