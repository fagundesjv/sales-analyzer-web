"use client";
import {useEffect,useState} from "react";
import {Alert,ButtonLink} from "@content-ventures/design-system/v3";
import {useLines} from "../../lib/v2-lines";

// Only the current membership's lines. The joinable directory is not an access grant.
export function LineAlert({context,session,page}){
  const enabled=session.capabilities?.lines===true&&!session.support;
  const [revision,setRevision]=useState(0);
  const {lines}=useLines(context,enabled,page+"-"+revision);
  useEffect(()=>{
    if(!enabled)return;
    const refresh=()=>{if(document.visibilityState==="visible")setRevision(n=>n+1);};
    const timer=setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("sales:line-updated",refresh);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("sales:line-updated",refresh);
    };
  },[enabled]);
  if(!enabled)return null;
  const offline=lines.filter(line=>line.state==="disconnected"&&!line.disconnectPending);
  return offline.map(line=>{
    const manage=line.canAct!==false&&line.actions?.some(action=>action.id==="code"&&action.available);
    return <Alert key={line.connectionId} tone="attention" role="status" compact
      action={<ButtonLink size="sm" variant="secondary" href={"#whatsapps/"+line.connectionId}>Ver linha {line.name}</ButtonLink>}>
      <strong>{line.name} desconectou do WhatsApp.</strong>{" "}
      {manage?"Abra a linha para reconectar.":"Peça a reconexão ao responsável pela linha."}
    </Alert>;
  });
}
