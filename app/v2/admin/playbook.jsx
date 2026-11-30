"use client";
import {useRef, useState} from "react";
import {Button, Field, Input, Select} from "@content-ventures/design-system/v3";
import {BookOpen, Check, Copy} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {Pills} from "../../../src/ui/os/pills";
import {PLAYBOOK_GROUPS, SALES_PLAYBOOK, SPIN_STEPS, personalizePlaybookText} from "../../../lib/playbook.mjs";
import css from "./playbook.module.css";

function CopyableLine({id, label, text, copied, onCopy, prominent = false}) {
  return <div className={css.line} data-prominent={prominent || undefined}>
    <div className={css.lineCopy}><strong>{label}</strong><p>{text}</p></div>
    <Button size="sm" variant={prominent ? "secondary" : "ghost"} onClick={() => onCopy(id, text)} aria-label={"Copiar " + label.toLowerCase()}>
      {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? "Copiado" : "Copiar"}</Button>
  </div>;
}

/** Playbook, o da V1: uma folha de roteiros práticos. Copiar é local; nada é enviado a um lead nem gravado em CRM. */
export function Playbook() {
  const [channel, setChannel] = useState("whatsapp"), [scenarioId, setScenarioId] = useState(SALES_PLAYBOOK[0].id), [contactName, setContactName] = useState(""), [showName, setShowName] = useState(false);
  const [copiedId, setCopiedId] = useState(null), [notice, setNotice] = useState(null), workspace = useRef(null);
  const scenario = SALES_PLAYBOOK.find(item => item.id === scenarioId) ?? SALES_PLAYBOOK[0], script = scenario.scripts[channel], format = value => personalizePlaybookText(value, contactName);
  const copy = async (id, value) => {
    try {await navigator.clipboard.writeText(value);setCopiedId(id);setNotice("Texto copiado.");}
    catch {setNotice("Não foi possível copiar. Selecione o texto e copie manualmente.");}
  };
  const pick = value => {setScenarioId(value);setCopiedId(null);setNotice(null);};
  const nameField = <Field id="pb-contact" label="Nome do contato (opcional)">{() => <Input id="pb-contact" value={contactName} onChange={e => {setContactName(e.target.value);setCopiedId(null);}} placeholder="Personaliza a saudação" autoComplete="off" maxLength={80} />}</Field>;
  return <DetailPage icon={BookOpen} title="Playbook" description="Escolha o momento da conversa e siga o roteiro de cima para baixo.">
    <section className={css.playbook} aria-label="Playbook comercial">
      <div className={css.toolbar}>
        <div className={css.channel}><span>Canal da conversa</span><Pills size="sm" label="Canal da conversa" value={channel} onChange={next => {setChannel(next);setCopiedId(null);}} items={[{value:"whatsapp", label:"WhatsApp"}, {value:"meeting", label:"Reunião ou chamada"}]} /></div>
        {channel === "whatsapp" && <div className={css.contact}>{nameField}</div>}
      </div>
      <div className={css.mobileScenario}><label>O que aconteceu na conversa?<Select label="O que aconteceu na conversa?" value={scenario.id} options={SALES_PLAYBOOK.map(item => ({value:item.id, label:item.group + " · " + item.label}))}
        onChange={value => {pick(value);workspace.current?.scrollIntoView({block:"start"});}} /></label></div>
      <div className={css.workspace} ref={workspace}>
        <nav className={css.rail} aria-label="Situação da conversa">
          <div className={css.railHead}><strong>O que aconteceu?</strong><span>{SALES_PLAYBOOK.length} situações</span></div>
          {PLAYBOOK_GROUPS.map(group => <div key={group} className={css.railGroup}>
            <h2>{group}</h2>
            {SALES_PLAYBOOK.filter(item => item.group === group).map(item => <button key={item.id} type="button" className={css.scenario} aria-current={item.id === scenario.id ? "true" : undefined} onClick={() => pick(item.id)}>{item.label}</button>)}
          </div>)}
          <p className={css.railTip}>Mudou de assunto? Escolha outra situação e continue dali.</p>
        </nav>
        <article className={css.scriptCard} key={scenario.id} aria-label={scenario.label}>
          <header className={css.scriptHead}>
            <div><span className={css.eyebrow}>{scenario.group} · {channel === "whatsapp" ? "WhatsApp" : "Reunião"}</span><h2>{scenario.label}</h2><p><strong>Use quando:</strong> {scenario.cue}</p></div>
            <span className={css.rule}><strong>Como conduzir:</strong> {scenario.rule}</span>
          </header>
          <div className={css.scriptBody}>
            <div className={css.stepHead}><span className={css.stepNumber}>1</span><div><h3>Abra a conversa</h3><p>{channel === "whatsapp" ? "Copie, ajuste ao contexto e envie. Depois espere a resposta." : "Use a fala como ponto de partida e escute a resposta."}</p></div></div>
            {channel === "whatsapp" && <div className={css.mobileContact}>
              <Button size="sm" variant="secondary" aria-expanded={showName} onClick={() => setShowName(current => !current)}>{contactName ? "Editar nome do contato" : "Personalizar saudação"}</Button>
              {showName && <Field id="pb-contact-mobile" label="Nome do contato">{() => <Input id="pb-contact-mobile" value={contactName} onChange={e => {setContactName(e.target.value);setCopiedId(null);}} placeholder="Ex.: Mariana" autoComplete="off" maxLength={80} />}</Field>}
            </div>}
            <CopyableLine id="opening" label={channel === "whatsapp" ? "Mensagem inicial" : "Fala inicial"} text={format(script.opening)} copied={copiedId === "opening"} onCopy={copy} prominent />
            <div className={css.stepHead}><span className={css.stepNumber}>2</span><div><h3>Investigue o que falta</h3><p>Escolha uma pergunta por vez. Pule o que já foi respondido.</p></div><span className={css.method}>SPIN</span></div>
            <ol className={css.spinList}>{SPIN_STEPS.map((step, index) => <li key={step.id} className={css.spinItem}>
              <span className={css.spinMarker} aria-hidden="true">{step.id}</span>
              <CopyableLine id={step.id} label={step.label} text={format(script.spin[index])} copied={copiedId === step.id} onCopy={copy} /></li>)}</ol>
            <div className={css.stepHead}><span className={css.stepNumber}>3</span><div><h3>Combine o próximo passo</h3><p>Use quando entender a necessidade e houver abertura para avançar.</p></div></div>
            <div className={css.nextStep}><CopyableLine id="close" label={channel === "whatsapp" ? "Mensagem de avanço" : "Fala de avanço"} text={format(script.close)} copied={copiedId === "close"} onCopy={copy} /></div>
            {notice && <p className={css.notice} role="status">{notice}</p>}
          </div>
        </article>
      </div>
    </section>
  </DetailPage>;
}
