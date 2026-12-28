"use client";
// "Esperando resposta · quentes primeiro", igual à da V1 (components/radar/zoe-lane.tsx e zoe-focus.tsx): a frase da Zoe, as
// linhas de quem espera com a régua da espera, a linha verde que visita uma linha por vez em telas largas, o feixe e o painel
// do escolhido (o que o cliente escreveu, por que agora, o próximo passo e a resposta pronta). No celular nada anda sozinho e
// o painel abre logo abaixo da linha escolhida.
import {useCallback, useEffect, useLayoutEffect, useRef, useState} from "react";
import {ChevronRight, Copy, MessageSquare} from "lucide-react";
import {money} from "../../lib/operation";
import {replyView, riskView, stepPriorityWords} from "../../lib/analysis-rules.mjs";
import {useV2Read} from "../../lib/v2-client";
import {initials, LANE_ROWS, LATE_MINUTES, nextPick, ringOf, trackFraction, waitLabel} from "../../lib/zoe-overview.mjs";
import {replayClass, useInView, useReducedMotion} from "./zoe-visao-stage";
import a from "./zoe-visao-alert.module.css";
import f from "./zoe-visao-focus.module.css";
import l from "./zoe-visao-lane.module.css";
import z from "./zoe-visao.module.css";

const SWAP_OUT_MS = 520, SWAP_IN_MS = 180;
const SWEEP_STEP_MS = 4800, SWEEP_FIRST_MS = 700, SWEEP_RESUME_MS = 1500, SWEEP_HOLD_MS = 12000, SWEEP_SCROLL_HOLD_MS = 4000;
const KEYS = {ArrowDown:"next", ArrowUp:"previous", Home:"first", End:"last"};
const STEP_TONE = {agora:"warning", hoje:"info"};
const firstName = name => (name || "").trim().split(/\s+/)[0] || "O cliente";
const clock = iso => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"}) : ""; };

export function useNarrow(query = "(max-width: 640px)") {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query), set = () => setNarrow(media.matches);
    set(); media.addEventListener("change", set);
    return () => media.removeEventListener("change", set);
  }, [query]);
  return narrow;
}

/** A linha verde anda sozinha de linha em linha; uma escolha à mão a segura por 12 s e rolar a página por 4 s. */
function useLaneSweep({enabled, length, restartKey, onStep}) {
  const first = useRef(true), holdUntil = useRef(0), step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  useEffect(() => { first.current = true; }, [restartKey]);
  useEffect(() => {
    if (!enabled || length === 0) return;
    let due = performance.now() + (first.current ? SWEEP_FIRST_MS : SWEEP_RESUME_MS);
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (now < due || now < holdUntil.current) return;
      if (!first.current && length < 2) return;
      step.current(first.current);
      first.current = false;
      due = now + SWEEP_STEP_MS;
    }, 200);
    const onScroll = () => { holdUntil.current = Math.max(holdUntil.current, performance.now() + SWEEP_SCROLL_HOLD_MS); };
    window.addEventListener("scroll", onScroll, {passive:true});
    return () => { window.clearInterval(timer); window.removeEventListener("scroll", onScroll); };
  }, [enabled, length, restartKey]);
  return useCallback(() => { holdUntil.current = performance.now() + SWEEP_HOLD_MS; first.current = false; }, []);
}

function LaneScale() {
  return <div className={`${l.cols} ${l.scale}`} aria-hidden="true">
    <span className={l.title}>Esperando resposta · <span className={l.hot}>quentes</span> primeiro</span>
    <span className={l.ticks}>
      <span style={{left:0}}>0</span>
      <span className={l.tickLate} style={{left:"25%"}}>30 min</span>
      <span style={{left:"50%"}}>2 h</span>
      <span style={{left:"75%"}}>1 dia</span>
      <span className={l.tickEnd}>3 dias</span>
    </span>
    <span className={l.right}>espera</span>
    <span className={l.right}>valor</span>
    <span className={l.sellerHead}>vendedor</span>
  </div>;
}

