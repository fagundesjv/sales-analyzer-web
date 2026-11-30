"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {v2Request} from "./v2-client";

/** The guided setup of one company: what the API says is done, the profile it comes from, and the writes, one at a time. */
export function useSetup(context, manager, pace, enabled = true) {
  const [state,setState] = useState({});
  const [profile,setProfile] = useState(undefined);
  const [save,setSave] = useState(null);
  const [savedAt,setSavedAt] = useState(null);
  const [tick,setTick] = useState(0);
  const latest = useRef({});
  const line = useRef(Promise.resolve());
  const intents = useRef(new Map());
  const leaving = useRef(null);
  const accept = useCallback(value => {latest.current.data = value;setState({data:value});return value;},[]);
  const acceptProfile = useCallback(value => {latest.current.profile = value;setProfile(value);return value;},[]);
  useEffect(() => {
    // A seller can have a number to connect where there is no setup at all.
    if (!enabled) {accept({required:false,role:"seller",tours:[]});return;}
    const controller = new AbortController();
    v2Request("onboarding",{context,signal:controller.signal}).then(value => {if (!controller.signal.aborted) accept(value);},
      error => {if (!controller.signal.aborted) setState(old => ({...old,error}));});
    return () => controller.abort();
  },[context,tick,accept,enabled]);
  useEffect(() => {
    if (!manager) {setProfile(null);return;}
    const controller = new AbortController();
    // Without the profile the form starts from the session, and asks again before it writes.
    v2Request("company/profile",{context,signal:controller.signal}).then(value => {if (!controller.signal.aborted) acceptProfile(value);},
      () => {if (!controller.signal.aborted) setProfile(null);});
    return () => controller.abort();
  },[context,manager,acceptProfile]);
  useEffect(() => {
    if (!pace) return;
    const timer = setTimeout(() => setTick(n => n + 1),pace);
    return () => clearTimeout(timer);
  },[pace,state,tick]);
  // Every write waits for the one before it.
  const queue = useCallback(work => {
    setSave("saving");
    const next = line.current.catch(() => {}).then(work);
    line.current = next;
    next.then(() => {setSavedAt(Date.now());if (line.current === next) setSave("saved");},
      () => {if (line.current === next) setSave("error");});
    return next;
  },[]);
  const refresh = useCallback(async () => accept(await v2Request("onboarding",{context})),[accept,context]);
  const change = useCallback(body => queue(async () => {
    const send = () => v2Request("onboarding",{context,method:"PATCH",key:crypto.randomUUID(),body:{version:latest.current.data.version,...body}});
    try {return accept(await send());}
    catch (error) {
      if (error.code !== "onboarding_conflict") throw error;
      // Another tab saved first. Its version is the new start, and this change still applies on top of it.
      await refresh();
      return accept(await send());
    }
  }),[accept,context,queue,refresh]);
  /** One section of the profile. The rest of the section comes from what the API has now, never from an older copy. */
  const saveProfile = useCallback((section, build) => queue(async () => {
    const read = async () => acceptProfile(await v2Request("company/profile",{context}));
    const send = async () => {
      const body = {version:latest.current.profile.version,section,data:build(latest.current.profile)}, signature = JSON.stringify(body);
      const kept = intents.current.get(section), key = kept?.signature === signature ? kept.key : crypto.randomUUID();
      // The same content keeps its key, so a lost answer is recovered instead of written twice.
      intents.current.set(section,{signature,key});
      const value = await v2Request("company/profile",{context,method:"PATCH",key,body});
      intents.current.delete(section);
      return acceptProfile(value);
    };
    if (!latest.current.profile) await read();
    try {return await send();}
    catch (error) {
      if (error.code !== "company_profile_conflict") throw error;
      await read();
      return send();
    }
  }),[acceptProfile,context,queue]);
  return {...state,profile,loading:!state.data && !state.error,save,savedAt,context,accept,refresh,change,saveProfile,
    settle:() => line.current.catch(() => {}),
    /** What the open step saves when the person leaves it for later. */
    onLeave:work => {leaving.current = work;},leave:async () => {await leaving.current?.();},
    retry:() => setTick(n => n + 1)};
}
