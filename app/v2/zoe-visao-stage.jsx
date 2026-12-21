"use client";
// O palco da Visão geral, igual ao da V1 (components/radar/zoe-stage.tsx): o nó da Zoe na linha verde e quem espera resposta
// cruzando a linha uma vez, cada cartão virando do que o cliente pediu no seu resultado (valor ou "esperando" e a espera).
// Passa quando a tela abre e quando a fila muda, só à vista, e em "Rever a leitura"; com menos movimento os cartões já
// aparecem lidos. Com dois WhatsApps na fila, uma faixa por WhatsApp.
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {RefreshCw, RotateCcw} from "lucide-react";
import {initials, ringOf, stageLanes, stageResult} from "../../lib/zoe-overview.mjs";
import {useZoeCore} from "./zoe-core";
import st from "./zoe-visao-stage.module.css";
import z from "./zoe-visao.module.css";

const DURATION_MS = 9000, HIT_MS = 650;

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduced(query.matches);
    set(); query.addEventListener("change", set);
    return () => query.removeEventListener("change", set);
  }, []);
  return reduced;
}

export function useInView(ref, threshold = 0) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), {threshold});
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return inView;
}

/** Reinicia uma animação de CSS no elemento (a classe sai e volta no quadro seguinte). */
export function replayClass(element, name) {
  if (!element) return;
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

export function ZoeStage({items, names, playKey, narrow, refreshing, onRefresh, onPlaying, onHit}) {
  const lanes = useMemo(() => stageLanes(items, names), [items, names]);
  const cards = useMemo(() => lanes.flatMap((row, lane) => row.cards.map((item, k) => ({item, lane, k, count:row.cards.length}))), [lanes]);
  const reduced = useReducedMotion();
  const rootRef = useRef(null), areaRef = useRef(null), beltRef = useRef(null), scanRef = useRef(null), readoutRef = useRef(null);
  const pingRef = useRef(null), sparksRef = useRef(null), canvasRef = useRef(null), cardEls = useRef([]), timers = useRef(new Set());
  const motion = useRef({s:Infinity, elapsed:0, seen:0, read:[], geometry:null, playing:false, played:null});
  const listeners = useRef({onPlaying, onHit});
  const [playing, setPlaying] = useState(false);
  const [hit, setHit] = useState({seen:0, name:null});
  const inView = useInView(rootRef);
  useZoeCore(canvasRef, playing ? "play" : "rest", !reduced && inView && playing);
  useEffect(() => { listeners.current = {onPlaying, onHit}; });

  const later = useCallback((task, ms) => {
    const timer = window.setTimeout(() => { timers.current.delete(timer); task(); }, ms);
    timers.current.add(timer);
  }, []);

  const hitCard = useCallback((card, element) => {
    const m = motion.current;
    m.seen += 1;
    setHit({seen:m.seen, name:card.item.title || "Contato sem nome"});
    replayClass(element, st.hit);
    later(() => element.classList.remove(st.hit), HIT_MS);
    replayClass(pingRef.current, st.ping);
    const sparks = sparksRef.current, area = areaRef.current;
    if (sparks && area && lanes.length === 2) {
      const spark = document.createElement("span");
      spark.className = st.spark;
      spark.style.setProperty("--from", `${Math.round(area.clientHeight * (card.lane ? 0.23 : -0.23))}px`);
      spark.addEventListener("animationend", () => spark.remove());
      sparks.appendChild(spark);
    }
    listeners.current.onHit?.(card.item);
  }, [lanes.length, later]);

  /** Põe cada cartão onde a distância percorrida o deixa; o que cruza a linha durante a passagem acende. */
  const place = useCallback(announce => {
    const m = motion.current, g = m.geometry;
    if (!g) return;
    cards.forEach((card, index) => {
      const element = cardEls.current[index];
      if (!element) return;
      const travel = g.travel[card.lane] ?? 0;
      const rest = g.scanX - 22 - g.cardWidth - (card.count - 1 - card.k) * g.pitch;
      const x = rest + travel - Math.min(m.s, travel);
      element.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      const read = x + g.cardWidth / 2 < g.scanX;
      if (read !== m.read[index]) {
        if (read && m.read[index] === false && announce) hitCard(card, element);
        m.read[index] = read;
        element.dataset.read = String(read);
      }
    });
  }, [cards, hitCard]);

  const measure = useCallback(() => {
    const belt = beltRef.current, scan = scanRef.current, area = areaRef.current;
    if (!belt || !scan || !area) return;
    const width = belt.clientWidth, phone = width < 560;
    const cardWidth = cardEls.current.find(Boolean)?.offsetWidth ?? 0;
    // O cartão que descansa ao lado da Zoe fica sempre inteiro.
    const scanX = Math.round(Math.max(width * (phone ? 0.52 : 0.7), cardWidth + 34));
    scan.style.left = `${scanX}px`;
    area.style.setProperty("--scan-x", `${scanX}px`);
    const node = scan.firstElementChild?.nextElementSibling;
    if (readoutRef.current) readoutRef.current.style.maxWidth = `${Math.max(80, Math.min(190, width - scanX - (node?.offsetWidth ?? 60) / 2 - (phone ? 16 : 30)))}px`;
    const pitch = cardWidth + (phone ? 10 : 16);
    // Com duas faixas, a do cartão mais urgente chega meio cartão depois: ele pousa por último, ao lado da Zoe.
    const travel = lanes.map((row, index) => (22 + cardWidth + (row.cards.length - 1) * pitch + 12) + (lanes.length === 2 && index === 0 ? pitch / 2 : 0));
    motion.current.geometry = {scanX, cardWidth, pitch, travel, total:Math.max(0, ...travel)};
  }, [lanes]);

  const begin = useCallback(() => {
    Object.assign(motion.current, {s:0, elapsed:0, seen:0, read:[], playing:true, played:playKey});
    place(false);
    setHit({seen:0, name:null});
    setPlaying(true);
    listeners.current.onPlaying?.(true);
  }, [place, playKey]);

  const finish = useCallback(() => {
    Object.assign(motion.current, {playing:false, s:Infinity});
    place(false);
    setPlaying(false);
    listeners.current.onPlaying?.(false);
  }, [place]);

  useLayoutEffect(() => {
    cardEls.current.length = cards.length;
    motion.current.read = [];
    measure(); place(false);
    const area = areaRef.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => { measure(); place(false); });
    observer.observe(area);
    return () => observer.disconnect();
  }, [cards, measure, place]);

  // Uma fila ainda não passada espera no começo da esteira e passa quando o palco aparece; a já passada descansa lida.
  useLayoutEffect(() => {
    const m = motion.current;
    if (m.playing) return;
    if (reduced || !cards.length || m.played === playKey) { m.s = Infinity; place(false); return; }
    Object.assign(m, {s:0, elapsed:0, read:[]});
    place(false);
    if (!inView) return;
    const frame = window.requestAnimationFrame(begin);
    return () => window.cancelAnimationFrame(frame);
  }, [playKey, cards.length, reduced, inView, place, begin]);

  // Um relógio só enquanto a passagem está à vista; uma aba escondida segura.
  useEffect(() => {
    if (!playing || !inView || reduced) return;
    let frame = 0, last = 0;
    const tick = now => {
      const m = motion.current, step = last ? Math.min(now - last, 200) : 16;
      last = now;
      if (!document.hidden) {
        m.elapsed += step;
        m.s = (m.geometry?.total ?? 0) * Math.min(1, m.elapsed / DURATION_MS);
        place(true);
        if (m.elapsed >= DURATION_MS) { finish(); return; }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, inView, reduced, place, finish]);

  // Saiu da vista no meio da passagem: termina lida.
  useEffect(() => {
    if (!playing || inView) return;
    const frame = window.requestAnimationFrame(finish);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, inView, finish]);

  useEffect(() => {
    const pending = timers.current, state = motion.current, hosts = listeners;
    return () => {
      for (const timer of pending) window.clearTimeout(timer);
      pending.clear();
      if (state.playing) hosts.current.onPlaying?.(false);
    };
  }, []);

  const replay = () => {
    if (playing || reduced) return;
    beltRef.current?.classList.add(st.reset);
    later(() => {
      beltRef.current?.classList.remove(st.reset);
      if (!motion.current.playing) begin();
    }, 260);
  };

  const total = cards.length, word = total === 1 ? "conversa" : "conversas";
  const lineNames = lanes.map(row => row.name).filter(Boolean).join(" e ");
  const status = total ? `leu ${total} ${word} esperando resposta` : "ninguém esperando resposta agora";
  const readout = playing ? {counter:`lendo ${hit.seen} de ${total}`, name:hit.name ?? (lineNames || "a fila")}
    : {counter:`${total} na fila`, name:total ? "esperando resposta" : "nenhuma mensagem esperando"};

  return <section ref={rootRef} className={st.stage} data-state={playing ? "playing" : "rest"} aria-label="Zoe">
    <div className={st.head}>
      <p className={st.presence}><b>Zoe</b> <span className={st.read} aria-live="polite">{playing ? `lendo ${hit.seen} de ${total}` : status}</span></p>
      <div className={st.controls}>
        {onRefresh && <button type="button" className={z.btn} data-icon={narrow || undefined} aria-label={narrow ? "Atualizar agora" : undefined}
          disabled={refreshing} onClick={onRefresh}><RefreshCw size={13} aria-hidden="true" />{!narrow && "Atualizar agora"}</button>}
        {!reduced && total > 0 && <button type="button" className={`${z.btn} ${st.wide}`} data-icon={narrow || undefined} aria-label="Rever a leitura"
          title="Rever a leitura" disabled={playing} onClick={replay}><RotateCcw size={13} aria-hidden="true" />{!narrow && <span className={st.controlWord}>Rever a leitura</span>}</button>}
      </div>
    </div>

    <div ref={areaRef} className={st.area} data-lanes={lanes.length}>
      {lanes.length === 2 && lanes.map((row, index) => row.name && <span key={row.key} className={st.tag} data-lane={index}>{row.name}</span>)}
      <div ref={beltRef} className={st.belt} role="group" aria-label={`A Zoe leu ${total} ${word} que esperam resposta`}>
        {cards.map((card, index) => {
          const result = stageResult(card.item), name = card.item.title || "Contato sem nome";
          return <div key={card.item.id} ref={element => { cardEls.current[index] = element; }} className={st.card}
            data-lane={lanes.length === 2 ? card.lane : "solo"} data-temperature={ringOf(card.item.temperature)} aria-hidden="true">
            <span className={st.avatar}>{initials(name)}</span>
            <span className={st.content}>
              <strong>{name}</strong>
              <span className={st.swap}>
                <span className={st.raw}>{card.item.summary || "Esperando resposta"}</span>
                <span className={st.result}>
                  {result.tag && <span className={st.chip} data-tone={result.tone}>{result.tag}</span>}
                  {result.value && <span data-tone={result.tone}>{result.value}</span>}
                  {result.wait && <span className={st.wait} data-late={result.late}>{result.wait}</span>}
                </span>
              </span>
            </span>
          </div>;
        })}
      </div>
      <div ref={scanRef} className={st.scan} aria-hidden="true">
        <span className={st.line} />
        <span className={st.node}><canvas ref={canvasRef} /><span ref={pingRef} className={st.ring} /></span>
        <span ref={sparksRef} className={st.sparks} />
        <span ref={readoutRef} className={st.readout}><span>{readout.counter}</span><b>{readout.name}</b></span>
      </div>
    </div>
  </section>;
}
