"use client";
import {useRef} from "react";
import {useCalm, useCount, useSeen} from "./motion";
import s from "./landing.module.css";

// The owner's numbers (30/11 → 03/12), as he gave them: they must be true on the day the page goes public.
const stats = [
  {value:20, before:"+", after:"", label:"empresas"},
  {value:10, before:"+", after:" milhões", label:"de mensagens analisadas"},
  {value:1, before:"+R$ ", after:" milhão", label:"em vendas recuperadas"},
];

function Stat({stat, seen, calm, delay}) {
  const value = useCount(stat.value,seen,calm,1200 + delay);
  return <div><b>{stat.before}{value}{stat.after}</b><span>{stat.label}</span></div>;
}

export function Stats() {
  const root = useRef(null), calm = useCalm(), seen = useSeen(root,{margin:"0px 0px -10% 0px"});
  return <div className={s.stats} ref={root} aria-label="+20 empresas, +10 milhões de mensagens analisadas, +R$ 1 milhão em vendas recuperadas">
    {stats.map((stat,i) => <Stat key={stat.label} stat={stat} seen={seen} calm={calm} delay={i * 200} />)}
  </div>;
}