function CopyReply({name, text}) {
  const [state, setState] = useState(null);
  const copy = () => {
    try { navigator.clipboard.writeText(text).then(() => setState("ok"), () => setState("erro")); } catch { setState("erro"); }
  };
  useEffect(() => { if (!state) return; const t = window.setTimeout(() => setState(null), 2600); return () => window.clearTimeout(t); }, [state]);
  return <button type="button" className={z.btn} data-tone="secondary" onClick={copy} aria-label={`Copiar a resposta para ${firstName(name)}`}>
    <Copy size={13} aria-hidden="true" /> {state === "ok" ? "Copiada" : state === "erro" ? "Não foi possível copiar" : "Copiar resposta"}
    <span className={z.sr} aria-live="polite">{state === "ok" ? `Resposta para ${firstName(name)} copiada. O envio é seu.` : ""}</span>
  </button>;
}

/** O escolhido em três colunas (V1 ZoeFocus): o que escreveu, por que agora e o próximo passo com a resposta pronta. */
function ZoeFocus({item, line, context}) {
  const read = useV2Read("conversations/" + item.id, context);
  const data = read.data, analysis = data?.analysis ?? null;
  const name = item.title || "Contato sem nome";
  const last = [...(data?.evidence ?? [])].reverse().find(message => message.direction === "inbound" && message.text);
  const risk = riskView(analysis), reply = replyView(analysis), step = analysis?.step ?? null;
  const why = risk?.has && risk.text ? risk.text : item.summary || `${firstName(name)} espera resposta.`;
  const late = (item.waitMinutes ?? 0) > LATE_MINUTES;
  return <>
    <div className={f.column}>
      <span className={f.label}>{firstName(name)} escreveu{line?.name ? ` pelo WhatsApp ${line.name}` : ""}</span>
      {last ? <article className={z.bubble}><div><span>{name}</span><time>{clock(last.occurredAt)}</time></div><p>{last.text}</p></article>
        : <p className={f.muted}>{read.loading ? "Abrindo a conversa…" : "A última mensagem está na conversa."}</p>}
    </div>
    <div className={f.column}>
      <span className={f.label}>Por que agora</span>
      <p className={f.why}>{why}</p>
      <div className={f.facts}>
        {item.valueCents ? <span data-risk={risk?.has || undefined}>{money(item.valueCents)}</span> : null}
        <span className={f.factWait} data-late={late}>espera {waitLabel(item.waitMinutes ?? 0)}</span>
        {line?.owner && <span>{line.owner}</span>}
      </div>
    </div>
    <div className={f.column}>
      {step?.title && <>
        <span className={f.stepHead}>
          <span className={f.label}>Próximo passo</span>
          {stepPriorityWords[step.priority] && <span className={z.badge} data-tone={STEP_TONE[step.priority] ?? "neutral"}>{stepPriorityWords[step.priority]}</span>}
        </span>
        <strong className={f.stepTitle}>{step.title}</strong>
        {step.action && <p className={f.why}>{step.action}</p>}
      </>}
      {(reply.kind === "ready" || !step?.title) && <span className={f.label} data-tone="zoe">Resposta pronta</span>}
      {reply.kind === "ready" ? <p className={f.draft}>{reply.text}</p>
        : reply.kind === "note" ? <p className={f.muted}>{reply.text}</p>
        : !step?.title && <p className={f.muted}>{read.loading ? "Abrindo a conversa…" : "A Zoe não tem uma resposta pronta para esta conversa."}</p>}
      <div className={f.actions}>
        {reply.kind === "ready" && <CopyReply name={name} text={reply.text} />}
        <a className={z.btn} href={`#entrada/todos/${item.id}`} aria-label={`Abrir conversa de ${name}`}><MessageSquare size={13} aria-hidden="true" /> Abrir conversa</a>
      </div>
    </div>
  </>;
}

