"use client";
import {useEffect, useRef, useState} from "react";
import {readingPace} from "../../../../lib/onboarding-reading.mjs";
import {useMedia} from "../../../../lib/onboarding-view";

const interval = readingPace({stage:"reading"});

// One visual clock for the panel and the wheel. Only a new confirmed count advances it.
export function useReadingPercent(progress, done) {
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const target = done ? 100 : progress?.percent ?? null;
  const [shown,setShown] = useState(progress?.percent ?? null);
  const cursor = useRef(shown);
  useEffect(() => {
    // Skip the animation when opening a finished report or receiving it all at once.
    if (done && cursor.current === null) return;
    function show(value) {
      cursor.current = value;
      setShown(value);
    }
    let timer;
    const settle = () => {
      clearTimeout(timer);
      show(done ? null : target);
    };
    const from = cursor.current ?? 0;
    if (target === null || reduced || document.hidden || target < from) return settle();
    const steps = target - from;
    const duration = done ? Math.min(1200,steps * 125) : interval;
    const start = performance.now();
    function advance(step) {
      show(from + step);
      if (step === steps) {
        if (done) timer = setTimeout(settle,350);
        return;
      }
      const next = start + (step + 1) * duration / steps;
      timer = setTimeout(() => advance(step + 1),Math.max(0,next - performance.now()));
    }
    advance(0);
    document.addEventListener("visibilitychange",settle);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",settle);
    };
  },[target,done,reduced]);
  if (reduced || target === null) return progress?.percent ?? null;
  return done ? shown : Math.min(shown ?? 0,target);
}
