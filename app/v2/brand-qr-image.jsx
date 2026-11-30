"use client";
import {useEffect, useState} from "react";
import {brandQr} from "../../lib/brand-qr";

/**
 * The pairing code as the person sees it. The picture that arrives from the API is shown at once and is what is scanned if nothing else comes: it is never held back.
 * Meanwhile the same modules are drawn again in the brand's colour with its mark in the middle (`brandQr`), and only when that is ready (and decoded, so the swap does not blink)
 * it takes the place. If the drawing is not sure of what it read, or fails in any way, the picture that arrived stays. A new code never wears the dress of the old one:
 * the swap is only for the url it was made from.
 */
export function QrImage({url, ...props}) {
  const [dressed, setDressed] = useState({from: url, src: url});
  const src = dressed.from === url ? dressed.src : url;
  useEffect(() => {
    let alive = true;
    brandQr(url).then(async next => {
      if (!alive || !next || next === url) return;
      const probe = new Image();
      probe.src = next;
      await probe.decode();
      if (alive) setDressed({from: url, src: next});
    }).catch(() => {});
    return () => {alive = false;};
  }, [url]);
  return <img {...props} src={src} />;
}
