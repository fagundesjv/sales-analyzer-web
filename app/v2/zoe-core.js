"use client";
// O núcleo da Zoe (zoe-core.ts da V1): os filamentos dentro do nó, desenhados num canvas. Gira só enquanto ela trabalha
// (o palco passa) e guarda um quadro parado no descanso; com menos movimento nunca gira. As cores vêm do CSS do canvas.
import {useEffect, useRef} from "react";

const TAU = Math.PI * 2, STRANDS = 22, POINTS = 48, BUCKETS = 6;
const RATES = {rest:0.22, play:1.4};

function paint(context, width, t, green, light) {
  context.clearRect(0, 0, width, width);
  const rx = 0.42 + Math.sin(t * 0.13) * 0.16, ry = 0.55 + t * 0.2, rz = -0.4 + Math.sin(t * 0.09) * 0.25;
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  const paths = Array.from({length:BUCKETS * 2}, () => []);
  for (let strand = 0; strand < STRANDS; strand += 1) {
    const v = (strand / STRANDS) * TAU, accent = strand % 7 === 0;
    let px = 0, py = 0;
    for (let point = 0; point <= POINTS; point += 1) {
      const u = (point / POINTS) * TAU;
      const ring = 0.55 + 0.07 * Math.sin(3 * u + t * 0.38) + 0.025 * Math.sin(5 * u - t * 0.21);
      const tube = 0.195 * (1 + 0.19 * Math.cos(2 * u + t * 0.4));
      const twist = v + 0.32 * Math.sin(2 * u - t * 0.24);
      const x = (ring + tube * Math.cos(twist)) * Math.cos(u), y = (ring + tube * Math.cos(twist)) * Math.sin(u);
      const z = tube * Math.sin(twist) + 0.1 * Math.sin(2 * u + t * 0.3);
      const y1 = y * cx - z * sx, z1 = y * sx + z * cx, x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
      const x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz, perspective = 2.9 / (2.9 - z2);
      const qx = width / 2 + x3 * width * 0.42 * perspective, qy = width / 2 + y3 * width * 0.42 * perspective;
      if (point) {
        const depth = Math.max(0, Math.min(0.999, (z2 + 0.8) / 1.6));
        paths[(accent ? BUCKETS : 0) + Math.floor(depth * BUCKETS)].push(px, py, qx, qy);
      }
      px = qx; py = qy;
    }
  }
  context.lineWidth = Math.max(0.55, width / 150);
  for (let bucket = 0; bucket < paths.length; bucket += 1) {
    const segments = paths[bucket];
    if (!segments.length) continue;
    const accent = bucket >= BUCKETS, depth = ((bucket % BUCKETS) + 0.5) / BUCKETS;
    context.globalAlpha = (accent ? 0.12 : 0.1) + depth * (accent ? 0.5 : 0.58);
    context.strokeStyle = accent ? light : green;
    context.beginPath();
    for (let i = 0; i < segments.length; i += 4) { context.moveTo(segments[i], segments[i + 1]); context.lineTo(segments[i + 2], segments[i + 3]); }
    context.stroke();
  }
  context.globalAlpha = 1;
}

/** Desenha o núcleo em `ref`: gira na velocidade de `rate` enquanto `run`, um quadro parado no resto. */
export function useZoeCore(ref, rate, run) {
  const clock = useRef(1.2);
  useEffect(() => {
    const canvas = ref.current, context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let width = 0, green = "", light = "";
    const size = () => {
      const box = canvas.getBoundingClientRect(), density = Math.min(2, window.devicePixelRatio || 1);
      width = Math.round(box.width);
      const style = getComputedStyle(canvas);
      green = style.color; light = style.getPropertyValue("--zoe-core-light").trim() || green;
      if (!width) return;
      canvas.width = width * density; canvas.height = width * density;
      context.setTransform(density, 0, 0, density, 0, 0);
    };
    const draw = () => { if (!width) size(); if (width) paint(context, width, clock.current, green, light); };
    size(); draw();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { size(); draw(); });
    observer?.observe(canvas);
    if (!run) return () => observer?.disconnect();
    let frame = 0, last = 0, drawn = 0;
    const tick = now => {
      const step = last ? Math.min(now - last, 200) : 16;
      last = now;
      if (!document.hidden) {
        clock.current += (step / 1000) * RATES[rate];
        if (now - drawn > 32) { draw(); drawn = now; }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => { window.cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [ref, rate, run]);
}
