"use client";
import {useState} from 'react';
import {Badge,Button,Select} from '@content-ventures/design-system/v3';
import {brl} from '../../../lib/internal-console-rules.mjs';
import css from './crm.module.css';

const demos=[
 {name:'Turismo',company:'Agência Ilha de Papel',lead:'Vocês têm pacote para duas pessoas em julho?',question:'Qual é a cidade de saída e quantas noites vocês pretendem ficar?',focus:'O pedido já tem mês e número de passageiros. Mostre como o Foco ajuda a retomar a cotação sem perder essas informações.',sale:'Pacote de cinco noites para duas pessoas',amount:480000},
 {name:'Varejo',company:'Loja Mostruário Azul',lead:'Gostei da mesa de madeira. Tem como entregar no sábado?',question:'Qual tamanho você escolheu e em que bairro seria a entrega?',focus:'Mostre que a dúvida é sobre entrega. A sugestão pede os dados que faltam antes de prometer um prazo.',sale:'Mesa de jantar e entrega agendada',amount:162000},
 {name:'Educação',company:'Escola Caderno Solar',lead:'Quero começar o curso de inglês, mas só posso à noite.',question:'Você prefere aulas em grupo ou individuais? Quais dias funcionam para você?',focus:'Abra a conversa e destaque o turno pedido. Combine uma aula demonstrativa antes de marcar a matrícula.',sale:'Matrícula e primeiro mês do curso',amount:39000},
 {name:'Serviços',company:'Oficina Motor de Papel',lead:'Recebi o orçamento da revisão. Posso deixar o carro amanhã?',question:'Você quer confirmar os serviços do orçamento antes de eu consultar a agenda?',focus:'Mostre a diferença entre intenção de agendar e aprovação do serviço. Sugira um retorno para confirmar o horário.',sale:'Revisão preventiva autorizada',amount:74000},
 {name:'Imobiliário',company:'Imóveis Quadra Ilustrada',lead:'Posso visitar o apartamento com varanda nesta semana?',question:'Qual dia e período você prefere para a visita?',focus:'Mostre a visita como próximo passo. Só registre a contratação depois que o interessado confirmar a locação.',sale:'Primeira mensalidade do contrato de locação',amount:240000}
];
export function DemoScripts(){
 const [index,choose]=useState(0),[step,setStep]=useState(0);
 const demo=demos[index];
 return <section className={css.section} aria-label="Demonstração por segmento">
  <div className={css.sectionHead}><div><h2>Roteiro de demonstração</h2><p className={css.muted}>Empresas, conversas e vendas fictícias. Nenhum dado é salvo ou enviado.</p></div>
   <label>Segmento<Select label="Segmento da demonstração" value={String(index)} options={demos.map((d,i)=>({value:String(i),label:d.name}))} onChange={v=>{choose(Number(v));setStep(0);}} /></label>
  </div>
  <div className={css.section} aria-live="polite">
   <div><Badge tone="gray">Simulação · {step+1} de 3</Badge></div>
   <h3>{demo.company}</h3>
   {step===0?<><h4>1. Identifique a oportunidade</h4><p>Cliente fictício</p><p>“{demo.lead}”</p><p className={css.muted}>Pergunte ao time como priorizaria esse contato e o que ainda falta saber.</p></>:
    step===1?<><h4>2. Prepare a resposta</h4><p>{demo.focus}</p><p>“{demo.question}”</p></>:
    <><h4>3. Confira a venda simulada</h4><p>{demo.sale}</p><p>{brl(demo.amount)}</p><p className={css.muted}>Explique a diferença entre registrar o pedido e confirmar a venda. Esta simulação não altera os indicadores.</p></>}
  </div>
  <div className={css.actions}><Button variant="secondary" disabled={!step} onClick={()=>setStep(step-1)}>Anterior</Button>
   <Button onClick={()=>setStep((step+1)%3)}>{['Ver resposta','Ver venda','Reiniciar roteiro'][step]}</Button>
  </div>
 </section>;
}
