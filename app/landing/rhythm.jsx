"use client";
import {useState} from "react";
import {ToggleGroup} from "@content-ventures/design-system/v3";
import s from "./landing.module.css";

// The choices the product offers when the reading is set up (lib/reading-settings.mjs), a few of them.
const every = [{value:"15", label:"15 min"},{value:"60", label:"1 hora"},{value:"360", label:"6 horas"},{value:"1440", label:"1x ao dia"}];
const days = [7,15,30,60,90].map(n => ({value:String(n), label:String(n)}));

export function Rhythm() {
  const [cadence,setCadence] = useState("60"), [range,setRange] = useState("30");
  return <div className={s.rhythm}>
    <div><span id="ritmo-leitura">Lê a cada</span><ToggleGroup type="single" required size="sm" labelledBy="ritmo-leitura" label="Lê a cada" items={every} value={cadence} onChange={value => value && setCadence(value)} /></div>
    <div><span id="ritmo-historico">Histórico, em dias</span><ToggleGroup type="single" required size="sm" labelledBy="ritmo-historico" label="Histórico, em dias" items={days} value={range} onChange={value => value && setRange(value)} /></div>
  </div>;
}
