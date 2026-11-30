"use client";
import {useEffect, useState} from "react";

export function useMedia(query) {
  const [matches,setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener("change",sync);
    return () => media.removeEventListener("change",sync);
  },[query]);
  return matches;
}
export const useNarrow = () => useMedia("(max-width: 700px)");
