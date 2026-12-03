"use client";

import { type LucideIcon, ChevronRight, X } from "@content-ventures/design-system/v3/icons";
import { useEffect, useRef } from "react";
import styles from "./phone-more.module.css";

export type PhoneMoreItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  onSelect?: () => void;
  /** A word at the end of the row: the state of the thing ("Escuro"). */
  detail?: string;
  danger?: boolean;
};
export type PhoneMoreGroup = { id: string; label?: string; items: PhoneMoreItem[] };
export type PhoneMore = {
  /** The tab's word in the bar at the bottom. */
  label: string;
  icon: LucideIcon;
  /** Who is signed in and where: the head of the sheet. */
  title: string;
  subtitle?: string;
  groups: PhoneMoreGroup[];
  /** Areas reached from here: while one is open, the tab is the current one. */
  owns?: string[];
};

/** The "Mais" of a phone app: a sheet that rises from the bottom with what the tab bar does not hold. */
export function PhoneMoreSheet({ more, open, onClose }: { more: PhoneMore; open: boolean; onClose: () => void }) {
  const sheet = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <div className={styles.layer} data-open={open || undefined} inert={!open || undefined}>
      <button type="button" className={styles.veil} aria-label="Fechar" tabIndex={-1} onClick={onClose} />
      <div ref={sheet} className={styles.sheet} role="dialog" aria-modal="true" aria-label={more.label}>
        <span className={styles.grip} aria-hidden="true" />
        <header className={styles.head}>
          <span className={styles.avatar} aria-hidden="true">{more.title.trim().charAt(0).toUpperCase()}</span>
          <span className={styles.who}>
            <strong>{more.title}</strong>
            {more.subtitle ? <small>{more.subtitle}</small> : null}
          </span>
          <button type="button" className={styles.close} aria-label="Fechar" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.body}>
          {more.groups.map((group) => (
            <section key={group.id} className={styles.group} aria-label={group.label}>
              {group.label ? <h3>{group.label}</h3> : null}
              <ul>
                {group.items.map(({ id, label, icon: Icon, href, onSelect, detail, danger }) => {
                  const inner = (
                    <>
                      <span className={styles.icon}><Icon size={17} aria-hidden="true" /></span>
                      <span className={styles.label}>{label}</span>
                      {detail ? <span className={styles.detail}>{detail}</span> : null}
                      {href ? <ChevronRight className={styles.chevron} size={16} aria-hidden="true" /> : null}
                    </>
                  );
                  return (
                    <li key={id}>
                      {href ? (
                        <a href={href} className={styles.row} data-danger={danger || undefined} onClick={onClose}>{inner}</a>
                      ) : (
                        <button type="button" className={styles.row} data-danger={danger || undefined} onClick={() => { onSelect?.(); if (danger) onClose(); }}>{inner}</button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
