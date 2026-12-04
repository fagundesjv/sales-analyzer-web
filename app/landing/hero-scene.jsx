"use client";
import {useEffect, useRef, useState} from "react";
import {Avatar} from "@content-ventures/design-system/v3";
import {CheckCheck, SendHorizontal} from "lucide-react";
import {reais, useCalm, useCount, useSeen} from "./motion";
import h from "./hero.module.css";

// The lost sale, caught: what the store has on the table and the one conversation to answer first. Fictitious, and marked as such.
const lost = [
  {name:"Marina Costa", why:"Perguntou o parcelamento", value:3890, wait:"3 dias"},
  {name:"Rafael Nunes", why:"Ia medir a sala, ninguém voltou", value:2745, wait:"2 dias"},
  {name:"Bianca Rocha", why:"Ia falar com o marido", value:1890, wait:"1 dia"},
];
const reply = "Oi Marina, consigo em até 10x de R$ 389 sem juros. Quer que eu já separe a areia pra você?";
const Person = ({name}) => <span className={h.person}><Avatar name={name} src="/assets/contato.svg" imageState="loaded" size="md" decorative /></span>;

function useTyped(text, go, calm) {
  const [count,setCount] = useState(calm ? text.length : 0);
  useEffect(() => {
    if (calm) {setCount(text.length);return;}
    if (!go) return;
    let n = 0;
    const id = setInterval(() => {n += 2;setCount(Math.min(text.length,n));if (n >= text.length) clearInterval(id);},26);
    return () => clearInterval(id);
  },[text,go,calm]);
  return text.slice(0,count);
}

export function HeroScene() {
  const root = useRef(null), calm = useCalm(), seen = useSeen(root,{margin:"0px"});
  const [typing,setTyping] = useState(false);
  useEffect(() => {
    if (!seen) return;
    const id = setTimeout(() => setTyping(true),calm ? 0 : 1300);
    return () => clearTimeout(id);
  },[seen,calm]);
  const total = useCount(18420,seen,calm,1300);
  const typed = useTyped(reply,typing,calm), done = typed.length === reply.length;
  return <div className={h.stage} ref={root} data-seen={seen || calm || undefined} role="img"
    aria-label={"Exemplo: R$ 18.420 para recuperar em 12 conversas paradas. Marina perguntou o parcelamento há 3 dias e a Zoe deixou a resposta pronta: " + reply}>
    <img className={h.zoe} src="/assets/idle_thumbnail.png" width="384" height="384" alt="" />
    <span className={h.tag}>Exemplo</span>

    <div className={h.radar} aria-hidden="true">
      <p className={h.over}>Para recuperar agora</p>
      <b className={h.total}>R$ {reais.format(total)}</b>
      <p className={h.under}>em 12 conversas paradas</p>
      <ul>{lost.map((row,i) => <li key={row.name} style={{"--i":i}}><Person name={row.name} /><span><b>{row.name}</b><small>{row.why}</small></span>
        <span className={h.money}><b>R$ {reais.format(row.value)}</b><small>{row.wait}</small></span></li>)}</ul>
    </div>

    <div className={h.chat} aria-hidden="true">
      <div className={h.chatTop}><Person name="Marina Costa" /><span><b>Marina Costa</b><small>esperando resposta há 3 dias</small></span></div>
      <div className={h.chatBody}>
        <p className={h.bubble} data-me>à vista fica 3.890<small>10:33<CheckCheck size={14} /></small></p>
        <p className={h.bubble}><mark>vcs parcelam em quantas vezes?</mark><small>11:05</small></p>
        <i className={h.day}>hoje</i>
        <p className={h.zoeSays}><img src="/assets/idle_thumbnail.png" width="20" height="20" alt="" />A Zoe escreveu a resposta. Você revisa e envia.</p>
      </div>
      <div className={h.composer}><span>{typed}{!done && typing && <i className={h.caret} />}{!typing && <em>Mensagem</em>}</span>
        <b className={h.send} data-ready={done || undefined}><SendHorizontal size={18} /></b></div>
    </div>
  </div>;
}
