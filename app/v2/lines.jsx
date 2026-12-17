"use client";
import sheet from "./member-sheet.module.css";
import {useRef, useState} from "react";
import {Alert, Badge, Button, ButtonLink, DataTable, Field, Input, Select, SwitchRow} from "@content-ventures/design-system/v3";
import {ChevronRight, LogIn, QrCode, Smartphone} from "lucide-react";
import {DetailPage} from "../../src/ui/os/detail";
import {FirstAccess} from "../../src/ui/os/empty-state";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {anotherLine, devicesFull, numberText, qrSteps} from "../../lib/onboarding-whatsapp";
import {archiveText, asksConfirmation, canDo, createReasons, lineHolds, lineStates, people, useFreshLines, useLineCode, useLines} from "../../lib/v2-lines";
import {useV2Read, v2Request} from "../../lib/v2-client";
import {AdaptiveButton} from "./adaptive-button";
import {ReadState} from "./read-state";
import {Rich} from "./onboarding/shared";
import s from "./channels.module.css";
import l from "./lines.module.css";
import {QrImage} from "./brand-qr-image";

const shared = line => line.type === "shared";
const typeText = line => line.type === undefined ? undefined : shared(line) ? "Número da equipe" : "Número próprio";
const unknown = ["gray","Estado a verificar"];

/** One thing at a time on a line, with what was refused said beside what asked for it. */
function useLineWork(context, done) {
  const [pending,setPending] = useState("");
  const [failure,setFailure] = useState(null);
  const busy = useRef(false);
  async function run(name, path, method, body, after) {
    if (busy.current) return;
    busy.current = true;
    setPending(name);setFailure(null);
    try {
      const result = await v2Request(path,{method,context,key:method === "DELETE" ? undefined : crypto.randomUUID(),body:method === "DELETE" ? undefined : body});
      after?.(result);
      done();
    } catch (error) {setFailure({name,error});done();}
    finally {busy.current = false;setPending("");}
  }
  return {run,pending,failure,clear:() => setFailure(null),error:name => failure?.name === name ? failure.error : null};
}

/** What leaves other people without the number is said with how many they are, and asked again. */
function Confirm({title, text, label, work, name, go, close, danger = true}) {
  const refused = work.error(name), second = asksConfirmation(refused);
  return <ResponsiveDialog open size="sm" title={title} dismissible={!work.pending} onClose={close}
    footer={<Button variant={danger ? "danger" : "primary"} loading={work.pending === name} onClick={() => go(second)}>{label}</Button>}>
    <div className={l.stack}><p>{text}</p>
      {second && <Alert tone="attention" role="alert">{refused.code === "line_shared" ? people(refused.people) : "É a última pessoa deste número. A leitura para até alguém atender por ele."}</Alert>}
      {refused && !second && <Alert tone="danger" role="alert" compact>{refused.message}</Alert>}</div>
  </ResponsiveDialog>;
}

/** The line's name, as the team calls it (owner 30/11: full management of a WhatsApp). */
function Rename({line, work, path, close}) {
  const [name,setName] = useState(line.name ?? "");
  const value = name.trim(), refused = work.error("rename");
  return <ResponsiveDialog open size="sm" title={"Renomear " + line.name} dismissible={!work.pending} onClose={close}
    footer={<Button variant="primary" disabled={value.length < 2 || value === line.name} loading={work.pending === "rename"} onClick={() => work.run("rename",path,"PATCH",{name:value},close)}>Salvar nome</Button>}>
    <div className={l.stack}><Field label="Nome do WhatsApp">{({id,describedBy}) => <Input id={id} aria-label="Nome do WhatsApp" aria-describedby={describedBy} value={name} maxLength={60} placeholder="Ex.: Loja Centro" onChange={e => setName(e.target.value)} />}</Field>
      {refused && <Alert tone="danger" role="alert" compact>{refused.message}</Alert>}</div>
  </ResponsiveDialog>;
}

