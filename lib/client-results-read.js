"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {staffRequest} from './staff-client';

/** Refresh all loaded pages atomically. A drawer must not collapse the list back
 * to page one after a write, nor let an obsolete filter response replace it. */
export function useClientResults(query,paused){
 const current=useRef({query:null,pages:[],controller:null,busy:false});
 const [state,setState]=useState({query:null,pages:[],loading:true,moreLoading:false,error:null,moreError:null,updated:null});
 const load=useCallback(async(extend=false)=>{
  const previous=current.current,same=previous.query===query;
  if(extend&&previous.busy)return;
  previous.controller?.abort();
  const controller=new AbortController(),pages=same?previous.pages:[],request={query,pages,controller,busy:true};
  current.current=request;
  setState(old=>({...old,query,pages,loading:!extend,moreLoading:extend,error:null,moreError:null}));
  try{
   const count=Math.max(1,pages.length)+(extend?1:0);
   const result=extend?[...pages,await staffRequest(query+'&page='+count,{signal:controller.signal})]:
    await Promise.all(Array.from({length:count},(_,i)=>staffRequest(query+(i?'&page='+(i+1):''),{signal:controller.signal})));
   if(current.current!==request||controller.signal.aborted)return;
   current.current={...request,pages:result,busy:false};
   setState({query,pages:result,loading:false,moreLoading:false,error:null,moreError:null,updated:new Date().toISOString()});
  }catch(error){
   if(current.current!==request||controller.signal.aborted)return;
   current.current={...request,busy:false};
   setState(old=>({...old,loading:false,moreLoading:false,...(extend?{moreError:error}:{error})}));
  }
 },[query]);
 const retry=useCallback(()=>load(false),[load]),next=useCallback(()=>load(true),[load]);
 useEffect(()=>{load();return()=>current.current.controller?.abort();},[load]);
 useEffect(()=>{
  if(paused)return;
  const timer=setInterval(()=>{if(document.visibilityState==='visible'&&!current.current.busy)load();},60000);
  return()=>clearInterval(timer);
 },[load,paused]);
 const pages=state.query===query?state.pages:[];
 return {data:pages[0]??null,items:pages.flatMap(p=>p.items),loading:state.loading||state.query!==query,error:state.error,
  more:{loading:state.moreLoading,error:state.moreError},updated:state.updated,retry,next};
}
