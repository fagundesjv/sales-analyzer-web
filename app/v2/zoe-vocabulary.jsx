"use client";
// The company's vocabulary (backend migration 100, the V1's "Mensagens padrão"): the phrases that say a sale was made or lost,
// which Zoe uses when she reads, and the standard messages the team reuses in Conversas.
import {useState} from "react";
import {Alert, Button, Input, Section, Textarea} from "@content-ventures/design-system/v3";
import {Plus, Trash2, X} from "lucide-react";
import {useV2Action, useV2Read} from "../../lib/v2-client";
import css from "./zoe-vocabulary.module.css";
import dock from "./analysis.module.css";

function Phrases({label, hint, value, onChange, disabled}) {
  const [text, setText] = useState("");
  const add = () => {const t = text.trim();if (t.length >= 2 && !value.includes(t) && value.length < 20) onChange([...value, t]);setText("");};
  return <div className={css.phrases}><p className={css.label}>{label}</p><small>{hint}</small>
    <div className={css.chips}>{value.map(p => <span key={p} className={css.chip}>{p}{!disabled && <button type="button" aria-label={"Tirar " + p} onClick={() => onChange(value.filter(x => x !== p))}><X size={12} /></button>}</span>)}</div>
    {!disabled && <div className={css.add}><Input aria-label={"Nova frase: " + label} value={text} maxLength={80} placeholder="Ex.: pix enviado" onChange={e => setText(e.target.value)}
      onKeyDown={e => {if (e.key === "Enter") {e.preventDefault();add();}}} /><Button variant="secondary" size="sm" icon={Plus} onClick={add} disabled={text.trim().length < 2}>Adicionar</Button></div>}
  </div>;
}

export function ZoeVocabulary({context, manager}) {
  const [revision, setRevision] = useState(0);
  const read = useV2Read("zoe/vocabulary", context, revision);
  return read.data ? <Form key={revision + ":" + read.data.version} value={read.data} context={context} manager={manager} reload={() => setRevision(n => n + 1)} /> : null;
}

function Form({value, context, manager, reload}) {
  const action = useV2Action(context);
  const [sale, setSale] = useState(value.salePhrases), [loss, setLoss] = useState(value.lossPhrases), [messages, setMessages] = useState(value.standardMessages);
  const [saved, setSaved] = useState(false);
  const changed = JSON.stringify([sale, loss, messages]) !== JSON.stringify([value.salePhrases, value.lossPhrases, value.standardMessages]);
  const valid = messages.every(m => m.title.trim() && m.text.trim());
  const edit = (i, change) => setMessages(list => list.map((m, j) => j === i ? {...m, ...change} : m));
  return <Section variant="panel" title="Frases e mensagens padrão" description="As frases ajudam a Zoe a reconhecer quando a venda fechou ou se perdeu. As mensagens ficam à mão em Conversas.">
    <div className={css.form}>
      <Phrases label="Frases de venda" hint="O que o cliente ou a equipe escreve quando a venda fecha." value={sale} onChange={setSale} disabled={!manager} />
      <Phrases label="Frases de perda" hint="O que aparece quando o cliente desiste ou compra em outro lugar." value={loss} onChange={setLoss} disabled={!manager} />
      <div className={css.messages}><p className={css.label}>Mensagens padrão</p>
        {messages.map((m, i) => <div key={i} className={css.message}>
          <Input aria-label={"Título da mensagem " + (i + 1)} value={m.title} maxLength={60} placeholder="Título (ex.: Formas de pagamento)" disabled={!manager} onChange={e => edit(i, {title:e.target.value})} />
          <Textarea aria-label={"Texto da mensagem " + (i + 1)} value={m.text} maxLength={1000} rows={3} disabled={!manager} onChange={e => edit(i, {text:e.target.value})} />
          {manager && <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setMessages(list => list.filter((_, j) => j !== i))}>Remover</Button>}</div>)}
        {manager && messages.length < 30 && <Button variant="secondary" size="sm" icon={Plus} onClick={() => setMessages(list => [...list, {title:"", text:""}])}>Nova mensagem</Button>}
        {!messages.length && !manager && <small>Nenhuma mensagem cadastrada.</small>}
      </div>
      {action.error && <Alert tone="danger" role="alert" compact>{action.error}{action.errorCode === "vocabulary_changed" && <> <Button variant="ghost" size="sm" onClick={reload}>Recarregar</Button></>}</Alert>}
      {saved && !changed && <Alert tone="success" role="status" compact>Vocabulário salvo. Vale para as próximas leituras.</Alert>}
      {manager && <div><Button variant="primary" disabled={!changed || !valid} loading={action.pending}
        onClick={() => action.run("zoe/vocabulary", "PUT", {salePhrases:sale, lossPhrases:loss, standardMessages:messages, version:value.version}, () => {setSaved(true);reload();})}>Salvar vocabulário</Button></div>}
    </div>
  </Section>;
}

/** In a conversation: the company's standard messages as small buttons in the reply dock — put in the reply, or copied to paste on the phone. */
export function QuickMessages({context, onUse}) {
  const read = useV2Read("zoe/vocabulary", context);
  const [copied, setCopied] = useState(null);
  const list = read.data?.standardMessages ?? [];
  if (!list.length) return null;
  const use = (m, i) => onUse ? onUse(m.text) : navigator.clipboard?.writeText(m.text).then(() => {setCopied(i);setTimeout(() => setCopied(null), 2000);}, () => {});
  return <div className={dock.quick} role="group" aria-label="Mensagens padrão"><span>Mensagens padrão</span>
    {list.map((m, i) => <button key={i} type="button" title={m.text} onClick={() => use(m, i)}>{copied === i ? "Copiada" : m.title}</button>)}</div>;
}
