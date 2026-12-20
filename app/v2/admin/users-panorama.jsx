"use client";
import {Activity, ArrowUpRight, Building2, Sparkles, TrendingUp, Trophy, UserPlus, UserRoundCheck, UserX} from "lucide-react";
import {Pills} from "../../../src/ui/os/pills";
import {dayShort, funnelOf, measuredText, monthShort, percent, reais, signed, usersHash} from "../../../lib/users-rules.mjs";
import {baseOf, lostOf} from "../../../lib/usage-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {today} from "../../../lib/internal-console-rules.mjs";
import {Band, Box, Cell, Columns, RankBars, Room, Segments, tiles} from "./central-charts";
import {GrowthArea, Steps} from "./usage-charts";
import css from "./users.module.css";

/** The days of the period in a dozen bars or so: enough to see the rhythm beside a number. */
const gathered = (points, key, room = 15) => {
  const step = Math.max(1, Math.ceil(points.length / room)), out = [];
  for (let i = points.length; i > 0; i -= step) {const part = points.slice(Math.max(0, i - step), i), n = key === "signups" ? part.reduce((sum, x) => sum + x.signups, 0) : Math.max(0, ...part.map(x => x.active ?? 0));
    out.unshift({id:part[0].day, n, label:part.length > 1 ? dayShort(part[0].day) + " a " + dayShort(part.at(-1).day) : dayShort(part[0].day)});}
  return out;
};
/**
 * The panorama of the people of the clients: four numbers that lead to who is behind them, how the base grows, how far the new ones got, who stopped and who sells.
 */
