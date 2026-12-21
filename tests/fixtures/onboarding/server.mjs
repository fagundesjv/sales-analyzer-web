// Local preview of sign-up, setup and pending steps. Synthetic people, in-memory, no provider and no e-mail.
import {createServer} from "node:http";
import {randomBytes, randomUUID} from "node:crypto";
import {deflateSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {json,startFixtureWeb} from "../web-bff.mjs";
import {createAdmin, staffLogins, totp} from "./admin.mjs";
import {previewLogin} from "./preview-login.mjs";
import {filterConversations} from "../conversation-filters.mjs";
import {overview} from "../overview.mjs";
const qr=createRequire(import.meta.url)("qrcode-generator");

const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc=bytes=>{let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
function chunk(type,data){const head=Buffer.alloc(8);head.writeUInt32BE(data.length);head.write(type,4);const tail=Buffer.alloc(4);
  tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4),data])));return Buffer.concat([head,data,tail]);}
export function qrPng(text,scale=6){
  const code=qr(0,"M");code.addData(text,"Byte");code.make();
  const n=code.getModuleCount(),size=n*scale,rows=[];
  for(let y=0;y<size;y++){const row=Buffer.alloc(size+1,255);row[0]=0;for(let x=0;x<size;x++)if(code.isDark(Math.floor(y/scale),Math.floor(x/scale)))row[x+1]=17;rows.push(row);}
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=0;
  return "data:image/png;base64,"+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(Buffer.concat(rows))),chunk("IEND",Buffer.alloc(0))]).toString("base64");
}

const people=["Caio Santos","Luísa Lopes","Davi Souza","Marina Lima"].map(name=>({id:randomUUID(),name}));
// What a company already has. The API works the steps out of it, and so does this one.
const dayKeys=["seg","ter","qua","qui","sex","sab","dom"];
const hoursOf=(fn=i=>({open:i<5}))=>({timezone:"America/Sao_Paulo",days:Object.fromEntries(dayKeys.map((key,i)=>{const day={open:true,start:"08:00",end:"18:00",pause:false,pauseStart:null,pauseEnd:null,...fn(i)};
  return [key,day.open?{...day,...(day.pause?{}:{pauseStart:null,pauseEnd:null})}:{open:false,start:null,end:null,pause:false,pauseStart:null,pauseEnd:null}];}))});
const filled={segment:{id:"varejo",text:"Móveis e decoração"},instagram:"@auroracasa"};
const setup=(extra)=>({go:"/#configurar",account:{state:"setup"},...extra});
const atHours=(extra)=>setup({...filled,...extra}),atLine=(extra)=>setup({...filled,hours:hoursOf(),go:"/#configurar/whatsapp",team:{contracted:3},lines:true,...extra});
const connected={...filled,hours:hoursOf(),line:"connected"};
const reading=(value,extra)=>({go:"/#configurar/leitura",account:{state:"trial",daysLeft:7},...connected,reading:value,...extra});
const all={...connected,extras:{products:"done",team:"done",internal_numbers:"done"},reading:{stage:"radar",report:{conversations:148}},tours:["resultado"],data:true};
const ready={go:"/#dashboard",...all};
// The cut point: the line of the store's pace on two conversations (one still waiting, one answered), the cut of the company inside the thread and the card.
const cutting={...ready,go:"/#entrada",claims:{cutPoint:true},lines:true};
const ago=hours=>new Date(Date.now()-hours*3600000).toISOString(),dayAgo=days=>ago(days*24).slice(0,10);
const paceHabit="Depois do primeiro retorno, a loja responde em cerca de 5 minutos dentro do expediente.";
const paceOf=i=>i===0?{at:ago(71.9),kind:"continuation",referenceMinutes:5,referenceBy:"business",waitStartedAt:ago(72),repliedAt:null,answered:false,title:"Passou do tempo da loja",habit:paceHabit}:
  i===1?{at:ago(96.9),kind:"continuation",referenceMinutes:5,referenceBy:"business",waitStartedAt:ago(97),repliedAt:ago(74),answered:true,title:"Passou do tempo da loja",habit:paceHabit}:null;
// `sale` says whose the sale of the conversation is: the team's when it was before the cut, the assistant's after it.
const cutOf=(i,sale)=>({minutes:480,cycles:[{start:ago(98),cutAt:ago(90)}],credit:sale?{by:sale === "team" ? "team" : "zoe",saleAt:ago(sale === "team" ? 95 : 73),markedAt:ago(sale === "team" ? 94 : 72),cycleStart:ago(98),cutAt:ago(90)}:null});
// The sales of a longer period are more; the cut of the company is the same for every period.
const cutCard=(a,mode,days=7)=>mode==="vazio"?{period:{from:dayAgo(days),to:dayAgo(0)},cut:null,split:null,credit:null}:
  {period:{from:dayAgo(days),to:dayAgo(0)},cut:{minutes:480,status:mode==="provisorio"?"provisorio":"fixo",revision:3,fixedAt:dayAgo(20),measuredAt:new Date().toISOString(),median:420,p75:600,minSample:30,
    basis:{from:dayAgo(50),to:dayAgo(20),silenceHours:24,contacts:70,conversations:mode==="provisorio"?12:48,resumed:20,resumedByCustomer:8}},
    split:{conversations:mode==="provisorio"?12:48,abandoned:42,seller:42,customer:16},
    credit:a.workspace.role==="manager"?{zoe:{sales:Math.round(3*days/7),cents:Math.round(187500*days/7)},team:{sales:Math.max(1,Math.round(days/7)),cents:Math.round(42000*days/7)},unknown:{sales:0,cents:0}}:{zoe:{sales:Math.max(1,Math.round(days/7)),cents:Math.round(62500*days/7)},team:{sales:0,cents:0},unknown:{sales:0,cents:0}}};
