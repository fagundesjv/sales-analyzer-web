"use client";
import {useEffect, useRef, useState} from "react";
import {useCalm, useSeen} from "./motion";
import s from "./landing.module.css";

/** The Zoe of the product, alive where there is a mouse: she waves when she comes into view and her eyes follow the pointer. A still picture elsewhere. */
export function ZoeLive() {
  const root = useRef(null), canvas = useRef(null), live = useRef(null), calm = useCalm(), seen = useSeen(root);
  const [ready,setReady] = useState(false);
  useEffect(() => {
    if (!seen || calm || !window.matchMedia("(pointer: fine) and (min-width: 861px)").matches) return;
    let gone = false, back;
    const look = event => live.current?.lookAtClient(event.clientX,event.clientY);
    import("../../src/vendor/zoe-avatar/zoe-avatar.js").then(async () => {
      if (gone) return;
      const avatar = await window.ZoeAvatar.create(canvas.current,{assetsUrl:"/zoe-avatar/manifest.json",autoplay:false});
      if (gone) return avatar.destroy();
      live.current = avatar;
      avatar.setMotionEnabled(true);
      avatar.setState("wave");
      avatar.play();
      setReady(true);
      back = setTimeout(() => avatar.setState("happy"),3400);
      window.addEventListener("pointermove",look,{passive:true});
    }).catch(() => {});
    return () => {gone = true;clearTimeout(back);window.removeEventListener("pointermove",look);live.current?.destroy();live.current = null;};
  },[seen,calm]);
  return <span className={s.zoeLive} ref={root} aria-hidden="true">
    {!ready && <img src="/assets/idle_thumbnail.png" width="384" height="384" alt="" />}
    <canvas ref={canvas} style={{opacity:ready ? 1 : 0}} />
  </span>;
}
