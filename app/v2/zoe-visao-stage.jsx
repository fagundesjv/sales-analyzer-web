"use client";
// As conversas analisadas cruzam a linha uma vez. A fila de espera é apenas um subconjunto delas.
// Passa quando a tela abre e quando a fila muda, só à vista, e em "Rever a leitura"; com menos movimento os cartões já
// aparecem lidos. Com dois WhatsApps na fila, uma faixa por WhatsApp.
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {RefreshCw, RotateCcw} from "lucide-react";
import {initials, ringOf, stageLanes, stageResult} from "../../lib/zoe-overview.mjs";
import {useZoeCore} from "./zoe-core";
import st from "./zoe-visao-stage.module.css";
import z from "./zoe-visao.module.css";

const HIT_MS = 650, WINDOW_STEP = 16;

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

export function ZoeStage({items, names, playKey, narrow, refreshing, failed, onRefresh, onHit}) {
  const lanes = useMemo(() => stageLanes(items, names), [items, names]);
  // Keep nearby cards mounted, even for an inbox with thousands of conversations.
  const [offset,setOffset] = useState(0);
  const cards = useMemo(() => lanes.flatMap((row, lane) => {
    const count = row.cards.length, start = Math.max(0,Math.min(offset,count) - WINDOW_STEP);
    return row.cards.slice(start,offset + 2 * WINDOW_STEP).map((item,i) => ({item,lane,k:start+i,count}));
  }), [lanes,offset]);
  const duration = Math.max(3600, ...lanes.map(row => row.cards.length * 950 + 900));
  const reduced = useReducedMotion();
  const rootRef = useRef(null), areaRef = useRef(null), beltRef = useRef(null), scanRef = useRef(null), readoutRef = useRef(null);
  const pingRef = useRef(null), sparksRef = useRef(null), canvasRef = useRef(null), cardEls = useRef([]), timers = useRef(new Set());
  const motion = useRef({s:Infinity, elapsed:0, seen:0, geometry:null, playing:false, played:null});
  const [playing, setPlaying] = useState(false);
  const [hit, setHit] = useState({seen:0, name:null});
  const inView = useInView(rootRef);
  useZoeCore(canvasRef, playing ? "play" : "rest", !reduced && inView && playing);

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
    onHit?.(card.item);
  }, [lanes.length, later,onHit]);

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
      if (element.dataset.read !== String(read)) {
        if (read && element.dataset.read === "false" && announce) hitCard(card, element);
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
    const total = Math.max(0, ...travel);
    const m = motion.current;
    m.geometry = {scanX, cardWidth, pitch, travel, total};
    if (m.playing) m.s = total * Math.min(1,m.elapsed / duration);
  }, [lanes,duration]);

  const begin = useCallback(() => {
    Object.assign(motion.current, {s:0, elapsed:0, seen:0, playing:true, played:playKey});
    setOffset(0);
    place(false);
    setHit({seen:0, name:null});
    setPlaying(true);
  }, [place, playKey]);

  const finish = useCallback(() => {
    Object.assign(motion.current, {playing:false, s:Infinity});
    setOffset(Infinity);
    place(false);
    setPlaying(false);
  }, [place]);

  useLayoutEffect(() => {
    cardEls.current.length = cards.length;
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
    if (reduced || !items.length || m.played === playKey) { m.s = Infinity; setOffset(Infinity); place(false); return; }
    Object.assign(m, {s:0, elapsed:0});
    setOffset(0);
    place(false);
    if (!inView) return;
    const frame = window.requestAnimationFrame(begin);
    return () => window.cancelAnimationFrame(frame);
  }, [playKey, items.length, reduced, inView, place, begin]);

  // Um relógio só enquanto a passagem está à vista; uma aba escondida segura.
  useEffect(() => {
    if (!playing || !inView || reduced) return;
    let frame = 0, last = 0;
    const tick = now => {
      const m = motion.current, step = last ? Math.min(now - last, 200) : 16;
      last = now;
      if (!document.hidden) {
        m.elapsed += step;
        m.s = (m.geometry?.total ?? 0) * Math.min(1, m.elapsed / duration);
        const next = Math.floor(m.s / m.geometry.pitch / WINDOW_STEP) * WINDOW_STEP;
        if (next !== offset) setOffset(next);
        place(true);
        if (m.elapsed >= duration) { finish(); return; }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, inView, reduced, place, finish,offset,duration]);

  // Saiu da vista no meio da passagem: termina lida.
  useEffect(() => {
    if (!playing || (inView && !reduced)) return;
    const frame = window.requestAnimationFrame(finish);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, inView, reduced, finish]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) window.clearTimeout(timer);
      pending.clear();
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

  const total = items.length, word = total === 1 ? "conversa" : "conversas";
  const lineNames = lanes.map(row => row.name).filter(Boolean).join(" e ");
  const status = refreshing ? "carregando conversas…" : failed ? "não foi possível carregar as conversas" :
    total ? `leu ${total} ${word}` : "nenhuma conversa lida ainda";
  const readout = playing ? {counter:`lendo ${hit.seen} de ${total}`, name:hit.name ?? (lineNames || "as conversas")}
    : {counter:refreshing || failed ? "" : String(total), name:refreshing || failed ? "" : total === 1 ? "conversa lida" : "conversas lidas"};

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
      <div ref={beltRef} className={st.belt} role="group" aria-label={`A Zoe ${playing ? "está lendo " + total + " " + word : status}`}>
        {cards.map((card, index) => {
          const result = stageResult(card.item), name = card.item.title || "Contato sem nome";
          return <div key={card.item.id} ref={element => { cardEls.current[index] = element; }} className={st.card}
            data-lane={lanes.length === 2 ? card.lane : "solo"} data-temperature={ringOf(card.item.temperature)} aria-hidden="true">
            <span className={st.avatar}>{initials(name)}</span>
            <span className={st.content}>
              <strong>{name}</strong>
              <span className={st.swap}>
                <span className={st.raw}>{card.item.summary || "Conversa"}</span>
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
