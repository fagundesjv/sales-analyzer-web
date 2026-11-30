"use client";
import {ArrowUpRight, Activity, CircleAlert, UserPlus, UserRoundCheck} from "lucide-react";
import {Pills} from "../../../src/ui/os/pills";
import {adoptionOf, dayShort, funnelOf, measuredText, monthShort, percent, signed, signupLine, usersHash} from "../../../lib/users-rules.mjs";
import {plural} from "../../../lib/staff-rules.mjs";
import {Funnel, GrowthChart, Ring, toneColor} from "./users-charts";
import css from "./users.module.css";

const jump = (state, patch) => "#" + usersHash({...state, ...patch, page:1});
/** One number with what it is made of: the figure, two lines of reading, and where to go to see the people behind it. */
function Tile({icon: Icon, label, value, lines, href}) {
  return <li className={css.tile}>
    <a className={css.tileLink} href={href} aria-label={label + ": " + value + ". Ver as pessoas"}><span className={css.tileHead}><Icon size={15} aria-hidden="true" />{label}<ArrowUpRight size={13} className={css.tileArrow} aria-hidden="true" /></span></a>
    <strong className={css.tileValue}>{value}</strong>
    {lines.map((line, i) => <span key={i} className={css.tileLine} data-soft={i > 0 ? "" : undefined}>{line}</span>)}
  </li>;
}
const Legend = ({rows}) => <ul className={css.legend}>{rows.map(row => <li key={row.id}><i style={{background:toneColor(row.tone)}} aria-hidden="true" /><span>{row.label}</span><b>{row.value === null ? "—" : row.value.toLocaleString("pt-BR")}</b></li>)}</ul>;

