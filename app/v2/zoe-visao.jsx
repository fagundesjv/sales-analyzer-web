"use client";
// A Visão geral da Zoe, com o visual da V1 (components/radar/zoe-screen.tsx, aba "Visão geral"): o palco com a linha da Zoe,
// a faixa de números e a fila de quem espera resposta com o painel do escolhido. Item próprio no menu (o dono, 21/12).
// Os números vêm de /v1/overview (zoe.* e a 1ª resposta dos últimos 7 dias); a conversa escolhida, de /v1/conversations/{id}.
import {useCallback, useMemo, useRef, useState} from "react";
import {bandCopy, laneOrder} from "../../lib/zoe-overview.mjs";
import {useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {useFill} from "./use-fill";
import {ZoeBand} from "./zoe-visao-band";
import {useNarrow, ZoeLane} from "./zoe-visao-lane";
import {replayClass, ZoeStage} from "./zoe-visao-stage";
import z from "./zoe-visao.module.css";
import tokens from "./zoe-tokens.module.css";

export function ZoeVisao({context}) {
  const [revision, setRevision] = useState(0);
  const read = useV2Read("overview?days=7", context, revision), connections = useV2Read("connections?limit=100", context);
  const data = read.data ?? read.previousData;
  if (!data) return <ReadState read={read} />;
  return <Screen data={data} connections={connections.data?.items ?? []} context={context}
    refreshing={read.loading} onRefresh={() => setRevision(x => x + 1)} />;
}

function Screen({data, connections, context, refreshing, onRefresh}) {
  const {zoe} = data;
  const narrow = useNarrow();
  const meters = useRef(null), root = useRef(null);
  useFill(root);
  const [playing, setPlaying] = useState(false);
  const lines = useMemo(() => {
    const owners = new Map((data.perLine ?? []).map(x => [x.id, x.owner]));
    const map = new Map(connections.map(x => [x.id, {name:x.name || "WhatsApp", owner:owners.get(x.id) ?? null}]));
    for (const x of data.perLine ?? []) if (!map.has(x.id)) map.set(x.id, {name:x.name, owner:x.owner});
    return map;
  }, [connections, data.perLine]);
  const names = useMemo(() => new Map([...lines].map(([id, x]) => [id, x.name])), [lines]);
  const lane = useMemo(() => laneOrder(zoe.queue), [zoe.queue]);
  const stage = useMemo(() => [...lane].reverse(), [lane]), playKey = lane.map(x => x.id).join("|");
  const copy = useMemo(() => bandCopy(data), [data]);
  // O cartão que pousa acende o número a que ele soma.
  const flash = useCallback(item => replayClass(meters.current?.querySelector(`[data-meter="${item.temperature === "quente" ? "quentes" : "esperando"}"]`), z.flash), []);
  const count = stage.length;
  return <div ref={root} className={`${tokens.zoe} ${z.screen}`}>
    <h1 className={z.sr}>Visão geral</h1>
    <ZoeStage items={stage} names={names} playKey={playKey} narrow={narrow} refreshing={refreshing} onRefresh={onRefresh}
      onPlaying={setPlaying} onHit={flash} />
    <ZoeBand copy={copy} metersRef={meters} />
    <ZoeLane items={lane} total={zoe.waiting} lines={lines} alert={copy.alert} context={context} restartKey={playKey} sweep={!playing}
      pending={playing ? `Lendo ${count} ${count === 1 ? "conversa" : "conversas"}…` : null} />
  </div>;
}
