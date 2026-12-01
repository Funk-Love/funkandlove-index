"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 按给定时长依次走过一串步骤，走完从头再来。
 * 不在视野里（active 为 false）时停在当前步，回来接着走；减少动效时固定停在 still 那一步。
 */
export function useSequence(active: boolean, durations: readonly number[], still?: number) {
  const [step, setStep] = useState(0);
  const frozen = still !== undefined;
  useEffect(() => {
    if (!active || frozen) return;
    const timer = setTimeout(() => setStep((value) => (value + 1) % durations.length), durations[step]);
    return () => clearTimeout(timer);
  }, [active, frozen, step, durations]);
  return frozen ? still : step;
}

/** 打字机：run 为 true 时从头逐字敲出 text，为 false 时清空 */
export function useTyped(text: string, run: boolean, speed = 70) {
  const [typed, setTyped] = useState({ text, count: 0 });
  // 换了要敲的字，或者被叫停，都从零开始（渲染期间按 props 校正状态，不走 effect）
  if (typed.text !== text || (!run && typed.count !== 0)) setTyped({ text, count: 0 });
  const count = typed.text === text && run ? typed.count : 0;
  useEffect(() => {
    if (!run || count >= text.length) return;
    const timer = setTimeout(() => setTyped({ text, count: count + 1 }), speed);
    return () => clearTimeout(timer);
  }, [run, count, text, speed]);
  return text.slice(0, count);
}

/**
 * 指针视差：把指针在元素内的相对位置（-1~1）缓动后写进 --px / --py，
 * 各层自己用 calc(var(--px) * Npx) 决定走多远。只在精确指针设备上启用，停下后不再占用帧。
 */
export function useParallax<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = { x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;
    const tick = () => {
      state.x += (state.tx - state.x) * 0.08;
      state.y += (state.ty - state.y) * 0.08;
      element.style.setProperty("--px", state.x.toFixed(4));
      element.style.setProperty("--py", state.y.toFixed(4));
      frame = Math.abs(state.tx - state.x) + Math.abs(state.ty - state.y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const move = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      state.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      state.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const leave = () => { state.tx = 0; state.ty = 0; if (!frame) frame = requestAnimationFrame(tick); };
    element.addEventListener("pointermove", move, { passive: true });
    element.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, [active]);
  return ref;
}
