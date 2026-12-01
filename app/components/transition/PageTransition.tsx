"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { NAV_LINKS } from "@/lib/constants";
import { isCurrentPath } from "@/lib/nav";
import { PageTransitionContext, type PageTransitionApi } from "./context";
import "./page-transition.css";

type Phase = "idle" | "closing" | "closed" | "opening";

const LOCK_PATH = NAV_LINKS.find((link) => link.id === "lock")?.path ?? "/lock/";
const LOCK_LABEL = NAV_LINKS.find((link) => link.id === "lock")?.label ?? "工坊";
/** 门上写哪一边的字：去首页写 Funk&Love，去工坊写 Lock 工坊 */
const sideOf = (path: string | null) => (isCurrentPath(path, "/") ? "home" : "lock");
/** 门至少合这么久，再快也不会一合就开 */
const MIN_CLOSED = 120;
/** 合上后过这么久页面还没好，双竖线开始走等待的节奏 */
const WAIT_HINT = 520;
/** 最多等这么久，到点不管页面好没好都开门 */
const GIVE_UP = 7000;
/**
 * 页面报了就绪以后，再等主线程安静下来才开门：连续 CALM_FOR 毫秒没有一帧超过 LONG_FRAME。
 * 新页面刚挂上时总有些收尾的活（布局、解码图片、第一帧 WebGL），压在开门的头几帧上就是顿一下。
 * 一直安静不下来（设备慢）也不多等，到 CALM_LIMIT 就开。
 */
const CALM_FOR = 100;
const LONG_FRAME = 50;
const CALM_LIMIT = 800;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 取 Lock 字标的字体（斜体与正体两个文件）。取不到也算完成，页面会用替代字体 */
export function loadLockFont() {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-fraunces").trim();
  if (!family) return Promise.resolve();
  return Promise.all([document.fonts.load(`italic 560 1em ${family}`, "Lock"), document.fonts.load(`400 1em ${family}`, "Plan")]).then(() => {}, () => {});
}

