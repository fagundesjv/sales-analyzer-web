"use client";
import {useEffect} from "react";

/** The desk asks again every minute while the screen is in sight, as the V1's does. */
export function useEveryMinute(read) {
  useEffect(() => {
    const again = () => {if (document.visibilityState === "visible") read.retry();};
    const timer = setInterval(again, 60000);
    return () => clearInterval(timer);
  }, [read.retry]);
}
/** While the API still counts, the page says so and asks again soon. */
export function useCounting(read, pending) {
  useEffect(() => {
    if (!(pending > 0)) return;
    const timer = setTimeout(read.retry, 3000);
    return () => clearTimeout(timer);
  }, [pending, read.data]);
}
