"use client";
import {useEffect} from "react";

/**
 * Marks the page as animated and shows each [data-reveal] block as it comes into view.
 * Without JavaScript, or with less motion asked for, nothing is hidden: the attribute on <html> is what hides them.
 */
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    root.dataset.motion = "1";
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.dataset.in = "1";
      observer.unobserve(entry.target);
    }),{rootMargin:"0px 0px -12% 0px", threshold:.08});
    document.querySelectorAll("[data-reveal]").forEach(node => observer.observe(node));
    return () => {observer.disconnect();delete root.dataset.motion;};
  },[]);
  return null;
}
