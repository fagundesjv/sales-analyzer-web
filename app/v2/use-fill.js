"use client";
// Shared by Zoe's Visão geral and Resultados › Resumo (the owner: nothing shrunk, the page reaches the foot of the window).
import {useLayoutEffect} from "react";

/** A altura que sobra da janela abaixo do topo da tela, até o pé da área rolável: a fila desce até ali. */
export function useFill(ref) {
  useLayoutEffect(() => {
    const screen = ref.current;
    if (!screen) return;
    let scroller = screen.parentElement;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const measure = () => {
      const box = scroller?.getBoundingClientRect() ?? {top:0, bottom:window.innerHeight};
      const top = screen.getBoundingClientRect().top - box.top + (scroller?.scrollTop ?? window.scrollY);
      const pad = parseFloat(getComputedStyle(screen.parentElement?.closest("main") ?? screen).paddingBottom) || 0;
      screen.style.setProperty("--fill", `${Math.max(0, Math.floor(box.bottom - box.top - top - pad))}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref]);
}