/** The panorama of the people of the clients: who registered, who uses it, how far they got, and how the Zoe is doing. */
export function Panorama({data, state, setState}) {
  const insights = data.insights, total = insights.total, usage = insights.usage, label = insights.label, lower = label.charAt(0).toLowerCase() + label.slice(1);
  const series = state.series, points = insights.timeline.map(x => ({day:x.day, value:series === "cadastros" ? x.signups : x.active, before:series === "cadastros" ? x.previousSignups : null}));
  const funnel = funnelOf(insights.activation), adoption = adoptionOf(insights), withoutFirst = insights.activation.registered - insights.activation.signedIn;
  const peopleLabel = plural(total, "pessoa", "pessoas"), measured = measuredText(insights.measuredSince);
  const zoeRows = [{id:"using", label:"Ativa e com uso", value:insights.zoe.using, tone:"green"}, {id:"review", label:"Ativa para revisar", value:insights.zoe.review, tone:"amber"}, {id:"observing", label:"Ativa em observação", value:insights.zoe.observing, tone:"blue"}, {id:"without", label:"Sem Zoe ativa", value:insights.zoe.without, tone:"grey"}];
  const review = insights.zoeReviewCompanies, monthly = insights.bucket === "month";
  return <>
    <ul className={css.tiles} aria-label="Números do período">
      <Tile icon={UserPlus} label="Novos cadastros" value={insights.signups.toLocaleString("pt-BR")} href={jump(state, {tab:"lista", signup:"period"})}
        lines={[signupLine(insights), insights.signupChange === null ? "Sem período anterior para comparar" : signed(insights.signupChange) + " sobre o período anterior"]} />
      <Tile icon={Activity} label="Pessoas usando" value={insights.active === null ? "—" : insights.active.toLocaleString("pt-BR")} href={jump(state, {tab:"lista", activity:"period"})}
        lines={[insights.active === null ? "Ainda sem medição de uso" : percent(insights.active, total) + " da base de " + peopleLabel, "Usuários únicos · " + label]} />
      <Tile icon={UserRoundCheck} label="Ativação dos cadastros" value={percent(insights.activation.signedIn, insights.activation.registered)} href={jump(state, {tab:"lista", signup:"period"})}
        lines={[insights.activation.signedIn + " de " + insights.activation.registered + " fizeram o primeiro acesso", "Dos cadastros deste período"]} />
      <Tile icon={CircleAlert} label="Zoe para revisar" value={review.toLocaleString("pt-BR")} href={jump(state, {tab:"lista", focus:"zoe_review"})}
        lines={[plural(insights.zoeCompanies, "empresa", "empresas") + " com Zoe ativa", "Ativações que merecem atenção"]} />
    </ul>

    <div className={css.pair}>
      <section className={css.panel} aria-label="Crescimento da base">
        <header className={css.panelHead}><div><h2>Crescimento da base</h2><p>{series === "cadastros" ? "Novos cadastros " + (monthly ? "por mês" : "por dia") + ", no período selecionado." : "Pessoas com uso observado " + (monthly ? "por mês" : "por dia") + ", no período selecionado."}</p></div>
          <Pills size="sm" label="Série do gráfico" value={series} onChange={value => setState({series:value})} items={[{value:"cadastros", label:"Cadastros"}, {value:"acessos", label:"Acessos"}]} /></header>
        {points.every(x => x.value === null) ? <p className={css.note}>Sem medição de uso neste período.</p> : <GrowthChart points={points} bucket={insights.bucket} name={series === "cadastros" ? "Novos cadastros" : "Pessoas com uso"} unit={monthly ? "por mês" : "por dia"} />}
        <footer className={css.panelFoot}>
          <span className={css.keys}><span><i className={css.keyLine} aria-hidden="true" />{label}</span>{series === "cadastros" && insights.previousSignups !== null && <span><i className={css.keyDash} aria-hidden="true" />Período anterior</span>}</span>
          <a className={css.more} href={jump(state, series === "cadastros" ? {tab:"lista", signup:"period"} : {tab:"lista", activity:"period"})}>Investigar<ArrowUpRight size={13} aria-hidden="true" /></a>
        </footer>
        <details className={css.details}><summary>Ver valores e base de cálculo</summary>
          <p>{series === "cadastros" ? "Cadastros são as pessoas com data de cadastro dentro do período" + (insights.withoutDate ? "; " + plural(insights.withoutDate, "pessoa sem data não entra", "pessoas sem data não entram") + " nestas contas." : ".") : "Acessos contam as pessoas com sinal de uso no dia" + (measured ? ", medido desde " + measured + ". Antes disso não há medição." : ". Ainda não há medição.")}</p>
          <table className={css.values}><thead><tr><th scope="col">{monthly ? "Mês" : "Dia"}</th><th scope="col">{series === "cadastros" ? "Cadastros" : "Pessoas com uso"}</th>{series === "cadastros" && <th scope="col">Período anterior</th>}</tr></thead>
            <tbody>{insights.timeline.map(x => <tr key={x.day}><th scope="row">{monthly ? monthShort(x.day) : dayShort(x.day)}</th><td>{(series === "cadastros" ? x.signups : x.active) ?? "—"}</td>{series === "cadastros" && <td>{x.previousSignups ?? "—"}</td>}</tr>)}</tbody></table>
        </details>
      </section>

      <section className={css.panel} aria-label="Adoção da plataforma">
        <header className={css.panelHead}><div><h2>Adoção da plataforma</h2><p>{peopleLabel} na base de clientes · {lower}.</p></div></header>
        <div className={css.ringBox}><Ring name={"Adoção: " + percent(usage.active ?? 0, total) + " usaram no período"} parts={adoption.rows.map(x => ({id:x.id, value:x.value ?? 0, tone:x.tone}))} big={usage.active === null ? "—" : percent(usage.active, total)} small="usaram no período" /></div>
        <Legend rows={adoption.rows} />
        <p className={css.fine}>Sem uso considera apenas pessoas e períodos com histórico completo. Login e uso observado são registros separados.</p>
      </section>
    </div>

    <div className={css.pair} data-even="">
      <section className={css.panel} aria-label="Funil de ativação">
        <header className={css.panelHead}><div><h2>Funil de ativação</h2><p>Funil dos {insights.activation.registered.toLocaleString("pt-BR")} cadastros feitos em {lower}. Só entram usuários cadastrados no período selecionado.</p></div></header>
        <div className={css.funnelBox}><Funnel steps={funnel} name={"Funil de ativação: " + funnel.map(x => x.label + " " + (x.value ?? "sem dado")).join(", ")} />
          <dl className={css.shares}>{funnel.map(x => <div key={x.label}><dt>{x.label}</dt><dd>{x.share === null ? "—" : x.share + "%"}</dd></div>)}</dl></div>
        {withoutFirst > 0 && <a className={css.moreLine} href={jump(state, {tab:"lista", signup:"period", activity:"never"})}>{withoutFirst} {withoutFirst === 1 ? "cadastro ainda sem primeiro acesso" : "cadastros ainda sem primeiro acesso"}<ArrowUpRight size={13} aria-hidden="true" /></a>}
      </section>

      <section className={css.panel} aria-label="Zoe: ativação e uso">
        <header className={css.panelHead}><div><h2>Zoe: ativação e uso</h2><p>Empresas únicas. O uso considera todos os membros nos últimos 14 dias.</p></div></header>
        <div className={css.zoeBox}><Ring name={"Zoe ativa em " + insights.zoeCompanies + " empresas"} parts={zoeRows.map(x => ({id:x.id, value:x.value, tone:x.tone}))} big={String(insights.zoeCompanies)} small="com Zoe ativa" size={160} /><Legend rows={zoeRows} /></div>
        {review > 0 && <p className={css.warn}><CircleAlert size={14} aria-hidden="true" />{review === 1 ? "1 empresa mantém a Zoe ativa sem sinais de acesso. Revise o valor da automação antes de desativar." : review + " empresas mantêm a Zoe ativa sem sinais de acesso. Revise o valor da automação antes de desativar."}</p>}
        {review > 0 && <a className={css.moreLine} data-danger="" href={jump(state, {tab:"empresas", zoeCut:"review"})}>{review === 1 ? "1 empresa para revisar antes de desativar" : review + " empresas para revisar antes de desativar"}<ArrowUpRight size={13} aria-hidden="true" /></a>}
      </section>
    </div>

    <nav className={css.shortcuts} aria-label="Atalhos">
      <a className={css.shortcut} data-main="" href="#zoe">Gerenciar ativações da Zoe<ArrowUpRight size={13} aria-hidden="true" /></a>
      <a href={jump(state, {tab:"lista", activity:"inactive"})}>Sem uso há 14 dias · {insights.inactive14d ?? "—"}</a>
      <a href={jump(state, {tab:"lista", activity:"never"})}>Nunca fizeram login · {insights.neverSignedIn}</a>
      <a href={jump(state, {tab:"lista", account:"pending"})}>Confirmação pendente · {insights.pending}</a>
    </nav>
    <p className={css.fine} data-end="">{measured ? "Uso medido desde " + measured + "." : "O uso ainda não começou a ser medido."}</p>
  </>;
}
