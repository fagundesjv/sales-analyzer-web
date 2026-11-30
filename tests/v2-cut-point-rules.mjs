// The rules of the cut point, as the V1 draws them (inbox-pace.tsx, inbox-cutoff.ts, zoe-pace-credit.tsx), over what the API says.
import assert from "node:assert/strict";
import test from "node:test";
import {cardText, clock, emptyAfterCut, impactText, markText, paceMarks, periodLabel, periods, pillLabel, pillText, plural, reais, shortDate, shortDuration, spansDays, summaryText, threadRows, whenText} from "../lib/cut-point.mjs";

const now = "2026-11-24T18:00:00.000Z", ago = hours => new Date(Date.parse(now) - hours * 3600000).toISOString();
const message = (key, hours) => ({key,at:ago(hours)});

test("the cut in the fewest words", () => {
  assert.deepEqual([0.2,45,60,90,360,1440,2900].map(shortDuration),["1 min","45 min","1 h","1 h 30","6 h","1 dia","2 dias"]);
  assert.equal(shortDuration(61),"1 h 01");
});
test("dates and money are short", () => {
  assert.equal(shortDate("2026-11-03"),"03/11");
  assert.equal(reais(187500),"R$ 1.875");assert.equal(reais(1425049),"R$ 14.250");assert.equal(plural(1,"venda","vendas"),"1 venda");assert.equal(plural(1200,"conversa","conversas"),"1.200 conversas");
  assert.equal(whenText(ago(1),now).includes("·"),false);assert.match(whenText(ago(30),now),/^ontem · \d\d:\d\d$/);assert.match(whenText(ago(24 * 5),now),/^\d\d\/\d\d · \d\d:\d\d$/);
});
test("a cut is drawn where something happened after it, or at the end of a conversation still open", () => {
  const messages = [message("a",98),message("b",97),message("c",74),message("d",72)];
  const cutPoint = {minutes:480,cycles:[{start:ago(98),cutAt:ago(90)}],credit:null};
  assert.equal(paceMarks({cutPoint,messages,now}).marks.length,1);
  // Nothing after the cut, and the conversation is not the open one: no line.
  const two = {minutes:480,cycles:[{start:ago(98),cutAt:ago(90)},{start:ago(30),cutAt:ago(22)}],credit:null};
  assert.deepEqual(paceMarks({cutPoint:two,messages:[message("a",98),message("b",97),message("z",29)],now}).marks.map(cycle => cycle.cutAt),[ago(22)]);
  // A cut that did not come yet is not drawn.
  assert.deepEqual(paceMarks({cutPoint:{minutes:480,cycles:[{start:ago(2),cutAt:new Date(Date.parse(now) + 6 * 3600000).toISOString()}],credit:null},messages:[message("a",2)],now}).marks,[]);
  // A sale closed before the cut needs no line after it.
  const sold = {minutes:480,cycles:[{start:ago(98),cutAt:ago(90)}],credit:{by:"team",saleAt:ago(95),markedAt:ago(94),cycleStart:ago(98),cutAt:ago(90)}};
  assert.deepEqual(paceMarks({cutPoint:sold,messages:[message("a",98),message("b",97)],now}).marks,[]);
  // Without the field, or with no minutes, nothing.
  assert.deepEqual(paceMarks({cutPoint:undefined,messages,now}),{minutes:null,marks:[]});assert.deepEqual(paceMarks({cutPoint:{minutes:0,cycles:[],credit:null},messages,now}).marks,[]);
});
test("each mark goes before the first message after it, and the green line at its instant", () => {
  const messages = [message("a",98),message("b",97),message("c",74),message("d",73),message("e",72)];
  const cutoff = {at:ago(96.9),answered:true,repliedAt:ago(74)};
  const cycle = {start:ago(98),cutAt:ago(90)};
  const kinds = rows => rows.map(row => row.kind[0] + (row.entry ? row.entry.key : "")).join(" ");
  assert.equal(kinds(threadRows(messages,{marks:[cycle],cutoff})),"ma mb l c mc md me");
  assert.deepEqual(threadRows(messages,{marks:[cycle],cutoff}).filter(row => row.kind === "mensagem").map(row => row.impact),[false,false,true,true,true]);
  // Nothing after the line: it closes the thread, and says that nothing came after.
  const last = {at:ago(71.9),answered:false,repliedAt:null}, rows = threadRows(messages,{cutoff:last});
  assert.equal(kinds(rows),"ma mb mc md me l");assert.equal(rows.at(-1).empty,true);assert.equal(threadRows(messages,{cutoff}).find(row => row.kind === "linha").empty,false);
  assert.equal(emptyAfterCut(last),"Nada registrado depois do corte: o cliente segue esperando.");assert.equal(emptyAfterCut(cutoff),"Nada registrado depois do corte.");
  // A line before every message goes first.
  assert.equal(kinds(threadRows(messages,{cutoff:{at:ago(120),answered:true,repliedAt:ago(74)}})),"l ma mb mc md me");
  // Without lines, only its messages, as today.
  assert.equal(kinds(threadRows(messages)),"ma mb mc md me");assert.ok(threadRows(messages).every(row => row.impact === false));
  // A mark and the line at the same instant: the mark first.
  assert.equal(threadRows([message("a",5)],{marks:[{start:ago(8),cutAt:ago(6)}],cutoff:{at:ago(6),answered:false,repliedAt:null}}).map(row => row.kind[0]).join(""),"clm");
});
test("the words are those of the V1", () => {
  const cutoff = {habit:"Primeiro retorno da loja: cerca de 5 minutos."};
  assert.equal(impactText(cutoff),"Primeiro retorno da loja: cerca de 5 minutos. Depois desta linha é onde a Zoe gera impacto.");
  assert.equal(pillLabel({cutAt:ago(2)},480),"Ponto de corte às " + clock(ago(2)) + ": 8 h de conversa, quanto duravam as que não fechavam. A partir daqui, venda com a Zoe.");
});
test("the card says each number in one phrase, and nothing without the API", () => {
  const snapshot = {period:{from:"2026-11-17",to:"2026-11-24"},cut:{minutes:480,status:"fixo",revision:3,fixedAt:"2026-11-04",measuredAt:now,median:420,p75:600,minSample:30,
    basis:{from:"2026-10-05",to:"2026-11-04",silenceHours:24,contacts:70,conversations:48,resumed:20,resumedByCustomer:8}},
    split:{conversations:48,abandoned:42,seller:42,customer:16},credit:{zoe:{sales:3,cents:187500},team:{sales:1,cents:42000},unknown:{sales:0,cents:0}}};
  const text = cardText(snapshot);
  assert.deepEqual([text.tag,text.usual,text.neverBack,text.period],["fixado em 04/11","8 h",42,"vendas de 17/11 a 24/11"]);
  assert.deepEqual([text.zoe.label,text.zoe.value,text.team.label,text.team.value],["3 vendas recuperadas depois do corte","R$ 1.875","1 venda fechada antes do corte","R$ 420"]);
  assert.equal(text.split.title,"Das 48 conversas que pararam sem venda antes da Zoe:");assert.deepEqual([text.split.abandoned,text.split.seller,text.split.customer],["42% abandonadas","42% o vendedor retomou","16% o cliente voltou sozinho"]);
  assert.match(text.how,/^O ponto de corte é 8 h: é quanto durava, em média, uma conversa desta empresa que terminava sem venda/);assert.match(text.how,/Medido em 48 conversas de 05\/10 a 04\/11, antes da Zoe; 42% delas foram abandonadas/);
  const provisional = cardText({...snapshot,cut:{...snapshot.cut,status:"provisorio",basis:{...snapshot.cut.basis,conversations:12}}});
  assert.equal(provisional.tag,"provisório · 12 conversas");assert.equal(provisional.provisional,true);
  assert.equal(cardText({...snapshot,cut:{...snapshot.cut,status:"provisorio",basis:{...snapshot.cut.basis,conversations:0}}}).tag,"sem histórico antes da Zoe");
  const single = cardText({...snapshot,credit:{zoe:{sales:1,cents:62500},team:{sales:0,cents:0},unknown:{sales:0,cents:0}}});
  assert.equal(single.zoe.label,"1 venda recuperada depois do corte");assert.equal(single.team.label,"0 vendas fechadas antes do corte");
  // No credit, no split and no cut: only what exists.
  const bare = cardText({...snapshot,credit:null,split:null});assert.equal(bare.zoe,null);assert.equal(bare.split,null);assert.equal(bare.neverBack,null);assert.equal(bare.period,null);assert.doesNotMatch(bare.how,/delas foram abandonadas/);
  assert.equal(cardText({period:snapshot.period,cut:null,split:null,credit:null}),null);
  // The 100%.
  assert.equal(snapshot.split.abandoned + snapshot.split.seller + snapshot.split.customer,100);
});

