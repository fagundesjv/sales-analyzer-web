"use client";
import {useEffect, useState} from "react";
import {VisuallyHidden} from "@content-ventures/design-system/v3";
import {LoaderCircle} from "lucide-react";
import {brandQr} from "../../lib/brand-qr";
import css from "./brand-qr-image.module.css";

/** How long the brand's drawing may take before the picture that arrived is shown instead. */
export const BRAND_QR_WAIT_MS = 1000;

/**
 * The pairing code as the person sees it, in the brand's colour with its mark in the middle. The picture that arrives from the API is never the first thing shown:
 *  - the first code waits, with the loading indicator, until `brandQr` answers, and then shows the redrawn one (decoded first, so the swap does not blink);
 *  - the picture that arrived comes in only if `brandQr` fails, is not sure of what it read (it gives the same picture back), or takes more than a second; once it is shown it stays, with no late swap;
 *  - a new code (the code renews while it waits to be scanned) leaves the previous one on the screen until the new one is ready, by the same rules, so the code never blinks nor goes blank.
 * What is shown is always the code of the url that arrived, or the one before it for at most that second: the redrawn one reads the same as the original.
 */
export function QrImage({url, ...props}) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    let alive = true, settled = false;
    const show = src => {if (!alive || settled) return;settled = true;setShown(src);};
    const late = setTimeout(() => show(url), BRAND_QR_WAIT_MS);
    brandQr(url).then(async next => {
      if (!alive) return;
      if (!next || next === url) return show(url);
      const probe = new Image();
      probe.src = next;
      await probe.decode();
      show(next);
    }).catch(() => show(url));
    return () => {alive = false;clearTimeout(late);};
  }, [url]);
  if (!shown) return <span role="status" className={css.wait} style={{"--qr": (Number(props.width) || 216) + "px"}}>
    <LoaderCircle size={26} aria-hidden="true" /><VisuallyHidden>Preparando o código…</VisuallyHidden></span>;
  return <img {...props} src={shown} />;
}
