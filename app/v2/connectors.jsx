"use client";
import {useState} from "react";
import {ArrowUpRight, Plug, SearchX, Webhook} from "lucide-react";
import {Badge, Button, ButtonLink, SearchField} from "@content-ventures/design-system/v3";
import {DetailPage} from "../../src/ui/os/detail";
import {EmptyState} from "../../src/ui/os/empty-state";
import {Pills} from "../../src/ui/os/pills";
import {isWhatsAppLine} from "../../lib/v2-capabilities";
import {filterPluginCatalog, pluginCatalog, pluginCategoryLabels} from "../../lib/official/plugin-catalog";
import {ReadState} from "./read-state";
import s from "./settings.module.css";
import {SourceCatalog} from "./source-catalog";

const logos = {"whatsapp-qr":"whatsapp.svg", "helena-nowz":"nowz.png", datacrazy:"datacrazy.png",
  hubspot:"hubspot.svg", pipedrive:"pipedrive.svg", "meta-ads":"meta.svg"};
const sources = {"helena-nowz":"nowz", datacrazy:"datacrazy"};
// A source leaves "Em breve" when the company already uses it. Offering to connect waits for its own screen.
const sourceStates = {connected:["green","Conectado"], attention:["amber","Requer atenção"]};
const categories = [{value:"all",label:"Todos"},
  ...Object.entries(pluginCategoryLabels).map(([value,label]) => ({value,label}))];

function whatsappState({items,nextCursor}, manager) {
  const lines = items.filter(isWhatsAppLine);
  const online = lines.filter(line => line.status === "connected").length;
  if (online) return ["green",nextCursor ? "Há linhas conectadas" : online === 1 ? "1 linha conectada" : online + " linhas conectadas"];
  if (nextCursor) return ["gray","Consultar linhas disponíveis"];
  if (lines.some(line => ["connecting","provisioning"].includes(line.status))) return ["amber","Conexão em andamento"];
  if (lines.length) return ["amber",lines.every(line => line.status === "disconnected") ? "Desconectado" : "Verificar conexão"];
  return ["gray",manager ? "Nenhuma linha cadastrada" : "Nenhuma linha atribuída"];
}

function Logo({id}) {
  return <span className={s.logo} aria-hidden="true">
    {logos[id] ? <img src={"/assets/" + logos[id]} alt="" width="28" height="28" /> : <Webhook size={22} />}</span>;
}

function Market({data, manager}) {
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("all");
  const entries = filterPluginCatalog(pluginCatalog,query,category).map(plugin => ({...plugin,
    name:plugin.id === "whatsapp-qr" ? "WhatsApp" : plugin.name,
    status:plugin.id === "whatsapp-qr" ? whatsappState(data,manager) :
      sourceStates[data.capabilities?.sources?.[sources[plugin.id]]?.state]}));
  const working = entries.filter(plugin => plugin.status);
  const planned = entries.filter(plugin => !plugin.status);
  return <section className={s.directory} aria-label="Diretório de conectores">
    <div className={s.marketTools}>
      <SearchField label="Buscar conectores" placeholder="Buscar por nome ou função…" enterKeyHint="search"
        value={query} onValueChange={setQuery} />
      <div className={s.categories}><Pills label="Categoria" items={categories} value={category} onChange={setCategory} /></div>
    </div>
    {working.length > 0 && <div className={s.sources}>{working.map(plugin => <article key={plugin.id} className={s.integration}>
      <Logo id={plugin.id} />
      <div className={s.integrationBody}>
        <h2><span>{plugin.name}</span><Badge tone={plugin.status[0]} dot>{plugin.status[1]}</Badge></h2>
        <p>{plugin.description}</p>
      </div>
      {plugin.id === "whatsapp-qr" && <ButtonLink variant="secondary" href="#whatsapps" trailingIcon={ArrowUpRight}>
        {manager ? "Gerenciar WhatsApps" : "Ver meus WhatsApps"}</ButtonLink>}
    </article>)}</div>}
    {planned.length > 0 && <section className={s.planned} aria-labelledby="planned-connectors">
      <h2 id="planned-connectors" className={s.groupTitle}>Em breve</h2>
      <div className={s.pluginGrid}>{planned.map(plugin => <article key={plugin.id} className={s.plugin}>
        <div className={s.pluginTop}><Logo id={plugin.id} /><small>{pluginCategoryLabels[plugin.category]}</small></div>
        <h3>{plugin.name}</h3>
        <p>{plugin.description}</p>
      </article>)}</div>
    </section>}
    {!entries.length && <EmptyState icon={SearchX} title="Nenhum conector encontrado"
      description="Tente outro nome ou categoria."
      action={<Button size="sm" variant="secondary" onClick={() => {setQuery("");setCategory("all");}}>Limpar busca</Button>} />}
  </section>;
}

export function ConnectedConnectors({connections, manager, session, context}) {
  return <DetailPage icon={Plug} title="Conectores">
    <ReadState read={connections}>{data => <Market data={data} manager={manager} />}</ReadState>
    {session?.capabilities?.memory === true && (!session.support || session.support.manage === true) && <SourceCatalog context={context} session={session} />}
  </DetailPage>;
}
