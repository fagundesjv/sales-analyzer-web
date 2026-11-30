"use client";
// Produtos › what the customers asked for in the last 90 days (the V1's product demand), from Zoe's reading. With an empty
// catalog it is the subject of the page; with a catalog it is one panel beside it. Bars only when the numbers differ.
import {Badge, Button} from "@content-ventures/design-system/v3";
import {Plus} from "lucide-react";
import {useV2Read} from "../../lib/v2-client";
import css from "./product-demand.module.css";

const fold = text => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function useProductDemand(context) {
  const overview = useV2Read("overview?days=90", context);
  const catalog = useV2Read("catalog/items?limit=100", context);
  const known = (catalog.data?.items ?? []).map(item => fold(item.name)).filter(Boolean);
  const listed = label => known.some(name => fold(label).includes(name) || name.includes(fold(label)));
  return {loading: !overview.data, products: (overview.data?.products ?? []).slice(0, 15).map(p => ({...p, listed:listed(p.label)}))};
}

export function ProductDemandList({products, onAdd}) {
  const counts = products.map(p => p.conversations), varied = Math.max(...counts) > Math.min(...counts), max = Math.max(1, ...counts);
  return <ul className={css.list} data-bars={varied || undefined}>{products.map(p => <li key={p.label} className={css.row}>
    <div className={css.name}><strong>{p.label}</strong>{!p.listed && <Badge tone="gray">Não cadastrado</Badge>}</div>
    <span className={css.numbers}>{p.conversations} {p.conversations === 1 ? "conversa" : "conversas"} · <b>{p.sales} {p.sales === 1 ? "venda" : "vendas"}</b></span>
    {varied && <span className={css.bar} aria-hidden="true"><span style={{width:(p.conversations / max) * 100 + "%"}} /></span>}
    {!p.listed && onAdd ? <Button size="sm" variant="secondary" icon={Plus} onClick={() => onAdd(p.label)}>Cadastrar</Button> : <span className={css.spacer} />}
  </li>)}</ul>;
}

/** With a catalog: the demand as one panel under it. */
export function ProductDemand({context, onAdd}) {
  const demand = useProductDemand(context);
  if (!demand.products.length) return null;
  return <section className={css.panel} aria-label="Procura nas conversas"><header><h2>Procura nas conversas</h2><span>últimos 90 dias</span></header>
    <ProductDemandList products={demand.products} onAdd={onAdd} /></section>;
}
