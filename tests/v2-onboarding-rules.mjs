// The rules of the onboarding that need no screen: names, the week, the result and the reading.
import assert from "node:assert/strict";
import {test} from "node:test";
import {initials, presence, tooLong} from "../lib/onboarding-names.mjs";
import {closedExample, groupsOf, hoursGrid, hoursLine, openStretches, simpleHours} from "../lib/onboarding-week.mjs";
import {contactName, firstName, lastMessages, resultView, valueOf, waitsForAnswer, wavePath, when} from "../lib/onboarding-result.mjs";
import {currentReading, finishedReading, readingLines, readingPace, readingView} from "../lib/onboarding-reading.mjs";
import {segmentLabel, segmentOf, segments, segmentSaid} from "../lib/onboarding-segments.mjs";
import {daySpan, hoursData, profileIssue, suggestedHours, wholeDay} from "../lib/company-profile.mjs";

const week = fn => suggestedHours().days.map((day,i) => ({...day,...fn?.(i)}));
test("initials come from words only", () => {
  for (const [name,letters] of [["Aurora Casa","ac"],["Aurora","a"],["  Móveis da Ana ","ma"],["🛋️ Aurora ✨ Casa","ac"],["3 Irmãos","i"],["Élan & Filhos","éf"],["@loja","l"],["***",""],["",""]])
    assert.equal(initials(name),letters,name);
});
test("one field takes the site or the Instagram", () => {
  assert.deepEqual(presence("@aurora.casa"),{instagram:"@aurora.casa"});assert.deepEqual(presence("auroracasa"),{instagram:"@auroracasa"});
  assert.deepEqual(presence("instagram.com/auroracasa"),{instagram:"@auroracasa"});assert.deepEqual(presence("aurora.com.br"),{website:"https://aurora.com.br"});
  assert.ok(presence("aurora casa loja").error);assert.deepEqual(presence("  "),{});
});
test("the week shows one line before and four after, never less than twelve", () => {
  const grid = hoursGrid(week());
  assert.equal(grid.from,7);assert.equal(grid.to,22);assert.equal(grid.rows.length,15);assert.deepEqual(grid.open,[true,true,true,true,true,false,false]);
  assert.deepEqual(grid.rows.find(row => row.hour === 8).cells[0],[[0,1]]);assert.deepEqual(grid.rows.find(row => row.hour === 18).cells[0],[]);
  assert.equal(hoursGrid(week(() => ({start:"10:00",end:"12:00"}))).rows.length,12);
  const none = hoursGrid(week(() => ({open:false})));assert.ok(none.rows.length >= 12);assert.ok(none.rows.every(row => row.cells.every(cell => cell.length === 0)));
  const late = hoursGrid(week(() => ({start:"20:00",end:"23:30"})));assert.equal(late.to,24);assert.ok(late.rows.length >= 12);
});
test("half an hour paints half a cell, and a break opens a gap", () => {
  const grid = hoursGrid(week(() => ({start:"08:30",end:"17:30",pause:true,pauseStart:"12:00",pauseEnd:"13:30"})));
  const cell = hour => grid.rows.find(row => row.hour === hour).cells[0];
  assert.deepEqual(cell(8),[[.5,1]]);assert.deepEqual(cell(17),[[0,.5]]);assert.deepEqual(cell(12),[]);assert.deepEqual(cell(13),[[.5,1]]);
});
test("closing before opening is the next day, and the picture says so", () => {
  const turn = openStretches(week(i => ({open:i === 4 || i === 6,start:"18:00",end:"02:00"})));
  assert.deepEqual(turn,[[[0,120]],[],[],[],[[1080,1440]],[[0,120]],[[1080,1440]]],"Domingo vira para segunda");
  assert.deepEqual(hoursGrid(week(i => ({open:i === 4,start:"18:00",end:"02:00"}))).open,[false,false,false,false,true,false,false],"O dia aberto é o que abre");
  assert.deepEqual(openStretches(week(() => ({...wholeDay,open:true})))[0],[[0,1440]]);assert.equal(hoursGrid(week(() => ({...wholeDay,open:true}))).rows.length,24);
  // The night meets the morning: one stretch. A break after midnight opens a gap on the next day.
  assert.deepEqual(openStretches(week(i => ({open:i < 2,start:"08:00",end:i ? "18:00" : "08:00".replace("08","07")})))[1],[[0,420],[480,1080]]);
  assert.deepEqual(openStretches(week(i => ({open:i === 0,start:"18:00",end:"02:00",pause:true,pauseStart:"00:30",pauseEnd:"01:00"}))).slice(0,2),[[[1080,1440]],[[0,30],[60,120]]]);
  assert.equal(hoursLine({days:week(i => ({start:"18:00",end:"02:00"}))}),"Segunda a sexta, 18h às 2h");assert.equal(hoursLine({days:week(() => ({...wholeDay,open:true}))}),"Segunda a domingo, 24 horas");
});
test("the rule of the hours is the one of the API", () => {
  const of = part => ({timezone:"America/Sao_Paulo",days:week(() => ({open:true,...part}))}), issue = part => profileIssue("hours",hoursData(of(part)),true);
  for (const part of [{},{start:"18:00",end:"02:00"},{start:"18:00",end:"00:00"},{start:"00:00",end:"24:00"},{start:"23:59",end:"00:00"},{start:"18:00",end:"02:00",pause:true,pauseStart:"23:30",pauseEnd:"00:30"},{start:"18:00",end:"02:00",pause:true,pauseStart:"01:00",pauseEnd:"02:00"}]) assert.equal(issue(part),null,JSON.stringify(part));
  for (const part of [{start:"24:00",end:"08:00"},{start:"08:00",end:"24:30"},{start:"",end:"18:00"},{start:"08:00",end:""},{start:"25:00",end:"26:00"},{pause:true,pauseStart:"12:00",pauseEnd:"12:00"},{pause:true,pauseStart:"07:00",pauseEnd:"07:30"},{start:"18:00",end:"02:00",pause:true,pauseStart:"01:30",pauseEnd:"02:30"},{start:"18:00",end:"02:00",pause:true,pauseStart:"00:30",pauseEnd:"23:30"}]) assert.ok(issue(part),JSON.stringify(part));
  assert.match(issue({start:"08:00",end:"08:00"}).message,/não podem ser iguais/);
  // Where the setup is off in the API, the rule is the one of always.
  for (const part of [{start:"18:00",end:"02:00"},{start:"00:00",end:"24:00"},{start:"08:00",end:"08:00"}]) assert.ok(profileIssue("hours",hoursData(of(part))),JSON.stringify(part));
  assert.equal(profileIssue("hours",hoursData(of({start:"08:00",end:"23:30"}))),null);
  for (const [start,end] of [["08:00","08:00"],["","18:00"],["25:00","26:00"],["24:00","02:00"]]) {
    assert.equal(daySpan({open:true,start,end}),null);assert.ok(openStretches(week(() => ({open:true,start,end}))).every(stretches => stretches.length === 0),start + " " + end);}
});
test("a second shift entered as a break points to that day's interval", () => {
  const draft = suggestedHours();
  const day = draft.days[1];
  const issue = () => profileIssue("hours",hoursData(draft),true);
  Object.assign(day,{start:"09:00",end:"12:00",pause:true,pauseStart:"14:00",pauseEnd:"18:00"});
  const problem = issue();
  assert.equal(problem.field,"ter");
  assert.equal(problem.pause,true);
  assert.match(problem.message,/intervalo de terça.*dentro do expediente/);
  Object.assign(day,{end:"18:00",pauseStart:"12:00",pauseEnd:"14:00"});
  assert.equal(issue(),null);
  day.start="";
  assert.ok(!issue().pause);
});
test("what the person picks has a place in the list of the API", () => {
  const ids = ["varejo","moda","alimentacao","saude","beleza","automotivo","imoveis","construcao","educacao","servicos","tecnologia","outro"];
  assert.equal(new Set(segments.map(item => item.value)).size,segments.length);
  for (const {value} of segments) {
    const sent = segmentOf(value);assert.ok(ids.includes(sent.id),value);assert.ok(sent.text === undefined || (sent.text.length >= 2 && sent.text.length <= 60));
    assert.equal(segmentLabel({text:null,...sent}),value);assert.ok(segmentSaid(value).length > 2);
  }
  for (const id of ids) assert.ok(segmentLabel({id,text:null}),id);assert.equal(segmentOf(""),null);assert.equal(segmentLabel(null),"");assert.equal(segmentLabel({id:"outro",text:"Piscinas"}),"Piscinas");
});
test("the example of Saturday never contradicts the hours", () => {
  assert.equal(closedExample(week()).from,"segunda, às 8h");assert.equal(closedExample(week(i => ({open:true,end:"20:00"}))).from,"domingo, às 8h");
  assert.equal(closedExample(week(i => ({open:true,end:"23:00"}))),null);
  assert.equal(closedExample(week(() => ({open:false}))),null);assert.equal(closedExample(week(i => ({open:i === 2,start:"09:30"}))).from,"quarta, às 9h30");
  assert.equal(closedExample(week(i => ({open:i === 5,start:"08:00",end:"12:00"}))).from,"sábado, às 8h");
});
test("the hours read in one line", () => {
  assert.equal(hoursLine({days:week()}),"Segunda a sexta, 8h às 18h");assert.equal(hoursLine({days:week(i => ({open:i !== 6,end:i === 5 ? "12:00" : "18:00"}))}),"Segunda a sexta, 8h às 18h; Sábado, 8h às 12h");
  assert.equal(hoursLine({days:week(() => ({open:false}))}),"");assert.equal(groupsOf(week()).length,2);
  assert.deepEqual(simpleHours({days:week()}),{start:"08:00",end:"18:00",days:[true,true,true,true,true,false,false]});assert.equal(simpleHours({days:week(i => ({end:i === 4 ? "17:00" : "18:00"}))}),null);
});
test("the result says what the API says", () => {
  const marina = {id:"1",title:"5587",displayName:"Marina Costa",summary:"x",value:{amountCents:389000,basis:"quoted",evidenceIds:["m5"]}};
  // Today: only what was read. The count of opportunities is another thing and never becomes "to recover".
  const today = resultView({conversations:148,opportunities:12},[{id:"1",title:"Marina Costa",summary:"x"}]);
  assert.equal(today.kind,"read");assert.equal(today.title,"A Zoe leu 148 conversas.");assert.deepEqual(today.waves,[]);assert.equal(today.action,"Abrir as conversas");assert.equal(today.total,null);
  assert.equal(resultView({conversations:1}).title,"A Zoe leu 1 conversa.");assert.equal(resultView({}).title,"A primeira leitura terminou.");assert.equal(resultView({}).action,"Abrir conversas");
  assert.equal(resultView({recoverable:0}).kind,"none");assert.equal(resultView({recoverable:1}).title,"Uma venda ainda está na mesa.");
  assert.equal(resultView({recoverable:2}).title,"Duas vendas ainda estão na mesa.");assert.equal(resultView({recoverable:12}).title,"Doze vendas ainda estão na mesa.");assert.equal(resultView({recoverable:1480}).title,"1.480 vendas ainda estão na mesa.");
  const counted = resultView({recoverable:12,conversations:148,open:23},[marina]);
  assert.equal(counted.kind,"count");assert.equal(counted.total,null,"Nada é somado na tela");assert.deepEqual(counted.waves.map(wave => wave.label),["Conversas lidas","Ainda abertas","Para recuperar"]);assert.equal(counted.under,undefined);
  const partial = resultView({recoverable:12,valuedRecoverable:9,recoverableCents:"1842000"},[marina]);
  assert.equal(partial.total,"1842000");assert.equal(partial.under,"Com preço em 9 das 12 conversas.");
  assert.equal(resultView({recoverable:12,valuedRecoverable:12,recoverableCents:"1842000"}).under,"A soma dos preços que a sua equipe passou e ficaram sem desfecho.");
  // A sum that does not say how much it covers is not shown.
  for (const extra of [{},{valuedRecoverable:0},{valuedRecoverable:13},{valuedRecoverable:"9"}]) assert.equal(resultView({recoverable:12,recoverableCents:"1842000",...extra}).total,null);
  assert.equal(resultView({recoverable:1,valuedRecoverable:1,recoverableCents:1842000}).total,"1842000","O relatório traz número");
  for (const value of ["-1","0","1.5",-1,0,1.5,null]) assert.equal(resultView({recoverable:1,valuedRecoverable:1,recoverableCents:value}).total,null);
  assert.equal(partial.action,"Abrir a conversa com Marina","Sem a API dizer que dá para responder, abre");assert.equal(partial.answer,"Responder a Marina");assert.equal(resultView({recoverable:3},[{id:"1",title:"Marina Costa",summary:"x"}]).action,"Abrir a primeira conversa","Sem displayName, sem nome no botão");
  assert.equal(resultView({recoverable:3}).action,"Abrir o Radar");assert.equal(resultView({recoverable:3},[{...marina,suggestedReply:" Oi "}]).reply,"Oi");
});
test("a raw identifier is never a name", () => {
  for (const [item,name] of [[{title:"184467@lid"},"Contato sem nome"],[{title:"5587@s.whatsapp.net"},"Contato sem nome"],[{title:""},"Contato sem nome"],[{},"Contato sem nome"],[{title:"184467@lid",displayName:"Marina"},"Marina"],[{title:"Marina Costa"},"Marina Costa"],[{title:"+55 87 90000-0034"},"+55 87 90000-0034"],[{title:"Marina Costa",displayName:null},"Contato sem nome"],[{title:"5587900000034",displayName:" "},"Contato sem nome"]])
    assert.equal(contactName(item),name);
});
test("a price only exists when the API read one", () => {
  for (const [value,cents] of [[{amountCents:389000},"389000"],[{amountCents:"389000"},"389000"],[null,null],[undefined,null],[{amountCents:0},null],[{amountCents:-1},null],[{amountCents:1.5},null],[{amountCents:"x"},null],[{},null]]) assert.equal(valueOf({value}),cents);
  assert.equal(valueOf(null),null);assert.equal(resultView({recoverable:2},[{id:"1",title:"a",summary:"x",valueCents:"5"}]).items?.[0]?.value ?? null,null,"O campo antigo não vale");
});
test("the end of a conversation is both sides, in order, with the last word of the customer marked", () => {
  const at = n => new Date(Date.UTC(2026,10,20,12,n)).toISOString(), said = (n, direction, text, externalId = "m" + n) => ({externalId,direction,text,occurredAt:at(n)});
  const evidence = [said(2,"outbound","b"),said(1,"inbound","a"),said(3,"inbound"," c "),said(4,"outbound","d"),said(5,"inbound","e"),said(6,"outbound","f"),said(7,"inbound"," ")];
  assert.deepEqual(lastMessages({evidence}).map(m => [m.text,m.me,m.mark]),[["b",true,false],["c",false,false],["d",true,false],["e",false,true],["f",true,false]]);
  // What was sent from here counts once, and the customer's last word is not the last message when the team already answered.
  const sent = [{id:"s1",providerMessageId:"m6",status:"sent",text:"f",createdAt:at(6)},{id:"s2",status:"sent",text:"g",createdAt:at(8)}];
  assert.deepEqual(lastMessages({evidence},sent,3).map(m => [m.text,m.me,m.mark]),[["e",false,true],["f",true,false],["g",true,false]]);
  for (const value of [null,{},{evidence:[]},{evidence:[said(1,"inbound","  ")]},{evidence:[{...said(1,"inbound","x"),occurredAt:"ontem"}]}]) assert.deepEqual(lastMessages(value,null),[]);
  assert.ok(lastMessages({evidence:[said(1,"outbound","c")]}).every(m => !m.mark));
  assert.match(when(at(0),Date.parse(at(0)) + 86_400_000),/\d{2}:\d{2}/);assert.match(when(at(0),Date.parse(at(0)) + 9 * 86_400_000),/^20\/11/);
});
test("who waits for an answer is said by the API, and without it by the last word of the conversation", () => {
  assert.equal(waitsForAnswer({waitingSince:"2026-11-20T10:00:00Z"},[]),true);assert.equal(waitsForAnswer({waitingSince:null},[{me:false}]),false,"A API vale mais");
  assert.equal(waitsForAnswer({},[{me:true},{me:false}]),true);assert.equal(waitsForAnswer({},[{me:false},{me:true}]),false);assert.equal(waitsForAnswer({},[]),false);assert.equal(waitsForAnswer(null,[]),false);
});
test("a name over the limit is told, never cut", () => {
  assert.equal(tooLong("a".repeat(50),50),"");assert.equal(tooLong("a".repeat(61),50),"Use até 50 caracteres. Este tem 61.");assert.equal(tooLong(" " + "ã".repeat(50) + " ",50),"");
});
test("a first name is a name", () => {
  for (const [title,name] of [["Marina Costa","Marina"],["João","João"],["D'Ávila Neto","D'Ávila"],["+55 11 9","null"],["9 de julho","null"],["",  "null"],["A","null"]]) assert.equal(String(firstName(title)),name,title);
});
test("the wave has no invalid point", () => {
  for (const values of [[148,12],[148,61,23,12],[1,1],[0,0],[5]]) assert.doesNotMatch(wavePath(values,900,240),/NaN|Infinity/);
});
test("a reading only counts what came with a total", () => {
  const reading = value => readingView({reading:{actions:[],hold:null,...value}});
  assert.equal(reading({stage:"reading"}).progress,null);assert.equal(reading({stage:"reading",read:5}).progress,null);assert.equal(reading({stage:"reading",read:5,total:0}).progress,null);
  assert.equal(reading({stage:"reading",read:9,total:5}).progress,null);assert.equal(reading({stage:"reading",read:52,total:148}).progress.label,"52 de 148 conversas");assert.equal(reading({stage:"history",read:5,total:9}).progress,null,"Só em leitura");
  assert.equal(readingView({reading:null}).kind,"queued");assert.equal(reading({stage:"waiting"}).kind,"queued");assert.equal(reading({stage:"history"}).kind,"running");
  assert.deepEqual(reading({stage:"reading"}).trail.map(item => [item.label,item.state]),[["Receber o histórico do celular","done"],["Ler as conversas","current"]]);assert.equal(reading({stage:"radar",report:{conversations:1}}).text,"1 conversa lida.");
  for (const stage of ["waiting","history","reading"]) assert.doesNotMatch(JSON.stringify(reading({stage})),/e.mail/i,"A API não manda e-mail de leitura pronta");
});
test("a stop says what the API says and only offers what it allows", () => {
  const reading = value => readingView({reading:{hold:null,...value}}), can = (id, available, reason) => ({id,available,...(reason ? {reason} : {})});
  const failed = actions => reading({stage:"failed",error:{code:"evolution_window_limit",message:"Há mensagens demais."},actions});
  assert.equal(failed([can("retry",true)]).action.ask,"retry");assert.equal(failed([can("retry",true)]).text,"Há mensagens demais.");assert.doesNotMatch(JSON.stringify(failed([can("retry",true)])),/evolution/);
  assert.equal(failed([can("retry",false,"line_disconnected")]).action.href,"configurar/whatsapp");assert.equal(failed([can("retry",false,"account")]).action.leave,true);assert.deepEqual(failed([can("retry",true),can("other_line",true)]).choices.map(item => item.id),["other_line"]);
  const empty = (actions, resumesAt) => reading({stage:"empty",resumesAt,actions});
  assert.deepEqual(empty([can("wait_history",true),can("retry",true),can("other_line",true),can("other_period",false,"not_supported")],"2026-11-24T12:00:00Z").choices.map(item => item.id),["wait_history","retry","other_line"]);
  assert.deepEqual(empty([can("wait_history",false,"no_more_tries"),can("retry",false,"account"),can("other_line",false,"line_limit")],null).choices,[]);assert.doesNotMatch(empty([],null).text,/tenta de novo/);
  for (const [hold,title] of [["trial_paused","A leitura está pausada"],["trial_limit","O teste chegou ao limite de leitura"],["paywall","O teste terminou"],["canceled","A conta está cancelada"],["suspended","A conta está suspensa"],["setup","Falta conectar o WhatsApp"],["line_without_member","Ninguém atende por este número"],["line_number_unknown","Falta confirmar o número"],["novo","A leitura está em espera"]])
    assert.equal(reading({stage:"history",hold}).title,title);
  assert.equal(reading({stage:"history",hold:"trial_paused"}).text,"O teste continua valendo.");
});
test("with more than one line, the reading under way comes first and the result stays found", () => {
  const list = [{stage:"empty"},{stage:"radar",report:{conversations:3}},{stage:"reading"},{stage:"failed"}];
  assert.equal(currentReading(list).stage,"reading");assert.equal(currentReading(list.slice(0,2)).stage,"radar");assert.equal(currentReading([{stage:"empty"},{stage:"failed"}]).stage,"failed");assert.equal(currentReading([]),null);assert.equal(currentReading(undefined),null);
  assert.equal(currentReading(list.filter(x=>x.stage!=="reading")).stage,"failed");
  assert.deepEqual(readingLines(list).map(r=>r.value),["Sem conversas","Concluída","Em análise","Erro na análise"]);
  assert.equal(currentReading([{stage:"radar"},{stage:"empty",resumesAt:"later"}]).stage,"empty");
  assert.equal(finishedReading(list).report.conversations,3);assert.equal(finishedReading([{stage:"empty"}]),null);
  assert.equal(readingPace(null),2500);assert.equal(readingPace({stage:"radar"}),null);assert.ok(readingPace({stage:"history",hold:"trial_paused"}) > 10_000);assert.ok(readingPace({stage:"empty"}) > 10_000);
});

// The name of who is behind WhatsApp is not written here: it is the word of nine letters that the older API puts at the start of its codes and sources.
test("os dois nomes do WhatsApp na API dão o mesmo texto e a mesma origem", async () => {
  const {fromWhatsApp, whatsappError} = await import("../lib/whatsapp-names.mjs");
  const old = "ev" + "olution";
  for (const ending of ["unavailable","unconfigured","reconciliation_limit","invalid_response","inconsistent_page","window_limit","instance_mismatch","send_unconfirmed"]) {
    assert.equal(whatsappError("whatsapp_" + ending),ending);assert.equal(whatsappError(old + "_" + ending),ending);
  }
  assert.equal(whatsappError(old + "_algo_novo"),"other");assert.equal(whatsappError("retry_limit"),null);assert.equal(whatsappError("account_suspended"),null);assert.equal(whatsappError(undefined),null);
  assert.ok(fromWhatsApp("whatsapp") && fromWhatsApp(old));assert.ok(!fromWhatsApp("synthetic") && !fromWhatsApp("mixed") && !fromWhatsApp(null) && !fromWhatsApp("whatsappx"));
});
