"use client";
import {useEffect,useMemo,useRef,useState} from 'react';
import {useV2Action,useV2Read} from '../../lib/v2-client';
import {readingActive,replyRefreshView} from '../../lib/reply-refresh.mjs';
import {ReplyDock} from './analysis-card';
import {useDiagnosticRun} from './use-diagnostic-run';

/** Refresh requests the existing, authorized reading queue; opening a conversation never starts a paid reading. */
export function ConversationReply({item,line,context,session,refresh,...props}) {
  const stale=Boolean(item.pendingRevision),enabled=stale&&Boolean(item.connectionId&&item.analysis?.reply);
  const history=useV2Read(enabled?'diagnostics?connectionId='+item.connectionId+'&limit=1':null,context);
  const operation=useV2Read(enabled?'zoe/operation':null,context);
  const action=useV2Action(context);
  const [selection,setSelection]=useState(null);
  const latest=history.data?.items?.[0];
  const observed=useMemo(()=>readingActive(latest)?{id:latest.id,context,job:latest}:null,[latest,context]);
  const selected=selection?.context===context?selection:observed;
  const run=useDiagnosticRun(selected,context);
  const job=run.data??selected?.job??latest;
  const completed=useRef(null);
  useEffect(()=>{
    if (!selected || !['completed','failed'].includes(job?.status) || completed.current===job.id) return;
    completed.current=job.id;
    refresh();history.retry();
  },[job,selected,refresh,history.retry]);
  const update=replyRefreshView({stale,reply:item.analysis?.reply,job,line,paused:operation.data?.paused,
    starting:action.pending,error:action.error||run.error?.message,errorCode:action.errorCode,
    readOnly:session.support&&session.support.manage!==true,manager:session.workspace.role==='manager'});
  function request() {
    if (!enabled || update?.blocked || update?.pending) return;
    action.run('diagnostics','POST',{connectionId:item.connectionId},job=>{
      setSelection({id:job.id,context,job});
      refresh();
    });
  }
  return <ReplyDock {...props} item={item} context={context} update={update}
    refresh={enabled&&!update?.blocked?request:undefined} />;
}
