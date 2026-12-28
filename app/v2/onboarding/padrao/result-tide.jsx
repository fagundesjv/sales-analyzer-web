"use client";
import {useEffect, useRef} from "react";
import {wavePath} from "../../../../lib/onboarding-result.mjs";

// Reuse the report's curve. Only the light around it is scattered, never the sample heights.
export function ResultTide({values}) {
  const ref = useRef(null);
  const path = wavePath(values,900,240,{scale:.64,floor:.18});
  useEffect(() => {
    const el = ref.current, ctx = el.getContext("2d");
    if (!ctx) return;
    const curve = document.createElementNS("http://www.w3.org/2000/svg","path");
    curve.setAttribute("d",path);
    const points = [];
    for (let offset=0;offset<curve.getTotalLength();offset+=2) {
      const point = curve.getPointAtLength(offset);
      points.push(point);
      if (point.x>=899) break;
    }
    const resize = new ResizeObserver(()=>{
      const width = el.clientWidth, height = el.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio,2);
      el.width = Math.round(width*dpr);
      el.height = Math.round(height*dpr);
      ctx.scale(dpr,dpr);
      const ink = getComputedStyle(el).getPropertyValue("--lime").trim();
      let seed = 137;
      const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = ink;
      for (let i=0;i<width*45;i++) {
        const point = points[Math.floor(random()*points.length)];
        const x = (point.x+random()*2-1)*width/900;
        const y = point.y*height/240;
        const below = random()>.28;
        const scatter = random()**2;
        const dy = below ? scatter*(height-y) : -scatter*height*.18;
        const size = .5+random()**4*1.25;
        ctx.globalAlpha = (.1+.55*random())*(1-scatter*.93);
        ctx.fillRect(x,y+dy,size,size);
      }
      ctx.filter = "blur(5px)";
      ctx.globalAlpha = .75;
      ctx.drawImage(el,0,0,width,height);
    });
    resize.observe(el);
    return () => resize.disconnect();
  },[path]);
  return <canvas ref={ref} aria-hidden="true" />;
}