export function ZoeLane({items, total, lines, alert, context, restartKey}) {
  // O espaço limita só as linhas visíveis. A seleção percorre a fila inteira.
  const [extra, setExtra] = useState(0);
  const [choice, setChoice] = useState({index:0, seq:0, user:false});
  const selected = Math.min(choice.index, Math.max(items.length - 1, 0));
  const size = LANE_ROWS + extra;
  const start = Math.min(Math.floor(selected / size) * size, Math.max(0,items.length - size));
  const rows = items.slice(start,start + size), active = selected - start;
  const focusChoice = useRef(false);
  const laneRef = useRef(null), beamRef = useRef(null), focusRef = useRef(null), rowRefs = useRef([]), lastSeq = useRef(choice.seq);
  const [hovered, setHovered] = useState(false), [keyboard, setKeyboard] = useState(false);
  const [view, setView] = useState({index:active, phase:"idle"});
  const narrow = useNarrow(), reduced = useReducedMotion(), inView = useInView(laneRef, 0.2);
  const animate = !reduced && !narrow;
  const onChoose = (index, user) => setChoice(current => ({index, seq:current.seq + 1, user}));

  // Uma fila nova recomeça do primeiro.
  useEffect(() => { setChoice(current => ({index:0, seq:current.seq, user:false})); }, [restartKey]);

  const hold = useLaneSweep({
    enabled:!narrow && !reduced && !hovered && !keyboard && inView && items.length > 0,
    length:items.length, restartKey,
    onStep:first => onChoose(first ? selected : nextPick(selected, items.length), false),
  });
  const choose = index => { hold(); onChoose(start + index, true); };
  useLayoutEffect(() => {
    if (focusChoice.current) rowRefs.current[active]?.focus();
    focusChoice.current = false;
  },[choice.seq,active]);

  const placeBeam = useCallback(run => {
    const row = rowRefs.current[active], focus = focusRef.current, beam = beamRef.current, body = beam?.parentElement;
    if (!row || !focus || !beam || !body) return;
    const box = body.getBoundingClientRect(), rowBox = row.getBoundingClientRect();
    const top = rowBox.top + rowBox.height / 2 - box.top;
    const height = Math.max(focus.getBoundingClientRect().top + 30 - box.top - top, 12);
    beam.style.top = `${top.toFixed(1)}px`;
    beam.style.height = `${height.toFixed(1)}px`;
    beam.style.setProperty("--bh", `${height.toFixed(1)}px`);
    if (run && !reduced) replayClass(beam, l.run);
  }, [active, reduced]);

  useLayoutEffect(() => {
    rowRefs.current.length = rows.length;
    placeBeam(false);
    const lane = laneRef.current;
    if (!lane || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => placeBeam(false));
    observer.observe(lane);
    return () => observer.disconnect();
  }, [placeBeam, rows.length, narrow]);

  // O vão que sobra sob o painel do escolhido vira linhas da fila; se a tela passa do pé, elas saem.
  useLayoutEffect(() => {
    const lane = laneRef.current;
    if (!lane || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      const focus = focusRef.current, body = focus?.firstElementChild, row = rowRefs.current[0], screen = lane.parentElement;
      if (!focus || !body || !row || !screen || narrow) { setExtra(0); return; }
      const fill = parseFloat(getComputedStyle(screen).getPropertyValue("--fill")) || 0;
      const step = row.offsetHeight + 3;
      setExtra(current => {
        const slack = focus.clientHeight - body.offsetHeight - 28 - Math.max(0, screen.offsetHeight - fill) + current * step;
        return Math.max(0, Math.min(items.length - LANE_ROWS, Math.floor(slack / step)));
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(lane);
    return () => observer.disconnect();
  }, [items.length, narrow]);

  // Cada escolha nova passa a linha verde pela linha; o feixe a segue em telas largas.
  useEffect(() => {
    if (lastSeq.current === choice.seq) return;
    lastSeq.current = choice.seq;
    const row = rowRefs.current[active];
    if (!row || reduced) return;
    row.style.setProperty("--rw", `${row.offsetWidth}px`);
    replayClass(row, l.sweep);
    placeBeam(true);
  }, [choice.seq, active, reduced, placeBeam]);

  // Em telas largas o painel troca depois que a linha verde cruzou a linha.
  useEffect(() => {
    if (!animate || view.index === selected) return;
    const out = window.setTimeout(() => setView(current => ({index:current.index, phase:"leaving"})), SWAP_OUT_MS);
    const swap = window.setTimeout(() => setView({index:selected, phase:"entering"}), SWAP_OUT_MS + SWAP_IN_MS);
    return () => { window.clearTimeout(out); window.clearTimeout(swap); };
  }, [selected, animate, view.index]);

  const shown = items[animate ? view.index : selected] ?? items[selected];
  const phase = animate ? view.phase : "idle";
  const first = items[0], firstWait = first ? waitLabel(first.waitMinutes ?? 0) : "";

  const onKey = (event, index) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(index); return; }
    const move = KEYS[event.key];
    if (!move) return;
    event.preventDefault();
    index += start;
    const lastIndex = items.length - 1;
    const to = move === "next" ? Math.min(lastIndex, index + 1) : move === "previous" ? Math.max(0, index - 1) : move === "first" ? 0 : lastIndex;
    focusChoice.current = true;
    hold(); onChoose(to,true);
  };

  return <section ref={laneRef} className={l.lane} data-fill="" aria-label="Esperando resposta"
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={event => { try { setKeyboard(event.target.matches(":focus-visible")); } catch { setKeyboard(true); } }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setKeyboard(false); }}>
    <div className={l.head}>
      <p className={l.say}>
        <i className={a.dot} data-pulse={alert.dot ?? undefined} data-tempo={alert.tempo ?? undefined} aria-hidden="true" />
        {first ? <span key={restartKey} className={l.line}>
          O mais urgente é <b>{first.title || "Contato sem nome"}</b>: {first.temperature === "quente" ? "está quente" : "escreveu por último"} e espera há <span className={l.mono} data-late={(first.waitMinutes ?? 0) > LATE_MINUTES}>{firstWait}</span>.
        </span> : <span key={restartKey} className={l.line}>Ninguém esperando resposta agora.</span>}
      </p>
      {total > 0 && <a className={z.btn} href="#entrada?filtro=esperando">{total > 1 ? `Ver os ${total.toLocaleString("pt-BR")}` : "Ver a lista"} <ChevronRight size={13} aria-hidden="true" /></a>}
    </div>

    {rows.length > 0 && <>
      <LaneScale />
      <div className={l.body}>
        <ul className={l.rows} role="listbox" aria-label="Clientes esperando resposta">
          {rows.map((item, index) => {
            const name = item.title || "Contato sem nome", line = lines.get(item.connectionId), late = (item.waitMinutes ?? 0) > LATE_MINUTES;
            const wait = waitLabel(item.waitMinutes ?? 0), value = item.valueCents ? money(item.valueCents) : "—";
            return <li key={item.id} ref={element => { rowRefs.current[index] = element; }} role="option"
              aria-setsize={items.length} aria-posinset={start + index + 1} aria-selected={index === active} tabIndex={index === active ? 0 : -1}
              aria-label={[name, {quente:"quente", morno:"morno", frio:"frio"}[item.temperature], `espera de ${wait}`, item.valueCents ? value : "sem valor identificado", line?.owner, line?.name].filter(Boolean).join(", ")}
              className={`${l.cols} ${l.row}`} data-current={index === active} data-temperature={ringOf(item.temperature)}
              style={narrow ? {order:index * 2} : undefined} onClick={() => choose(index)} onKeyDown={event => onKey(event, index)}>
              <span className={l.avatar} aria-hidden="true">{initials(name)}</span>
              <span className={l.who} aria-hidden="true"><b>{name}</b>{item.summary && <small>{item.summary}</small>}</span>
              <span className={l.track} aria-hidden="true">
                <span className={l.bar}><span className={l.fill} style={{"--wf":Math.max(trackFraction(item.waitMinutes ?? 0), 0.02), animationDelay:`${index * 90}ms`}} /></span>
              </span>
              <span className={l.wait} data-late={late} aria-hidden="true">{wait}</span>
              <span className={l.value} aria-hidden="true">{value}</span>
              <span className={l.seller} aria-hidden="true">{line?.owner && <b>{line.owner}</b>}{line?.name && <small>{line.name}</small>}</span>
            </li>;
          })}
        </ul>
        {!narrow && <div ref={beamRef} className={l.beam} aria-hidden="true"><i /></div>}
        {shown && <div ref={focusRef} className={l.focus} role="region" aria-label={shown.title || "Contato sem nome"}
          aria-live={choice.user ? "polite" : "off"} style={narrow ? {order:active * 2 + 1} : undefined}>
          <div key={shown.id} className={l.focusBody} data-phase={phase}>
            <ZoeFocus item={shown} line={lines.get(shown.connectionId)} context={context} />
          </div>
        </div>}
      </div>
    </>}
  </section>;
}
