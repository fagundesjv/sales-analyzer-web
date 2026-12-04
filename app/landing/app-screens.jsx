"use client";
import {useState} from "react";
import {ToggleGroup} from "@content-ventures/design-system/v3";
import {shot} from "./shots";
import s from "./landing.module.css";

// Real screens of the official interface (claude/adm-motor, 03/12), captured from the local preview with example data.
// The conversation comes first: it is the heart of the product (owner, 30/11). The menu is Conversas, Retornos and Resultados.
const screens = [
  {value:"conversa", label:"Conversas", text:"A conversa do WhatsApp com o que fazer agora, o que a Zoe entendeu e a sugestão de resposta pronta para usar.",
    alt:"Conversa do WhatsApp com O que fazer agora, O que a Zoe entendeu e a Sugestão da Zoe"},
  {value:"resultados", label:"Resultados", text:"Quem está esperando resposta agora, o ponto de corte da loja e o caminho do interesse à venda.",
    alt:"Resultados com o ponto de corte, os clientes esperando resposta e o funil do interesse à venda"},
  {value:"retornos-tela", label:"Retornos", text:"A agenda de quem pediu para falar depois: atrasados, de hoje e concluídos.",
    alt:"Agenda de retornos com datas, clientes e os botões Reagendar e Concluir"},
];
// No rotation: the conversation stays in view until the person picks another screen.
export function AppScreens() {
  const [at,setAt] = useState(0);
  const screen = screens[at];
  return <div className={s.screens}>
    <div className={s.screensBar}>
      <ToggleGroup type="single" required size="md" label="Telas do Sales Analyzer" items={screens.map(({value,label}) => ({value,label}))} value={screen.value}
        onChange={value => value && setAt(screens.findIndex(item => item.value === value))} />
      <p key={screen.value} aria-live="polite">{screen.text}</p>
    </div>
    <div className={s.shot}>
      {screens.map((item,i) => <picture key={item.value} data-on={i === at || undefined}>
        <source media="(max-width: 860px)" srcSet={shot(item.value + "-m")} />
        <img src={shot(item.value)} width="2400" height="1500" alt={item.alt} loading="lazy" decoding="async" />
      </picture>)}
      <span className={s.shotTag}>Dados de exemplo</span>
    </div>
  </div>;
}
