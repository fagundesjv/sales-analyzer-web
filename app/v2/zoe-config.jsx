"use client";
import {Alert, Button, ButtonLink, Section} from "@content-ventures/design-system/v3";
import {Sparkles} from "lucide-react";
import {useState} from "react";
import {DetailPage} from "../../src/ui/os/detail";
import {savedHours} from "../../lib/onboarding-hours";
import {useReadingSettings} from "../../lib/reading-settings";
import {v2Request, useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import {useDiagnosticRun} from "./use-diagnostic-run";
import {AnalysisScene, ReadingChoice, ReadingFacts} from "./reading-settings";
import css from "./zoe-config.module.css";

/** Ajustes › Operação › Configuração da Zoe: how much of the history she reads, how often, and how that reading goes. One button saves and starts it. */
export function ZoeConfig({session, context}) {
  const analysis = useReadingSettings(context), manager = session.workspace.role === "manager", {data, draft} = analysis;
  const profile = useV2Read(session.capabilities?.settings?.companyProfileRead === true ? "company/profile" : null, context);
  const [job, setJob] = useState(null), [starting, setStarting] = useState(false), [problem, setProblem] = useState("");
  const run = useDiagnosticRun(job, context), current = run.data ?? job?.job;
  const lines = (data?.lines ?? []).map(line => line.connectionId);
  const working = starting || ["queued", "running"].includes(current?.status);
  async function analyze() {
    setProblem("");
    if (analysis.changed && !(await analysis.save())) return;
    if (!lines.length) return;
    setStarting(true);
    try {
      let first = null;
      for (const connectionId of lines) {
        const started = await v2Request("diagnostics", {method:"POST", context, key:crypto.randomUUID(), body:{connectionId}});
        first ??= started;
      }
      setJob({id:first.id, context, job:first});
    } catch (failed) {
      setProblem(failed.code === "diagnostic_already_active" ? "A Zoe já está lendo as conversas. Os resultados aparecem em Conversas." : failed.message);
    } finally {setStarting(false);}
  }
  return <DetailPage title="Configuração da Zoe" icon={Sparkles}>
    {analysis.error && !data ? <ReadState read={{error:analysis.error, retry:analysis.reload}} /> : !data || !draft ? <p role="status">Carregando…</p> :
      <div className={css.page}>
        <Section variant="panel" title="Como a Zoe analisa" description="Escolha quanto do histórico ela lê e de quanto em quanto tempo volta. Você muda quando quiser.">
          <div className={css.form}>
            <ReadingChoice data={data} draft={draft} setDraft={analysis.setDraft} editable={manager && !working} hint={false} />
            <ReadingFacts data={data} />
            {!manager && <p>Quem muda a análise é o gestor.</p>}
            {analysis.notice && <Alert tone="info" role="status" compact>{analysis.notice}</Alert>}
            {analysis.problem && <Alert tone="danger" role="alert" compact>{analysis.problem}</Alert>}
            {problem && <Alert tone="danger" role="alert" compact>{problem}</Alert>}
            {manager && <div className={css.actions}><Button variant="primary" size="lg" loading={analysis.pending || working} disabled={!analysis.changed && !lines.length} onClick={analyze}>
              {lines.length ? (analysis.changed ? "Salvar e analisar" : "Analisar agora") : "Salvar análise"}</Button></div>}
            {!lines.length && manager && <p>Conecte um WhatsApp para a Zoe começar. <a href="#whatsapps">Conectar WhatsApp</a></p>}
          </div>
          {current && <div className={css.status} role="status">
            {working ? <><strong>A Zoe está lendo suas conversas</strong><progress aria-label="Andamento da leitura" value={current.progress || 0} max={100} /></> :
              current.status === "failed" ? <><strong>A leitura parou</strong><p>Tente de novo em alguns minutos. Se repetir, fale com o suporte.</p></> :
              <><strong>Leitura terminada</strong><p>Se nada apareceu, o período escolhido não tem mensagens. Aumente o período e analise de novo.</p>
                <ButtonLink href="#entrada" variant="secondary" size="sm">Abrir conversas</ButtonLink></>}
          </div>}
        </Section>
        <div className={css.picture}><AnalysisScene data={data} draft={draft} hours={profile.data ? savedHours({profile:profile.data}) : null} /></div>
      </div>}
  </DetailPage>;
}
