const integers = new Intl.NumberFormat("pt-BR");
const count = value => Number.isSafeInteger(value) && value >= 0;
const time = new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"});
export const conversations = value => integers.format(value) + (value === 1 ? " conversa" : " conversas");
const at = value => Number.isFinite(Date.parse(value || "")) ? time.format(new Date(value)) : null;

const dashboard = {label:"Ir para o Dashboard",leave:true};
const reconnect = {label:"Reconectar WhatsApp",href:"configurar/whatsapp"};
// What the account holds, in words of the person, always with a way out.
const holds = {
  setup:{title:"Falta conectar o WhatsApp",text:"A leitura começa sozinha quando o número conectar.",action:{label:"Conectar WhatsApp",href:"configurar/whatsapp"},line:true},
  trial_paused:{title:"A leitura está pausada",text:"O teste continua valendo.",action:dashboard,line:true},
  trial_limit:{title:"O teste chegou ao limite de leitura",text:"O que já foi lido continua disponível.",action:dashboard},
  paywall:{title:"O teste terminou",text:"O que já foi lido continua disponível.",action:dashboard},
  canceled:{title:"A conta está cancelada",text:"O que já foi lido continua disponível.",action:dashboard},
  suspended:{title:"A conta está suspensa",text:"Nada foi apagado.",support:true},
  line_without_member:{title:"Ninguém atende por este número",text:"A leitura espera até alguém atender por ele.",action:{label:"Abrir WhatsApps",href:"whatsapps"},line:true},
  line_number_unknown:{title:"Falta confirmar o número",text:"Antes de ler, é preciso saber se é o mesmo número de antes.",action:{label:"Abrir o WhatsApp",href:"configurar/whatsapp"},line:true},
};
const stages = [{id:"history",label:"Receber o histórico do celular"},{id:"reading",label:"Ler as conversas"}];
const active = ["waiting","history","reading"];

/** The next actionable line, without discarding results already available. */
export function currentReading(list) {
  const readings = Array.isArray(list) ? list : [], by = test => readings.find(test);
  return by(item => active.includes(item.stage)&&!item.hold) ?? by(item=>active.includes(item.stage)) ??
    by(item=>item.stage==="failed") ?? by(item=>item.stage==="empty"&&item.resumesAt) ??
    by(item => item.stage === "radar") ?? readings[0] ?? null;
}
export function readingLines(list){
  if(!Array.isArray(list)||list.length<2)return [];
  return list.map((item,i)=>{
    const {kind,progress}=readingView({reading:item});
    const label=(i+1)+". "+(item.lineName||"WhatsApp");
    const value=kind==="completed"?"Concluída":kind==="failed"?"Erro na análise":kind==="hold"?"Pausada":
      item.stage==="empty"?(item.resumesAt?"Aguardando histórico":"Sem conversas"):kind==="queued"?"Na fila":
      progress?"Em análise · "+progress.label:"Em análise";
    return {label,value};
  });
}
export const finishedReading = list => (Array.isArray(list) ? list : []).find(item => item.stage === "radar") ?? null;
/** How often to ask again: often while it moves, seldom while it waits for someone or something. */
export function readingPace(reading) {
  if (!reading) return 2500;
  if (reading.hold) return 30_000;
  return active.includes(reading.stage) ? 2500 : reading.stage === "empty" ? 20_000 : null;
}
const can = (reading, id) => reading.actions?.find(item => item.id === id);

export function readingView({reading}) {
  const item = reading ?? {stage:"waiting"};
  if (item.hold) return {kind:"hold",...(holds[item.hold] || {title:"A leitura está em espera",text:"O que já foi lido continua disponível.",action:dashboard})};
  if (item.stage === "failed") {
    const retry = can(item,"retry"), gone = retry?.reason === "line_disconnected";
    return {kind:"failed",said:gone ? "Desconectado" : "",title:gone ? "O WhatsApp desconectou" : "A leitura foi interrompida",text:gone ? "A leitura parou no meio. O que já foi lido está guardado." : item.error?.message || "O que já foi lido está guardado.",
      action:gone ? reconnect : retry?.available ? {label:"Tentar de novo",ask:"retry"} : dashboard,
      choices:can(item,"other_line")?.available ? [{id:"other_line",title:"Conectar outro número"}] : []};
  }
  if (item.stage === "empty") {
    const when = at(item.resumesAt);
    // Right after the QR the phone is still sending its history (owner, 01/12/2026): that is waiting, never "no conversations".
    const fresh = Date.now() - Date.parse(item.connectedAt || "") < 15 * 60_000;
    if (fresh) return {kind:"running",title:"Recebendo as conversas do seu WhatsApp",
      text:"O celular está enviando o histórico. Leva de alguns segundos a alguns minutos. A Zoe começa a ler sozinha assim que chegar" + (when ? " (próxima conferência às " + when + ")." : "."),
      progress:null,trail:[{id:"history",label:"Receber o histórico do celular",state:"current"},{id:"reading",label:"Ler as conversas",state:"upcoming"}]};
    return {kind:"empty",title:"Ainda não há conversas para ler",text:"Procuramos neste número e não achamos conversas." + (when ? " A leitura tenta de novo às " + when + "." : ""),
      choices:[can(item,"wait_history")?.available && {id:"wait_history",title:"Esperar novas conversas",detail:when ? "Tenta de novo às " + when + "." : "Tenta de novo sozinha."},
        can(item,"retry")?.available && {id:"retry",title:"Tentar agora",detail:"Procurar de novo."},
        can(item,"other_line")?.available && {id:"other_line",title:"Conectar outro número",detail:"Histórico em outro WhatsApp."}].filter(Boolean)};
  }
  if (item.stage === "radar") {
    const total = item.report?.conversations;
    return {kind:"completed",total:count(total) ? total : null,title:"Leitura concluída",text:count(total) ? conversations(total) + (total === 1 ? " lida." : " lidas.") : undefined,action:{label:"Ver o resultado",href:"configurar/resultado"}};
  }
  const started = item.stage !== "waiting";
  // A percentage is a count over a total. Without both, the screen says it is reading and nothing more.
  const known = item.stage === "reading" && count(item.read) && count(item.total) && item.total > 0 && item.read <= item.total;
  const here = stages.findIndex(stage => stage.id === item.stage);
  return {kind:started ? "running" : "queued",title:item.stage === "history" ? "Recebendo as conversas do seu WhatsApp" : started ? "A Zoe está lendo suas conversas" : "A leitura já vai começar",
    text:"Pode fechar esta página. A leitura continua.",
    progress:known ? {read:item.read,total:item.total,percent:Math.floor(item.read / item.total * 100),
      label:item.read === 0 ? "Começando a ler " + conversations(item.total) : integers.format(item.read) + " de " + integers.format(item.total) + " conversas"} : null,
    trail:started && here >= 0 ? stages.map((stage,i) => ({...stage,state:i < here ? "done" : i === here ? "current" : "upcoming"})) :
      [{id:"now",label:started ? "Lendo as conversas" : "Na fila",state:"current"}]};
}