test("the mark of a row says it passed and whether anyone answered", () => {
  assert.equal(markText({answered:false}),"Passou do tempo · esperando");
  assert.equal(markText({answered:true}),"Passou do tempo · respondida");
});
test("the pill of the cut says the day when the conversation goes from one day to the next", () => {
  const cycle = {cutAt:"2026-11-21T16:22:00.000Z"};
  assert.equal(pillText(cycle),"Ponto de corte · 13:22");
  assert.equal(pillText(cycle,true),"Ponto de corte · 21/11 · 13:22");
  assert.match(pillLabel(cycle,480),/^Ponto de corte às 13:22: 8 h de conversa, quanto duravam as que não fechavam\. A partir daqui, venda com a Zoe\.$/);
  assert.match(pillLabel(cycle,480,"Zoe",true),/^Ponto de corte em 21\/11 às 13:22: 8 h de conversa/);
  const at = (day, hour) => ({at:"2026-11-" + day + "T" + hour + ":00:00.000Z"});
  assert.equal(spansDays([at("20","14"),at("20","18")]),false);
  assert.equal(spansDays([at("20","14"),at("21","16")]),true);
  assert.equal(spansDays([at("20","14")]),false);
  assert.equal(spansDays([at("20","23"),at("21","01")]),false,"o dia é o de Brasília: 20h e 22h de lá são o mesmo dia");
  assert.equal(spansDays([at("20","23"),at("21","04")]),true);
});
test("the periods of the card are the ones the API accepts", () => {
  assert.deepEqual(periods,[7,15,30,60,90]);
  assert.deepEqual(periods.map(periodLabel),["7 dias","15 dias","30 dias","60 dias","90 dias"]);
});
test("the summary of the conversation says whose sale it was, or which side of the cut it is on", () => {
  const cycle = {start:ago(98), cutAt:ago(90)}, cut = (credit, cycles = [cycle]) => ({minutes:480, cycles, credit});
  const credit = (by, sale) => ({by, saleAt:ago(sale), markedAt:ago(sale - 1), cycleStart:ago(98), cutAt:ago(90)});
  const at = (cutPoint, hours = 0) => summaryText(cutPoint, ago(hours));
  assert.deepEqual([at(cut(credit("zoe",73))).title, at(cut(credit("zoe",73))).tone, at(cut(credit("zoe",73))).when], ["Ganho com a Zoe","green","corte " + clock(ago(90))]);
  assert.deepEqual([at(cut(credit("team",95))).title, at(cut(credit("team",95))).tone],["Ganho da equipe","gray"]);
  assert.equal(at(cut(credit("zoe",73))).title.replace("Zoe","Ana"),"Ganho com a Ana");
  assert.equal(summaryText(cut(credit("zoe",73)),ago(0),"Ana").title,"Ganho com a Ana");
  assert.deepEqual([at(cut(null)).title, at(cut(null)).tone, at(cut(null)).when],["Depois do corte","green","corte " + clock(ago(90))],"sem venda e passado do corte");
  const before = at(cut(null,[{start:ago(10), cutAt:ago(-2)}]));
  assert.deepEqual([before.title, before.tone, before.when],["Antes do corte","gray","corte em 2 h"],"ainda não chegou ao corte");
  assert.deepEqual([at(cut(credit("unknown",73))).title, at(cut(credit("unknown",73))).tone],["Depois do corte","gray"],"sem saber de quem é, só diz de que lado do corte está");
  assert.equal(at(cut(null,[])),null,"sem ciclo, nada");
  assert.equal(summaryText(null,ago(0)),null,"sem o corte da API, nada");
  assert.match(at(cut(null)).explain,/^Ponto de corte: 8 h de conversa\. É quanto duravam, em média, as conversas desta empresa que não fecharam\. Uma venda depois dele conta com a Zoe, quem quer que tenha mandado a mensagem\.$/);
});
