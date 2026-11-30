"use client";
import {Alert, Button, Section} from "@content-ventures/design-system/v3";
import {useReadingSettings} from "../../lib/reading-settings";
import {ReadState} from "./read-state";
import {ReadingChoice, ReadingFacts} from "./reading-settings";
import css from "./settings-forms.module.css";

/** Ajustes › Análise: the same two choices as the sign-up step, with what was read; only a manager saves, anyone reads. */
export function AnalysisSettings({session, context}) {
  const analysis = useReadingSettings(context), manager = session.workspace.role === "manager", {data, draft} = analysis;
  return <Section variant="panel" title="Análise da Zoe" description="Quanto do histórico a Zoe lê e de quanto em quanto tempo ela volta.">
    {analysis.error && !data ? <ReadState read={{error:analysis.error, retry:analysis.reload}} /> : !data || !draft ? <p role="status">Carregando…</p> : <div className={css.account}>
      <ReadingChoice data={data} draft={draft} setDraft={analysis.setDraft} editable={manager} hint={false} />
      <ReadingFacts data={data} />
      {!manager && <p>Quem muda a análise é o gestor.</p>}
      {analysis.notice && <Alert tone="info" role="status" compact>{analysis.notice}</Alert>}
      {analysis.problem && <Alert tone="danger" role="alert" compact>{analysis.problem}</Alert>}
      {manager && <div><Button variant="primary" size="sm" loading={analysis.pending} disabled={!analysis.changed} onClick={analysis.save}>Salvar análise</Button></div>}
    </div>}
  </Section>;
}
