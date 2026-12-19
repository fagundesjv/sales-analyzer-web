"use client";
import {useEffect, useState} from "react";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";

/**
 * The desk of the clients, whole: the API gives at most a hundred companies a page, so the rest comes by page after the first and the rows are one list.
 * The first page shows at once; the others fill in when they arrive.
 */
export function useWholeDesk(query) {
  const first = useStaffRead(query && query + "&limit=100"), data = first.data, [more, setMore] = useState({key:"", items:[]}), key = data ? data.now : "";
  useEffect(() => {
    if (!data || data.total <= data.items.length) {setMore({key, items:[]});return;}
    let alive = true;
    (async () => {
      const items = [];
      for (let page = 2; page <= Math.ceil(data.total / data.limit); page++) items.push(...(await staffRequest(query + "&limit=100&page=" + page)).items);
      if (alive) setMore({key, items});
    })().catch(() => {});
    return () => {alive = false;};
  }, [key]);
  return {...first, data:data ? {...data, items:[...data.items, ...(more.key === key ? more.items : [])]} : data};
}
