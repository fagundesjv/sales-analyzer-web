"use client";
// A Visão geral da Zoe, com o visual da V1 (components/radar/zoe-screen.tsx, aba "Visão geral"): o palco com a linha da Zoe,
// a faixa de números e a fila de quem espera resposta com o painel do escolhido. Item próprio no menu (o dono, 21/12).
// Os números vêm de /v1/overview (zoe.* e a 1ª resposta dos últimos 7 dias); a conversa escolhida, de /v1/conversations/{id}.
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {bandCopy, laneOrder, overviewCards} from "../../lib/zoe-overview.mjs";
import {useV2Read, v2Request} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {useFill} from "./use-fill";
import {ZoeBand} from "./zoe-visao-band";
import {useNarrow, ZoeLane} from "./zoe-visao-lane";
import {replayClass, ZoeStage} from "./zoe-visao-stage";
import z from "./zoe-visao.module.css";
import tokens from "./zoe-tokens.module.css";

export function ZoeVisao({context}) {
  const [revision, setRevision] = useState(0);
  const [feed,setFeed] = useState(null);
  useEffect(() => {
    const controller = new AbortController(), {signal} = controller;
    const save = cards => { if (!signal.aborted) setFeed({context,revision,cards}); };
    overviewCards(path => v2Request(path,{context,signal}),signal).then(save,() => save(null));
    return () => controller.abort();
  }, [context,revision]);
  const read = useV2Read("overview?days=7", context, revision), connections = useV2Read("connections?limit=100", context);
  const data = read.data ?? read.previousData;
  if (!data) return <ReadState read={read} />;
  const cards = feed?.context === context && feed.revision === revision ? feed.cards : undefined;
  return <Screen data={data} connections={connections.data?.items ?? []} context={context}
    cards={cards} refreshing={read.loading || cards === undefined} onRefresh={() => setRevision(x => x + 1)} />;
}

function Screen({data, connections, context, cards, refreshing, onRefresh}) {
  const {zoe} = data;
  const narrow = useNarrow();
  const meters = useRef(null), root = useRef(null);
  useFill(root);
  const lines = useMemo(() => {
    const owners = new Map((data.perLine ?? []).map(x => [x.id, x.owner]));
    const map = new Map(connections.map(x => [x.id, {name:x.name || "WhatsApp", owner:owners.get(x.id) ?? null}]));
    for (const x of data.perLine ?? []) if (!map.has(x.id)) map.set(x.id, {name:x.name, owner:x.owner});
    return map;
  }, [connections, data.perLine]);
  const names = useMemo(() => new Map([...lines].map(([id, x]) => [id, x.name])), [lines]);
  const lane = useMemo(() => {
    const waiting = cards?.filter(item => item.waitMinutes != null);
    return laneOrder(waiting?.length === zoe.waiting ? waiting : zoe.queue);
  }, [cards,zoe]);
  const stage = useMemo(() => {
    if (!cards) return [];
    // Leave the most urgent waiting contact beside Zoe at rest.
    const waiting = new Map(lane.map(item => [item.id,item]));
    return [...cards.filter(item => !waiting.has(item.id)), ...[...lane].reverse()];
  }, [cards,lane]);
  const copy = useMemo(() => bandCopy({...data,zoe:{...zoe,queue:lane}}), [data,zoe,lane]);
  const flash = useCallback(item => {
    if (item.waitMinutes != null) replayClass(meters.current?.querySelector(`[data-meter="${item.temperature === "quente" ? "quentes" : "esperando"}"]`), z.flash);
  }, []);
  return <div ref={root} className={`${tokens.zoe} ${z.screen}`}>
    <h1 className={z.sr}>Visão geral</h1>
    <ZoeStage items={stage} names={names} playKey={stage.map(x => x.id).join("|")} narrow={narrow} refreshing={refreshing}
      failed={cards === null} onRefresh={onRefresh} onHit={flash} />
    <ZoeBand copy={copy} metersRef={meters} />
    <ZoeLane items={lane} total={zoe.waiting} lines={lines} alert={copy.alert} context={context}
      restartKey={lane.map(x => x.id).join("|")} sweep />
  </div>;
}