function Code({line, context, refresh}) {
  const [on,setOn] = useState(false);
  const code = useLineCode({line,context,active:on,onLine:refresh});
  const again = ["code_expired","disconnected"].includes(line.state);
  if (!on || (again && !code.wanted)) return <Button variant="primary" icon={QrCode} onClick={() => {setOn(true);if (again) code.another();}}>{line.state === "code_expired" ? "Gerar outro código" : "Gerar QR Code"}</Button>;
  return <>{code.url ? <figure className={s.code}><QrImage alt="QR Code para conectar o WhatsApp" url={code.url} width="216" height="216" />
      <figcaption>{qrSteps.map((parts,i) => <span key={i}><Rich parts={parts} /> </span>)}</figcaption></figure> : <p role="status">{code.cut ? "Reconectando. Aguarde nesta tela." : code.scanned ? "Código lido. Conectando o seu WhatsApp…" : "Preparando o código…"}</p>}
    {code.failure && <Alert tone="danger" role="alert" compact>{code.failure.message}</Alert>}
    {code.url && <p className={l.small}>{devicesFull.title} {devicesFull.text}</p>}</>;
}

export function LineDialog({line, session, context, refresh, close}) {
  const manager = session.workspace.role === "manager", me = session.user.id, path = "lines/" + line.connectionId;
  const work = useLineWork(context,refresh);
  const [asking,setAsking] = useState("");
  const team = useV2Read(manager ? "team?limit=100" : null,context,0,"team");
  const [tone,label] = lineStates[line.state] || unknown;
  const members = line.members ?? [], mine = members.some(person => person.id === me);
  const access = line.type !== undefined;
  const others = (team.data?.items ?? []).filter(person => !members.some(item => item.id === person.id));
  const join = (who, name) => work.run(name,path + "/members/" + who,"PUT",{});
  const leave = (who, name, confirm) => work.run(name,path + "/members/" + who + (confirm ? "?confirm=true" : ""),"DELETE",null,() => {setAsking("");if (who === "me" && !manager) close();});
  const said = name => {const error = work.error(name);return error && !asksConfirmation(error) && <Alert tone="danger" role="alert" compact>{error.code === "seat_unavailable" ? "Todos os acessos estão em uso." : error.message}</Alert>;};
  if (asking === "rename") return <Rename line={line} work={work} path={path} close={() => {work.clear();setAsking("");}} />;
  if (asking === "disconnect") return <Confirm title={"Desconectar " + line.name} text="Este WhatsApp sai do Sales Analyzer. A linha e o histórico ficam." label="Desconectar" work={work} name="disconnect" close={() => {work.clear();setAsking("");}}
    go={confirm => work.run("disconnect",path + "/disconnect","POST",confirm ? {confirm:true} : {},() => setAsking(""))} />;
  if (asking === "archive") return <Confirm title={"Arquivar " + line.name} text={archiveText} label="Arquivar" work={work} name="archive" close={() => {work.clear();setAsking("");}}
    go={confirm => work.run("archive",path + (confirm ? "?confirm=true" : ""),"DELETE",null,close)} />;
  if (asking.startsWith("leave:")) {
    const who = asking.slice(6), name = who === "me" ? "Você" : members.find(person => person.id === who)?.name ?? "Esta pessoa";
    return <Confirm title={who === "me" ? "Sair de " + line.name : "Tirar de " + line.name} text={name + " deixa de ver as conversas deste número na hora."} label={who === "me" ? "Sair deste número" : "Tirar deste número"} work={work} name={asking}
      close={() => {work.clear();setAsking("");}} go={confirm => leave(who,asking,confirm)} />;
  }
  return <ResponsiveDialog open size="md" title={line.name} description={[typeText(line),line.owner?.name && "Responsável: " + line.owner.name].filter(Boolean).join(" · ")} dismissible={!work.pending} onClose={close}>
    <div className={l.stack}><div role="status"><Badge variant="text" tone={tone}>{label}</Badge></div>
      {line.hold && lineHolds[line.hold] && <Alert tone="attention" role="status">{lineHolds[line.hold]}</Alert>}
      {line.disconnectPending && <Alert tone="info" role="status">O WhatsApp ainda não confirmou a saída. Continuamos tentando.</Alert>}</div>
    <div className={s.pairing + " " + l.pairing}>
      {canDo(line,"confirm_number") && <div className={l.stack}><p><strong>É o mesmo número de antes?</strong> {numberText}</p><div className={l.row}>
        <Button variant="primary" loading={work.pending === "same"} onClick={() => work.run("same",path + "/number","POST",{same:true})}>É o mesmo número</Button>
        <Button variant="secondary" loading={work.pending === "other"} onClick={() => work.run("other",path + "/number","POST",{same:false})}>É outro número</Button></div>{said("same")}{said("other")}</div>}
      {line.numberCheck === "checking" && <p role="status">Conferindo o número.</p>}
      {line.numberCheck === "changed" && <p>O número mudou. As conversas do anterior saíram do Radar e não aceitam resposta.</p>}
      {canDo(line,"code") && <Code line={line} context={context} refresh={refresh} />}
      {(canDo(line,"continue") || canDo(line,"recover")) && <div className={l.row}><Button variant={line.state === "failed" || line.state === "preparing" ? "primary" : "secondary"} loading={work.pending === "recover"}
        onClick={() => work.run("recover",path + "/recover","POST",{})}>{line.state === "preparing" ? "Continuar preparação" : "Refazer conexão"}</Button>{said("recover")}</div>}
    </div>
    {access && <section className={l.section} aria-labelledby="line-people"><h3 id="line-people">Quem atende</h3>
      {members.length ? <ul className={l.people}>{members.map(person => <li key={person.id}><span>{person.name}</span>
        {shared(line) && (manager || person.id === me) && <Button size="sm" variant="ghost" disabled={!!work.pending} onClick={() => setAsking("leave:" + (person.id === me ? "me" : person.id))}>{person.id === me ? "Sair deste número" : "Tirar"}</Button>}</li>)}</ul> :
        <p>Ninguém atende por este número.</p>}
      {manager && shared(line) && !mine && <div className={l.row}><Button size="sm" variant="secondary" loading={work.pending === "me"} onClick={() => join("me","me")}>Atender por este número</Button>{said("me")}</div>}
      {manager && shared(line) && others.some(person => person.id !== me) && <Field label="Incluir pessoa" error={undefined}>{({id,describedBy}) => <Select id={id} describedBy={describedBy} value="" disabled={!!work.pending}
        options={others.filter(person => person.id !== me).map(person => ({value:person.id,label:person.name}))} onChange={who => {if (who) join(who,"person");}} />}</Field>}
      {said("person")}
    </section>}
    {manager && access && <section className={l.section}>
      <SwitchRow label="Número da equipe" description="Mais de uma pessoa atende por ele e vê todas as conversas." checked={shared(line)} disabled={!!work.pending} onCheckedChange={on => work.run("type",path,"PATCH",{type:on ? "shared" : "own"})} />
      {shared(line) && <SwitchRow label="Vendedores podem entrar sozinhos" description="O número aparece para toda a equipe." checked={line.openToJoin === true} disabled={!!work.pending} onCheckedChange={on => work.run("open",path,"PATCH",{openToJoin:on})} />}
      {said("type")}{said("open")}
    </section>}
    {manager && team.data && <section className={l.section}><Field label="Responsável">{({id,describedBy}) => <Select id={id} describedBy={describedBy} value={line.owner?.id ?? ""} disabled={!!work.pending}
      options={[...(line.owner ? [] : [{value:"",label:"Sem responsável"}]), ...team.data.items.map(person => ({value:person.id,label:person.name}))]} onChange={who => {if (who && who !== line.owner?.id) work.run("owner",path,"PATCH",{ownerId:who});}} />}</Field>{said("owner")}</section>}
    {(manager || canDo(line,"disconnect") || canDo(line,"archive")) && <div className={l.row + " " + l.actions}>
      {manager && <Button variant="secondary" disabled={!!work.pending} onClick={() => setAsking("rename")}>Renomear</Button>}
      {canDo(line,"disconnect") && <Button variant="secondary" disabled={!!work.pending} onClick={() => setAsking("disconnect")}>Desconectar</Button>}
      {canDo(line,"archive") && <Button variant="ghost" disabled={!!work.pending} onClick={() => setAsking("archive")}>Arquivar</Button>}</div>}
  </ResponsiveDialog>;
}

