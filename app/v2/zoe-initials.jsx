// The person's initials in a quiet circle, ringed by the conversation's temperature: the face Zoe's Visão geral uses
// (V1 lane), shared by the Resultados tabs that wear its look (zoe-skin).
import {initials, ringOf} from "../../lib/zoe-overview.mjs";
import s from "./zoe-initials.module.css";

export function ZoeInitials({name, temperature}) {
  return <span className={s.face} data-temperature={ringOf(temperature)} aria-hidden="true">{initials(name)}</span>;
}
