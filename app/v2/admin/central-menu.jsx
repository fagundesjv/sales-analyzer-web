"use client";
import {Activity, Banknote, Building2, Cpu, Handshake, Inbox, ReceiptText, ScrollText, Settings2, Sparkles, Target, TrendingUp, Wallet} from "lucide-react";
import {Tabs} from "@content-ventures/design-system/v3";
import {useCloseNavigation} from "../../../src/ui/os/shell/os-shell";
import {areas, areasFor, placeOf} from "../../../lib/central-menu.mjs";
import css from "./central.module.css";

const icons = {hoje:Inbox, clientes:Building2, vendas:Handshake, financeiro:Banknote, zoe:Sparkles, ajustes:Settings2};
const pageIcons = {hoje:Inbox, contas:Building2, resultados:TrendingUp, uso:Activity, crm:Handshake, faturas:ReceiptText, cobrancas:Target, custos:Wallet, motor:Cpu, logs:ScrollText};
/** The colour of each subject, the same the cards and charts use. */
const hues = {clientes:"blue", vendas:"violet", financeiro:"green", zoe:"teal"};
/** The areas as the rail and the phone's bar list them. */
export const railAreas = (role, waiting) => areasFor(role).map(a => ({id:a.id, label:a.label, href:a.href, icon:icons[a.id], waiting:waiting?.[a.id] > 0}));
export const settingsArea = {id:"ajustes", label:"Ajustes", href:"#ajustes", icon:icons.ajustes};

function Item({href, icon: Icon, label, current, waiting, hue, close}) {
  return <li><a className={css.item} href={href} data-hue={hue} aria-current={current ? "page" : undefined} onClick={close}>
    <Icon size={17} strokeWidth={1.75} aria-hidden="true" /><span>{label}</span>{waiting > 0 && <b className={css.waiting} aria-label={waiting + " esperando"}>{waiting}</b>}</a></li>;
}
/** The menu of the Central: every page in sight and one press away, gathered by subject. Nothing opens or folds; a number is what waits for a person. */
export function CentralMenu({role, route, waiting = {}, head}) {
  const place = placeOf(route), close = useCloseNavigation();
  return <div className={css.menu}>
    {head}
    <nav className={css.areas} aria-label="Menu da Central ADM">
      {areas.map(({id}) => areasFor(role).find(a => a.id === id)).filter(Boolean).map(area => <section key={area.id} className={css.group} aria-label={area.label}>
        {area.id !== "hoje" && <h2>{areas.find(a => a.id === area.id).label}</h2>}
        <ul>{area.pages.map((page, at) => <Item key={page.id} href={page.href} icon={pageIcons[page.id]} label={page.label} hue={hues[area.id]} current={place.area === area.id && place.page === page.id} waiting={at === 0 ? waiting[area.id] : 0} close={close} />)}</ul>
      </section>)}
      <section className={css.group + " " + css.lower} aria-label="Ajustes"><ul><Item href="#ajustes" icon={Settings2} label="Ajustes" current={place.area === "ajustes"} close={close} /></ul></section>
    </nav>
  </div>;
}

/** The pages of the open area over the page, drawn as the app's own row of pages, for when the menu is not in sight: on a phone, or with the column put away. */
export function AreaStrip({role, route}) {
  const place = placeOf(route), area = areasFor(role).find(a => a.id === place.area);
  if (!area || area.pages.length < 2) return null;
  return <nav className={"sales-context-nav " + css.strip} aria-label={"Páginas de " + area.label}>{area.pages.map(page =>
    <a key={page.id} href={page.href} aria-current={place.page === page.id ? "page" : undefined}>{page.label}</a>)}</nav>;
}
export const hasStrip = (role, route) => (areas.find(a => a.id === placeOf(route).area) ? areasFor(role).find(a => a.id === placeOf(route).area)?.pages.length ?? 0 : 0) > 1;

const motorParts = [{value:"agora", label:"Agora", href:"zoe/motor"}, {value:"empresas", label:"Clientes", href:"zoe"}, {value:"volume", label:"Volume", href:"zoe/motor/volume"}];
/** The three parts of the engine, over each of them: how it is now, how it goes by company and how much it worked. */
export const MotorTabs = ({current}) => <Tabs label="Partes do motor" size="sm" value={current} items={motorParts.map(({value, label}) => ({value, label}))} onChange={value => {window.location.hash = motorParts.find(x => x.value === value).href;}} />;