function JoinDialog({lines, context, refresh, close}) {
  const work = useLineWork(context,refresh);
  return <ResponsiveDialog open size="sm" title="Entrar em um número da equipe" description="Você passa a ver todas as conversas do número." dismissible={!work.pending} onClose={close}>
    <ul className={l.people}>{lines.map(line => <li key={line.id}><span>{line.name}</span><Button size="sm" variant="secondary" loading={work.pending === line.id} disabled={!!work.pending}
      onClick={() => work.run(line.id,"lines/" + line.id + "/members/me","PUT",{},close)}>Entrar</Button></li>)}</ul>
    {work.failure && <Alert tone="danger" role="alert" compact>{work.failure.error.message}</Alert>}
  </ResponsiveDialog>;
}

/** The numbers of the company, with what each person can do about each one. */
export function ConnectedLines({session, context}) {
  const manager = session.workspace.role === "manager", access = session.capabilities?.teamAccess === true;
  const read = useLines(context,true), open = useV2Read(access && !manager ? "lines/open" : null,context,0,"lines/open");
  useFreshLines(read,context);
  const [id,setId] = useState(null);
  const [joining,setJoining] = useState(false);
  const refresh = () => {read.retry();window.dispatchEvent(new Event("sales:line-updated"));if (access && !manager) open.retry();};
  const free = (open.data ?? open.previousData)?.lines ?? [];
  if (!read.data) return <ReadState read={read} />;
  const can = read.create?.available === true, line = read.lines.find(item => item.connectionId === id);
  const connect = () => {anotherLine(context);window.location.hash = "configurar/whatsapp";};
  const actions = <>{free.length > 0 && <AdaptiveButton variant="secondary" icon={LogIn} label="Entrar em um número" shortText="Entrar" onClick={() => setJoining(true)} />}
    {can && <AdaptiveButton variant="primary" icon={QrCode} label={manager ? "Conectar WhatsApp" : "Conectar meu WhatsApp"} shortText="Conectar" onClick={connect} />}</>;
  const dialogs = <>{line && <LineDialog key={line.connectionId} line={line} session={session} context={context} refresh={refresh} close={() => setId(null)} />}
    {joining && <JoinDialog lines={free} context={context} refresh={refresh} close={() => setJoining(false)} />}</>;
  if (!read.lines.length) return <><FirstAccess icon={Smartphone} preview="channels" title={can ? manager ? "Conecte seu primeiro WhatsApp" : "Conecte o seu WhatsApp" : "Nenhum número por aqui"}
    description={can && free.length ? "Use o seu número ou um da empresa que o gestor liberou." : can ? "Leia o QR Code com o celular e as conversas entram na leitura." : free.length ? "O gestor liberou números da equipe para você." : createReasons[read.create?.reason] || "Peça ao gestor da empresa para conectar um número."}
    action={can && free.length ? <span className={l.ways}><Button variant="primary" icon={QrCode} onClick={connect}>Conectar meu WhatsApp</Button><Button variant="secondary" icon={LogIn} onClick={() => setJoining(true)}>Entrar em um número</Button></span> :
      can ? <Button variant="primary" icon={QrCode} onClick={connect}>{manager ? "Conectar WhatsApp" : "Conectar meu WhatsApp"}</Button> : free.length ? <Button variant="primary" icon={LogIn} onClick={() => setJoining(true)}>Entrar em um número</Button> : undefined} />{dialogs}</>;
  return <DetailPage title="WhatsApps" icon={Smartphone} actions={actions}>
    <div className={s.lines + " " + l.rows}><DataTable label="Números de WhatsApp" stack={false} rows={read.lines} rowKey={item => item.connectionId} columns={[
      {key:"number",header:"Linha",pinned:true,render:item => <span className={s.line}><span className={s.mark} aria-hidden="true"><img src="/assets/whatsapp.svg" width="20" height="20" alt="" /></span>
        <span><a className={sheet.name} href={"#whatsapps/" + item.connectionId}><strong>{item.name}</strong></a><small>{typeText(item) ?? item.owner?.name}</small></span></span>},
      ...(access ? [{key:"owner",header:"Quem atende",render:item => (item.members ?? []).length ? item.members.map(person => person.name.split(" ")[0]).join(", ") : "Ninguém"}] : [{key:"owner",header:"Responsável",render:item => item.owner?.name ?? ""}]),
      {key:"state",header:"Conexão",render:item => {const [tone,label] = lineStates[item.state] || unknown;return <Badge variant="text" tone={item.hold ? "orange" : tone}>{item.hold ? "Leitura em espera" : label}</Badge>;}},
      {key:"open",header:"",name:"Ações",align:"end",render:item => <AdaptiveButton variant="secondary" shortVariant="ghost" size="sm" shortIcon={ChevronRight} text="Abrir" label={"Abrir " + item.name} onClick={() => setId(item.connectionId)} />},
    ]} /></div>
    {!can && manager && createReasons[read.create?.reason] && <p className={l.small}>{createReasons[read.create.reason]} {read.create.reason === "account" && <ButtonLink size="sm" variant="ghost" href="#acesso">Ver planos</ButtonLink>}</p>}
    {dialogs}
  </DetailPage>;
}
