"use client";
import {Skeleton} from "@content-ventures/design-system/v3";
import {ArrowUpDown, Bell, CheckCheck, CircleHelp, KeyRound, Laptop, LoaderCircle, Lock, MessageSquareText, Plus, SendHorizontal} from "lucide-react";
import {exactReais} from "../../work-queue";
import {initials, presence} from "../../../../lib/onboarding-names.mjs";
import {closedExample, hoursGrid, shortDays} from "../../../../lib/onboarding-week.mjs";
import {contactName, wavePath} from "../../../../lib/onboarding-result.mjs";
import {useRenewal} from "../../../../lib/onboarding-whatsapp";
import {Person, Zoe} from "../shared";
import {QrImage} from "../../brand-qr-image";
import s from "./scene.module.css";

const integers = new Intl.NumberFormat("pt-BR");
export const Example = () => <span className={s.example}>Exemplo</span>;

// ---- The conversation beside the sign-up. Every person in it is fictitious and the scene says so.
const Silhouette = () => <span className={s.person}><svg viewBox="0 0 44 44"><circle cx="22" cy="17.5" r="7.6" /><path d="M6.5 44c0-11 7-15.6 15.5-15.6S37.5 33 37.5 44z" /></svg></span>;
function Bubble({me, first, time, mark, children}) {
  return <div className={s.bubble} data-me={me || undefined} data-first={first || undefined}><span>{mark ? <mark>{children}</mark> : children}</span>
    <small>{time}{me && <CheckCheck size={14} />}</small></div>;
}
function Note({children}) {
  return <div className={s.note}><b><Zoe />Zoe</b><p>{children}</p></div>;
}
const reply = "Oi Marina, consigo em até 10x de R$ 389 sem juros. Quer que eu já separe a areia pra você?";
export function Thread({step}) {
  const asked = <Bubble first={false} time="11:05" mark>vcs parcelam em quantas vezes?</Bubble>;
  return <div className={s.door} data-step={step}><Example />
    <div className={s.thread}>
      <div className={s.threadTop}><Silhouette /><span><b>Marina Costa</b><small>visto por último hoje às 09:40</small></span></div>
      <div className={s.messages}>
        <i className={s.date} data-early>segunda-feira</i>
        <div className={s.early}><Bubble first time="10:12">oii, vi a poltrona bouclé no insta de vcs</Bubble><Bubble time="10:12">ainda tem na cor areia?</Bubble></div>
        <Bubble me first time="10:31">Oi Marina, tem sim</Bubble>
        <div className={s.bubble} data-me><span className={s.file}><i>PDF</i><span>Orcamento_1182.pdf<small>1 página, 214 KB</small></span></span><small>10:32<CheckCheck size={14} /></small></div>
        <Bubble me time="10:33">à vista fica 3.890</Bubble>
        <Bubble first time="11:05">hmm</Bubble>
        {step === "email" ? <div className={s.noted}>{asked}<i className={s.line} /><Note>Marina gostou, recebeu o preço e perguntou o parcelamento. <b>Está esperando resposta.</b></Note></div> : asked}
        {step === "email" && ["terça-feira","quarta-feira","hoje"].map(day => <i key={day} className={s.date} data-far>{day}</i>)}
        {step === "account" && <><i className={s.date}>hoje</i><Bubble me first time="09:41">{reply}</Bubble><Bubble first time="09:44">quero!! pode separar</Bubble>
          <div className={s.noted}><Bubble time="09:44">passo o cartão hoje a tarde</Bubble><i className={s.line} /><Note><b>Venda de R$ 3.890 confirmada.</b> Entra em Ganhos, com o nome de quem registrou.</Note></div></>}
      </div>
      {step === "code" && <div className={s.composer}><span>{reply}<i className={s.caret} /></span><em><SendHorizontal size={18} /></em>
        <div className={s.noted}><i className={s.line} /><Note>A Zoe só lê. <b>Nada sai sem alguém apertar enviar.</b></Note></div></div>}
    </div>
  </div>;
}
/** On a phone, only the moment that matters, above the first question. */
export function ThreadStrip() {
  return <div className={s.strip} aria-hidden="true"><Example /><div><Bubble me first time="10:33">à vista fica 3.890</Bubble><Bubble first time="11:05" mark>vcs parcelam em quantas vezes?</Bubble>
    <p><Zoe />Esperando resposta</p></div></div>;
}

