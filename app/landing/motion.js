"use client";
import {useEffect, useState} from "react";

/** Whether the person asked the system for less motion. Starts as "yes" so the first paint never moves before it knows. */
export function useCalm() {
  const [calm,setCalm] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCalm(query.matches);
    sync();
    query.addEventListener("change",sync);
    return () => query.removeEventListener("change",sync);
  },[]);
  return calm;
}

/** True once the element has come into view (or, with `keep: false`, while it is in view). */
export function useSeen(ref, {keep = true, margin = "0px 0px -18% 0px"} = {}) {
  const [seen,setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {setSeen(true);if (keep) observer.disconnect();}
      else if (!keep) setSeen(false);
    },{rootMargin:margin});
    observer.observe(node);
    return () => observer.disconnect();
  },[ref,keep,margin]);
  return seen;
}

/** A number that climbs to its value once `go` is true. With less motion it is the value at once. */
export function useCount(value, go, calm, duration = 1100) {
  const [shown,setShown] = useState(calm ? value : 0);
  useEffect(() => {
    if (calm) {setShown(value);return;}
    if (!go) return;
    let frame, start;
    const step = now => {
      start ??= now;
      const t = Math.min(1,(now - start) / duration), eased = 1 - Math.pow(1 - t,3);
      setShown(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  },[value,go,calm,duration]);
  return shown;
}

export const reais = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0});