// A blocked account that still has what the first reading found, and who uses it.
const money={reading:{stage:"radar",report:{conversations:148,interested:61,open:23,recoverable:12,recoverableCents:1425000,valuedRecoverable:11}},lines:true};
const teamOf=(extra,size=3)=>({...ready,go:"/#equipe",account:{state:"active"},lines:true,team:{...extra,size}});
const seller=(extra)=>({go:"/#configurar/whatsapp",role:"seller",team:{contracted:3,size:0},lines:true,...extra});
const finished={...all,go:"/#configurar/resultado",account:{state:"trial",daysLeft:7},tours:[]};
const done=(report,extra)=>({...finished,reading:{stage:"radar",report:{conversations:148,...report}},named:true,...extra});
const retry=(available,reason)=>({id:"retry",available,...(available?{}:{reason})}),other={id:"other_line",available:true};
const emptyActions=[{id:"wait_history",available:true},retry(true),other,{id:"other_period",available:false,reason:"not_supported"}];
// Every review state of the three screens, one link each.
export const scenarios={
  "emp":{title:"Setup · empresa",...setup()},
  "emp-longa":{title:"Setup · empresa com nome longo",...setup({company:"Comercial de Móveis Planejados Irmãos Albuquerque"})},
  "emp-zoe":{title:"Setup · empresa, quando o perfil entra na leitura",...setup({claims:{profileContext:true}})},
  "hor":{title:"Setup · horário",...atHours()},
  "hor-conta":{title:"Horário · quando o horário entra na conta",...atHours({claims:{openHours:true}})},
  "hor-sabado":{title:"Horário · aberto no sábado à noite",...atHours({claims:{openHours:true},hours:hoursOf(i=>({open:i!==6,end:"23:00"})),go:"/#configurar/horario"})},
  "hor-meia":{title:"Horário · meia hora e intervalo",...atHours({hours:hoursOf(i=>({start:"08:30",end:i===4?"17:30":"18:30",pause:true,pauseStart:"12:00",pauseEnd:"13:30"})),go:"/#configurar/horario"})},
  "hor-noite":{title:"Horário · vira a noite",...atHours({hours:hoursOf(i=>({open:i>2,start:"18:00",end:"02:00"})),go:"/#configurar/horario"})},
  // Analysis of the sign-up (frequency and period): with the settings key on, the step comes after the hours.
  "ana-padrao":{title:"Análise · escolha",...atHours({hours:hoursOf(),claims:{openHours:true,readingSettings:true},go:"/#configurar/analise"})},
  "ana-piso":{title:"Análise · o porte pede intervalo maior",...atHours({hours:hoursOf(),claims:{openHours:true,readingSettings:true},readingFloor:{minutes:60,reason:"account_size"},go:"/#configurar/analise"})},
  "ana-teste":{title:"Análise · o teste aperta a escolha",...atHours({hours:hoursOf(),claims:{openHours:true,readingSettings:true},readingFloor:{minutes:120,reason:"trial_limit"},readingSaved:{cadenceMinutes:30,windowDays:30},go:"/#configurar/analise"})},
  "uso-sinal":{title:"Uso · o sinal da aba",...ready,claims:{usage:true},lines:true,go:"/#dashboard"},
  "leitura-completa":{title:"Leitura completa · os campos da V1",...ready,lines:true,analysis:"ready",go:"/#entrada"},
  "leitura-anterior":{title:"Leitura completa · leitura anterior",...ready,lines:true,analysis:"pending",go:"/#entrada"},
  "uso-foco":{title:"Uso · a rodada de foco na tela",...ready,claims:{usage:true},lines:true,go:"/#entrada"},
  "uso-sinal-limite":{title:"Uso · abas demais",...ready,claims:{usage:true},pulseLimit:true,lines:true,go:"/#dashboard"},
  "uso-sinal-desligado":{title:"Uso · sem a chave",...ready,lines:true,go:"/#dashboard"},
  // Visão geral da Zoe: a fila cheia em dois WhatsApps (nomes inventados), para ver o palco, a faixa e a fila andando.
  "zoe-visao":{title:"Visão geral · a Zoe lendo a fila",...ready,lines:true,analysis:"ready",fila:true,go:"/#visao"},
  "ana-ajustes":{title:"Análise · Configuração da Zoe",...ready,claims:{readingSettings:true},readingFloor:{minutes:120,reason:"off_hours"},readingSaved:{cadenceMinutes:30,windowDays:60},lines:true,go:"/#config-zoe"},
  "ana-ajustes-vendedor":{title:"Análise · Configuração da Zoe, vendedor",...ready,role:"seller",claims:{readingSettings:true},readingSaved:{cadenceMinutes:360,windowDays:15},lines:true,go:"/#config-zoe"},
  "hor-24":{title:"Horário · 24 horas",...atHours({hours:hoursOf(()=>({start:"00:00",end:"24:00"})),go:"/#configurar/horario"})},
  "wa-escolha":{title:"Gestor · escolha do WhatsApp",...atLine()},
  "wa-muitos":{title:"Gestor · escolha, 12 acessos",...atLine({team:{contracted:12}})},
  "wa-sem-total":{title:"Gestor · escolha, conta isenta, sem limite de acessos",...atLine({team:{contracted:null}})},
  "wa-direto":{title:"Gestor · sem acessos na API, direto ao código",...atLine({team:undefined})},
  "wa-antigo":{title:"Gestor · conexão de hoje, sem linhas nem acessos",...atLine({team:undefined,lines:false})},
  "wa-lotado":{title:"Gestor · sem acesso livre para quem conecta",...atLine({team:{contracted:0}})},
  "wa-desligado":{title:"Gestor · conexão ainda não disponível",...atLine({selfServe:false,team:undefined})},
  "wa-qr":{title:"Gestor · QR que se renova",...atLine({line:"needs_code"})},
  "wa-preparando":{title:"Gestor · preparando o código",...atLine({line:"provisioning"})},
  "wa-conecta":{title:"Gestor · conecta sozinho em 8 segundos",...atLine({line:"needs_code",connectIn:8})},
  "wa-conectado":{title:"Gestor · conectado",...atLine({line:"connected",account:{state:"trial",daysLeft:7}})},
  "wa-numero":{title:"Gestor · é o mesmo número de antes?",...atLine({line:"connected",numberCheck:"unknown",account:{state:"trial",daysLeft:5}})},
  "wa-conferindo":{title:"Gestor · conferindo o número",...atLine({line:"connected",numberCheck:"checking",account:{state:"trial",daysLeft:5}})},
  "wa-falha":{title:"Gestor · a linha parou",...atLine({line:"unavailable"})},
  "wa-pausado":{title:"Gestor · código expirou",...atLine({line:"expired"})},
  "wa-saiu":{title:"Gestor · WhatsApp desconectado",...atLine({line:"disconnected",first:true,account:{state:"trial",daysLeft:5}})},
  "wa-reconectando":{title:"Gestor · serviço fora, reconectando",...atLine({line:"needs_code",cut:true})},
  "lei-fila":{title:"Leitura · vai começar",...reading({stage:"waiting"})},
  "lei-historico":{title:"Leitura · buscando o histórico",...reading({stage:"history",progress:8})},
  "lei-andamento":{title:"Leitura · em andamento, com contagem e etapa",...reading({stage:"reading",progress:35,read:52,total:148,moves:true})},
  "lei-sem-total":{title:"Leitura · em andamento, sem contagem",...reading({stage:"reading",progress:35})},
  "lei-vazia":{title:"Leitura · sem conversa, tenta sozinha",...reading({stage:"empty",report:{conversations:0},resumesAt:25,actions:emptyActions})},
  "lei-vazia-fim":{title:"Leitura · sem conversa, sem nova tentativa",...reading({stage:"empty",report:{conversations:0},resumesAt:null,actions:[{id:"wait_history",available:false,reason:"no_more_tries"},retry(true),{id:"other_line",available:false,reason:"line_limit"}]})},
  "lei-falhou":{title:"Leitura · falhou",...reading({stage:"failed",error:{code:"reading_failed",message:"Não conseguimos terminar a leitura. Tente de novo."},actions:[retry(true),other]})},
  "lei-demais":{title:"Leitura · mensagens demais",...reading({stage:"failed",error:{code:"whatsapp_window_limit",message:"Há mensagens demais para ler de uma vez. Tente de novo em alguns minutos."},actions:[retry(true),{id:"other_line",available:false,reason:"line_limit"}]})},
  "lei-caiu":{title:"Leitura · WhatsApp desconectou",...reading({stage:"failed",error:{code:"whatsapp_unavailable",message:"O WhatsApp não respondeu. Confira se o celular está com internet e tente de novo."},actions:[retry(false,"line_disconnected"),other]},{line:"disconnected"})},
  "lei-duas":{title:"Leitura · duas linhas, uma pronta",...reading([{stage:"radar",report:{conversations:12,recoverable:2},lineName:"Comercial"},{stage:"reading",progress:20,read:9,total:60,lineName:"Pós-venda"}])},
  "lei-hold-setup":{title:"Leitura · falta o WhatsApp",...reading({stage:"waiting",hold:"setup"})},
  "lei-hold-pausa":{title:"Leitura · testes em pausa",...reading({stage:"history",hold:"trial_paused"},{account:{state:"trial_paused"}})},
  "lei-hold-limite":{title:"Leitura · limite do teste",...reading({stage:"waiting",hold:"trial_limit"},{account:{state:"trial_limit"}})},
  "lei-hold-teste":{title:"Leitura · teste terminou",...reading({stage:"waiting",hold:"paywall"})},
  "lei-hold-cancelada":{title:"Leitura · conta cancelada",...reading({stage:"waiting",hold:"canceled"})},
  "lei-hold-suspensa":{title:"Leitura · conta suspensa",...reading({stage:"waiting",hold:"suspended"})},
  "lei-concluida":{title:"Leitura · concluída",...reading({stage:"radar",report:{conversations:148}})},
  "res":{title:"Resultado · mínimo, sem contagem na API",...done({},{named:false})},
  "res-mudo":{title:"Resultado · mínimo, sem mensagem",...done({},{named:false,mute:true})},
  "res-vazio":{title:"Resultado · mínimo, sem conversa no Radar",...done({},{named:false,only:0})},
  "res-contagem":{title:"Resultado · com contagem, sem valor",...done({recoverable:12,interested:61,open:23})},
  "res-valor":{title:"Resultado · completo, valor parcial",...done({recoverable:12,valuedRecoverable:9,recoverableCents:1842000,interested:61,open:23},{valued:"parcial"})},
  "res-total":{title:"Resultado · completo, valor de todas",...done({recoverable:12,valuedRecoverable:12,recoverableCents:1842000,interested:61,open:23},{valued:true})},
  "res-sem-prova":{title:"Resultado · soma sem dizer quantas cobre",...done({recoverable:12,recoverableCents:1842000,interested:61,open:23},{valued:true})},
  "res-sem-valor":{title:"Resultado · valor ligado, nenhum confirmado",...done({recoverable:12,valuedRecoverable:0,recoverableCents:null,interested:61,open:23},{valued:"nenhum"})},
  "res-grande":{title:"Resultado · valor de 7 dígitos",...done({conversations:1480,recoverable:48,valuedRecoverable:48,recoverableCents:184200050,interested:610,open:230},{valued:true})},
  "res-uma":{title:"Resultado · uma venda",...done({recoverable:1,valuedRecoverable:1,recoverableCents:389000},{valued:true,only:1})},
  "res-sem-nome":{title:"Resultado · primeira conversa sem nome",...done({recoverable:12,interested:61,open:23},{unnamed:true})},
  "res-resposta":{title:"Resultado · com resposta pronta, se existir",...done({recoverable:12,valuedRecoverable:12,recoverableCents:1842000,interested:61,open:23},{valued:true,replies:true})},
  "res-sem-envio":{title:"Resultado · responder pela tela desligado",...done({recoverable:12,interested:61,open:23},{noAnswer:true})},
  "res-zero":{title:"Resultado · nenhuma venda em risco",...done({recoverable:0})},
  "res-zero-agenda":{title:"Resultado · nenhuma venda em risco, agenda ligada",...done({recoverable:0},{scheduled:true})},
  "res-espera":{title:"Resultado · a primeira espera resposta, pela API",...done({recoverable:12,interested:61,open:23},{claims:{openHours:true}})},
  "res-sem-espera":{title:"Resultado · a primeira não espera resposta",...done({recoverable:12,interested:61,open:23},{claims:{openHours:true},theirs:true})},
  "res-dash":{title:"Dashboard · resultado esperando",...done({recoverable:12},{go:"/#dashboard"})},
  "res-dash-min":{title:"Dashboard · resultado esperando, sem contagem na API",...done({},{go:"/#dashboard",named:false})},
  "conta-ultimo":{title:"Conta · último dia de teste",...ready,account:{state:"trial",daysLeft:0}},
  "conta-pausa":{title:"Conta · testes em pausa",...ready,account:{state:"trial_paused"}},
  "conta-limite":{title:"Conta · limite do teste",...ready,account:{state:"trial_limit"}},
  "conta-atraso":{title:"Conta · pagamento em atraso",...ready,account:{state:"past_due",graceEndsAt:"grace"}},
  "conta-voltou":{title:"Conta · reativada",...ready,account:{state:"active",reactivatedAt:"2026-11-23T10:00:00Z"}},
  "corte-lista":{title:"Corte · lista e Radar com a marca e o filtro",...cutting},
  "corte-vendedor":{title:"Corte · vendedor",...cutting,role:"seller",line:"connected"},
  "corte-dash":{title:"Corte · Dashboard com o card",...ready,claims:{cutPoint:true},lines:true},
  "corte-prov":{title:"Corte · card provisório",...ready,claims:{cutPoint:true},lines:true,cutCard:"provisorio"},
  "corte-vazio":{title:"Corte · sem corte medido",...ready,claims:{cutPoint:true},lines:true,cutCard:"vazio"},
  "corte-ganho":{title:"Corte · conversa com venda depois do corte",...cutting,credit:"zoe"},
  "corte-ganho-equipe":{title:"Corte · conversa com venda antes do corte",...cutting,credit:"team"},
  "corte-lento":{title:"Corte · trocar o período demora",...ready,claims:{cutPoint:true},lines:true,slowCut:true},
  "corte-desligado":{title:"Corte · chave desligada",...cutting,claims:{}},
  // The company the team sees through the support session: a manager (or a seller) with the data of a working company.
  "termos-gestor":{title:"Termos · gestor de empresa aberta pela equipe",...ready,team:{contracted:5,size:3},account:{state:"active"},termsPending:true},
  "termos-vendedor":{title:"Termos · vendedor de empresa aberta pela equipe",...ready,role:"seller",account:{state:"active"},termsPending:true},
  "suporte":{title:"Suporte · empresa vista pela equipe",...ready,lines:true,team:{contracted:5,size:3},account:{state:"active"}},
  "pay-gestor":{title:"Paywall · gestor",...ready,...money,team:{contracted:5,size:3},account:{state:"paywall"}},
  "pay-sem-ganho":{title:"Paywall · gestor, sem ganho confirmado",...ready,account:{state:"paywall"},noWins:true},
  "pay-so-lidas":{title:"Paywall · só conversas lidas",...ready,account:{state:"paywall"},noWins:true,noFinds:true},
  "pay-venceu":{title:"Paywall · plano vencido",...ready,...money,team:{contracted:4,size:3},account:{state:"paywall",paidThrough:"past"}},
  "pay-negado":{title:"Paywall · sem teste e sem plano",...ready,lines:true,team:{contracted:5,size:3},account:{state:"paywall",denied:true}},
  "pay-vendedor":{title:"Paywall · vendedor",...ready,role:"seller",account:{state:"needs_manager"}},
  "pay-cancelada":{title:"Paywall · conta cancelada",...ready,...money,team:{contracted:4,size:3},account:{state:"canceled"}},
  "pay-suspensa":{title:"Conta suspensa",...ready,account:{state:"suspended"}},
  "pay-contratar":{title:"Contratar acessos",...ready,go:"/#acesso",account:{state:"paywall"},team:{contracted:0}},
  "eq-livre":{title:"Equipe · 3 de 5 acessos",...teamOf({contracted:5,pending:1})},
  "eq-ultimo":{title:"Equipe · um lugar livre",...teamOf({contracted:5})},
  "eq-isenta":{title:"Equipe · conta isenta, sem limite",...teamOf({contracted:null,pending:1})},
  "eq-passou":{title:"Equipe · passou do contratado",...teamOf({contracted:2,pending:1})},
  "eq-pendente":{title:"Equipe · remover com o WhatsApp sem responder",...teamOf({contracted:5,slow:true})},
  "eq-cheia":{title:"Equipe · sem acesso livre, com convite",...teamOf({contracted:4,pending:1})},
  "eq-lotada":{title:"Equipe · sem acesso livre",...teamOf({contracted:3,pending:0})},
  "eq-grande":{title:"Equipe · 42 pessoas",...teamOf({contracted:60,pending:3},42)},
  "ven-escolha":{title:"Vendedor · próprio ou liberado",...seller({open:["Comercial","Pós-venda"]})},
  "lin-vendedor-novo":{title:"WhatsApps · vendedor sem número",...seller({go:"/#whatsapps",open:["Pós-venda"]})},
  "ven-nenhum":{title:"Vendedor · nenhum número liberado",...seller()},
  "ven-cheio":{title:"Vendedor · empresa sem vaga de número",...seller({open:["Comercial"],create:"line_limit"})},
  "ven-qr":{title:"Vendedor · QR do próprio número",...seller({line:"needs_code",open:["Comercial"]})},
  "ven-saiu":{title:"Vendedor · próprio número desconectado",...seller({line:"disconnected",first:true})},
  "ven-entrou":{title:"Vendedor · atende por um número da equipe",...seller({joined:"Comercial"})},
  "ven-dash":{title:"Dashboard · vendedor sem número",...seller({go:"/#dashboard",open:["Comercial"],account:{state:"active",daysLeft:5}})},
  "lin-gestor":{title:"WhatsApps · gestor",...teamOf({contracted:5}),go:"/#whatsapps"},
  "lin-vendedor":{title:"WhatsApps · vendedor",...seller({go:"/#whatsapps",line:"connected",first:true,joined:"Comercial",open:["Pós-venda"]})},
  "lin-caiu":{title:"WhatsApps · a linha caiu sem ninguém ver",...teamOf({contracted:5}),go:"/#whatsapps",fell:true},
  "lin-sem-ninguem":{title:"WhatsApps · número sem ninguém",...teamOf({contracted:5}),go:"/#whatsapps",alone:true},
  "lei-sem-ninguem":{title:"Leitura · ninguém atende pelo número",...reading({stage:"waiting",hold:"line_without_member"},{lines:true,team:{contracted:3}})},
  "lei-numero":{title:"Leitura · falta confirmar o número",...reading({stage:"waiting",hold:"line_number_unknown"},{lines:true,team:{contracted:3},numberCheck:"unknown"})},
  "con-anterior":{title:"Conversas · número anterior",...ready,go:"/#entrada",lines:true,previous:true,named:true},
  "pend-novo":{title:"Dashboard · conta nova",...atLine({go:"/#dashboard"})},
  "pend-pulado":{title:"Dashboard · horário deixado para depois",...setup({...filled,skipped:["hours"],go:"/#dashboard"})},
  "pend-leitura":{title:"Dashboard · primeira leitura em andamento",...reading({stage:"reading",progress:35,read:52,total:148,moves:true},{go:"/#dashboard",hours:undefined,skipped:["hours"]})},
  "pend-dados":{title:"Dashboard · com dados e pendências",...ready,account:{state:"trial",daysLeft:5},hours:undefined,skipped:["hours"],extras:{}},
  "pend-2dias":{title:"Dashboard · faltam 2 dias",...ready,account:{state:"trial",daysLeft:2},hours:undefined,skipped:["hours"],extras:{}},
  "pend-ultimo":{title:"Dashboard · último dia",...ready,account:{state:"trial",daysLeft:0}},
  "pend-completo":{title:"Dashboard · tudo concluído, conta desligada na API",...ready},
  "pend-antiga":{title:"Dashboard · empresa de antes do cadastro",...ready,before:true},
  "pend-vendedor":{title:"Dashboard · vendedor no teste",...ready,role:"seller",account:{state:"active",daysLeft:5}},
};