// ---- The company, as the person writes it
export function CompanyCard({form, focus, hours, whatsapp, compact, claim}) {
  const name = form.name.trim(), online = presence(form.presence), place = online.instagram || online.website?.replace(/^https?:\/\//,"") || "";
  const letters = initials(name);
  if (compact) return <div className={s.cardStrip} aria-hidden="true"><span className={s.letters}>{letters}</span>
    <span><b>{name || "Nome da empresa"}</b><small>{[form.segment,place].filter(Boolean).join(", ") || "ramo ainda não informado"}</small></span></div>;
  const row = (key, label, value, none) => <div data-on={focus === key || undefined} key={key}><dt>{label}</dt><dd data-none={!value || undefined}>{value || none}</dd></div>;
  return <div className={s.middle}><div className={s.card}>
    <div className={s.cover}><span className={s.letters}>{letters}</span></div>
    <div className={s.cardText}>
      <b data-on={focus === "name" || undefined} data-none={!name || undefined}>{name || "Nome da empresa"}</b>
      <p data-on={focus === "segment" || undefined} data-none={!form.segment || undefined}>{form.segment || "ramo ainda não informado"}</p>
      <dl>{row("presence",online.website ? "Site" : online.instagram ? "Instagram" : "Site ou Instagram",place,"ainda não informado")}
        {row("hours","Horário",hours,"ainda não informado")}{row("whatsapp","WhatsApp",whatsapp,"nenhum conectado")}</dl>
    </div></div>
    {claim && <p className={s.say}><Zoe size={24} /><span>Com o ramo eu sei o que é produto de vocês quando aparecer na conversa.</span></p>}</div>;
}

// ---- The week, painted as it is filled
const Cell = ({parts}) => <i>{parts.map(([a,b]) => <b key={a} style={{top:a * 100 + "%",height:(b - a) * 100 + "%"}} />)}</i>;
export function WeekGrid({days, compact, claim}) {
  // The example says what is done with the hours, so it only shows when the API does it.
  const grid = hoursGrid(days), example = claim ? closedExample(days) : null;
  if (compact) {
    const step = Math.max(1,Math.ceil(grid.rows.length / 8));
    return <div className={s.weekStrip} aria-hidden="true">{grid.rows.filter((_,i) => i % step === 0).map(row => row.cells.map((parts,day) => <Cell key={row.hour + "-" + day} parts={parts} />))}</div>;
  }
  const at = example ? Math.min(grid.rows.length - 1,Math.max(0,grid.rows.findIndex(row => row.hour === example.row))) : -1;
  return <div className={s.middle}><div className={s.week} style={{"--rows":grid.rows.length}}>
    <div className={s.weekHead}><span />{shortDays.map((day,i) => grid.open[i] ? <b key={day}>{day}</b> : <span key={day}>{day}</span>)}</div>
    {grid.rows.map((row,i) => <div className={s.weekRow} key={row.hour}><span>{row.hour}h</span>{row.cells.map((parts,day) => <Cell key={day} parts={parts} />)}
      {i === at && <div className={s.late}><Example /><span>ainda tem a mesa em freijó?<small>sáb 21:14</small></span><i className={s.line} />
        <Note>Chegou com a loja fechada. <b>Não conta como demora:</b> a espera começa {example.from}.</Note></div>}</div>)}
    </div></div>;
}

// ---- Who attends on which number. Before the choice it is only a draft, in dashes.
export function Tree({mode, person, role, limit, number, compact}) {
  const total = Number.isSafeInteger(limit) && limit > 1 ? limit : 1;
  const places = Math.min(3,total), more = total - places, own = mode === "own";
  const spots = Array.from({length:places},(_,i) => (i + .5) / places * 100);
  const phone = (title, text, faded) => <span className={s.phone} data-faded={faded || undefined}><img src="/assets/whatsapp.svg" width="30" height="30" alt="" /><span><b>{title}</b><small>{text}</small></span></span>;
  return <div className={compact ? s.treeStrip : s.middle} aria-hidden="true"><div className={s.tree} data-mode={mode || "none"} style={{"--n":places}}>
    <div className={s.phones} key={mode || "none"}>{own ? spots.map((_,i) => <span key={i}>{phone(number?.name && i === 0 ? number.name : i ? "Outro número" : "Seu número",i ? "no convite" : number?.text || "próximo passo",i > 0)}</span>) :
      phone(number?.name || (mode ? "Número da empresa" : "Número a conectar"),number?.text || (mode ? "conecta no próximo passo" : "escolha como a equipe usa"))}</div>
    <svg className={s.links} key={"l" + (mode || "none")} viewBox="0 0 100 100" preserveAspectRatio="none">{spots.map(x => <path key={x} d={own ? `M${x} 0V100` : `M50 0C50 50 ${x} 50 ${x} 100`} />)}</svg>
    <div className={s.people}>{spots.map((_,i) => i === 0 ? <span className={s.who} key={i}><Person name={person} /><span><b>{person.split(" ")[0]}</b><small>{role}</small></span></span> :
      <span className={s.who} data-free key={i}><em><Plus size={18} /></em><span><b>Vendedor</b><small>convide depois</small></span></span>)}</div>
    {more > 0 && <p className={s.more}>mais {integers.format(more)}</p>}
  </div></div>;
}

// ---- The code and where to point
export function QrCard({whatsapp, compact}) {
  const left = useRenewal(whatsapp.pairing?.state === "qr" ? whatsapp.pairing.renewsAt : null);
  return <div className={s.qr} data-compact={compact || undefined}>
    <div className={s.code} data-state={whatsapp.qr ? "qr" : "wait"}>{whatsapp.qr ? <QrImage key={whatsapp.qr} url={whatsapp.qr} width="364" height="364" alt="QR Code para conectar o WhatsApp" /> :
      <span><LoaderCircle size={26} aria-hidden="true" /></span>}</div>
    <p><span role="status">{whatsapp.status}</span>{left && <span aria-hidden="true">novo código em {left}</span>}</p>
  </div>;
}
const settings = [[KeyRound,"Conta"],[Lock,"Privacidade"],[Laptop,"Aparelhos conectados"],[MessageSquareText,"Conversas"],[Bell,"Notificações"],[ArrowUpDown,"Armazenamento e dados"],[CircleHelp,"Ajuda"]];
const PhoneSettings = () => <div className={s.handset} aria-hidden="true"><div><b>Configurações</b>{settings.map(([Icon,label],i) => <span key={label} data-on={i === 2 || undefined}><em><Icon size={17} /></em>{label}</span>)}</div></div>;
export const QrScene = ({whatsapp}) => <div className={s.middle}><div className={s.pair}><QrCard whatsapp={whatsapp} /><PhoneSettings /></div></div>;

// ---- What the first reading already brought
export function ReadingList({reading, name, compact}) {
  const rows = reading.conversations, total = reading.progress?.total;
  if (!rows.length && !["running","queued"].includes(reading.kind)) return null;
  const list = <div className={s.list} data-compact={compact || undefined}>
    <div className={s.listTop}><b>Conversas da {name}</b>{total > 0 && <span>{integers.format(total)}</span>}</div>
    {rows.length ? <ul>{rows.slice(0,compact ? 5 : 9).map(item => <li key={item.id} data-now={item.id === reading.now || undefined}><Person name={contactName(item)} size="lg" />
      <span><b>{contactName(item)}</b><small>{item.summary}</small></span>{item.id === reading.now && <em>lendo</em>}</li>)}</ul> :
      <div className={s.waiting} aria-hidden="true">{[0,1,2,3,4,5].slice(0,compact ? 3 : 6).map(i => <span key={i}><Skeleton shape="circle" width={44} height={44} /><span><Skeleton width={i % 2 ? "38%" : "52%"} /><Skeleton width={i % 2 ? "74%" : "60%"} /></span></span>)}</div>}
  </div>;
  return compact ? list : <div className={s.middle}>{list}</div>;
}

// ---- The result. Numbers the API brings, or the conversation it starts with, and never the same number twice.
export function Waves({waves, alone, height = 240}) {
  const values = waves.map(wave => wave.value);
  return <div className={s.waves} data-alone={alone || undefined} style={{"--n":waves.length}}>
    <dl>{waves.map(wave => <div key={wave.label}><dt>{wave.label}</dt><dd>{integers.format(wave.value)}</dd></div>)}</dl>
    <svg viewBox={"0 0 900 " + height} preserveAspectRatio="none" aria-hidden="true">
      <path d={wavePath(values,900,height,{lift:26})} /><path d={wavePath(values,900,height,{lift:11})} /><path d={wavePath(values,900,height)} /></svg>
  </div>;
}
/** The end of the conversation, as both sides wrote it, with the last word of the customer marked. */
function Letter({result}) {
  return <div className={s.letter}><div className={s.threadTop}><Person name={result.contact} size="lg" /><span><b>{result.contact}</b></span></div>
    <div className={s.letterBody} data-thread>{result.thread.map(item => <p key={item.key} data-me={item.me || undefined}><span>{item.mark ? <mark>{item.text}</mark> : item.text}</span><small>{item.when}</small></p>)}</div></div>;
}
const Floor = () => <svg className={s.floor} viewBox="0 0 900 160" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60C170 20 300 96 470 84S760 30 900 66V160H0Z" /><path d="M0 82C170 44 300 114 470 102S760 54 900 88V160H0Z" /></svg>;
function Numbers({over, big, under, line, waves}) {
  return <>{big && <div className={s.sum}>{over && <p>{over}</p>}<b style={{"--len":big.length}}>{big}</b>{line && <strong>{line}</strong>}{under && <small>{under}</small>}</div>}
    {waves.length > 0 ? <Waves waves={waves} alone={!big} /> : <Floor />}</>;
}
/** The same window for what the account already has, where there is no conversation to open. */
export const NumbersScene = ({big, line, waves}) => <div className={s.win} data-kind={big ? "money" : "count"}><div className={s.winFlow}><div className={s.window}><Numbers big={big} line={line} waves={waves} /></div></div>
  <span className={s.zoe}><Zoe size={196} /></span></div>;
export function ResultWindow({result}) {
  const many = result.waves.length > 1, big = result.total ? exactReais(result.total) : result.kind === "count" ? many ? "" : integers.format(result.found) : result.kind === "none" && result.read !== null ? integers.format(result.read) : "";
  const letter = result.kind === "read" && result.thread.length > 0;
  const over = result.kind === "none" ? result.read === 1 ? "Conversa lida" : "Conversas lidas" : result.over;
  // Nothing to show that the title does not already say: only Zoe.
  if (result.kind === "read" && result.looking) return <div className={s.win} data-kind="plain" />;
  if (result.kind === "read" && !letter) return <div className={s.win} data-kind="plain"><Floor /><span className={s.zoe}><Zoe size={260} /></span></div>;
  return <div className={s.win} data-kind={result.kind}><div className={s.winFlow}><div className={s.window}>
      {letter ? <Letter result={result} /> : <Numbers over={over} big={big} under={result.under} waves={many ? result.waves : []} />}</div>
    {result.reply ? <p className={s.ready}><span>{result.reply}</span><i>pronta para enviar</i></p> :
      result.message && !letter && <p className={s.ready} data-from="customer"><b>{result.contact}<time>{result.message.when}</time></b><span>{result.message.text}</span></p>}</div>
    <span className={s.zoe}><Zoe size={196} /></span>
  </div>;
}

// ---- The accesses of the account: who uses one and the places that are being added
export function Seats({used, quantity, compact}) {
  const total = Math.max(1,Math.min(999,quantity)), shown = Math.min(compact ? 6 : 12,total), taken = Math.min(used,shown);
  return <div className={compact ? s.seatStrip : s.middle} aria-hidden="true"><div className={s.seats} style={{"--n":Math.min(compact ? 3 : 4,shown)}}>{Array.from({length:shown},(_,i) => i < taken ?
    <span className={s.seat} key={i}><Person name={"acesso " + i} size="lg" /><b>em uso</b></span> : <span className={s.seat} data-free key={i}><em><Plus size={18} /></em><b>livre</b></span>)}</div>
    {total > shown && <p className={s.more}>mais {integers.format(total - shown)}</p>}</div>;
}
export const QuietScene = () => <div className={s.middle} aria-hidden="true"><span className={s.quietMark}><img src="/assets/sales-mark.svg" width="76" height="76" alt="" /></span></div>;
