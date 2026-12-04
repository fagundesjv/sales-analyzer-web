"use client";
// Pausar a Zoe (the V1's radar settings): the readings of the company stop until a manager resumes them. Conversations and
// results stay; nothing new is read meanwhile.
import {useState} from "react";
import {Alert, Button, Section} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../src/ui/os/responsive-dialog";
import {useV2Action, useV2Read} from "../../lib/v2-client";

export function ZoePause({context, manager}) {
  const [revision, setRevision] = useState(0), [asking, setAsking] = useState(false);
  const read = useV2Read("zoe/operation", context, revision), action = useV2Action(context);
  if (!read.data) return null;
  const paused = read.data.paused;
  const change = value => action.run("zoe/operation", "PUT", {paused:value}, () => {setAsking(false);setRevision(n => n + 1);});
  return <Section variant="panel" title={paused ? "A Zoe está pausada" : "Pausar a Zoe"}
    description={paused ? "Nenhuma conversa nova é lida até você retomar. O que já foi lido continua em Conversas e Resultados." :
      "Use quando quiser parar as leituras por um tempo, por exemplo em férias coletivas. Você retoma quando quiser."}>
    {paused && <Alert tone="warning" role="status" compact>Leituras pausadas{read.data.changedAt ? " desde " + new Date(read.data.changedAt).toLocaleDateString("pt-BR") : ""}.</Alert>}
    {manager ? (paused ? <Button variant="primary" loading={action.pending} onClick={() => change(false)}>Retomar a Zoe</Button> :
      <Button variant="secondary" onClick={() => setAsking(true)}>Pausar a Zoe</Button>) : <p>Quem pausa ou retoma é o gestor.</p>}
    {action.error && <Alert tone="danger" role="alert" compact>{action.error}</Alert>}
    {asking && <ResponsiveDialog open size="sm" title="Pausar a Zoe?" onClose={() => setAsking(false)}
      footer={<><Button variant="ghost" onClick={() => setAsking(false)}>Cancelar</Button><Button variant="danger" loading={action.pending} onClick={() => change(true)}>Pausar a Zoe</Button></>}>
      <p>A Zoe para de ler as conversas novas de todos os WhatsApps da empresa até alguém retomar. Sugestões e alertas novos também param.</p>
    </ResponsiveDialog>}
  </Section>;
}
