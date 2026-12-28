export const dayKeys = ["seg","ter","qua","qui","sex","sab","dom"];
export const limits = {name:100,cnpj:18,phone:20,email:120,website:200,instagram:120,facebook:200,linkedin:200,
  cep:9,street:160,number:30,extra:120,district:80,city:80,uf:2,about:800};
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const minute = text => Number(text.slice(0,2)) * 60 + Number(text.slice(3));
/** Closing before it opens is the next day, and 24:00 is the end of this one. Null when the day cannot be read. */
export function daySpan(day) {
  if (!day?.open || !clock.test(day.start ?? "") || !(clock.test(day.end ?? "") || day.end === "24:00") || day.start === day.end) return null;
  const start = minute(day.start), end = minute(day.end), after = text => minute(text) < start ? minute(text) + 1440 : minute(text);
  const span = {start,end:end < start ? end + 1440 : end,pause:null};
  if (!day.pause) return span;
  if (!clock.test(day.pauseStart ?? "") || !clock.test(day.pauseEnd ?? "")) return null;
  const pause = [after(day.pauseStart),after(day.pauseEnd)];
  return pause[0] < pause[1] && pause[1] <= span.end ? {...span,pause} : null;
}
export const wholeDay = {start:"00:00",end:"24:00",pause:false,pauseStart:"",pauseEnd:""};
export const isWholeDay = day => day.start === "00:00" && day.end === "24:00";
export const sameTimes = "A abertura e o fechamento não podem ser iguais. Para o dia todo, marque 24 horas.";
export const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
export const zones = [["America/Sao_Paulo","Brasília"],["America/Manaus","Manaus"],["America/Rio_Branco","Rio Branco"],["America/Noronha","Fernando de Noronha"]];
export const zoneLabel = zone => zones.find(([id])=>id===zone)?.[1] ?? zone;
export const groups = [
  {key:"contact",label:"Identificação e contato", fields:[["name","Nome da empresa"],["cnpj","CNPJ"],["phone","Telefone comercial","tel"],["email","E-mail comercial","email"]]},
  {key:"online",label:"Presença online", fields:[["website","Website","url"],["instagram","Instagram"],["facebook","Facebook","url"],["linkedin","LinkedIn","url"]]},
  {key:"address",label:"Endereço", fields:[["cep","CEP"],["street","Logradouro"],["number","Número"],["extra","Complemento"],["district","Bairro"],["city","Cidade"],["uf","UF"]]},
  {key:"hours",label:"Expediente"},
  {key:"about",label:"Sobre a empresa",fields:[["about","Apresentação"]]},
];

export function format(key,value) {
  const digits=value.replace(/\D/g,"");
  if(key==="cep" && /^[0-9 -]+$/.test(value)) return digits.replace(/^(\d{5})(\d)/,"$1-$2");
  if(key==="cnpj") return value.toUpperCase().replace(/[^0-9A-Z]/g,"")
    .replace(/^(.{2})(.)/,"$1.$2").replace(/^(.{2}\..{3})(.)/,"$1.$2")
    .replace(/^(.{2}\..{3}\..{3})(.)/,"$1/$2").replace(/(\/.{4})(.)/,"$1-$2");
  if(key==="phone" && digits.length>=10 && digits.length<=11) return digits.replace(/^(\d{2})(\d{4,5})(\d{4})$/,"($1) $2-$3");
  if(key==="phone" && digits.startsWith("55") && [12,13].includes(digits.length)) return "+55 "+format("phone",digits.slice(2));
  return value.trim();
}

function validCnpj(value) {
  if(!/^[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}$/.test(value)) return false;
  const id=value.replace(/[./-]/g,"");
  if(/^(.)\1+$/.test(id)) return false;
  function digit(body){
    const sum=Array.from(body).reduce((sum,ch,i)=>sum+(ch.charCodeAt(0)-48)*((body.length-1-i)%8+2),0);
    const remainder=sum%11;
    return String(remainder<2?0:11-remainder);
  }
  return id[12]===digit(id.slice(0,12)) && id[13]===digit(id.slice(0,13));
}

// The first problem of a section and the field it belongs to, so a form can point at it.
export function profileIssue(section,data,night=false) {
  if(section==="hours") {
    try {if(!data?.timezone)throw Error();new Intl.DateTimeFormat("pt-BR",{timeZone:data.timezone});}
    catch {return {field:"timezone",message:"Informe um fuso horário válido."};}
    if(!data?.days || !dayKeys.every(key=>Object.hasOwn(data.days,key))) return {message:"Confira os sete dias da semana."};
    if(!dayKeys.some(key=>data.days[key]?.open))return {message:"Selecione pelo menos um dia de atendimento."};
    for(const key of dayKeys) {
      const day=data.days[key];
      if(!day || typeof day.open!=="boolean") return {field:key,message:"Confira o expediente."};
      if(!day.open) continue;
      if(night && day.start && day.start===day.end) return {field:key,message:sameTimes};
      const span=daySpan(day);
      if(!span && day.pause && daySpan({...day,pause:false})) {
        const name=weekdays[dayKeys.indexOf(key)].toLowerCase();
        return {field:key,pause:true,message:`O intervalo de ${name} deve ficar dentro do expediente. Informe o expediente completo, da abertura ao fechamento.`};
      }
      if(!span || (!night && span.end>=1440))
        return {field:key,message:"Confira o início e o fim do expediente."};
    }
    return null;
  }
  const group=groups.find(x=>x.key===section);
  if(!group?.fields || !data || Array.isArray(data) || typeof data!=="object") return {message:"Seção inválida."};
  for(const [key,,type] of group.fields) {
    const value=data[key];
    const issue=message=>({field:key,message});
    if(typeof value!=="string" || value.length>limits[key]) return issue("Revise o tamanho dos campos.");
    if(key==="name" && !value.trim()) return issue("Informe o nome da empresa.");
    if(!value) continue;
    if(type==="email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return issue("Confira o e-mail comercial.");
    if(type==="url") {
      try {if(!["https:","http:"].includes(new URL(value).protocol)) throw Error();}
      catch {return issue("Informe um endereço que comece com https:// ou http://.");}
    }
    if(key==="uf" && !states.includes(value)) return issue("Selecione a UF.");
    if(key==="cep" && !/^\d{5}-\d{3}$/.test(value)) return issue("O CEP precisa de oito dígitos.");
    if(key==="phone" && !/^(?:\+55 )?\(\d{2}\) \d{4,5}-\d{4}$/.test(value)) return issue("Informe o telefone com DDD.");
    if(key==="instagram" && !/^@?[A-Za-z0-9._]{1,30}$/.test(value)) return issue("Informe o usuário do Instagram.");
    if(key==="cnpj" && !validCnpj(value)) return issue("Confira o CNPJ e seus dígitos verificadores.");
  }
  return null;
}

export function validateProfile(section,data) {
  return profileIssue(section,data)?.message ?? "";
}

// The suggestion that opens an empty week, and the shape the API reads.
export const suggestedHours = () => ({timezone:"America/Sao_Paulo",days:dayKeys.map((_,i) => (
  {open:i < 5,start:"08:00",end:"18:00",pause:false,pauseStart:"",pauseEnd:""}))});
export const hoursData = draft => ({timezone:draft.timezone,days:Object.fromEntries(dayKeys.map((key,i) => [key,draft.days[i]]))});
