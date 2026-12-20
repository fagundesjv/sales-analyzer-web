"use client";
import css from "./central-page.module.css";

/**
 * The frame of every page of the Central, in one line: its name, its parts and what one does in it. The page starts right under it.
 * With a `leading` (the face of a person) or a `description`, the name takes its own line and the parts go under it.
 * `filters`: what is in `actions` cuts the page, so on the phone it goes under the parts and only the content moves when it grows.
 */
export function CentralPage({leading, title, status, description, actions, filters, tabs, children}) {
  const tall = Boolean(leading || description);
  return <div className={css.page} data-fill="">
    <header className={css.head} data-tall={tall ? "" : undefined} data-tabs={tabs ? "" : undefined} data-filters={filters ? "" : undefined}>
      <div className={css.name}>{leading}<div><h1>{title}</h1>{description && <p>{description}</p>}</div>{status}</div>
      {tabs && <div className={css.parts}>{tabs}</div>}
      {actions && <div className={css.actions}>{actions}</div>}
    </header>
    {children}
  </div>;
}
