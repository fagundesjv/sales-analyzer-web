"use client";
import {useEffect, useEffectEvent, useRef, useState} from "react";
import {Avatar, Button, LinkButton} from "@content-ventures/design-system/v3";
import {conversations} from "../../../../lib/onboarding-reading.mjs";
import {contactName} from "../../../../lib/contact-name.mjs";
import {useV2Read} from "../../../../lib/v2-client";
import {useMedia} from "../../../../lib/onboarding-view";
import {ReadingField} from "./reading-field";
import {ResultExcerpt} from "./result-excerpt";
import scene from "./scene.module.css";
import s from "./reading-wheel.module.css";

const steps = [
  {id:"history",title:"Histórico",summary:"O WhatsApp envia o histórico do período que você escolheu. Isso pode levar alguns minutos."},
  {id:"reading",title:"Leitura",summary:"A Zoe lê as conversas e identifica quem pediu um orçamento ou ainda espera uma resposta."},
  {id:"result",title:"Resultado",summary:"No resultado, você pode ver por quais conversas começar e abrir o atendimento."},
];
const wrap = (n,size) => (n % size + size) % size;

// Keep a slot just outside each edge. A name leaving the top must never fly back
// across the highlighted row, even when only two or three summaries are ready.
function slots(size,active,compact,preview) {
  if (!preview) return steps.map((_,i)=>({i,y:.25*(i+1),depth:0}));
  const count = Math.min(size,compact ? 3 : 7);
  const first = -Math.floor(count/2);
  const positions = [];
  for (let slot = first-1; slot <= first+count; slot++) {
    const outer = slot < first || slot >= first+count;
    const y = .5 + slot*(compact ? .25 : .138);
    positions.push({i:wrap(active+slot,size),y,slot,depth:Math.abs(slot),outer});
  }
  return positions;
}

