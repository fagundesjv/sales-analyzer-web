"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar, Button, IconButton, LinkButton} from "@content-ventures/design-system/v3";
import {ChevronDown, ChevronUp} from "lucide-react";
import {conversations} from "../../../../lib/onboarding-reading.mjs";
import {contactName} from "../../../../lib/contact-name.mjs";
import {useV2Read} from "../../../../lib/v2-client";
import {useMedia} from "../../../../lib/onboarding-view";
import {Zoe} from "../shared";
import {ReadingField} from "./reading-field";
import scene from "./scene.module.css";
import s from "./reading-wheel.module.css";

const steps = [
  {id:"history",title:"Histórico",summary:"O WhatsApp envia o histórico do período que você escolheu. Isso pode levar alguns minutos."},
  {id:"reading",title:"Leitura",summary:"A Zoe lê as conversas e identifica quem pediu um orçamento ou ainda espera uma resposta."},
  {id:"result",title:"Resultado",summary:"No resultado, você pode ver por quais conversas começar e abrir o atendimento."},
];
const wrap = (n,size) => (n % size + size) % size;

function Count({percent,total}) {
  if (percent !== null) return <strong>{percent}<small>%</small></strong>;
  if (!Number.isSafeInteger(total)) return <Zoe size={152} />;
  return <strong data-long={total >= 1000 || undefined}>{total.toLocaleString("pt-BR")}</strong>;
}

function Wheel({entries,phase,progress,percent,done,caption,preview,total}) {
  const [picked,setPicked] = useState(null);
  const track = useRef(null), touch = useRef(null);
  const compact = useMedia("(max-width: 959px)");
  const size = entries.length, index = entries.findIndex(item => item.id === picked);
  const active = index >= 0 ? index : preview ? 0 : phase;
  const current = entries[active];
  const radius = Math.min(compact ? 1 : 3,Math.floor(size / 2));
  const state = done || active < phase ? (active === 1 ? "Concluída" : "Concluído") : active === phase ? "Agora" : "A seguir";
  const remaining = progress && progress.total - progress.read;
  const summary = !preview && progress && active === phase ?
    (remaining ? (remaining === 1 ? "Falta " : "Faltam ") + conversations(remaining) + " para terminar a leitura." : "A Zoe está finalizando a leitura.") +
    " Os resumos vão aparecer aqui assim que estiverem disponíveis." : current.summary;
  // The phases stay in chronological order. Once names arrive they orbit the focal point.
  const positions = [];
  for (let slot = -radius; slot <= radius && positions.length < size; slot++) {
    const i = preview ? wrap(active+slot,size) : slot+1;
    const y = .5 + slot*(radius === 1 ? .25 : radius === 2 ? .19 : .138);
    const depth = Math.abs(slot);
    positions.push({i,y,depth});
  }
  const target = positions.find(position => position.i === active).y;
  const select = i => setPicked(entries[wrap(i,size)].id);
  const keys = {ArrowUp:active-1,ArrowDown:active+1,Home:0,End:size-1};
  function onKeyDown(event) {
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    select(keys[event.key]);
    track.current.focus({preventScroll:true});
  }
  // Limit wheel capture to the labels. Scrolling the rest of the screen stays native.
  const lastTurn = useRef(-Infinity);
  useEffect(() => {
    const node = track.current;
    if (compact || size < 2) return;
    function turn(event) {
      if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (event.timeStamp - lastTurn.current < 190) return;
      lastTurn.current = event.timeStamp;
      setPicked(entries[wrap(active + Math.sign(event.deltaY),size)].id);
    }
    node.addEventListener("wheel",turn,{passive:false});
    return () => node.removeEventListener("wheel",turn);
  },[compact,entries,active,size]);
  const label = preview ? "Conversas" : "Etapas da leitura";
  return <section className={s.wheel} aria-label={label} data-done={done || undefined}>
    <div className={s.graph}>
      <ReadingField target={target} selection={current.id} />
      <div className={s.core} aria-hidden="true">
        <Count percent={percent} total={total} />
        {caption && <span>{caption}</span>}
      </div>
      <div className={s.track} ref={track} role="group" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}
        onTouchCancel={() => {touch.current = null;}}
        onTouchStart={event => {touch.current = event.touches[0];}}
        onTouchEnd={event => {
          if (!touch.current) return;
          const end = event.changedTouches[0], dx = touch.current.clientX - end.clientX;
          if (Math.abs(dx) > Math.max(35,Math.abs(touch.current.clientY - end.clientY))) select(active + Math.sign(dx));
          touch.current = null;
        }}>
        {positions.map(({i,y,depth}) => {
          const item = entries[i], selected = active === i, title = preview ? contactName(item) : item.title;
          const left = preview ? 14-depth*depth*1.7 : selected ? 14 : 20;
          return <div key={item.id} className={s.slot} data-depth={preview ? depth : 0} data-selected={selected || undefined}
            style={{top:y*100+"%",left:left+"%"}}>
            <Button size="lg" variant="ghost" aria-label={title} aria-pressed={selected}
              aria-current={!preview && i === phase ? "step" : undefined} tabIndex={selected ? 0 : -1} onClick={() => select(i)}>
              {preview ? <Avatar name={title} size={compact ? "sm" : "lg"} decorative /> :
                <span aria-hidden="true" className={s.order}>0{i+1}</span>}
              <span className={s.name}>{title}</span>
            </Button>
          </div>;
        })}
      </div>
    </div>
    <div className={s.detail}>
      <div className={s.controls} onKeyDown={onKeyDown}>
        {size > 1 && <IconButton label={preview ? "Conversa anterior" : "Etapa anterior"} icon={ChevronUp} shape="pill" onClick={() => select(active-1)} />}
        <span>{preview ? "Resumo" : "Etapa"} {active+1} de {size}</span>
        {size > 1 && <IconButton label={preview ? "Próxima conversa" : "Próxima etapa"} icon={ChevronDown} shape="pill" onClick={() => select(active+1)} />}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div key={current.id} className={s.excerpt} tabIndex={0}>
          <b>{preview ? contactName(current) : current.title + " · " + state}</b>
          <p>{summary}</p>
        </div>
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
  const preview = rows.length > 0;
  const caption = percent !== null ? "da leitura" : done && total != null ? (total === 1 ? "conversa lida" : "conversas lidas") : "";
  return <div className={scene.scan}>
    <Wheel key={preview ? "contacts" : phase} entries={preview ? rows : steps}
      phase={phase} progress={progress} percent={percent} total={total} done={done} caption={caption} preview={preview} />
    {list.error && <LinkButton onClick={list.retry}>Tentar carregar os resumos de novo</LinkButton>}
  </div>;
}
