"use client";
// A faixa de números da Visão geral, igual à da V1 (components/radar/zoe-meters.tsx): valor em risco grande à esquerda, a 1ª
// resposta, quem espera, os quentes esperando e os favoritos, com a fita de temperaturas embaixo. "Esperando resposta" pulsa
// em âmbar enquanto alguém espera e "Quentes esperando" em vermelho-alaranjado enquanto um quente espera. Cada número leva
// ao filtro certo em Conversas (na V1 abria uma lista dentro da tela da Zoe).
import {Fragment} from "react";
import {Flame, Hourglass, ShieldAlert, Star, Timer} from "lucide-react";
import a from "./zoe-visao-alert.module.css";
import b from "./zoe-visao-band.module.css";
import z from "./zoe-visao.module.css";

const conversas = filter => "#entrada?filtro=" + filter;

function Tile({icon: Icon, tone}) {
  return <span className={b.tile} aria-hidden="true"><span className={z.tile} data-tone={tone}><Icon size={15} /></span></span>;
}

/** Uma linha em partes ("6 respostas medidas · hoje 3 min"): uma célula estreita quebra entre elas, nunca dentro. */
function Parts({text}) {
  const parts = text.split(" · ");
  return <>{parts.map((part, index) => <Fragment key={index}>{index > 0 && " "}<span>{part}{index < parts.length - 1 && " ·"}</span></Fragment>)}</>;
}

/** Uma célula: um cartão inteiro que leva a Conversas, ou só o cartão quando não há para onde ir. */
function Cell({meter, name, href, className = "", alert, children}) {
  const props = {className:`${b.cell} ${className}`, "data-density":"compact", "data-meter":meter, "data-alert":alert, "aria-label":name};
  return href ? <a href={href} {...props}>{children}</a> : <div {...props}>{children}</div>;
}

export function ZoeBand({copy, metersRef}) {
  const pulses = copy.alert;
  const pulse = pulses.wait === "nenhum" ? undefined : pulses.wait;
  const hotPulse = pulses.hot === "nenhum" ? undefined : pulses.hot;
  const tempo = pulses.tempo ?? undefined;
  const {risk, response, waiting, hot, favorites, temperature} = copy;
  return <div ref={metersRef} className={b.band} role="group" aria-label="Números da leitura">
    <Cell meter="risco" name={risk.name} href={conversas("em_risco")} className={b.hero}>
      <Tile icon={ShieldAlert} tone="red" />
      <span className={b.label}>{risk.label}</span>
      <span className={b.heroFigure} data-tone={risk.tone}>{risk.figure}</span>
      <span className={b.heroSide}><span className={b.count}>{risk.count}</span></span>
    </Cell>

    <Cell meter="resposta" name={`Tempo da 1ª resposta: ${response.figure}, ${response.line}`}>
      <Tile icon={Timer} />
      <span className={b.label}><span className={b.long}>Tempo da 1ª resposta</span><span className={b.short}>1ª resposta</span><span className={b.tiny}>1ª resposta</span></span>
      <span className={b.figure} data-late={response.late}>{response.figure}</span>
      <span className={b.line}><Parts text={response.line} /></span>
      {response.fraction !== null && <span className={b.track} aria-hidden="true">
        <i className={b.tick} />
        <i className={b.mean} data-late={response.late} style={{left:`${(response.fraction * 100).toFixed(1)}%`}} />
      </span>}
    </Cell>

    <Cell meter="esperando" name={`Esperando resposta: ${waiting.figure}${waiting.late ? `, ${waiting.late} há mais de 30 min` : ""}`}
      href={conversas("esperando")} className={a.waiting} alert={pulses.wait}>
      {pulse && <i className={a.halo} data-pulse={pulse} data-tempo={tempo} aria-hidden="true" />}
      <Tile icon={Hourglass} tone="amber" />
      <span className={b.label}>{pulse && <i className={a.beacon} data-pulse={pulse} data-tempo={tempo} aria-hidden="true" />}<span className={b.full}>Esperando resposta</span><span className={b.tiny}>Esperando</span></span>
      <span className={`${b.figure} ${a.count}`}>{waiting.figure}</span>
      <span className={b.line}>{waiting.late > 0 && <><span className={b.late}>{waiting.late}</span>{" "}</>}{waiting.line}</span>
      {waiting.dots.shown > 0 && <span className={b.dots} aria-hidden="true">
        {Array.from({length:waiting.dots.shown}, (_, index) => <i key={index} data-late={index < waiting.dots.amber} />)}
        {waiting.dots.more > 0 && <em>+{waiting.dots.more}</em>}
      </span>}
    </Cell>

    <Cell meter="quentes" name={`Quentes esperando: ${hot.figure}${hot.wait ? `, maior espera ${hot.wait}` : ""}`}
      href={conversas("quentes_esperando")} className={a.hot} alert={pulses.hot}>
      {hotPulse && <i className={a.halo} data-pulse={hotPulse} data-tempo={tempo} aria-hidden="true" />}
      <Tile icon={Flame} />
      <span className={b.label}>{hotPulse && <i className={a.beacon} data-pulse={hotPulse} data-tempo={tempo} aria-hidden="true" />}<span className={b.full}>Quentes esperando</span><span className={b.tiny}>Quentes</span></span>
      <span className={`${b.figure} ${a.count}`} data-tone={pulses.hot === "quente" ? "hot" : undefined}>{hot.figure}</span>
      <span className={b.line}>{hot.line}{hot.wait && <> <span className={b.wait} data-late={hot.late}>{hot.wait}</span></>}</span>
      {hot.dots.shown > 0 && <span className={b.dots} aria-hidden="true">
        {Array.from({length:hot.dots.shown}, (_, index) => <i key={index} data-hot="true" />)}
        {hot.dots.more > 0 && <em>+{hot.dots.more}</em>}
      </span>}
    </Cell>

    <Cell meter="favoritos" name={`Favoritos: ${favorites.figure} conversas`}>
      <Tile icon={Star} />
      <span className={b.label}>Favoritos</span>
      <span className={b.figure}>{favorites.figure}<small> conversas</small></span>
      <span className={b.line}>{favorites.line}</span>
    </Cell>

    <Cell meter="temperatura" name={`Temperaturas: ${temperature.parts.map(part => part.text).join(", ")}`} className={b.strip}>
      <span className={b.stripLine}>{temperature.line}</span>
      {temperature.total > 0 && <span className={b.temperatureBar} aria-hidden="true">
        {temperature.parts.map(part => part.total > 0 && <i key={part.key} data-temperature={part.key} style={{flex:part.total}} />)}
      </span>}
      <span className={b.legend} aria-hidden="true">
        {temperature.parts.map(part => <span key={part.key} data-temperature={part.key}>{part.text}</span>)}
      </span>
    </Cell>
  </div>;
}