function Wheel({rows,phase,progress,percent,done,caption,total}) {
  const [picked,setPicked] = useState(null);
  const [paused,setPaused] = useState(false);
  const [hovered,setHovered] = useState(false);
  const [leaving,setLeaving] = useState(false);
  const [showContacts,setShowContacts] = useState(false);
  const track = useRef(null), touch = useRef(null);
  const compact = useMedia("(max-width: 959px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const ready = rows.length > 0;
  useEffect(() => {
    if (!ready || reduced) return setShowContacts(ready);
    const timer = setTimeout(()=>setShowContacts(true),260);
    return () => clearTimeout(timer);
  },[ready,reduced]);
  const preview = ready && (reduced || showContacts);
  const entries = preview ? rows : steps;
  const mode = preview ? "contacts" : phase;
  const size = entries.length, index = picked?.mode === mode ? entries.findIndex(item => item.id === picked.id) : -1;
  const active = index >= 0 ? index : preview ? 0 : phase;
  const current = entries[active];
  const position = index >= 0 ? picked.position : 0;
  const canRotate = preview && size > 1 && !reduced;
  const playing = canRotate && !paused && !hovered;
  const state = done || active < phase ? (active === 1 ? "Concluída" : "Concluído") : active === phase ? "Agora" : "A seguir";
  const remaining = progress && progress.total - progress.read;
  const summary = !preview && progress && active === phase ?
    (remaining ? (remaining === 1 ? "Falta " : "Faltam ") + conversations(remaining) + " para terminar a leitura." : "A Zoe está finalizando a leitura.") +
    " Os resumos vão aparecer aqui assim que estiverem disponíveis." : current.summary;
  const positions = slots(size,active,compact,preview);
  const target = preview ? .5 : positions[active].y;
  function select(i,manual = true) {
    if (preview && manual) setPaused(true);
    setPicked({id:entries[wrap(i,size)].id,mode,position:position+i-active});
  }
  // Polls can replace the list more often than the rotation. Always use the latest
  // entries without restarting the clock on every poll or percentage change.
  const advance = useEffectEvent(() => select(active+1,false));
  useEffect(() => {
    if (!playing) return;
    let fade, timer;
    function sync() {
      clearTimeout(fade);
      clearTimeout(timer);
      setLeaving(false);
      if (document.hidden) return;
      fade = setTimeout(()=>setLeaving(true),4140);
      timer = setTimeout(()=>{
        setLeaving(false);
        advance();
      },4400);
    }
    sync();
    document.addEventListener("visibilitychange",sync);
    return () => {
      clearTimeout(fade);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",sync);
    };
  },[playing,current.id]);
  const pause = () => {if (preview) setPaused(true);};
  const keys = {ArrowUp:active-1,ArrowDown:active+1,Home:0,End:size-1};
  function onKeyDown(event) {
    if (canRotate && event.target === track.current && (event.key === " " || event.key === "Enter")) {
      event.preventDefault();
      setPaused(value=>!value);
      return;
    }
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    select(keys[event.key]);
    track.current.focus({preventScroll:true});
  }
  // Limit wheel capture to the labels. Scrolling the rest of the screen stays native.
  const lastTurn = useRef(-Infinity);
  const turnBy = useEffectEvent(delta => select(active + delta));
  useEffect(() => {
    const node = track.current;
    if (compact || size < 2) return;
    function turn(event) {
      if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (event.timeStamp - lastTurn.current < 190) return;
      lastTurn.current = event.timeStamp;
      turnBy(Math.sign(event.deltaY));
    }
    node.addEventListener("wheel",turn,{passive:false});
    return () => node.removeEventListener("wheel",turn);
  },[compact,size]);
  const label = preview ? "Conversas" : "Etapas da leitura";
  return <section className={s.wheel} aria-label={label} data-handoff={ready && !preview || undefined} data-manual={paused || undefined}>
    <div className={s.graph}>
      <ReadingField target={target} />
      {caption && <div key={percent === null ? "total" : "percent"} className={s.core} data-finished={done && percent===100 || undefined} aria-hidden="true">
        {percent === null ? <strong data-long={total >= 1000 || undefined}>{total.toLocaleString("pt-BR")}</strong> :
          <strong>{percent}<small>%</small></strong>}
        <span>{caption}</span>
      </div>}
      <div className={s.track} ref={track} role="group" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}
        onFocus={event=>{if (event.target.matches(":focus-visible")) pause();}} data-contacts={preview || undefined}
        onTouchCancel={() => {touch.current = null;}}
        onTouchStart={event => {touch.current = event.touches[0];}}
        onTouchEnd={event => {
          if (!touch.current) return;
          const end = event.changedTouches[0], dx = touch.current.clientX - end.clientX;
          if (Math.abs(dx) > Math.max(35,Math.abs(touch.current.clientY - end.clientY))) select(active + Math.sign(dx));
          touch.current = null;
        }}>
        {positions.map(({i,y,slot,depth,outer}) => {
          const item = entries[i], selected = active === i, title = preview ? contactName(item) : item.title;
          const left = preview ? 14-depth*depth*1.7 : selected ? 14 : 20;
          return <div key={preview ? item.id+":"+ (position+slot) : item.id} className={s.slot} data-depth={depth}
            inert={outer} aria-hidden={outer} data-selected={selected && !outer || undefined}
            style={{top:y*100+"%",left:left+"%"}}>
            <Button size="lg" variant="ghost" aria-label={title} aria-pressed={selected}
              aria-description={canRotate && selected ? (paused ? "Selecione novamente para retomar a rotação." : "Selecione para pausar a rotação.") : undefined}
              aria-current={!preview && i === phase ? "step" : undefined} tabIndex={selected ? 0 : -1}
              onClick={() => canRotate && selected ? setPaused(value=>!value) : select(preview ? active+slot : i)}>
              {preview ? <Avatar name={title} size={compact ? "sm" : "lg"} decorative /> :
                <span aria-hidden="true" className={s.order}>0{i+1}</span>}
              <span className={s.name}>{title}</span>
            </Button>
          </div>;
        })}
      </div>
    </div>
    <div aria-live={playing ? "off" : "polite"} aria-atomic="true" className={s.summary}
      data-leaving={playing && leaving || undefined}
      onPointerEnter={event => {if (event.pointerType === "mouse") setHovered(true);}}
      onPointerLeave={() => setHovered(false)}>
      <div key={current.id} className={s.excerpt} tabIndex={0} onFocus={pause} onTouchStart={pause}>
        <b>{preview ? contactName(current) : current.title + " · " + state}</b>
        {preview ? <div className={s.preview}><ResultExcerpt text={summary} contact={contactName(current)} onExpand={pause} /></div> : <p>{summary}</p>}
      </div>
    </div>
  </section>;
}

export function ReadingWheel({reading,context,percent}) {
  const {kind,progress,line,trail,total} = reading;
  const done = kind === "completed";
  const phase = done ? 2 : trail?.find(item => item.state === "current")?.id === "reading" ? 1 : 0;
  const path = phase > 0 && line ? "conversations?limit=50&connectionId=" + encodeURIComponent(line) : null;
  const list = useV2Read(path,context,[kind,progress?.read].join(":"),path);
  const rows = (list.data ?? list.previousData)?.items ?? [];
  const caption = percent !== null ? "da leitura" : done && total != null ? (total === 1 ? "conversa lida" : "conversas lidas") : "";
  return <div className={scene.scan}>
    <Wheel rows={rows} phase={phase} progress={progress} percent={percent} total={total} done={done} caption={caption} />
    {list.error && <LinkButton onClick={list.retry}>Tentar carregar os resumos de novo</LinkButton>}
  </div>;
}
