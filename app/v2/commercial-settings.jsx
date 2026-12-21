"use client";
import {useState} from "react";
import {Button,Checkbox,Input,Select,SwitchRow} from "@content-ventures/design-system/v3";
import {DetailRows,DetailSection,DetailText} from "../../src/ui/os/detail";
import {useV2Action,useV2Read} from "../../lib/v2-client";
import {ReadState} from "./read-state";
import css from "./central-ai.module.css";

const days=["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
const zones=["America/Sao_Paulo","America/Manaus","America/Rio_Branco","America/Noronha","UTC",...(Intl.supportedValuesOf?.("timeZone")||[])];
function FollowupHours({preview}) {
  if(!preview || preview.state==="missing")return <DetailText>Follow-ups bloqueados. Confira o expediente e o fuso da empresa nas configurações.</DetailText>;
  if(preview.state==="closed")return <DetailText>Follow-ups bloqueados. Os horários salvos para esta linha e para a empresa não coincidem nos próximos oito dias.</DetailText>;
  const when=new Intl.DateTimeFormat("pt-BR",{timeZone:preview.timezone,dateStyle:"short",timeStyle:"short"}).format(new Date(preview.nextAt));
  return <DetailText>{preview.state==="open"?"Expediente aberto ao consultar":"Próximo horário permitido"} pelas regras salvas em {when} ({preview.timezone}). Os limites de envio e a situação do pedido ainda serão conferidos.</DetailText>;
}
function PolicyEditor({initial,path,context,saved,reload}) {
  const action=useV2Action(context),[enabled,setEnabled]=useState(initial.enabled),[categories,setCategories]=useState(initial.categories);
  const [timezone,setTimezone]=useState(initial.timezone),[weekdays,setWeekdays]=useState(initial.weekdays),[consent,setConsent]=useState(false);
  const conflict=action.errorCode==="commercial_settings_conflict";
  const needConsent=enabled&&(!initial.enabled||categories.some(item=>!initial.categories.includes(item)));
  return <form className={css.form} onSubmit={event=>{
    event.preventDefault();if(conflict||needConsent&&!consent)return;const form=new FormData(event.currentTarget);
    action.run(path,"PUT",{version:initial.version,enabled,categories,timezone,weekdays,startTime:form.get("startTime"),endTime:form.get("endTime"),dailyLimit:Number(form.get("dailyLimit")),minGapMinutes:Number(form.get("minGapMinutes"))},saved);
  }}>
    <SwitchRow label="Envio automático da Zoe nesta linha" description="Configuração da sua conta. As mensagens podem ser enviadas sem abrir o atendimento." checked={enabled} onCheckedChange={value=>{setEnabled(value);setConsent(false);}} disabled={action.pending} />
    <fieldset><legend>Mensagens permitidas</legend><div className={css.choices}>{[["reply","Respostas sugeridas"],["followup","Follow-ups"]].map(([value,label])=><Checkbox key={value} label={label} checked={categories.includes(value)} onChange={event=>{setConsent(false);setCategories(old=>event.target.checked?[...old,value]:old.filter(x=>x!==value));}} />)}</div></fieldset>
    {categories.includes("followup")&&<>
      <DetailText>Só entram conversas que atingirem o ponto de corte depois que você ativar os follow-ups nesta linha. A Zoe respeita o expediente da empresa, as pausas e os limites da linha. Fora do expediente, aguarda o próximo horário permitido.</DetailText>
      <FollowupHours preview={initial.followupWindow} />
      <DetailText>Para pausar, desligue o envio e salve. Os lembretes manuais continuam na agenda.</DetailText>
    </>}
    <Select label="Fuso dos envios automáticos" value={timezone} onChange={setTimezone} searchable options={[...new Set([initial.timezone,...zones])].map(value=>({value,label:value}))} />
    <label>Início dos envios<Input type="time" name="startTime" required defaultValue={initial.startTime} /></label>
    <label>Fim dos envios<Input type="time" name="endTime" required defaultValue={initial.endTime} /></label>
    <fieldset><legend>Dias de envio</legend><div className={css.choices}>{days.map((label,value)=><Checkbox key={value} label={label} checked={weekdays.includes(value)} onChange={event=>setWeekdays(old=>event.target.checked?[...old,value]:old.filter(x=>x!==value))} />)}</div></fieldset>
    <label>Máximo de mensagens por dia<Input name="dailyLimit" type="number" required min="1" max="100" defaultValue={initial.dailyLimit} /></label>
    <label>Intervalo mínimo entre envios em minutos<Input name="minGapMinutes" type="number" required min="5" max="1440" defaultValue={initial.minGapMinutes} /></label>
    {needConsent&&<Checkbox label="Autorizo a Zoe a enviar automaticamente nas condições acima" checked={consent} onChange={event=>setConsent(event.target.checked)} />}
    <DetailText>Revisões, permissões e a situação do pedido são conferidas antes de cada envio. Entrega incerta exige conferência e não gera reenvio automático.</DetailText>
    {action.error&&<div role="alert"><p>{action.error}</p>{conflict&&<Button type="button" variant="ghost" onClick={reload}>Reler consentimento</Button>}</div>}
    <Button type="submit" disabled={action.pending||conflict||!categories.length||!weekdays.length||needConsent&&!consent}>{action.pending?"Salvando…":enabled?initial.enabled?"Salvar condições dos envios":"Ativar envio automático":"Salvar envio automático desligado"}</Button>
  </form>;
}
export function AutomationPolicy({connectionId,context}) {
  const path="automation/policies/"+connectionId, read=useV2Read(path,context),[saved,setSaved]=useState(null);
  if(read.error?.status===404)return null;
  return <DetailSection title="Envio automático da sua conta">
    <ReadState read={read}>{data=>{
      const value=saved||data;
      return <><p role="status">{value.enabled?"Ativado por você nesta linha":"Desligado. A Zoe só envia automaticamente após sua autorização."}</p>
        <PolicyEditor key={value.version} initial={value} path={path} context={context} saved={setSaved} reload={()=>{setSaved(null);read.retry();}} />
        {saved&&<p role="status">Consentimento e condições salvos.</p>}</>;
    }}</ReadState>
  </DetailSection>;
}
const units=[{value:"1440",label:"Dias"},{value:"60",label:"Horas"},{value:"1",label:"Minutos"}];
function asTouch(minutes){
  const unit=units.find(item=>minutes%Number(item.value)===0).value;
  return {unit,amount:String(minutes/Number(unit))};
}
const describeTouch=minutes=>{
  const {unit,amount}=asTouch(minutes);
  const label=units.find(item=>item.value===unit).label.toLowerCase();
  return amount+" "+(amount==="1"?label.slice(0,-1):label);
};
function TouchEditor({initial,context,saved,reload}) {
  const action=useV2Action(context),[values,setValues]=useState(()=>initial.touchDelaysMinutes.map(asTouch));
  const minutes=values.map(({unit,amount})=>Number(amount)*Number(unit));
  const valid=values.length>0&&values.every(({amount},i)=>/^\d+$/.test(amount)&&minutes[i]>=1&&minutes[i]<=129600&&(!i||minutes[i]>minutes[i-1]));
  const change=(index,patch)=>setValues(old=>old.map((v,i)=>i===index?{...v,...patch}:v));
  return <form className={css.form} onSubmit={event=>{event.preventDefault();if(valid)action.run("commercial/settings","PUT",{version:initial.version,touchDelaysMinutes:minutes},saved);}}>
    <DetailText>Escolha de um a seis toques, em ordem crescente. No envio automático, todos os prazos contam a partir do mesmo ponto de corte. Se o corte ocorrer às 10h, um toque de 1 hora vence às 11h. A sequência para quando o cliente responde.</DetailText>
    {values.map(({amount,unit},index)=><fieldset key={index}>
      <legend>Toque {index+1}</legend>
      <label>{"Prazo do toque "+(index+1)}<Input type="number" min="1" max={Math.floor(129600/Number(unit))} required value={amount} onChange={event=>change(index,{amount:event.target.value})} /></label>
      <Select label={"Unidade do toque "+(index+1)} value={unit} onChange={value=>change(index,{unit:value})} options={units} />
    </fieldset>)}
    {!valid&&<p role="alert">Use prazos inteiros, maiores que o anterior e de até 90 dias.</p>}
    <div className={css.actions}><Button type="button" variant="ghost" size="sm" disabled={!valid||values.length>=6||minutes.at(-1)>=129600} onClick={()=>setValues([...values,asTouch(Math.min(129600,minutes.at(-1)+1440))])}>Adicionar toque</Button>
      <Button type="button" variant="ghost" size="sm" disabled={values.length<=1} onClick={()=>setValues(old=>old.slice(0,-1))}>Remover último toque</Button></div>
    {action.error&&<div role="alert"><p>{action.error}</p><Button type="button" variant="ghost" onClick={reload}>Reler cadência</Button></div>}
    <Button type="submit" disabled={action.pending||!valid||action.errorCode==="commercial_settings_conflict"}>Salvar cadência de follow-ups</Button>
  </form>;
}
export function CommercialSettings({session,context}) {
  const read=useV2Read("commercial/settings",context),[saved,setSaved]=useState(null);
  if(read.error?.status===404)return null;
  return <DetailSection title="Cadência de follow-ups da Zoe">
    <ReadState read={read}>{data=>{
      const value=saved||data;
      return session.workspace.role==="manager"?<TouchEditor key={value.version} initial={value} context={context} saved={setSaved} reload={()=>{setSaved(null);read.retry();}} />:
        <DetailRows items={value.touchDelaysMinutes.map((minutes,i)=>({label:"Toque "+(i+1),value:describeTouch(minutes)}))} />;
    }}</ReadState>
    <DetailText>Os prazos organizam os próximos contatos. O envio automático depende do consentimento de cada pessoa em cada linha.</DetailText>
  </DetailSection>;
}
