"use client";
import {useState} from 'react';
import {Button,Select} from '@content-ventures/design-system/v3';
import {brl} from '../../../lib/internal-console-rules.mjs';
import {CircleCheck,MessageSquareText,Search} from 'lucide-react';
import {Chip,Segments} from './central-charts';
import css from './crm.module.css';

const steps=[{title:'Identifique a oportunidade',hue:'blue',icon:Search},{title:'Prepare a resposta',hue:'teal',icon:MessageSquareText},{title:'Confira a venda simulada',hue:'green',icon:CircleCheck}];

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
 return <section className={css.section} data-fill="" aria-label="Demonstração por segmento">
  <div className={css.sectionHead}><h2 title="Empresas, conversas e vendas fictícias. Nada é salvo nem enviado.">Roteiro de demonstração</h2>
   <Select label="Segmento da demonstração" value={String(index)} options={demos.map((d,i)=>({value:String(i),label:d.name}))} onChange={v=>{choose(Number(v));setStep(0);}} />
  </div>
  <Segments label="Passos do roteiro" legend={false} size="sm" parts={steps.map((x,i)=>({id:x.title,label:x.title,n:1,hue:x.hue,off:i>step}))} />
  <div className={css.scene} data-fill="" aria-live="polite">
   <header><Chip icon={steps[step].icon} hue={steps[step].hue} /><h3>{demo.company}</h3><span className={css.muted}>Simulação · {step+1} de 3</span></header>
   <h4>{step+1}. {steps[step].title}</h4>
   {step===0?<><small className={css.muted}>Cliente fictício</small><p className={css.bubble}>“{demo.lead}”</p><p className={css.muted}>Pergunte ao time como priorizaria esse contato.</p></>:
    step===1?<><p className={css.bubble}>“{demo.lead}”</p><p className={css.bubble} data-ours="">“{demo.question}”</p><p className={css.muted}>{demo.focus}</p></>:
    <div className={css.deal}><strong>{brl(demo.amount)}</strong><p>{demo.sale}</p></div>}
   <footer className={css.actions} data-foot=""><Button variant="secondary" disabled={!step} onClick={()=>setStep(step-1)}>Anterior</Button>
   <Button onClick={()=>setStep((step+1)%3)}>{['Ver resposta','Ver venda','Reiniciar roteiro'][step]}</Button>
   </footer>
  </div>
 </section>;
}
