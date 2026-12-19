"use client";
import {useEffect, useState} from "react";
import {useStaffRead} from "../../../lib/staff-client";
import {usersFromHash, usersHash, usersQuery} from "../../../lib/users-rules.mjs";

/**
 * The question of a page about the people of the clients, kept in the address: a link is the same page for whoever opens it. The search waits for the typing to stop, and
 * while a new question is answered the last answer stays on the screen, so the search keeps its focus and the dialogs stay open. `off` is for a page that asks nothing (the file of a person).
 */
export function useUsersState(route, {off = false} = {}) {
  const parsed = usersFromHash(route), [state, setState] = useState(parsed.state), [asked, setAsked] = useState(parsed.state.q.trim()), [last, setLast] = useState(null);
  // A link changes the address and the page follows it; what the page itself writes does not come back as news.
  useEffect(() => {setState(parsed.state);setAsked(parsed.state.q.trim());}, [route]);
  useEffect(() => {
    if (off) return;
    const target = "#" + usersHash(state);
    if (target !== window.location.hash) window.history.replaceState(null, "", target);
  }, [state]);
  useEffect(() => {const wait = setTimeout(() => setAsked(state.q.trim()), 300);return () => clearTimeout(wait);}, [state.q]);
  const query = usersQuery({...state, q:asked}), read = useStaffRead(off ? null : query);
  useEffect(() => {if (read.data) setLast(read.data);}, [read.data]);
  return {parsed, state, query, read, data:read.data ?? last, set:(patch, {keepPage = false} = {}) => setState(old => ({...old, ...patch, ...(keepPage || "page" in patch ? {} : {page:1})}))};
}
