"use client";
import {Mark} from "./shared";
import {Thread} from "./padrao/scene";
import s from "./access.module.css";

/** The door of the product: sign in and sign up share the brand, the column and the conversation beside it. The team's door (`plain`) keeps the column and drops the scene. */
export function AccessPage({children, footer, step = "email", strip, corner, plain}) {
  return <div className={s.access} data-plain={plain ? "" : undefined}>
    <main className={s.column}>
      <header className={s.top}><span className={s.brand}><Mark /><b>Sales Analyzer</b></span>{corner && <span className={s.corner}>{corner}</span>}</header>
      <div className={s.body}>{strip}{children}</div>
      <footer className={s.foot}>{footer}</footer>
    </main>
    {!plain && <aside className={s.scene} aria-hidden="true" inert><Thread step={step} /></aside>}
  </div>;
}
