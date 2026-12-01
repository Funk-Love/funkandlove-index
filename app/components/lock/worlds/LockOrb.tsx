"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * LockAI 的那颗 3D 锁：一个片元着色器里的 SDF 光线步进，不依赖 three.js。
 * 形体和打光照 LockAI 的 LockOrb 重写：圆角锁身挖两道竖槽，锁梁是半个圆环加两条腿，平时半开着。
 * trigger 变化时扣一次锁：抬起、绕左腿转一圈、落下扣住、再松回半开。
 * 只在 active 时渲染。
 */

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uTilt; uniform float uLift; uniform float uRoll;
uniform vec3 uBody; uniform vec3 uMetal; uniform vec3 uAccent; uniform vec3 uGroove;
const float LEG=0.34; const float TUBE=0.074;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sdRoundBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdCappedTorus(vec3 p,vec2 sc,float ra,float rb){p.x=abs(p.x);float k=(sc.y*p.x>sc.x*p.y)?dot(p.xy,sc):length(p.xy);return sqrt(dot(p,p)+ra*ra-2.*ra*k)-rb;}
float sdCapsule(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
vec2 map(vec3 p){
  vec3 pb=p-vec3(0.,-0.36,0.);
  float bodyRaw=sdRoundBox(pb,vec3(0.6,0.46,0.25),0.17);
  float slotL=sdRoundBox(pb-vec3(-0.065,-0.02,0.25),vec3(0.026,0.14,0.06),0.02);
  float slotR=sdRoundBox(pb-vec3(0.065,-0.02,0.25),vec3(0.026,0.14,0.06),0.02);
  float slots=min(slotL,slotR); float body=max(bodyRaw,-slots);
  float lift=0.3*uLift; vec3 ps=p; ps.x+=LEG; ps.xz=rot(uRoll)*ps.xz; ps.x-=LEG; ps.y-=lift;
  float arc=sdCappedTorus(ps-vec3(0.,0.08,0.),vec2(1.,0.),LEG,TUBE);
  float legL=sdCapsule(ps,vec3(-LEG,0.08,0.),vec3(-LEG,-0.22,0.),TUBE);
  float legR=sdCapsule(ps,vec3(LEG,0.08,0.),vec3(LEG,-0.22+0.18*uLift,0.),TUBE);
  float shackle=min(arc,min(legL,legR));
  vec2 res=vec2(body,-slots>bodyRaw?3.:1.); if(shackle<res.x) res=vec2(shackle,2.); return res;
}
vec3 calcNormal(vec3 p){const vec2 e=vec2(.0015,-.0015);
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float calcAO(vec3 p,vec3 n){float occ=0.,sca=1.;for(int i=0;i<5;i++){float h=.02+.09*float(i);occ+=(h-map(p+h*n).x)*sca;sca*=.8;}return clamp(1.-2.2*occ,0.,1.);}
void main(){
  vec2 uv=(gl_FragCoord.xy-0.5*uRes)/uRes.y;
  vec3 ro=vec3(0.,-0.04,4.6); vec3 rd=normalize(vec3(uv*0.92,-2.2));
  float sway=sin(uTime*0.6)*0.05;
  mat2 yaw=rot(uTilt.x+sway+0.32); mat2 pitch=rot(uTilt.y-0.12);
  float t=0.; vec2 hit=vec2(-1.);
  for(int i=0;i<90;i++){ vec3 p=ro+rd*t; p.xz=yaw*p.xz; p.yz=pitch*p.yz;
    vec2 d=map(p); if(d.x<0.0008){hit=vec2(t,d.y);break;} t+=d.x*0.9; if(t>8.)break; }
  if(hit.x<0.){gl_FragColor=vec4(0.);return;}
  vec3 p=ro+rd*hit.x; p.xz=yaw*p.xz; p.yz=pitch*p.yz;
  vec3 n=calcNormal(p); vec3 v=rd; v.xz=yaw*v.xz; v.yz=pitch*v.yz;
  vec3 key=normalize(vec3(-0.55,0.85,0.7)); vec3 fill=normalize(vec3(0.8,-0.1,0.5));
  float wrapKey=pow(clamp(dot(n,key)*0.5+0.5,0.,1.),2.);
  float fillL=clamp(dot(n,fill),0.,1.); float ao=calcAO(p,n);
  float fres=pow(1.-clamp(dot(n,-v),0.,1.),3.);
  float spec=pow(clamp(dot(reflect(v,n),key),0.,1.),hit.y==2.?42.:14.);
  vec3 base=hit.y==2.?uMetal:(hit.y==3.?uGroove:uBody);
  vec3 col=base*(0.28+0.78*wrapKey)*mix(0.55,1.,ao);
  col+=base*fillL*0.12;
  col+=spec*(hit.y==2.?0.55:0.16)*mix(vec3(1.),uAccent,0.25);
  col+=uAccent*fres*0.42;
  if(hit.y==3.) col=mix(col,uAccent,0.35*step(0.,p.x));
  gl_FragColor=vec4(pow(col,vec3(0.94)),1.);
}`;

export default function LockOrb({ active, trigger, className }: { active: boolean; trigger: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = useRef({ lift: 0.28, roll: 0 });

  useEffect(() => {
    const element = canvas.current;
    const gl = element?.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false });
    if (!element || !gl) return;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform3f(uniform("uBody"), 0.27, 0.255, 0.24);
    gl.uniform3f(uniform("uMetal"), 0.62, 0.6, 0.57);
    gl.uniform3f(uniform("uGroove"), 0.1, 0.095, 0.09);
    gl.uniform3f(uniform("uAccent"), 0.98, 0.62, 0.3);
    const [uRes, uTime, uTilt, uLift, uRoll] = ["uRes", "uTime", "uTilt", "uLift", "uRoll"].map(uniform);

    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const started = performance.now();
    const size = () => {
      const ratio = Math.min(2.5, devicePixelRatio * 1.5 * (element.currentCSSZoom ?? 1));
      element.width = Math.round(element.clientWidth * ratio);
      element.height = Math.round(element.clientHeight * ratio);
      gl.viewport(0, 0, element.width, element.height);
    };
    const draw = () => {
      tilt.x += (tilt.tx - tilt.x) * 0.08;
      tilt.y += (tilt.ty - tilt.y) * 0.08;
      gl.uniform2f(uRes, element.width, element.height);
      gl.uniform1f(uTime, still ? 0 : (performance.now() - started) / 1000);
      gl.uniform2f(uTilt, tilt.x, tilt.y);
      gl.uniform1f(uLift, motion.current.lift);
      gl.uniform1f(uRoll, motion.current.roll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = () => { draw(); frame = requestAnimationFrame(loop); };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      tilt.tx = (event.clientX / window.innerWidth * 2 - 1) * 0.55;
      tilt.ty = (event.clientY / window.innerHeight * 2 - 1) * 0.35;
    };
    size();
    if (active && !still) {
      window.addEventListener("pointermove", move, { passive: true });
      frame = requestAnimationFrame(loop);
    } else draw();
    const observer = new ResizeObserver(() => { size(); draw(); });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      gl.deleteProgram(program);
    };
  }, [active]);

  // 扣锁
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = motion.current;
    const timeline = gsap.timeline()
      .to(state, { lift: 1, duration: 0.2, ease: "power2.out" })
      .to(state, { roll: `+=${Math.PI * 2}`, duration: 0.62, ease: "power2.inOut" })
      .to(state, { lift: 0, duration: 0.11, ease: "back.out(2.6)" })
      .to(state, { lift: 0.28, duration: 0.9, ease: "power2.inOut" }, "+=0.5");
    return () => { timeline.kill(); state.lift = 0.28; state.roll = 0; };
  }, [trigger]);

  return <canvas ref={canvas} className={className} aria-hidden />;
}
