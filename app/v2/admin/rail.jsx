"use client";
import {Fragment, useEffect, useRef} from "react";
import {ArrowLeft} from "lucide-react";
import {badgeOf, summaryOf, tierOrder} from "../../../lib/desk-rules.mjs";
import {tierWords} from "../../../lib/staff-rules.mjs";
import {CompanyFace} from "./face";
import css from "./rail.module.css";

function Line({row, selectedId, onSelect}) {
  const {account} = row, selected = account.id === selectedId, mark = row.online && account.situation !== "suspended" ? badgeOf(row) : null, summary = row.online ? summaryOf(row) : account.name + ", " + (account.whatsapps.length ? "WhatsApp desconectado" : "nunca conectou um WhatsApp");
  return <li><button type="button" className={css.line} data-client={account.id} aria-current={selected ? "page" : undefined} aria-label={summary} title={summary} onClick={() => onSelect(account.id)}>
    <CompanyFace name={account.name} /><span className={css.name}>{account.name}</span>{mark && <span className={css.badge} data-tone={mark.tone}>{mark.text}</span>}</button></li>;
}
/**
 * The accounts beside the file of one, by name, as the list beside a conversation: the most urgent first, with the number of conversations at risk of each, and
 * the suspended and the ones without a WhatsApp at the end. One press goes to the same page of another account. With little room only the faces stay; on a phone they are a strip.
 */
export function Rail({back, rows, offline, selectedId, onSelect}) {
  const box = useRef(null);
  // The open account stays in sight.
  useEffect(() => {
    const node = box.current, line = node?.querySelector('[data-client="' + selectedId + '"]');
    if (!node || !line) return;
    const a = node.getBoundingClientRect(), b = line.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) node.scrollTop += b.top - a.top - 60;
    if (b.left < a.left || b.right > a.right) node.scrollLeft += b.left - a.left - 60;
  }, [selectedId, rows.length]);
  const running = rows.filter(row => row.account.situation !== "suspended"), groups = [...tierOrder.map(tier => [tierWords[tier], running.filter(row => row.tier === tier)]), ["Suspensos", rows.filter(row => row.account.situation === "suspended")]].filter(([, list]) => list.length), line = row => <Line key={row.account.id} row={row} selectedId={selectedId} onSelect={onSelect} />;
  return <nav className={css.rail} aria-label="Trocar de conta">
    <a className={css.back} href={"#" + back}><ArrowLeft size={15} aria-hidden="true" /><span>Clientes</span></a>
    <div ref={box} className={css.box}>
      <ul aria-label="Clientes com WhatsApp">{groups.map(([word, list]) => <Fragment key={word}><li className={css.group} aria-hidden="true"><span>{word}</span></li>{list.map(line)}</Fragment>)}</ul>
      {offline.length > 0 && <ul aria-label="Clientes sem WhatsApp"><li className={css.group} aria-hidden="true"><span>Sem WhatsApp</span></li>{offline.map(line)}</ul>}
    </div>
  </nav>;
}
