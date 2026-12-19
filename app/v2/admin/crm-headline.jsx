"use client";
import {Meter} from '@content-ventures/design-system/v3';
import {BadgeDollarSign,MessageCircleReply,Trophy,UserRoundPlus} from 'lucide-react';
import {currentMonth} from '../../../lib/internal-console-rules.mjs';
import {reais} from '../../../lib/painel-rules.mjs';
import {waitText} from '../../../lib/staff-rules.mjs';
import {Band,Cell} from './central-charts';
import css from './crm-board.module.css';

const month=()=>new Date(currentMonth()+'-15T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',timeZone:'UTC'});
const plural=(n,one,many)=>n+' '+(n===1?one:many);
/** The four numbers of the sales, the same over the board and over the list: what is open now and how the month goes. */
export function Headline({openCents,open,leads,totals}){
 return <Band compact label="Números do comercial">
  <Cell icon={BadgeDollarSign} hue="blue" label="Em aberto" value={openCents===undefined?'—':reais(Number(openCents??0))} unit={open===undefined?undefined:plural(open,'negociação','negociações')} />
  <Cell icon={UserRoundPlus} hue="violet" label={'Leads de '+month()} value={leads??'—'} title="Criados no mês, com ou sem responsável" />
  <Cell icon={Trophy} hue="green" label="Conversão do mês" value={totals&&totals.conversion!==null?totals.conversion+'%':'—'} unit={totals?(totals.won+totals.lost?totals.won+' de '+plural(totals.won+totals.lost,'encerrada','encerradas'):'nenhuma encerrada'):undefined} title="Parte das negociações encerradas no mês que foi contratada" />
  <Cell icon={MessageCircleReply} hue="teal" label="Primeira resposta" value={totals&&totals.replyMinutes!==null?waitText(totals.replyMinutes):'—'} unit={totals?(totals.replies?'média de '+plural(totals.replies,'lead','leads'):'nenhuma registrada'):undefined} title="Tempo médio entre a criação do lead e o registro de “Primeira resposta”" />
 </Band>;
}
/** The month at the top of what was won: how much, the goal and what is missing. */
export function MonthCard({totals,onGoal}){
 const left=totals?.target?Math.max(0,totals.target-totals.booked):null;
 return <div role="listitem" className={css.month} aria-label={'Resultado de '+month()}>
  <h4>Em {month()}</h4>
  <dl><div><dt>Contratado</dt><dd>{totals?reais(totals.booked):'—'}</dd></div>{totals?.target&&<><div><dt>Meta</dt><dd>{reais(totals.target)}</dd></div><div><dt>Falta</dt><dd>{left?reais(left):'nada'}</dd></div></>}</dl>
  {totals?.target?<><Meter label="Meta do mês" value={Math.min(100,totals.part)} tone="green" /><small>{totals.part}% da meta</small></>:totals&&(onGoal?<button type="button" onClick={onGoal}>Definir a meta do mês</button>:<small>Sem meta no mês</small>)}
 </div>;
}