/**
 * 页面之间的过场，以及另一个页面的后台预加载。
 *
 * 过场是两扇门：从左右合到中间，字标在门缝处断开（和工坊页里每个产品的门同一种做法），
 * 门后换页，新页面就绪后再拉开。新页面没准备好时门就一直合着，双竖线走「抬起、停、扣下」的节奏，充当加载页。
 * 直接打开子页面（/lock/）时门一开始就是合上的，同样等页面就绪才开。
 *
 * 预加载：当前页面加载完并空闲后，在后台取另一个页面的数据、脚本和字体，点下去时基本不用等。
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  // 子页面直接打开：门从合上的状态开始
  const [boot] = useState(() => !isCurrentPath(pathname, "/"));
  const [bootSide] = useState(() => sideOf(pathname));
  const phase = useRef<Phase>(boot ? "closed" : "idle");
  const target = useRef<string | null>(boot ? pathname : null);
  const readyPath = useRef<string | null>(null);
  const seenPath = useRef(pathname);
  const closedAt = useRef(0);
  const timers = useRef<number[]>([]);
  const motion = useRef<gsap.core.Animation | null>(null);
  const listeners = useRef(new Set<() => void>());

  const setPhase = useCallback((next: Phase) => {
    phase.current = next;
    if (root.current) root.current.dataset.phase = next;
    listeners.current.forEach((listener) => listener());
  }, []);

  const calm = useRef(0);
  const clearTimers = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    cancelAnimationFrame(calm.current);
  }, []);

  /** 主线程安静下来以后调用 done（见 CALM_FOR 的说明） */
  const whenCalm = useCallback((done: () => void) => {
    cancelAnimationFrame(calm.current);
    const started = performance.now();
    let last = started, quietSince = started;
    const tick = (now: number) => {
      if (now - last > LONG_FRAME) quietSince = now;
      last = now;
      if (now - quietSince >= CALM_FOR || now - started >= CALM_LIMIT) done();
      else calm.current = requestAnimationFrame(tick);
    };
    calm.current = requestAnimationFrame(tick);
  }, []);

  const setWaiting = useCallback((waiting: boolean) => {
    if (root.current) root.current.dataset.wait = String(waiting);
    if (status.current) status.current.textContent = waiting ? "正在载入" : "";
  }, []);

  const open = useCallback(() => {
    const element = root.current;
    if (!element || phase.current !== "closed") return;
    clearTimers();
    setWaiting(false);
    setPhase("opening");
    const done = () => { target.current = null; setPhase("idle"); gsap.set(element, { clearProps: "opacity" }); };
    motion.current?.kill();
    if (reducedMotion()) {
      motion.current = gsap.to(element, { opacity: 0, duration: 0.25, ease: "power1.out", onComplete: done });
      return;
    }
    const pick = gsap.utils.selector(element);
    const shift = window.innerWidth * 0.07;
    motion.current = gsap.timeline({ defaults: { duration: 0.76, ease: "power3.inOut" }, onComplete: done })
      // 双竖线先松开一下，门再拉开
      .to(pick(".pt-bar"), { scaleY: 1.18, duration: 0.14, ease: "power2.out" }, 0)
      .to(pick(".pt-door-l"), { xPercent: -101 }, 0.06)
      .to(pick(".pt-door-r"), { xPercent: 101 }, 0.06)
      // 字比门走得快一点
      .to(pick(".pt-door-l .pt-word"), { x: -shift }, 0.06)
      .to(pick(".pt-door-r .pt-word"), { x: shift }, 0.06);
  }, [clearTimers, setPhase, setWaiting]);

  const maybeOpen = useCallback(() => {
    if (phase.current !== "closed" || !target.current || !readyPath.current) return;
    if (!isCurrentPath(readyPath.current, target.current)) return;
    const wait = Math.max(0, MIN_CLOSED - (performance.now() - closedAt.current));
    timers.current.push(window.setTimeout(() => whenCalm(open), wait));
  }, [open, whenCalm]);

  /** 门已经合上：开始计时。久了显示等待；页面换过来了却一直没报就绪，到点直接开 */
  const armClosed = useCallback(() => {
    closedAt.current = performance.now();
    clearTimers();
    const giveUp = () => {
      // 地址还没换过去，说明新页面还在下载，继续等，不能把旧页面露出来
      if (target.current && !isCurrentPath(window.location.pathname, target.current)) {
        timers.current.push(window.setTimeout(giveUp, 1000));
        return;
      }
      open();
    };
    timers.current.push(window.setTimeout(() => setWaiting(true), WAIT_HINT), window.setTimeout(giveUp, GIVE_UP));
  }, [clearTimers, open, setWaiting]);

  /**
   * 门上的 Lock 用 Fraunces：字体到了再显示，不让它先用替代字体露一下再跳。迟迟不到就不等了。
   * 只取一次。
   */
  const fontAsked = useRef(false);
  const wantFont = useCallback(() => {
    if (fontAsked.current) return;
    fontAsked.current = true;
    const show = () => { if (root.current) root.current.dataset.fonts = "ready"; };
    window.setTimeout(show, 1500);
    loadLockFont().then(show);
  }, []);

  const go = useCallback((href: string) => {
    const path = new URL(href, window.location.href).pathname;
    if (isCurrentPath(window.location.pathname, path)) { router.push(href); return; }
    const element = root.current;
    if (!element) { router.push(href); return; }
    if (phase.current !== "idle") return;
    element.dataset.side = sideOf(path);
    target.current = path;
    readyPath.current = null;
    wantFont();
    router.prefetch(href);
    setPhase("closing");
    const closed = () => { setPhase("closed"); armClosed(); router.push(href); };
    motion.current?.kill();
    if (reducedMotion()) {
      gsap.set(element.querySelectorAll(".pt-door, .pt-word, .pt-bar"), { clearProps: "all" });
      gsap.set(element.querySelectorAll(".pt-door"), { xPercent: 0 });
      motion.current = gsap.fromTo(element, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power1.out", onComplete: closed });
      return;
    }
    const pick = gsap.utils.selector(element);
    const shift = window.innerWidth * 0.07;
    motion.current = gsap.timeline({ defaults: { duration: 0.56, ease: "power3.inOut" }, onComplete: closed })
      .fromTo(pick(".pt-door-l"), { xPercent: -101 }, { xPercent: 0 }, 0)
      .fromTo(pick(".pt-door-r"), { xPercent: 101 }, { xPercent: 0 }, 0)
      .fromTo(pick(".pt-door-l .pt-word"), { x: -shift, opacity: 0 }, { x: 0, opacity: 1 }, 0.04)
      .fromTo(pick(".pt-door-r .pt-word"), { x: shift, opacity: 0 }, { x: 0, opacity: 1 }, 0.04)
      // 合拢的一瞬间，双竖线扣一下
      .fromTo(pick(".pt-bar"), { scaleY: 0.2, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.28, ease: "back.out(2.6)" }, 0.4);
  }, [armClosed, router, setPhase, wantFont]);

  const ready = useCallback((path: string) => {
    readyPath.current = path;
    maybeOpen();
  }, [maybeOpen]);

  const api = useMemo<PageTransitionApi>(() => ({
    go,
    ready,
    subscribe: (listener) => { listeners.current.add(listener); return () => { listeners.current.delete(listener); }; },
    covered: () => phase.current === "closing" || phase.current === "closed",
  }), [go, ready]);

  // 直接打开子页面：门是合着渲染出来的，这里开始计时
  useEffect(() => {
    if (root.current) root.current.dataset.js = "true";
    if (boot) armClosed();
    return clearTimers;
  }, [boot, armClosed, clearTimers]);

  // 直接打开子页面时门上就要显示 Lock，马上取字体；首页上等空闲了再取（见下面的预加载）
  useEffect(() => {
    if (boot) wantFont();
  }, [boot, wantFont]);

  // 浏览器的前进后退：页面已经换了，没有合门的机会，直接从合上的状态拉开
  useLayoutEffect(() => {
    if (isCurrentPath(seenPath.current, pathname)) return;
    seenPath.current = pathname;
    const element = root.current;
    if (!element || phase.current !== "idle" || reducedMotion()) return;
    wantFont();
    element.dataset.side = sideOf(pathname);
    gsap.set(element.querySelectorAll(".pt-door"), { xPercent: 0 });
    gsap.set(element.querySelectorAll(".pt-word"), { x: 0, opacity: 1 });
    gsap.set(element.querySelectorAll(".pt-bar"), { scaleY: 1, opacity: 1 });
    target.current = pathname;
    readyPath.current = null;
    setPhase("closed");
    armClosed();
  }, [pathname, armClosed, setPhase, wantFont]);

  // 后台预加载另一个页面：等当前页面加载完、浏览器空闲再开始，不和首屏抢带宽
  const onHome = isCurrentPath(pathname, "/");
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    let idle = 0;
    let timer = 0;
    const warm = () => {
      const ignore = () => {};
      if (onHome) {
        router.prefetch(LOCK_PATH);
        import("../lock/LockView").catch(ignore);
        import("../lock/createTumblerScene").catch(ignore);
        wantFont();
      } else {
        router.prefetch("/");
        if (window.matchMedia("(max-width: 767px)").matches) import("../mobile/MobileView").catch(ignore);
        else {
          import("../desktop/DesktopView").catch(ignore);
          // 首屏 3D 唱片的脚本也先取好：回首页时门要等它建完才开，脚本现取会多等一截
          if (window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) import("../hero/createVinylScene").catch(ignore);
        }
      }
    };
    const start = () => {
      // Safari 没有 requestIdleCallback
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(warm, { timeout: 2500 });
      else timer = window.setTimeout(warm, 600);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idle) window.cancelIdleCallback?.(idle);
      window.clearTimeout(timer);
    };
  }, [onHome, router, wantFont]);

  return (
    <PageTransitionContext.Provider value={api}>
      {children}
      <div ref={root} className="pt" data-phase={boot ? "closed" : "idle"} data-side={bootSide} data-boot={boot} data-wait="false" aria-hidden>
        <div className="pt-door pt-door-l">
          <span className="pt-word pt-word-lock lockmark"><i>Lock</i></span>
          <span className="pt-word pt-word-home">Funk</span>
          <i className="pt-bar" />
        </div>
        <div className="pt-door pt-door-r">
          <i className="pt-bar" />
          <span className="pt-word pt-word-lock pt-word-cjk">{LOCK_LABEL}</span>
          <span className="pt-word pt-word-home"><em>&amp;</em>Love</span>
        </div>
      </div>
      <span ref={status} className="sr-only" role="status" />
      <noscript><style>{".pt{display:none}"}</style></noscript>
    </PageTransitionContext.Provider>
  );
}
