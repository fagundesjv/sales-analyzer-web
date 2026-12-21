"use client";
import {deskInitials} from "../../../lib/desk-rules.mjs";
import css from "./face.module.css";

const hues = ["blue", "violet", "teal", "green", "pink", "orange"];
/** The same company always wears the same colour. */
export const faceHue = name => hues[[...String(name ?? "")].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % hues.length];
/** A company, told apart at a glance: a square with its initials in its own colour. People keep the design system's round Avatar. */
export function CompanyFace({name, size = "sm"}) {
  return <span className={css.face} data-hue={faceHue(name)} data-size={size} aria-hidden="true">{deskInitials(name)}</span>;
}
