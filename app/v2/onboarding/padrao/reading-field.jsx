"use client";
import {useEffect, useRef} from "react";
import s from "./reading-wheel.module.css";

const turn = Math.PI*2;
const {cos,sin} = Math;

// Sample a folded torus in 3D. The same grains move from frame to frame, including the sparks
// outside the surface. No particle represents a specific person or a unit of work.
function grains(count) {
  let seed = 37;
  const noise = () => (seed = seed*16807 % 2147483647) / 2147483647;
  const cloud = new Float32Array(count*5);
  for (let i=0; i<cloud.length; i+=5) {
    cloud[i] = turn*noise();
    cloud[i+1] = noise()*turn;
    cloud[i+2] = noise()**6 * (noise()-.3);
    cloud[i+3] = noise();
    cloud[i+4] = noise()**9;
  }
  return cloud;
}

function surface(ctx,cloud,cx,cy,r,t,ink) {
  const tilt = .3*sin(t*.75), ct = cos(tilt), st = sin(tilt);
  ctx.fillStyle = ink;
  for (let i=0; i<cloud.length; i+=5) {
    const mist = cloud[i+2], seed = cloud[i+3], spark = cloud[i+4];
    const u = cloud[i] + t*(.32+.15*mist);
    const v = cloud[i+1] + u*2 + t + .6*sin(u*3-t);
    const fold = sin(3*u - t*1.35 + .4*sin(2*v+t));
    const radius = 1 + .1*sin(2*u+t) + .073*fold + (.17+.07*sin(3*u+t))*cos(v) + mist;
    const z = .32*sin(v) + .22*fold + .13*sin(u*2+t);
    const x = radius*cos(u), y = radius*sin(u);
    const depth = st*x + ct*z;
    const scale = r/(1-depth*.22);
    const px = cx + scale*(ct*x - st*z);
    const py = cy + scale*(y*.93 + .13*z);
    const light = .55 + .45*cos(2*u-t+1.5*sin(v));
    const size = (.45+spark*1.25+depth*.32)*Math.min(1.5,r/115+.24);
    ctx.globalAlpha = Math.min(1,(.06+light*.41+spark*.3)*(.6+seed*.62)*(1+depth*.68));
    ctx.fillRect(px,py,size,size);
  }
}

// A stream of light joins the field to the selected orbit. Its direction changes with the selection.
function stream(ctx,cloud,cx,cy,r,t,endX,endY,ink) {
  const angle = Math.atan2(endY-cy,endX-cx);
  const startX = cx+r*.95*cos(angle), startY = cy+r*.9*sin(angle);
  ctx.fillStyle = ink;
  for (let i=0;i<cloud.length;i+=35) {
    const f = (cloud[i+3]+t*.44)%1;
    const wave = sin(Math.PI*f);
    const z = cloud[i+2], seed = cloud[i+1];
    const dx = cos(seed+f*9+t*2), dy = sin(seed+f*9+t*2);
    const x = startX+(endX-startX)*f;
    const y = startY+(endY-startY)*f*f*(3-2*f);
    const spread = (.035+.14*(1-f)+z*.55)*r;
    const size = .45+cloud[i+4]*1.75;
    ctx.globalAlpha = (.04+.24*wave)*(.8+.2*dx);
    ctx.fillRect(x+dx*spread*.36,y+spread*dy+wave*sin(6*f-t*3)*r*.07,size,size);
  }
  ctx.globalAlpha = 1;
}

export function ReadingField({target,selection}) {
  const canvas = useRef(null);
  const aim = useRef(target);
  const kick = useRef(0);
  const redraw = useRef(null);
  useEffect(() => {
    aim.current = target;
    kick.current = 1;
    redraw.current?.();
  },[target,selection]);

  useEffect(() => {
    const el = canvas.current, ctx = el.getContext("2d");
    if (!ctx) return;
    const glow = document.createElement("canvas"), haze = glow.getContext("2d");
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cloud = grains(el.clientWidth < 500 ? 12500 : 32000);
    const ink = getComputedStyle(el).getPropertyValue("--lime").trim();
    let timer,prev=0,time=1.4,visible=false,y=aim.current;
    function draw(now) {
      timer = 0;
      if (!visible || document.hidden || !el.width || !el.height) return;
      if (!media.matches) timer = requestAnimationFrame(draw);
      if (now && now-prev < 1000/26) return;
      const dt = media.matches || !prev ? 0 : Math.min(.08,(now-prev)/1000);
      prev = now;
      time += dt*.67;
      y = media.matches ? aim.current : y + (aim.current-y)*Math.min(1,dt*9);
      kick.current = media.matches ? 0 : kick.current*Math.exp(-dt*4);
      const w = el.clientWidth, h = el.clientHeight;
      const cx = w*.30, cy = h*.5, r = Math.min(w*.177,h*.31)*(1+.045*kick.current);
      ctx.setTransform(el.width/w,0,0,el.height/h,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation = "lighter";
      surface(ctx,cloud,cx,cy,r,time,ink);
      stream(ctx,cloud,cx,cy,r,time,w*.622,h*y,ink);
      // Downsample before diffusion to keep the glow soft without a full-resolution blur.
      haze.clearRect(0,0,glow.width,glow.height);
      haze.drawImage(el,0,0,glow.width,glow.height);
      ctx.filter = "blur("+Math.max(2,el.width/185)+"px)";
      ctx.globalAlpha = .8;
      ctx.drawImage(glow,0,0,w,h);
      ctx.filter = "none";
      ctx.globalAlpha = 1;
    }
    function sync() {
      cancelAnimationFrame(timer);
      prev = 0;
      const ratio = Math.min(window.devicePixelRatio || 1,1.65);
      el.width = Math.round(el.clientWidth*ratio);
      el.height = Math.round(el.clientHeight*ratio);
      glow.width = Math.max(1,Math.round(el.width/6));
      glow.height = Math.max(1,Math.round(el.height/6));
      draw(0);
    }
    redraw.current = () => {if (media.matches) draw(0);};
    const resize = new ResizeObserver(sync);
    const observer = new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    resize.observe(el);
    observer.observe(el);
    document.addEventListener("visibilitychange",sync);
    media.addEventListener("change",sync);
    return () => {
      redraw.current = null;
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange",sync);
      media.removeEventListener("change",sync);
      cancelAnimationFrame(timer);
    };
  },[]);
  return <canvas ref={canvas} className={s.field} aria-hidden="true" />;
}
