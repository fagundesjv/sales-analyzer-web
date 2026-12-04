"use client";
import {useState} from "react";
import {ButtonLink, Disclosure, NumberField} from "@content-ventures/design-system/v3";
import {terms} from "../../lib/seat-pricing";
import p from "./plan.module.css";

// The terms the product's own plan page shows (lib/seat-pricing.js). To the customer it is "mensagens analisadas", never "créditos" (owner, 30/11). They still wait for the owner's word before going public.
// Drawn the way per-seat products show price (Intercom, Pipedrive, Linear, Attio): price with its unit, AI as its own line,
// an estimate like a receipt, and the questions about seats and analysed messages right under it.
const SEAT = terms.seatPrice / 100, MESSAGES = terms.included, PACK = terms.packSize, PACK_PRICE = terms.packPrice / 100;
const n = value => value.toLocaleString("pt-BR");
const included = ["Leitura das conversas do WhatsApp","Radar de quem espera resposta","Vendas e valores em R$","Próxima mensagem pronta para enviar","Conexão pelo QR Code"];
const questions = [
  ["O que é um acesso?", "É o login de uma pessoa que atende no WhatsApp. Você contrata quantos acessos a equipe precisa e pode mudar depois."],
  ["O que conta como mensagem analisada?", `Cada mensagem das conversas de venda que a Zoe lê. Cada acesso traz ${n(MESSAGES)} por mês, que somam no limite da equipe e renovam todo mês.`],
  ["E se o limite acabar?", `A Zoe para de ler mensagens novas até o mês renovar, ou até você colocar mais ${n(PACK)} mensagens por R$ ${n(PACK_PRICE)}. O que ela já leu continua lá.`],
  ["Como funciona o teste?", "São 7 dias, contados a partir da conexão do WhatsApp pelo QR Code. Depois, você escolhe quantos acessos quer manter."],
];

const Check = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#e7f6d9" /><path d="M5.2 9.3l2.6 2.5 5-5.4" fill="none" stroke="#2f8f1f" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Plan() {
  const [seats,setSeats] = useState(3);
  return <>
    <div className={p.plan}>
      <div className={p.offer}>
        <h3>Plano por acesso</h3>
        <div className={p.price}><b>R$ {n(SEAT)}</b><span>por acesso<br />por mês</span></div>
        <p className={p.ai}><img src="/assets/idle_thumbnail.png" width="28" height="28" alt="" /><span><b>{n(MESSAGES)} mensagens analisadas</b> por acesso, todo mês</span></p>
        <ul className={p.included}>{included.map(item => <li key={item}><Check />{item}</li>)}</ul>
      </div>
      <div className={p.estimate}>
        <div className={p.ask}><span id="pessoas">Quantas pessoas atendem no WhatsApp?</span>
          <NumberField aria-labelledby="pessoas" label="Pessoas que atendem" value={seats} onChange={value => setSeats(Math.max(1,Math.min(99,value ?? 1)))} min={1} max={99} stepper fit /></div>
        <dl className={p.receipt} aria-live="polite">
          <div><dt>{seats} {seats === 1 ? "acesso" : "acessos"} × R$ {n(SEAT)}</dt><dd>R$ {n(seats * SEAT)}</dd></div>
          <div><dt>{n(seats * MESSAGES)} mensagens analisadas por mês</dt><dd>incluídas</dd></div>
          <div data-quiet><dt>Mensagens extras, se precisar</dt><dd>R$ {n(PACK_PRICE)} a cada {n(PACK)}</dd></div>
          <div data-total><dt>Total por mês</dt><dd>R$ {n(seats * SEAT)}</dd></div>
        </dl>
        <ButtonLink href="/criar-conta" variant="primary" size="lg" shape="pill" className={p.go}>Testar por 7 dias</ButtonLink>
        <p className={p.note}>Os 7 dias contam a partir da conexão do WhatsApp.</p>
      </div>
    </div>
    <div className={p.faq}>{questions.map(([question,answer]) => <Disclosure key={question} summary={question} headingLevel="h3"><p>{answer}</p></Disclosure>)}</div>
  </>;
}