// The last whole day in Brasília, as a day.
const lastDay=left=>new Date(Date.now()-3*3600000+left*86400000).toISOString().slice(0,10);
export async function startOnboarding(bundle,{port=0,host="onboarding.localhost",fast=false,admin=false,examples=true}={}){
  const serviceKey=randomUUID(),accounts=new Map();
  const sentId=randomUUID(),signups=new Map(),events=[],calls=[],control={open:true,pulses:[],rounds:[],sent:[],attendance:[],termsVersion:"2026-11-01",termsText:"Texto de teste dos termos de uso da empresa. Vale só para este ambiente de teste."};
  function account(id,{role="manager",name,email,company,...rest}={}){
    const scenario={...(id?scenarios[id]:setup({team:{contracted:3},lines:true,connectIn:8})),...rest};
    const seat=scenario.role || role;
    const user={id:randomUUID(),name:name || (seat==="manager"?"Ana Prado":"Caio Santos"),email:email || seat+"@example.test"};
    const workspace={id:randomUUID(),name:company || scenario.company || "Aurora Casa",role:seat};
    const token=randomBytes(24).toString("hex"),done=!!(scenario.segment || scenario.hours);
    const kind=seat==="seller"?"own":"shared",line=scenario.line && {id:randomUUID(),name:scenario.lineName || (seat==="seller"?"WhatsApp de "+user.name.split(" ")[0]:"WhatsApp da empresa"),ownerId:user.id,type:kind,members:scenario.reading?.hold==="line_without_member"?[]:[user.id],openToJoin:false,
      status:["needs_code","expired"].includes(scenario.line)?"disconnected":scenario.line,shown:scenario.line==="expired",first:scenario.line==="connected" || !!scenario.reading || scenario.first===true,numberCheck:scenario.numberCheck ?? null};
    // The rest of the company: who sells, and on which numbers.
    const crew=[{id:user.id,name:user.name,role:seat}],extra=[];
    if(scenario.team && seat==="manager" && scenario.team.size){
      const first=["Caio","Luísa","Davi","Marina","Gabriel","Sofia","Ana"],last=["Santos","Lopes","Souza","Lima","Menezes","Prado"];
      for(let i=0;i<scenario.team.size;i++)crew.push({id:randomUUID(),name:scenario.team.size>3?first[i%7]+" "+last[Math.floor(i/7)%6]:["Caio Santos","Luísa Lopes","Davi Souza"][i],role:"seller"});
      const shared=["Comercial","Pós-venda"].map((name,n)=>({id:randomUUID(),name,ownerId:user.id,type:"shared",openToJoin:n===0,status:"connected",first:true,numberCheck:null,members:scenario.alone && n===1?[]:crew.slice(1).filter((_,i)=>i%3!==0 && i%2===n).map(x=>x.id)}));
      extra.push(...shared,...crew.slice(1).filter((_,i)=>i%3!==2).map((x,i)=>({id:randomUUID(),name:"WhatsApp de "+x.name+(scenario.team.size>3?" "+(i+1):""),ownerId:x.id,type:"own",openToJoin:false,status:i===1?"disconnected":"connected",first:true,numberCheck:null,members:[x.id]})));
    }
    for(const name of [...(scenario.open ?? []),...(scenario.joined?[scenario.joined]:[])])extra.push({id:randomUUID(),name,ownerId:people[0].id,type:"shared",openToJoin:true,status:"connected",first:true,numberCheck:null,members:[people[1].id,...(name===scenario.joined?[user.id]:[])]});
    const value={token,user,workspace,scenario,since:Date.now(),experience:seat==="manager"?rest.experience || "padrao":"padrao",
      profile:{workspaceId:workspace.id,version:done?3:0,contact:{name:done?workspace.name:"",cnpj:"",phone:"",email:""},online:{website:"",instagram:scenario.instagram ?? "",facebook:"",linkedin:""},
        address:{cep:"",street:"",number:"",extra:"",district:"",city:"",uf:""},hours:scenario.hours ?? null,hoursConfigured:!!scenario.hours,about:{about:""}},
      segment:scenario.segment ?? null,skipped:[...(scenario.skipped ?? [])],version:1,rs:{version:scenario.readingSaved?1:0,cadenceMinutes:60,dailyTime:"08:00",windowDays:7,...(scenario.readingSaved ?? {})},extras:{...scenario.extras},tours:[...(scenario.tours ?? [])],numbers:scenario.extras?.internal_numbers==="done"?["5511987650000"]:[],
      lines:line?[line,...extra]:extra.length?extra:scenario.data?[{id:people[0].id,name:"Comercial",ownerId:user.id,type:"shared",openToJoin:false,members:[user.id],status:"connected",first:true,numberCheck:null}]:[],crew,
      invitations:Array.from({length:scenario.team?.pending || 0},(_,i)=>({id:randomUUID(),email:"convite"+(i+1)+"@example.test",expiresAt:new Date(Date.now()+20*3600000).toISOString()})),
      reading:scenario.reading ?? null,started:null,account:scenario.account?{...scenario.account}:null,termsPending:!!scenario.termsPending,keys:new Map()};
    accounts.set(token,value);return value;
  }
  const error=(res,status,code,message)=>json(res,status,{error:{code,message}});
  // Four conversations, four readings: hot with a risk and a ready message; warm with a message still being written; cold with no quota; and one that is not commercial.
  const analysisOf=i=>{
    const base={version:"v1-full-1",commercial:true,audience:"lead",intent:true,stage:"price_or_proposal",temperature:"morno",temperatureReason:null,sentiment:"neutro",commitment:null,quoted:null,sale:null,waitMinutes:null,risk:null,step:null,reply:null,limitations:[]};
    return [
      {...base,temperature:"quente",temperatureReason:"O cliente perguntou das parcelas depois de ouvir o preço: está decidindo a forma de pagar.",stage:"likely_conversion",sentiment:"favoravel",
        commitment:{text:"vcs parcelam em quantas vezes?",evidenceIds:["m6"]},quoted:{amountCents:389000,kind:"price_quoted",evidenceId:"m5"},sale:{status:"probable",evidenceIds:["m6"]},waitMinutes:4320,
        risk:{rule:"sem_resposta",cause:{id:"sem_resposta",name:"Sem resposta"},explanation:"O cliente perguntou das parcelas e ninguém respondeu há 3 dias."},
        step:{kind:"responder",class:"resposta",priority:"agora",title:"Responder sobre as parcelas",action:"Diga em quantas vezes parcela e quanto fica cada parcela.",reason:"É a última pergunta e está sem resposta.",evidenceIds:["m6"]},
        reply:{state:"ready",text:"Oi! Parcelamos em até 10x sem juros. Quer que eu mande a simulação?",evidenceIds:["m6"]}},
      {...base,temperature:"morno",temperatureReason:"O cliente está considerando, mas ainda não se comprometeu.",stage:"product_discussed",step:{kind:"acompanhar",class:"espera",priority:"hoje",title:"Acompanhar a resposta do cliente",action:"Espere o retorno e volte a falar se ele não vier hoje.",reason:"A equipe respondeu por último.",evidenceIds:[]},reply:{state:"writing",text:null,evidenceIds:[]}},
      {...base,temperature:"frio",temperatureReason:"O cliente disse que comparou com outra loja e não quer seguir.",stage:"likely_loss",sentiment:"resistente",reply:{state:"no_quota",text:null,evidenceIds:[]}},
      {...base,commercial:false,audience:"non_commercial",intent:false,stage:"non_commercial",temperature:"nao_aplicavel",reply:{state:"unavailable",text:null,evidenceIds:[]}},
    ][i%4];
  };
  const roundOf=r=>({id:r.id,status:r.status,startedAt:r.startedAt,finishedAt:r.finishedAt,activeMs:r.activeMs+(r.status==="running"?Date.now()-r.since:0),conversationId:r.conversationId,openedCount:r.openedCount,version:r.version});
  // The team's side: only when the preview is asked for it, with a key of its own.
  const adminKey=admin?randomBytes(32).toString("hex"):null;
  function openSupport({company,person,mode,staffName,until,waits=[],manage=false}){
    const a=account("suporte",{role:manage ? "manager" : person.role,name:person.name,email:person.email,company:company.name,support:{mode,staffName,until,...(manage ? {manage:true,viewedRole:person.role} : {})}});
    // The conversations the team saw waiting on the desk are the same ones the customer's routes have, with the same ids; two more were answered by the team.
    if(waits.length){
      const seen=waits.filter(w=>person.role==="manager" || w.sellerId===person.id),followed=["Helena Prado","Otávio Reis"];
      a.waitMinutes=new Map(seen.map(w=>[w.id,w.waitMinutes]));
      a.items=[...seen.map((w,i)=>({id:w.id,connectionId:people[0].id,externalId:"c"+i,title:w.contact,summary:w.why,priority:"high",revision:"1",source:"whatsapp",outcome:null,pendingRevision:false,evidenceIds:[],favorite:i===1,
        ...(w.valueCents!==null?{value:{amountCents:w.valueCents,basis:"quoted",evidenceIds:["m5"]}}:{})})),
        ...followed.map((name,i)=>({id:randomUUID(),connectionId:people[0].id,externalId:"f"+i,title:name,summary:"A equipe respondeu e aguarda o retorno do cliente",priority:"high",revision:"1",source:"whatsapp",outcome:null,pendingRevision:false,evidenceIds:[],favorite:false}))];
    }
    accounts.delete(a.token);a.token=randomBytes(32).toString("hex");accounts.set(a.token,a);
    Object.assign(a.user,{id:person.id});a.workspace.id=company.id;a.profile.workspaceId=company.id;a.crew[0].id=person.id;
    return {token:a.token};
  }
  const endSupport=token=>accounts.delete(token);
  const adm=admin?createAdmin({adminKey,json,body:req=>body(req),error,openSupport,endSupport}):null;
  const manages=a=>a.workspace.role==="manager";
  const session=a=>({...(a.termsPending && control.termsVersion?{terms:{pending:true,version:control.termsVersion,canAccept:a.workspace.role==="manager" && !a.scenario.support}}:{}),user:a.user,workspace:a.workspace,workspaces:[a.workspace],expiresAt:a.scenario.support?new Date(a.scenario.support.until).toISOString():new Date(Date.now()+8*3600000).toISOString(),...(a.scenario.support?{support:{name:"Suporte Sales Analyzer",mode:a.scenario.support.mode,staffName:a.scenario.support.staffName,...(a.scenario.support.manage?{manage:true,viewedRole:a.scenario.support.viewedRole}:{})}}:{}),capabilities:{onboarding:true,...(a.account?{account:true}:{}),...(a.scenario.team?{teamAccess:true}:{}),...(a.scenario.lines?{lines:true}:{}),...a.scenario.claims,
    settings:{companyProfileRead:true,companyProfileWrite:manages(a),catalogImport:manages(a),sellerUsage:false}}});
  // What a reading started by this preview does by itself: waits, fetches, reads and ends.
  function moving(a){
    const t=Date.now()-a.started;
    if(t<3000)return {stage:"waiting"};
    if(t<7000)return {stage:"history",progress:Math.floor(t/1000)};
    const read=Math.min(148,Math.floor((t-7000)/250));
    return read<148?{stage:"reading",progress:Math.floor(read/148*100),read,total:148}:{stage:"radar",report:{conversations:148,interested:61,open:23,recoverable:12}};
  }
  function readings(a){
    const list=a.started?[moving(a)]:a.reading?[a.reading].flat():[];
    return list.map((r,i)=>{
      const {moves,...x}=r,step=moves?Math.floor((Date.now()-a.since)/2500)*2:0,line=a.lines[i] ?? a.lines[0];
      return {connectionId:line?.id ?? randomUUID(),lineName:line?.name ?? "WhatsApp da empresa",diagnosticId:null,progress:null,hold:null,error:null,actions:[],...x,report:x.report?{source:"whatsapp",analyzed:x.report.conversations ?? 148,opportunities:x.report.open ?? 0,inconclusive:0,reused:0,...x.report}:null,
        resumesAt:Number.isInteger(x.resumesAt)?new Date(Date.now()+x.resumesAt*60000).toISOString():null,...(moves?{read:Math.min(x.total-2,x.read+step)}:{})};
    });
  }
  function onboarding(a){
    if(!manages(a))return {required:false,role:"seller",tours:a.tours};
    if(a.scenario.before)return {required:false,role:"manager",tours:a.tours};
    const list=readings(a),p=a.profile,blank=x=>Object.values(x).every(v=>!v);
    const fact={company:a.segment!==null || !blank(p.contact) || !blank(p.online),hours:p.hours!==null,analysis:a.rs.version>0,whatsapp:a.lines.some(x=>x.first),first_reading:list.some(x=>x.stage==="radar"),
      products:a.extras.products==="done",team:a.extras.team==="done",internal_numbers:a.numbers.length>0};
    const state=id=>fact[id]?"done":a.skipped.includes(id)?"skipped":"pending";
    const steps=["company","hours",...(a.scenario.claims?.readingSettings?["analysis"]:[]),"whatsapp","first_reading"],current=steps.find(id=>state(id)==="pending") ?? null;
    return {required:current!==null,role:"manager",version:a.version,currentStep:current,steps:steps.map(id=>({id,state:id===current?"current":state(id),canSkip:["company","hours","analysis"].includes(id)})),
      extras:["products","team","internal_numbers"].map(id=>({id,state:state(id)})),segment:a.segment,experience:a.experience,notifications:{email:true},firstReadings:list,tours:a.tours};
  }
  function accountOf(a){
    // A company the team released is no longer blocked: the account of the preview follows the company it is registered as.
    if(adm && a.account?.state==="paywall" && ["invoiced","exempt"].includes(adm.forAccount(a).situation))a.account={...a.account,state:"active",paidThrough:null,denied:false};
    const x=a.account,left=x.daysLeft ?? null,trial={trialLastDay:left===null?null:lastDay(left),daysLeft:left},blocked=["paywall","canceled","suspended","needs_manager"].includes(x.state);
    if(!manages(a))return {workspaceId:a.workspace.id,state:blocked?"needs_manager":"active",blocked,notice:blocked?null:["trial_paused","trial_limit"].includes(x.state)?"reading_paused":x.state==="setup"?"setup":null,...trial};
    return {workspaceId:a.workspace.id,state:x.state,blocked,exempt:false,trialEndsAt:x.state==="paywall" && !x.paidThrough && !x.denied?new Date(Date.now()-86400000).toISOString():left===null?null:lastDay(left+1)+"T03:00:00.000Z",paidThrough:x.paidThrough==="past"?new Date(Date.now()-10*86400000).toISOString():null,graceEndsAt:x.graceEndsAt==="grace"?new Date(Date.now()+3*86400000).toISOString():null,
      cancelAt:null,reactivatedAt:x.reactivatedAt ?? null,...trial,...(adm?{request:x.state==="paywall" && adm.forAccount(a).request?.state==="open"?adm.forAccount(a).request:null}:{})};
  }
  // A line as the product sees it: prepared, waiting for the code, connected.
  function look(a,line){
    if(line.status==="provisioning" && line.readyAt && Date.now()>line.readyAt)line.status="disconnected";
    if(line.pairedAt && line.status!=="connected" && a.scenario.connectIn && Date.now()-line.pairedAt>a.scenario.connectIn*1000){
      line.status="connected";line.first=true;a.started??=Date.now();a.version++;
      if(a.account?.state==="setup")a.account={state:"trial",daysLeft:7};
    }
    return line;
  }
  const lineView=(a,line)=>({id:line.id,name:line.name,ownerId:line.ownerId,channel:"whatsapp",source:"whatsapp",status:look(a,line).status});
  const nameOf=(a,id)=>a.crew.find(x=>x.id===id)?.name ?? people.find(x=>x.id===id)?.name ?? "Outra pessoa";
  const lineState=line=>line.status==="provisioning"?"preparing":line.status==="unavailable"?"failed":line.status==="connected"?"connected":line.status==="connecting"?(Date.now()<line.until?"waiting_scan":"code_expired"):line.first?"disconnected":line.shown?"code_expired":"needs_code";
  const acts=(a,line)=>manages(a) || (a.scenario.team && line.ownerId===a.user.id);
  const held=(a,line)=>line.status!=="connected"?null:a.scenario.team && !line.members.length?"line_without_member":["unknown","checking"].includes(line.numberCheck)?"line_number_unknown":null;
  function lineOf(a,line){
    look(a,line);const state=lineState(line),able=acts(a,line);
    const next={preparing:["continue"],needs_code:["code","recover","archive"],waiting_scan:["code","archive"],code_expired:["code","recover","archive"],disconnected:["code","recover","archive"],connected:["disconnect","archive"],failed:["recover","archive"]}[state];
    return {connectionId:line.id,name:line.name,owner:{id:line.ownerId,name:nameOf(a,line.ownerId)},state,connectedSince:state==="connected"?new Date(Date.now()-86400000).toISOString():null,codeExpiresAt:state==="waiting_scan"?new Date(line.until).toISOString():null,
      conversations:0,lastReadingAt:null,numberCheck:line.status==="connected"?line.numberCheck:null,hold:held(a,line),...(a.scenario.team?{type:line.type,openToJoin:line.openToJoin,members:line.members.map(id=>({id,name:nameOf(a,id)})),canAct:able,disconnectPending:!!line.leaving}:{}),
      actions:!able?[]:[...(line.numberCheck==="unknown" && line.status==="connected"?["confirm_number"]:[]),...next.filter(id=>id!=="archive" || manages(a))].map(id=>({id,available:true}))};
  }
  const seen=(a,line)=>manages(a) || line.members.includes(a.user.id);
  const occupies=(a,person)=>person.role==="seller" || a.lines.some(line=>line.members.includes(person.id));
  function accessOf(a){
    const limit=a.scenario.team.contracted,inUse=a.crew.filter(x=>occupies(a,x)).length,reserved=a.invitations.length;
    return {accessLimit:limit,inUse,reserved,free:limit===null?null:Math.max(0,limit-inUse-reserved),overLimit:limit!==null && inUse+reserved>limit,invitations:a.invitations,
      people:a.crew.map(x=>({id:x.id,name:x.name,role:x.role,occupies:occupies(a,x),lines:a.lines.filter(line=>line.members.includes(x.id) || line.ownerId===x.id).map(line=>({id:line.id,name:line.name,type:line.type,attends:line.members.includes(x.id),responsible:line.ownerId===x.id}))}))};
  }
  const full=(a,extra=1)=>{const x=accessOf(a);return x.accessLimit!==null && x.inUse+x.reserved+extra>x.accessLimit?{error:{code:"seat_unavailable",message:"Não há acesso livre nesta empresa.",accessLimit:x.accessLimit,inUse:x.inUse+extra,reserved:x.reserved}}:null;};
  async function body(req){const parts=[];for await(const part of req)parts.push(part);return parts.length?JSON.parse(Buffer.concat(parts)):{};}
  const api=createServer(async(req,res)=>{
    if(req.headers["x-service-key"]!==serviceKey)return json(res,401,{});
    const url=new URL(req.url,"http://localhost"),path=url.pathname.slice("/v1/".length);
    if(path.startsWith("admin/"))return adm?adm.handle(req,res,path.slice("admin/".length),url):error(res,404,"not_found","Operação indisponível.");
    const strict=(data,required,optional=[])=>required.every(key=>typeof data[key]==="string" && data[key]) && Object.keys(data).every(key=>required.includes(key) || optional.includes(key));
    if(control.off && ["signup/status","signup/start","signup/verify","signup/complete"].includes(path))return error(res,404,"not_found","Operação indisponível.");
    if(path==="signup/status" && req.method==="GET")return json(res,200,{open:control.open,termsVersion:control.open?control.termsVersion:null});
    if(path==="signup/start"){
      const data=await body(req),{email}=data;
      if(!strict(data,["email"]))return error(res,400,"invalid_request","Pedido inválido.");
      if(!control.open)return error(res,409,"signup_closed","Cadastro fechado.");
      if(email.startsWith("semrede"))return req.socket.destroy();
      if(email.startsWith("limite"))return json(res,429,{error:{code:"signup_rate_limit",message:"Limite.",retryAfterSeconds:230}});
      // Where the API asks for no code (`control.codeRequired = false`) it says so, and a person who already has an account is told at once instead of by a mail.
      if(control.codeRequired===false && email.startsWith("existente"))return error(res,409,"signup_account_exists","Já existe conta.");
      const again=signups.has(email);signups.set(email,{});return json(res,202,{status:"accepted",resendAfterSeconds:email.startsWith("curto")?1:60,expiresInSeconds:email.startsWith("curto") && !again?3:600,...(control.codeRequired===false?{codeRequired:false}:{})});
    }
    if(path==="signup/verify"){
      const data=await body(req),open=signups.get(data.email);
      if(!strict(data,["email","code"],["visitor"]))return error(res,400,"invalid_request","Pedido inválido.");
      if(data.code==="999999")return req.socket.destroy();
      if(!open || data.code!==(control.codeRequired===false?"000000":"123456"))return error(res,400,"signup_invalid_code","Código inválido.");
      open.proof=randomBytes(32).toString("hex");
      return json(res,200,{proof:open.proof,expiresAt:new Date(Date.now()+30*60000).toISOString()});
    }
    if(path==="signup/complete"){
      const data=await body(req),open=signups.get(data.email),is=word=>new RegExp("^"+word,"i").test(data.companyName);
      control.last=data;
      if(!strict(data,["email","proof","password","name","companyName",...(control.termsVersion?["termsVersion"]:[])],["visitor","experience","signupRef"]) || data.companyName.length>100 || data.name.length>100 || Buffer.byteLength(data.password)>72)return error(res,400,"invalid_request","Pedido inválido.");
      if(!control.open || is("fechado"))return error(res,409,"signup_closed","Cadastro fechado.");
      if(!open || open.proof!==data.proof || is("prova vencida"))return error(res,400,"signup_invalid_proof","Confirme o e-mail de novo.");
      const once=word=>is(word) && !open[word] && (open[word]=true);
      if(is("sem resposta") || once("perdida uma vez"))return req.socket.destroy();
      if(once("ocupado"))return error(res,503,"auth_busy","Ocupado.");
      if(once("termos novos"))control.termsVersion="2026-12-"+String(randomBytes(1)[0]%28+1).padStart(2,"0");
      // With the key of the terms off (`control.termsVersion = null`) the sign-up goes without a version, and a version that is sent anyway is a request the page should not have made.
      if(control.termsVersion && data.termsVersion!==control.termsVersion)return error(res,409,"signup_terms_changed","Os termos mudaram.");
      if(is("ja criada"))return error(res,409,"signup_completed","A conta já foi criada.");
      if(is("ja tenho conta"))return error(res,409,"signup_account_exists","Já existe conta.");
      if(data.password.includes("recusada"))return error(res,400,"signup_password_rejected","Senha recusada.");
      open.account??=account(null,{name:data.name,email:data.email,company:data.companyName,experience:["padrao","conversa","frase"].includes(data.experience)?data.experience:"padrao"});
      open.password=data.password;return json(res,201,{token:open.account.token,session:session(open.account)});
    }
    if(path==="signup/events"){
      const data=await body(req),uuid=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
      const kinds=["signup_started","step_viewed","step_completed","step_error","switched_to_form","left","resumed","result_opened"],places=["email","code","account","company","hours","whatsapp","first_reading","result","products","team"];
      const extra=(value,keys)=>Object.keys(value).some(key=>!keys.includes(key));
      const bad=extra(data,["visitor","device","experience","events"]) || (data.visitor!==undefined && !uuid.test(data.visitor)) || !["mobile","desktop"].includes(data.device) || !["padrao","conversa","frase"].includes(data.experience) ||
        !Array.isArray(data.events) || data.events.length<1 || data.events.length>20 || data.events.some(e=>extra(e,["id","kind","step"]) || !uuid.test(e.id) || !kinds.includes(e.kind) || (e.step!==undefined && !places.includes(e.step)) ||
          (["step_viewed","step_completed","step_error","left"].includes(e.kind)?!e.step:e.kind!=="resumed" && e.step!==undefined));
      events.push({at:Date.now(),bad,authenticated:!!req.headers.authorization,address:req.headers["x-client-address"],...data});
      if(events.mode==="off")return error(res,404,"not_found","Recurso desligado.");
      if(events.mode==="down")return req.socket.destroy();
      if(events.mode==="limit")return json(res,429,{error:{code:"signup_events_limit",message:"Aguarde.",retryAfterSeconds:60}});
      return bad?error(res,400,"invalid_request","Evento inválido."):json(res,202,{accepted:data.events.length,ignored:0});
    }
    if(path==="auth/recovery")return json(res,202,{status:"accepted"});
    if(path==="auth/recovery/confirm"){const data=await body(req),open=signups.get(data.email);if(data.code!=="123456")return error(res,400,"recovery_invalid_code","O código é inválido ou expirou.");if(open)open.password=data.password;res.writeHead(204);return res.end();}
    if(path==="auth/session" && req.method==="POST"){const data=await body(req),born=signups.get(data.email);
      if(born?.account)return data.password===born.password?json(res,200,{token:born.account.token,session:session(born.account)}):error(res,401,"unauthorized","E-mail ou senha incorretos.");if(data.password!=="demonstracao1")return error(res,401,"unauthorized","E-mail ou senha incorretos.");
      const a=account("pend-novo",{email:data.email});return json(res,200,{token:a.token,session:session(a)});}
    const a=accounts.get(req.headers.authorization?.slice("Bearer ".length));
    if(!a)return json(res,401,{});
    const support=a.scenario.support;
    if(support && Date.now()>support.until)return json(res,401,{});
    if(support && req.method!=="GET" && path!=="auth/session"){
      if(/^(?:session\/workspace|onboarding\/tours|focus|account\/payment-request)/.test(path))return error(res,403,"support_scope","Isto é da pessoa, não da empresa.");
      if(support.mode==="inspect" || a.workspace.role==="seller")return error(res,403,"support_read_only","O suporte está só olhando.");
    }
    if(path==="session")return json(res,200,session(a));
    if(path==="auth/session")return res.writeHead(204).end();
    calls.push(req.method+" "+path);
    // A company opened by the team: until the manager accepts the terms, only the session, the account, leaving and switching company answer.
    if(a.termsPending && control.termsVersion && !["account","session/workspace","terms"].includes(path))return error(res,403,"terms_required","Aceite os termos para continuar.");
    // The text of the version to accept: from the API, and null until the operator registers it (then there is nothing to read, and nothing to block on).
    if(path==="terms" && req.method==="GET")return json(res,200,{version:control.termsVersion,text:control.termsText});
    if(path==="terms" && req.method==="POST"){
      if(a.scenario.support)return error(res,403,"support_scope","Isto é da pessoa, não da empresa.");
      if(a.workspace.role!=="manager")return error(res,403,"forbidden","Só o gestor aceita os termos da empresa.");
      const data=await body(req);if(!strict(data,["version"]))return error(res,400,"invalid_request","Pedido inválido.");
      if(!a.termsPending)return res.writeHead(204).end();
      if(data.version!==control.termsVersion)return error(res,409,"signup_terms_changed","Os termos mudaram.");
      a.termsPending=false;a.termsAccepted={by:a.user.name,version:data.version,at:new Date().toISOString()};return res.writeHead(204).end();
    }
    // A suspended company only has its session and its account.
    if(path==="account/payment-request" && req.method==="PUT"){
      if(!adm || !manages(a))return error(res,404,"not_found","Operação indisponível.");
      const asked=adm.ask(a,(await body(req)).access);return asked?json(res,200,asked):error(res,409,"request_exempt","A empresa é isenta.");}
    if(path==="support-history" && req.method==="GET")return adm && manages(a)?json(res,200,{items:adm.history(a.workspace.id),nextCursor:null}):error(res,404,"not_found","Operação indisponível.");
    if(path==="account")return a.account?json(res,200,accountOf(a)):error(res,404,"not_found","Operação indisponível.");
    if(a.account?.state==="suspended")return error(res,403,"account_suspended","Esta empresa está suspensa.");
    if(a.scenario.team){
      if(path==="access"){if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");return json(res,200,accessOf(a));}
      const cancel=/^team\/invitations\/([^/]+)$/.exec(path);
      if(cancel && req.method==="DELETE"){a.invitations=a.invitations.filter(x=>x.id!==cancel[1]);res.writeHead(204);return res.end();}
      const removal=/^team\/([^/]+)\/removal$/.exec(path);
      if(removal && req.method==="POST"){
        const data=await body(req),keep=data.keepConnected ?? [],who=a.crew.find(x=>x.id===removal[1]);
        if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
        if(!who)return error(res,404,"not_found","Não encontrado.");
        if(who.id===a.user.id)return error(res,409,"own_removal","Outro gestor precisa remover o seu acesso.");
        const own=a.lines.filter(x=>x.type==="own" && x.members.includes(who.id));
        if(Object.keys(data).some(k=>k!=="keepConnected") || keep.some(id=>!own.some(x=>x.id===id)))return error(res,400,"invalid_request","Confira os dados da equipe.");
        const lines=own.filter(x=>["connected","connecting"].includes(x.status)).map(x=>{const state=keep.includes(x.id)?"kept":a.scenario.team.slow?"pending":"disconnected";if(state==="disconnected")x.status="disconnected";if(state==="pending")x.leaving=true;return {connectionId:x.id,name:x.name,state};});
        for(const line of a.lines){line.members=line.members.filter(id=>id!==who.id);if(line.ownerId===who.id)line.ownerId=a.user.id;}
        a.crew=a.crew.filter(x=>x.id!==who.id);return json(res,200,{userId:who.id,lines});
      }
      if(path==="team/invitations" && req.method==="POST"){const {email}=await body(req),no=full(a);if(no)return json(res,409,no);
        const item={id:randomUUID(),email,expiresAt:new Date(Date.now()+86400000).toISOString()};a.invitations.push(item);return json(res,200,{...item,workspaceId:a.workspace.id,role:"seller",deliveryStatus:"delivered"});}
    }
    const route=a.scenario.lines && /^lines(?:\/([^/]+)(?:\/(code|disconnect|recover|number|members)(?:\/([^/]+))?)?)?$/.exec(path);
    if(route){
      const [,id,action,who]=route,method=req.method,confirm=url.search==="?confirm=true";
      if(!id && method==="GET"){
        const own=!manages(a) && a.lines.some(x=>x.type==="own" && x.members.includes(a.user.id)),reason=!manages(a) && !a.scenario.team?"not_manager":own?"own_line_exists":a.scenario.create ?? (a.scenario.selfServe===false?"unavailable":null);
        return json(res,200,{lines:a.lines.filter(x=>seen(a,x)).map(x=>lineOf(a,x)).sort((p,q)=>p.name.localeCompare(q.name)),create:{available:!reason,...(reason?{reason}:{})}});}
      if(id==="open" && a.scenario.team)return json(res,200,{lines:a.lines.filter(x=>x.openToJoin && !x.members.includes(a.user.id)).map(({id,name})=>({id,name}))});
      const line=a.lines.find(x=>x.id===id);
      if(action==="members"){
        const person=who==="me"?a.user.id:who;
        if(!line || !a.scenario.team || (method==="PUT" && !manages(a) && !line.openToJoin))return error(res,404,"not_found","Não encontrado.");
        if(method==="PUT"){
          if(line.type==="own" && line.members.length && !line.members.includes(person))return error(res,409,"line_already_owned","Esta linha já tem quem atende por ela.");
          const one=a.crew.find(x=>x.id===person),no=one && !occupies(a,one) && full(a);if(no)return json(res,409,no);
          if(!line.members.includes(person))line.members.push(person);return json(res,200,lineOf(a,line));}
        if(line.members.length===1 && line.members[0]===person && !confirm)return error(res,409,"last_member","Você é a última pessoa deste número. A leitura para até alguém atender por ele.");
        line.members=line.members.filter(x=>x!==person);if(line.ownerId===person && !manages(a))line.ownerId=people[0].id;res.writeHead(204);return res.end();
      }
      if(!line || !seen(a,line))return error(res,404,"not_found","Não encontrado.");
      if(a.scenario.cut && action)return error(res,503,"line_unavailable","O WhatsApp não respondeu. Tente de novo.");
      look(a,line);const state=lineState(line),others=line.members.filter(x=>x!==a.user.id).length;
      if(!action && method==="PATCH"){
        const data=await body(req);if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
        if(Object.keys(data).some(k=>!["name","ownerId","type","openToJoin"].includes(k)))return error(res,400,"invalid_request","Parâmetros inválidos.");
        if(data.type==="own" && line.members.length>1)return error(res,409,"line_already_owned","Esta linha já tem quem atende por ela.");
        Object.assign(line,data);if(line.type==="own")line.openToJoin=false;return json(res,200,lineOf(a,line));}
      if(!acts(a,line))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
      if(!action && method==="DELETE"){if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
        if(a.scenario.team && line.type==="shared" && others && !confirm)return json(res,409,{error:{code:"line_shared",message:"Outras pessoas atendem por este número.",people:others}});
        a.lines=a.lines.filter(x=>x!==line);res.writeHead(204);return res.end();}
      if(method!=="POST")return error(res,404,"not_found","Não encontrado.");
      if(action==="code"){
        if(state==="connected")return error(res,409,"line_connected","A linha está conectada. Saia do WhatsApp antes.");
        if(state==="preparing")return error(res,409,"line_preparing","A linha ainda está sendo preparada.");
        if(state==="failed")return error(res,409,"line_missing","Esta linha precisa ser refeita.");
        if(state!=="waiting_scan"){line.status="connecting";line.shown=true;line.until=Date.now()+20*60000;line.pairedAt=Date.now();}
        return json(res,200,{codeDataUrl:qrPng("https://example.test/demonstracao/"+line.id.slice(0,8)+"/"+Math.floor(Date.now()/20000)),refreshAfterSeconds:20,expiresAt:new Date(line.until).toISOString(),line:lineOf(a,line)});
      }
      if(action==="recover"){if(state==="connected")return error(res,409,"line_connected","A linha está conectada. Saia do WhatsApp antes.");
        line.status=state==="preparing" && !a.scenario.recoverable?line.status:"disconnected";if(state!=="preparing"){line.first=line.first && state==="disconnected";line.shown=false;}return json(res,200,lineOf(a,line));}
      if(action==="disconnect"){const data=await body(req);if(a.scenario.team && line.type==="shared" && others && data.confirm!==true)return json(res,409,{error:{code:"line_shared",message:"Outras pessoas atendem por este número.",people:others}});
        line.status="disconnected";return json(res,200,lineOf(a,line));}
      if(action==="number"){const {same}=await body(req);if(line.numberCheck!=="unknown")return error(res,409,"number_known","O número desta linha já é conhecido.");line.numberCheck=same?null:"changed";
        if(a.reading && a.reading.hold==="line_number_unknown")a.reading={...a.reading,hold:null};return json(res,200,lineOf(a,line));}
      return error(res,404,"not_found","Não encontrado.");
    }
    if(path==="company/profile" && req.method==="GET")return json(res,200,a.profile);
    if(path==="company/profile" && req.method==="PATCH"){
      const {version,section,data,...more}=await body(req),key=req.headers["idempotency-key"];
      if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
      if(a.keys.has(key))return json(res,200,a.keys.get(key));
      if(Object.keys(more).length || !["contact","online","address","hours","about"].includes(section))return error(res,400,"invalid_request","Parâmetros inválidos.");
      if(version!==a.profile.version)return error(res,409,"company_profile_conflict","O perfil mudou em outra tela.");
      const bad=section==="contact"?Object.keys(data).sort().join()!=="cnpj,email,name,phone" || data.name.length<2 || data.name.length>100:section==="online"?Object.keys(data).sort().join()!=="facebook,instagram,linkedin,website":
        section==="hours"?dayKeys.some(k=>{const d=data.days?.[k];return !d || (d.open && (d.start===d.end || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.start) || !(/^([01]\d|2[0-3]):[0-5]\d$/.test(d.end) || d.end==="24:00")));}):false;
      if(bad)return error(res,400,"invalid_request","Parâmetros inválidos.");
      const saved=section==="hours"?hoursOf(i=>data.days[dayKeys[i]]):data;
      a.profile={...a.profile,[section]:section==="hours"?{...saved,timezone:data.timezone ?? "America/Sao_Paulo"}:saved,version:a.profile.version+1,...(section==="hours"?{hoursConfigured:true}:{})};
      if(section==="contact"){a.profile.contact={...data,cnpj:data.cnpj.replace(/\W/g,"")};a.workspace.name=data.name;}
      a.keys.set(key,a.profile);return json(res,200,a.profile);
    }
    if(path==="onboarding" && req.method==="PATCH"){
      const {version,...change}=await body(req),[kind,...more]=Object.keys(change);
      if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
      if(more.length || !["skip","reopen","segment"].includes(kind))return error(res,400,"invalid_request","Parâmetros inválidos.");
      if(version!==a.version)return error(res,409,"onboarding_conflict","O setup mudou em outra tela.");
      if(kind==="segment"){
        if(change.segment!==null && (!["varejo","moda","alimentacao","saude","beleza","automotivo","imoveis","construcao","educacao","servicos","tecnologia","outro"].includes(change.segment.id) || Object.keys(change.segment).some(k=>!["id","text"].includes(k))))return error(res,400,"invalid_request","Parâmetros inválidos.");
        a.segment=change.segment && {id:change.segment.id,text:change.segment.text ?? null};
      }else{
        if(!["company","hours","analysis","products","team","internal_numbers"].includes(change[kind]) || (change[kind]==="analysis" && !a.scenario.claims?.readingSettings))return error(res,400,"invalid_request","Parâmetros inválidos.");
        a.skipped=a.skipped.filter(x=>x!==change[kind]);if(kind==="skip")a.skipped.push(change[kind]);
      }
      a.version++;return json(res,200,onboarding(a));
    }
    if(path==="onboarding/internal-numbers"){
      if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
      if(req.method==="PUT"){const data=await body(req);if(Object.keys(data).join()!=="numbers" || data.numbers.length>50)return error(res,400,"invalid_request","Parâmetros inválidos.");a.numbers=[...new Set(data.numbers.map(x=>x.replace(/\D/g,"")))];a.version++;}
      return json(res,200,{numbers:a.numbers});
    }
    const tour=/^onboarding\/tours\/([a-z0-9][a-z0-9-]{0,39})$/.exec(path)?.[1];
    if(tour && req.method==="POST"){if(!a.tours.includes(tour))a.tours.push(tour);res.writeHead(204);return res.end();}
    const lineId=/^connections\/([^/]+)\/(status|pairing|provision)$/.exec(path);
    if(lineId && (!a.scenario.data || a.scenario.lines)){
      const line=a.lines.find(x=>x.id===lineId[1]);
      if(!line)return error(res,404,"not_found","Linha não encontrada.");
      if(a.scenario.cut)return error(res,503,"whatsapp_unavailable","Indisponível.");
      look(a,line);
      // A line that fell is only known when its phone is asked.
      if(lineId[2]==="status" && a.scenario.fell && line.name==="Comercial")line.status="disconnected";
      if(lineId[2]==="status")return json(res,200,{connectionId:line.id,source:"whatsapp",channel:"whatsapp",status:line.status});
      if(lineId[2]==="provision"){line.readyAt??=Date.now()+1500;return json(res,200,{connectionId:line.id,ownerId:line.ownerId,channel:"whatsapp",name:line.name,status:line.status});}
      if(line.status==="provisioning")return error(res,409,"whatsapp_provisioning","A linha ainda está sendo preparada.");
      if(line.status==="unavailable")return error(res,503,"whatsapp_unavailable","A linha de WhatsApp está indisponível.");
      if(line.status!=="connected"){line.status="connecting";line.pairedAt??=Date.now();}
      return json(res,200,{connectionId:line.id,source:"whatsapp",channel:"whatsapp",status:line.status,qrDataUrl:line.status==="connected" || a.scenario.blank?null:qrPng("https://example.test/demonstracao/"+line.id.slice(0,8)+"/"+Math.floor(Date.now()/20000))});
    }
    if(path==="connections" && req.method==="POST"){
      const data=await body(req),key=req.headers["idempotency-key"];
      if(a.keys.has(key))return json(res,201,a.keys.get(key));
      if(Object.keys(data).some(k=>!["name","ownerId",...(a.scenario.team?["type","attend"]:[])].includes(k)) || !/^[\p{L}\p{N}][\p{L}\p{N} ._()\-]{1,59}$/u.test(data.name))return error(res,400,"invalid_request","Parâmetros inválidos.");
      if(a.lines.some(x=>x.name===data.name))return error(res,409,"whatsapp_conflict","Já existe uma linha com este nome.");
      if(!manages(a) && (!a.scenario.team || (data.type ?? "own")!=="own"))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
      if(!manages(a) && a.lines.some(x=>x.type==="own" && x.members.includes(a.user.id)))return error(res,409,"own_line_exists","Você já tem um número próprio. O gestor pode criar outro.");
      const self=a.crew.find(x=>x.id===a.user.id),no=a.scenario.team && !occupies(a,self) && full(a);if(no)return json(res,409,no);
      const line={id:randomUUID(),name:data.name,ownerId:data.ownerId || a.user.id,type:data.type ?? "own",openToJoin:false,members:[data.ownerId || a.user.id],numberCheck:null,status:"provisioning",readyAt:Date.now()+1500};
      a.lines.push(line);a.scenario={...a.scenario,blank:false,cut:false};
      const receipt={connectionId:line.id,ownerId:line.ownerId,channel:"whatsapp",name:line.name,status:line.status};
      a.keys.set(key,receipt);return json(res,201,receipt);
    }
    if(path==="connections" && !a.scenario.data)return json(res,200,{items:a.lines.map(x=>lineView(a,x)),nextCursor:null,capabilities:{whatsappSelfServe:manages(a) && a.scenario.selfServe!==false}});
    if(path==="diagnostics" && req.method==="POST"){
      if(a.account?.state==="trial_paused")return error(res,409,"account_trial_paused","As leituras do teste estão em pausa. Tente mais tarde.");
      // One job per line that was asked, kept to be read back: queued at first, running after, completed some time later (the reading of the company, as the Zoe configuration starts it).
      a.started=Date.now();a.reading=null;const job={id:randomUUID(),connectionId:(await body(req)).connectionId,status:"queued",progress:0,reconcileHours:null,report:null,error:null,createdAt:new Date().toISOString()};
      (a.jobs??=new Map()).set(job.id,{...job,at:Date.now()});return json(res,202,job);
    }
    if(/^diagnostics\/[^/]+$/.test(path) && req.method==="GET" && a.jobs?.has(path.split("/")[1])){
      const job=a.jobs.get(path.split("/")[1]),age=Date.now()-job.at,done=age>1800;
      return json(res,200,{id:job.id,connectionId:job.connectionId,status:done?"completed":age>400?"running":"queued",progress:done?100:age>400?45:0,reconcileHours:null,report:null,error:null,createdAt:job.createdAt});
    }
    // Frequency and period of the analysis (contracts/reading-settings-v2.md): the choice, what holds now, and a floor that tightens it without erasing it.
    // The signal of use of a tab: only where the session says so, with the three fields the contract names and no operation key; too many tabs is refused as the API does.
    if(path==="usage/pulse" && req.method==="POST"){
      if(!a.scenario.claims?.usage || a.scenario.support)return error(res,404,"not_found","Operação indisponível nesta prévia.");
      const data=await body(req);
      if(typeof data.clientId!=="string" || typeof data.active!=="boolean" || !(data.roundId===null || typeof data.roundId==="string") || Object.keys(data).length!==3)return error(res,400,"invalid_request","Pedido inválido.");
      control.pulses.push({clientId:data.clientId,active:data.active,roundId:data.roundId,context:req.headers["x-v2-context"],idempotency:req.headers["idempotency-key"] ?? null});
      if(a.scenario.pulseLimit)return error(res,409,"too_many_tabs","Abas demais abertas.");
      return json(res,200,{serverTime:new Date().toISOString()});
    }
    if(path==="reading-settings"){
      if(!a.scenario.claims?.readingSettings)return error(res,404,"not_found","Operação indisponível nesta prévia.");
      const floor=a.scenario.readingFloor,cadences=[5,10,15,30,60,120,360,720,1440],windows=[7,15,30,60,90];
      const view=()=>{const x=a.rs,minutes=floor && x.cadenceMinutes<floor.minutes?floor.minutes:x.cadenceMinutes,connected=a.lines.filter(l=>l.status==="connected");
        return {version:x.version,cadenceMinutes:x.cadenceMinutes,dailyTime:x.dailyTime,windowDays:x.windowDays,effective:{cadenceMinutes:minutes,windowDays:x.windowDays,reason:minutes!==x.cadenceMinutes?floor.reason:null},
          cadences:cadences.map(m=>({minutes:m,allowed:!floor || m>=floor.minutes,selected:m===x.cadenceMinutes,readsAs:floor && m<floor.minutes?floor.minutes:m})),windows:windows.map(days=>({days,selected:days===x.windowDays})),
          lines:connected.map(l=>({connectionId:l.id,name:l.name,historySince:ago(24*20),historyRequest:x.windowDays>7?{state:"not_wired",requestedAt:ago(1)}:null})),coverage:connected.length?{read:120,total:300}:{read:0,total:0},estimate:{readingMicros:450,measured:false}};};
      if(req.method==="GET")return json(res,200,view());
      if(req.method==="PUT"){
        if(!manages(a))return error(res,403,"forbidden","Acesso indisponível para este perfil.");
        const b=await body(req),keys=Object.keys(b).sort().join();
        if(keys!==["cadenceMinutes","dailyTime","version","windowDays"].join() || !cadences.includes(b.cadenceMinutes) || !windows.includes(b.windowDays) || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(b.dailyTime) || !Number.isInteger(b.version) || b.version<0)return error(res,400,"invalid_request","Parâmetros inválidos.");
        if(b.version!==a.rs.version)return error(res,409,"reading_settings_conflict","A análise mudou em outra tela.");
        a.rs={version:a.rs.version+1,cadenceMinutes:b.cadenceMinutes,dailyTime:b.dailyTime,windowDays:b.windowDays};a.skipped=a.skipped.filter(x=>x!=="analysis");a.version++;
        return json(res,200,view());
      }
    }
    if(path==="onboarding/experience" && req.method==="PUT"){
      const data=await body(req);
      if(a.workspace.role!=="manager")return error(res,403,"forbidden","Só o gestor troca.");
      if(data.experience!=="padrao" || Object.keys(data).length!==1)return error(res,400,"invalid_request","Valor inválido.");
      a.experience="padrao";return json(res,200,{experience:"padrao"});
    }
    if(path==="onboarding")return json(res,200,onboarding(a));
    const data=a.scenario.data;
    if(path==="summary")return json(res,200,data?{source:"whatsapp",lost:2,resolved:5,conversations:148,opportunities:a.scenario.noFinds?0:12,pendingWins:{count:1,amountCents:"42000"},confirmedWins:a.scenario.noWins?{count:0,amountCents:"0"}:{count:3,amountCents:"187500"}}:
      {source:"whatsapp",lost:0,resolved:0,conversations:0,opportunities:0,pendingWins:{count:0,amountCents:"0"},confirmedWins:{count:0,amountCents:"0"}});
    const under=readings(a).some(x=>["reading","radar"].includes(x.stage));
    const fila=[["Helena Prado","Quer o sofá em 10x e pediu o frete"],["Otávio Ramos","Perguntou se a mesa chega antes do Natal"],["Lívia Teles","Pediu foto da poltrona em outra cor"],["Bruno Galvão","Comparou o preço com outra loja"],["Clara Moura","Quer saber se monta em casa"],["Diego Farias","Pediu o orçamento de três cadeiras"],["Irene Sales","Perguntou do prazo de troca"],["Tiago Lemos","Quer desconto à vista"]];
    const items=data || under?(a.scenario.fila?fila:[[a.scenario.unnamed?"184467440737095@lid":"Marina Costa","Pediu o orçamento e ficou sem resposta"],["Rafael Nunes","Perguntou sobre a entrega e o prazo"],["Bianca Rocha","Comparou com outra loja"],["Paulo Siqueira","Quer parcelar em mais vezes"]]).slice(0,a.scenario.only ?? (a.scenario.fila?8:4))
      .map(([title,summary],i)=>({id:randomUUID(),connectionId:a.scenario.fila && i%3===1?people[1].id:people[0].id,externalId:"c"+i,title:a.scenario.named?"55119000000"+i+"@s.whatsapp.net":title,summary,priority:"high",revision:"1",source:"whatsapp",outcome:null,pendingRevision:false,evidenceIds:[],favorite:false,...(a.scenario.named || a.scenario.unnamed?{displayName:a.scenario.unnamed && i===0?null:title}:{}),...(a.scenario.lines?{previousNumber:a.scenario.previous===true && i===0}:{}),...(a.scenario.claims?.openHours?{waitingSince:i===0 && !a.scenario.theirs?new Date(Date.now()-72*3600000).toISOString():null,waitingOpenMinutes:i===0 && !a.scenario.theirs?1440:null}:{}),...(a.scenario.claims?.cutPoint?{paceCutoff:paceOf(i)}:{}),...(a.scenario.valued==="nenhum"?{value:null}:a.scenario.valued && !(a.scenario.valued==="parcial" && i===1)?{value:{amountCents:[389000,274500,189000,96000][i],basis:"quoted",evidenceIds:["m5"]}}:{}),...(a.scenario.replies?{suggestedReply:"Oi "+title.split(" ")[0]+", consigo em até 10x sem juros. Quer que eu já separe pra você?"}:{})})):[];
    if(!a.items?.length)a.items=items;
    // The full reading (contracts/reading-full-v2.md): the field is absent with the key off, null for a reading from before, and one of four examples when it is on.
    if(a.scenario.analysis && !a.analysed){a.analysed=true;a.items.forEach((x,i)=>{x.analysis=a.scenario.analysis==="pending"?null:analysisOf(i);});}
    // Sending is always the person's: the attendance is confirmed first (a ticket), and a message goes only with it.
    const att=path.match(/^conversations\/([^/]+)\/attendance(\/messages)?$/);
    if(att && req.method==="POST" && a.scenario.analysis){
      const target=a.items.find(x=>x.id===att[1]);if(!target)return error(res,404,"not_found","Conversa não encontrada.");const data=await body(req);
      if(!att[2]){control.attendance.push({id:target.id,confirm:data.confirm===true});return json(res,200,{ticket:randomUUID(),expiresAt:new Date(Date.now()+5*60000).toISOString()});}
      control.sent.push({id:target.id,text:data.text,ticket:typeof data.ticket==="string"});return json(res,200,{id:randomUUID(),providerMessageId:"s"+control.sent.length,status:"accepted",text:data.text,createdAt:new Date().toISOString()});
    }
    const item=a.items.find(x=>path==="conversations/"+x.id || path==="conversations/"+x.id+"/attendance");
    if(item){
      // Six messages on record and only the last five fit. One of them was also sent from here, and it counts once.
      const shift=(a.waitMinutes?.get(item.id) ?? 72*60)/60-72,at=hours=>new Date(Date.now()-(hours+shift)*3600000).toISOString();
      const said=[["inbound",98,"oi, vi a poltrona no instagram"],["outbound",97.5,"Oi"+(/^[A-Za-zÀ-ú]+/.exec(item.displayName ?? item.title)?", "+/^[A-Za-zÀ-ú]+/.exec(item.displayName ?? item.title)[0]:"")+"! Que bom que gostou. Quer saber de qual cor?"],["inbound",97,"a verde. ainda tem? quanto fica?"],["outbound",74,"Tem sim, na cor da foto."],["outbound",73,"à vista fica 3.890"],["inbound",72,"vcs parcelam em quantas vezes?"]];
      const evidence=a.scenario.mute?[]:said.map(([direction,hours,text],n)=>({externalId:"m"+(n+1),direction,occurredAt:at(hours),text}));
      if(path.endsWith("/attendance"))return a.scenario.mute?error(res,503,"unavailable","Indisponível."):json(res,200,{available:a.scenario.noAnswer!==true,mode:a.scenario.noAnswer?null:"simulated",contactName:item.title,lineName:"Comercial",destination:a.scenario.analysis?"+55 11 90000-0000":null,messages:[{id:sentId,providerMessageId:"m5",status:"accepted",text:"à vista fica 3.890",createdAt:at(73)}]});
      const index=a.items.indexOf(item);
      return json(res,200,{...item,evidence,...(a.scenario.claims?.cutPoint?{paceCutoff:paceOf(index),cutPoint:cutOf(index,a.scenario.credit ?? false)}:{})});
    }
    if(path==="cut-point" && a.scenario.claims?.cutPoint){const days=Number(url.searchParams.get("days") || 7);if(a.scenario.slowCut && days!==7)await new Promise(ok=>setTimeout(ok,900));return json(res,200,cutCard(a,a.scenario.cutCard,days));}
    // The card of one person (backend team.mjs memberCard).
    {const who=path.match(/^team\/([0-9a-f-]{36})$/);if(who){const p=a.crew.find(x=>x.id===who[1]);if(!p)return error(res,404,"not_found","Não encontrado.");
      if(req.method==="PATCH"){const data=await body(req);if(data.name)p.name=data.name;if(Object.hasOwn(data,"phone"))p.phone=data.phone||null;if(Object.hasOwn(data,"paused"))p.pausedAt=data.paused?new Date().toISOString():null;if(["manager","seller"].includes(data.role))p.role=data.role;}
      return json(res,200,{id:p.id,name:p.name,phone:p.phone ?? null,pausedAt:p.pausedAt ?? null,email:p.name.toLowerCase().normalize("NFD").replace(/[^a-z]+/g,".")+"@loja.test",role:p.role,me:p.id===a.user?.id,
        lines:a.lines.filter(l=>l.members.includes(p.id)).map(l=>({id:l.id,name:l.name,attends:true,responsible:true}))});}}
    // The Focus routine (backend migration 102), in memory.
    if(path==="focus/routine"){a.routine ??= {enabled:false,minute:0};if(req.method==="PUT"){const data=await body(req);a.routine={...a.routine,...data};}return json(res,200,a.routine);}
    // The company's vocabulary (backend migration 100), in memory.
    if(path==="zoe/vocabulary"){a.vocabulary ??= {salePhrases:["pix enviado"],lossPhrases:["comprei em outro lugar"],standardMessages:[{title:"Formas de pagamento",text:"Aceitamos Pix, cartão em até 10x sem juros e boleto."}],version:1};
      if(req.method==="PUT"){const data=await body(req);if(data.version!==a.vocabulary.version)return error(res,409,"vocabulary_changed","Alguém mudou o vocabulário agora. Recarregue antes de salvar.");
        a.vocabulary={salePhrases:data.salePhrases,lossPhrases:data.lossPhrases,standardMessages:data.standardMessages,version:a.vocabulary.version+1};}
      return json(res,200,a.vocabulary);}
    // Pausar a Zoe (backend zoe-chat-operation.mjs), in memory.
    if(path==="zoe/operation"){a.operation ??= {paused:false,version:0,changedAt:null};
      if(req.method==="PUT"){const data=await body(req);a.operation={paused:data.paused===true,version:a.operation.version+1,changedAt:new Date().toISOString()};}
      return json(res,200,a.operation);}
    // The alert rules (backend migration 099), in memory.
    if(path==="alerts/settings"){
      a.alertRules ??= {risk:true,loss:true,disconnected:true,minValueCents:null,onlyHot:false,noReply:true,noReplyMinutes:30,connectionIds:null,version:0};
      if(req.method==="PATCH"){const data=await body(req);if(data.version!==a.alertRules.version)return error(res,409,"alert_settings_conflict","As regras mudaram. Recarregue antes de salvar.");
        const {version:_,...rest}=data;a.alertRules={...a.alertRules,...rest,version:a.alertRules.version+1};}
      return json(res,200,a.alertRules);
    }
    // Resultados › Performance (backend migration 098): made-up minutes per person and day.
    if(path==="performance"){
      const days=Number(url.searchParams.get("days") ?? 7),today=new Date();
      const dayList=Array.from({length:days},(_,i)=>new Date(today.getTime()-(days-1-i)*86400000).toISOString().slice(0,10));
      const person=(p,k,me)=>({userId:p.id,name:p.name,role:me?"manager":"seller",me,days:dayList.map((day,i)=>({day,activeMs:((i*7+k*13)%9)*600000+300000,focusMs:((i*5+k*3)%5)*300000,handled:(i+k)%4,opened:(i+k)%4,concluded:(i+k)%3,wins:(i+k)%5===0?1:0,winsCents:(i+k)%5===0?42000:0,confirmedWins:(i+k)%5===1?1:0,confirmedWinsCents:(i+k)%5===1?42000:0}))});
      return json(res,200,{since:new Date(Date.now()-40*86400000).toISOString(),from:dayList[0],through:dayList.at(-1),people:[person(people[0],1,true),person(people[1],2,false),person(people[2],3,false)]});
    }
    // Resultados › Visão geral (backend overview.mjs) over the preview's conversations, with a made-up timeline and products.
    if(path==="overview"){
      const names=["Poltrona verde","Sofá retrátil","Mesa de jantar","Cadeira de escritório"];
      const waits=a.scenario.fila?[4300,190,48,1500,22,9,null,null]:[4300,50];
      const rowsOf=a.items.map((x,i)=>({...x,lastAt:new Date(Date.now()-(i*(a.scenario.fila?19:31)+5)*3600000).toISOString(),
        // In the queue preview the two that wait for nothing were sold, so Resultados › Resumo shows sales.
        ...(a.scenario.fila && waits[i]===null?{outcome:{status:"won"}}:{}),waitingSince:x.waitingSince ?? (waits[i]?new Date(Date.now()-waits[i]*60000).toISOString():null),
        timeline:[["inbound",new Date(Date.now()-(i*31+6)*3600000).toISOString()],["outbound",new Date(Date.now()-(i*31+6)*3600000+(8+i*7)*60000).toISOString()]],products:[names[i%4]]}));
      return json(res,200,overview(rowsOf,{days:Number(url.searchParams.get("days") ?? 7),lines:[{id:people[0].id,name:"WhatsApp da loja",owner:"Caio Santos"},...(a.scenario.fila?[{id:people[1].id,name:"Vendas online",owner:"Luísa Lopes"}]:[])]}));
    }
    // The filters of Conversas (backend conversation-filters.mjs): the same rules over the preview's conversations, with their counts.
    if(path==="conversations" && (url.searchParams.has("filter") || url.searchParams.has("period"))){
      const q=(url.searchParams.get("q") ?? "").toLowerCase(), line=url.searchParams.get("connectionId");
      const base=a.items.filter(x=>!q || (x.displayName ?? x.title).toLowerCase().includes(q)).filter(x=>url.searchParams.get("favorite")!=="true" || x.favorite).filter(x=>!line || x.connectionId===line)
        .map((x,i)=>({...x,passedCut:Boolean(x.paceCutoff),lastAt:x.lastAt ?? new Date(Date.now()-(i+1)*3600000).toISOString(),firstAt:x.firstAt ?? new Date(Date.now()-(i+2)*86400000).toISOString()}));
      const {items,...rest}=filterConversations(base,{filter:url.searchParams.get("filter") ?? "todas",period:url.searchParams.get("period"),offset:Number(url.searchParams.get("cursor") ?? 0),limit:Number(url.searchParams.get("limit") || 50)});
      return json(res,200,{...rest,items:items.map(({lastAt:_a,firstAt:_b,passedCut:_c,...item})=>item)});
    }
    if(["radar","conversations"].includes(path)){const all=(url.searchParams.get("outcome")==="won"?[]:a.items).filter(x=>url.searchParams.get("passedStorePace")!=="true" || x.paceCutoff).filter(x=>!url.searchParams.get("q") || (x.displayName ?? x.title).toLowerCase().includes(url.searchParams.get("q").toLowerCase()) || x.summary.toLowerCase().includes(url.searchParams.get("q").toLowerCase())).filter(x=>path!=="conversations" || url.searchParams.get("favorite")!=="true" || x.favorite);
      return json(res,200,{items:all.slice(0,Number(url.searchParams.get("limit") || 25)),nextCursor:null});}
    // The personal round of focus (contract `Focus`, `FocusRound`): one at a time, its version goes up at each change, and the active time runs only while it is running. It is the person's, never a support session's.
    if(path==="focus" && req.method==="GET"){const r=a.round;return json(res,200,{round:r?roundOf(r):null});}
    if(path==="focus" && req.method==="POST"){
      const data=await body(req);if(typeof data.conversationId!=="string" || Object.keys(data).length!==1)return error(res,400,"invalid_request","Pedido inválido.");
      if(a.round && a.round.status!=="finished")return error(res,409,"focus_active","Já há uma rodada em andamento.");
      a.round={id:randomUUID(),status:"running",startedAt:new Date().toISOString(),finishedAt:null,activeMs:0,since:Date.now(),conversationId:data.conversationId,openedCount:1,version:1};control.rounds.push({event:"start",id:a.round.id});
      return json(res,200,roundOf(a.round));
    }
    if(/^focus\/[^/]+$/.test(path) && req.method==="PATCH"){
      const data=await body(req),r=a.round;if(!r || r.id!==path.split("/")[1])return error(res,404,"not_found","Rodada não encontrada.");
      if(data.version!==r.version)return error(res,409,"focus_conflict","A rodada mudou. Atualize.");
      if(r.status==="finished")return error(res,409,"focus_finished","A rodada já terminou.");
      const settle=()=>{if(r.status==="running"){r.activeMs+=Date.now()-r.since;r.since=Date.now();}};settle();
      if(data.action==="pause")r.status="paused";else if(data.action==="resume"){r.status="running";r.since=Date.now();}else if(data.action==="finish"){r.status="finished";r.finishedAt=new Date().toISOString();}
      else if(data.action==="open"){r.conversationId=data.conversationId;r.openedCount+=1;}else return error(res,400,"invalid_request","Pedido inválido.");
      r.version+=1;control.rounds.push({event:data.action,id:r.id});return json(res,200,roundOf(r));
    }
    if(path==="connections")return json(res,200,{items:data?[{id:people[0].id,name:"Comercial",channel:"whatsapp",source:"whatsapp",status:"connected",ownerId:a.user.id},...(a.scenario.fila?[{id:people[1].id,name:"Vendas online",channel:"whatsapp",source:"whatsapp",status:"connected",ownerId:people[1].id}]:[])]:[],nextCursor:null,capabilities:{whatsappSelfServe:true}});
    if(path==="team")return json(res,200,{items:a.crew.map(x=>({id:x.id,name:x.name,role:x.role,assignedConnectionCount:a.lines.filter(l=>l.members.includes(x.id)).length})),nextCursor:null});
    if(/^connections\/[^/]+\/diagnostic-schedule$/.test(path))return json(res,200,{connectionId:path.split("/")[1],enabled:a.scenario.scheduled===true,localTime:"08:00",timeZone:"America/Sao_Paulo",version:1,nextRunAt:null,lastDecision:null,lastEvaluatedAt:null,lastDiagnosticId:null});
    if(["alerts","diagnostics","returns","zoe/history","catalog/items"].includes(path))return json(res,200,{items:[],nextCursor:null});
    return error(res,404,"not_found","Operação indisponível nesta prévia.");
  });
  await new Promise((ok,fail)=>{api.once("error",fail);api.listen(0,"127.0.0.1",ok);});
  const web=await startFixtureWeb(bundle,port,null,{reviewHost:host,upstream:{origin:"http://127.0.0.1:"+api.address().port,serviceKey,adminKey},examples:adm && examples?()=>({examples:true,desk:adm.examples(),proposal:{adesao:1200,mensalidade:350,mesesMensalidade:3,metaAdesao:2400,metaMensalidade:1050}}):null});
  return {...web,events,calls,control,adm,adminKey,accountOf:email=>signups.get(email)?.account,open:(id,extra)=>account(id,extra),close:async()=>{await web.close();api.closeAllConnections();await new Promise(ok=>api.close(ok));}};
}
/** The script of the preview: the tour of links, the doors that open an account and the doors that open the Central already in. Only here, never in the product. */
export function startPreview(web,{port=51432,quiet=false}={}){
  web.adm?.openPreviewLogin(previewLogin);
  const models=[["padrao","Padrão"],["conversa","Conversa"],["frase","Frase"]].filter(([id])=>(process.env.LOOKS || "padrao,conversa,frase").split(",").includes(id));
  const links=Object.entries(scenarios).map(([id,x])=>`<li><a href="/abrir/${id}">${x.title}</a>${/configurar/.test(x.go) && x.role!=="seller"?` <small>${models.slice(1).map(([m,label])=>`<a href="/abrir/${m}/${id}">${label}</a>`).join(" · ")}</small>`:""}</li>`).join("");
  const page=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Roteiro da prévia</title>
    <style>body{font:16px/1.5 system-ui;max-width:640px;margin:40px auto;padding:0 20px;color:#1b1d22}li{margin:6px 0}a{color:inherit}code{background:#f1f2f5;padding:2px 6px;border-radius:6px}</style>
    <h1>Roteiro da prévia</h1><p>Dados fictícios. Nada sai deste computador.</p>
    <h2>Criar conta</h2><p>${models.map(([id,label])=>`<a href="/novo/${id}">Modelo ${label.toLowerCase()}</a>`).join(" · ")} · <a href="/sair">Entrar</a></p>
    <ul><li>Código certo: <code>123456</code></li><li>Errado: qualquer outro. Cinco erros bloqueiam o código</li><li>Código que expira em 3 segundos: e-mail começando com <code>curto</code></li><li>Sem rede no código: <code>999999</code></li><li>Sem rede no envio: e-mail começando com <code>semrede</code></li><li>Muitos pedidos: e-mail começando com <code>limite</code></li>
    <li>Na empresa: <code>Sem resposta</code> perde a resposta sempre, <code>Perdida uma vez</code> perde só a primeira, <code>Ocupado</code>, <code>Prova vencida</code>, <code>Termos novos</code>, <code>Ja criada</code> e <code>Ja tenho conta</code></li><li>Senha recusada: qualquer uma com <code>recusada</code></li>
    <li><a href="/cadastro/fechar">Fechar o cadastro nesta prévia</a> · <a href="/cadastro/abrir">Abrir de novo</a></li></ul>
    <h2>Setup, leitura, resultado e Dashboard</h2>${models.length>1?"<p>O nome abre no modelo padrão. Ao lado, o mesmo estado nos outros dois.</p>":""}<ul>${links}</ul><p><a href="/eventos">Eventos medidos nesta prévia</a></p></html>`;
  // The Central ADM of the preview: the e-mails and passwords of the team (test values), and the code the app would show now, because there is no app on this preview.
  const team=()=>`<h2>Central ADM</h2><p><b>Usuário de teste:</b> entra em <a href="${web.origin}/dashboard">/dashboard</a> com <code>${previewLogin.email}</code> e a senha <code>${previewLogin.password}</code>, sem pedir o código (só nesta prévia; papel dono).</p><p><b>Entrar direto, já dentro:</b> <a href="/abrir/adm">Dono</a> · <a href="/abrir/adm/gerente">Gerente de contas</a> · <a href="/abrir/adm/leitura">Só ver</a>. Valem só nesta prévia.</p><p>Para ver a entrada de verdade: <a href="${web.origin}/dashboard">abrir a entrada da equipe</a> (${web.origin}/dashboard). A equipe entra com e-mail, senha e o código do aplicativo; aqui não há aplicativo, então o código de agora aparece abaixo (muda a cada 30 segundos).</p>
    <table cellpadding="6"><tr><th align="left">Papel</th><th align="left">E-mail</th><th align="left">Senha</th><th align="left">Código agora</th></tr>${Object.values(staffLogins).map(x=>`<tr><td>${x.role==="owner"?"Dono":x.role==="account_manager"?"Gerente de contas":"Só ver"}</td><td><code>${x.email}</code></td><td><code>${x.password}</code></td><td><code>${web.adm.codeFor(x.email)}</code></td></tr>`).join("")}</table>
    <p>Pessoa sem segundo fator, para ver o cadastro com QR: <code>nina@equipe.test</code>, código de ativação <code>${web.adm.staff.find(x=>x.email==="nina@equipe.test").code ?? "(já ativada)"}</code> em “Tenho um código” (senha nova de 12 caracteres ou mais).</p>
    <p>Empresa de teste que pede liberação: <a href="/abrir/pay-venceu">Paywall com “Pedir liberação”</a>. Entrar como suporte: abra uma empresa na Central e use “Entrar como suporte”.</p>`;
  const cookie=token=>"sa2_session="+token+"; HttpOnly; SameSite=Strict; Path=/api/v2"+(token?"":"; Max-Age=0");
  const roles={adm:"owner",dono:"owner",papel:"admin",gerente:"account_manager",leitura:"viewer"}, staffCookie=token=>"sa2_staff="+token+"; Max-Age=43200; HttpOnly; SameSite=Strict; Path=/api/admin";
  const server=createServer((req,res)=>{
    const entry=req.url.match(/^\/abrir\/adm(?:\/(dono|papel|gerente|leitura))?$/);
    if(entry){const token=web.adm.enter(roles[entry[1] ?? "adm"]);if(!token){res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});return res.end("Esse papel não existe nesta prévia.");}
      res.writeHead(302,{Location:web.origin+"/dashboard","Set-Cookie":staffCookie(token),"Cache-Control":"no-store"});return res.end();}
    const [,model,id]=req.url.match(/^\/abrir\/(?:(padrao|conversa|frase)\/)?([a-z0-9-]+)$/) ?? [];
    if(id && scenarios[id]){res.writeHead(302,{Location:web.origin+scenarios[id].go,"Set-Cookie":cookie(web.open(id,{experience:model || "padrao"}).token),"Cache-Control":"no-store"});return res.end();}
    const look=req.url.match(/^\/novo\/(padrao|conversa|frase)$/)?.[1];
    const door=req.url.match(/^\/cadastro\/(abrir|fechar)$/)?.[1];
    if(door){web.control.open=door==="abrir";res.writeHead(302,{Location:web.origin+"/criar-conta","Set-Cookie":cookie(""),"Cache-Control":"no-store"});return res.end();}
    if(look){res.writeHead(302,{Location:web.origin+"/criar-conta"+(look==="padrao"?"":"/"+look),"Set-Cookie":cookie(""),"Cache-Control":"no-store"});return res.end();}
    if(req.url==="/eventos"){res.writeHead(200,{"Content-Type":"text/plain; charset=utf-8"});return res.end(web.events.map(e=>[new Date(e.at).toLocaleTimeString("pt-BR"),e.experience,e.device,e.events?.map(x=>x.kind+(x.step?" "+x.step:"")).join(", ")].join("  ")).join("\n") || "Nenhum evento ainda.");}
    if(req.url==="/sair"){res.writeHead(302,{Location:web.origin+"/","Set-Cookie":cookie("")});return res.end();}
    if(req.url==="/healthz")return json(res,200,{fixture:true,revision:web.revision});
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});res.end(page.replace("</html>",team()+"</html>"));
  });
  return new Promise(ok=>server.listen(port,"127.0.0.1",()=>{
    const origin="http://"+new URL(web.origin).hostname+":"+server.address().port;
    if(!quiet)console.log("roteiro "+origin+"/",web.origin,web.revision);
    const stop=server.close.bind(server);
    ok(Object.assign(server,{origin,close:done=>{server.closeAllConnections();return stop(done);}}));
  }));
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const web=await startOnboarding(process.argv[2],{port:51431,admin:true});
  // The launch has no terms and no acceptance: the preview shows the sign-up as the product will have it. SA_PREVIEW_TERMOS=1 brings the terms back for who wants to see them.
  if(process.env.SA_PREVIEW_TERMOS!=="1")web.control.termsVersion=null;
  await startPreview(web);
}