export function Panorama({data, state, setState, gains}) {
  const insights = data.insights, {total, usage, zoe} = insights, monthly = insights.bucket === "month", jump = patch => "#" + usersHash({...state, tab:"lista", page:1, ...patch});
  const base = baseOf(insights, today()), signups = state.series === "cadastros", steps = lostOf(funnelOf(insights.activation)), withoutFirst = insights.activation.registered - insights.activation.signedIn, measured = measuredText(insights.measuredSince);
  const adoption = data.companies.filter(c => c.members > 0 && c.activeMembers14d !== null).map(c => ({...c, share:c.activeMembers14d / c.members})).sort((a, b) => a.share - b.share || b.members - a.members || a.name.localeCompare(b.name, "pt-BR")).slice(0, 5);
  return <div className={css.panorama} data-fill="">
    <Band label="O uso em números">
      <Cell icon={UserPlus} hue="blue" label="Novos cadastros" to={jump({signup:"period"})} value={insights.signups.toLocaleString("pt-BR")} unit={insights.signupChange === null ? "de " + total + " pessoas" : signed(insights.signupChange) + " sobre antes"}>
        <Columns label="Novos cadastros no período" hue="blue" numbers={false} items={gathered(insights.timeline, "signups")} /></Cell>
      <Cell icon={Activity} hue="teal" label="Pessoas usando" to={jump({activity:"period"})} value={usage.active === null ? "—" : usage.active.toLocaleString("pt-BR")} unit={usage.active === null ? "ainda sem medição" : percent(usage.active, total) + " da base"} title={measured ? "Medido desde " + measured : undefined}>
        {usage.active !== null && <Columns label="Pessoas usando no período" hue="teal" numbers={false} items={gathered(insights.timeline, "active")} />}</Cell>
      <Cell icon={UserX} hue="amber" label="Pararam de usar" to={jump({activity:"inactive"})} value={insights.inactive14d ?? "—"} unit="há 14 dias">
        <ul className={css.side}><li><a href={jump({activity:"never"})}><b>{insights.neverSignedIn}</b>{insights.neverSignedIn === 1 ? "nunca entrou" : "nunca entraram"}</a></li><li><a href={jump({account:"pending"})}><b>{insights.pending}</b>sem confirmar</a></li></ul></Cell>
      <Cell icon={Sparkles} hue="teal" label="Clientes com Zoe" to="#contas" value={insights.zoeCompanies} unit={"de " + plural(insights.zoeCompanies + zoe.without, "cliente", "clientes")}>
        <Segments label="Zoe nos clientes" size="sm" parts={[{id:"using", label:"em uso", n:zoe.using ?? 0, hue:"green"}, {id:"observing", label:"em observação", n:zoe.observing, hue:"blue"}, {id:"review", label:"para revisar", n:zoe.review, hue:"amber", href:"#contas?grupo=zoe"}].filter(x => x.n > 0)} /></Cell>
    </Band>
    <div className={tiles} data-columns="2" data-grow="">
      <Box wide icon={TrendingUp} hue={signups ? "blue" : "teal"} label="Crescimento da base" value={signups ? base.end.toLocaleString("pt-BR") : insights.active === null ? "—" : insights.active.toLocaleString("pt-BR")}
        unit={signups ? (base.current ? "pessoas, " + plural(insights.signups, "nova", "novas") + " no período" : (insights.signups === 1 ? "cadastro" : "cadastros") + " no período") : "pessoas usaram no período"}
        meta={<Pills size="sm" label="Série do gráfico" value={state.series} onChange={value => setState({series:value})} items={[{value:"cadastros", label:"Base"}, {value:"acessos", label:"Usando"}]} />}>
        <div className={css.plot}><Room min={232}>{height => signups ? <GrowthArea height={height} points={base.points} bucket={insights.bucket} name={"Pessoas na base " + (monthly ? "por mês" : "por dia")} word="Pessoas" made="Novas" /> :
          <GrowthArea height={height} points={insights.timeline.map(x => ({day:x.day, value:x.active}))} bucket={insights.bucket} name={"Pessoas com uso " + (monthly ? "por mês" : "por dia")} word="Usaram" tone="using" />}</Room>
          <details className={css.details}><summary>Ver valores</summary><table className={css.values}><thead><tr><th scope="col">{monthly ? "Mês" : "Dia"}</th><th scope="col">Na base</th><th scope="col">Cadastros</th><th scope="col">Período anterior</th><th scope="col">Usaram</th></tr></thead>
            <tbody>{insights.timeline.map((x, i) => <tr key={x.day}><th scope="row">{monthly ? monthShort(x.day) : dayShort(x.day)}</th><td>{base.points[i].value}</td><td>{x.signups}</td><td>{x.previousSignups ?? "—"}</td><td>{x.active ?? "—"}</td></tr>)}</tbody></table></details></div>
      </Box>
      <Box icon={UserRoundCheck} hue="blue" label="Funil de ativação" meta={<span>{insights.label}</span>}>
        <div className={css.path}><Steps steps={steps} name={"Funil de ativação: " + steps.map(x => x.label + " " + (x.value ?? "sem dado")).join(", ")} />
          {withoutFirst > 0 && <a className={css.moreLine} href={jump({signup:"period", activity:"never"})}>{withoutFirst} ainda sem primeiro acesso<ArrowUpRight size={13} aria-hidden="true" /></a>}</div>
      </Box>
    </div>
    <div className={tiles} data-columns="2" data-half>
      {adoption.length > 0 && <Box icon={Building2} hue="teal" label="Clientes com menos gente usando"><RankBars label="Pessoas que usaram em 14 dias, por cliente" hue="teal" faces="company" top={100} rows={adoption.map(c => ({id:c.id, name:c.name, value:Math.round(100 * c.share), text:c.activeMembers14d + " de " + c.members, title:"usaram nos últimos 14 dias", href:"#contas/" + c.id}))} /></Box>}
      {gains?.people.length > 0 && <Box icon={Trophy} hue="green" label="Quem mais registrou vendas"><RankBars label="Ganhos por pessoa" hue="green" rows={gains.people.slice(0, 5).map(x => ({id:x.id, name:x.name, value:Number(x.wonCents), text:reais(x.wonCents), title:plural(x.sales, "conversa ganha", "conversas ganhas"), href:"#usuarios/" + x.id}))} /></Box>}
    </div>
  </div>;
}
