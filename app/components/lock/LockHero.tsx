"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";
import { LOCK_PRODUCTS } from "@/lib/data/lock";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { usePageCovered } from "../transition/context";
import type { TumblerBox, TumblerLayout, TumblerScene } from "./createTumblerScene";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, ScrambleTextPlugin);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 占位弹子的长度和落下量，和 3D 里五颗下弹子的长短一一对应 */
const PIN_LENGTHS = [38, 26, 46, 31, 36];
const PIN_DELAYS = [0, 0.11, 0.33, 0.44, 0.71];

/**
 * 首屏：一颗弹子锁芯。向下滚动就是把钥匙往里推，五颗弹子对齐后锁芯转开。
 * three.js 按需加载；加载前、用不了 WebGL 时显示 CSS 画的占位弹子。
 * 减少动效时不做滚动联动，直接停在钥匙到位的那一帧。
 */
export default function LockHero({ onJump, onSceneReady }: {
  onJump: (id: string) => void;
  /** 3D 场景画出第一帧（或确定用不了、改用占位）时调用一次 */
  onSceneReady?: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLAnchorElement | null)[]>([]);
  const track = useRef<HTMLDivElement>(null);
  const state = useRef<HTMLSpanElement>(null);
  const stateWord = useRef<HTMLSpanElement>(null);
  const scene = useRef<TumblerScene | null>(null);
  const copyBox = useRef<HTMLDivElement>(null);
  const layout = useRef<TumblerLayout | null>(null);
  const progress = useRef(0);
  const intro = useRef<gsap.core.Timeline | null>(null);
  const reduced = usePrefersReducedMotion();
  // 过场的门还合着时先不播入场，等门拉开
  const covered = usePageCovered();

  // 3D 场景：按需加载（首页空闲时已在后台取过脚本），离屏或标签页不可见时停渲染
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let dead = false;
    let visible = true;
    let instance: TumblerScene | undefined;
    const sync = () => instance?.setActive(visible && !document.hidden);
    const timer = window.setTimeout(() => {
      import("./createTumblerScene")
        .then((module) => module.createTumblerScene(element, {
          accents: LOCK_PRODUCTS.map((product) => product.accent),
          layout: layout.current ?? undefined,
          onFrame: (frame) => {
            frame.pins.forEach((pin, index) => {
              const label = labels.current[index];
              if (!label) return;
              label.style.transform = `translate3d(${pin.x}px, ${pin.y}px, 0) translate(-50%, -100%)`;
              label.style.setProperty("--lit", pin.lit.toFixed(3));
            });
            // 弹子挨得太近（很小的屏幕）时相邻的标签会连成一串，改成一高一低错开
            const nav = labels.current[0]?.parentElement;
            if (nav && frame.pins.length > 1) {
              const tight = Math.abs(frame.pins[1].x - frame.pins[0].x) < 30 ? "true" : "false";
              if (nav.dataset.tight !== tight) nav.dataset.tight = tight;
            }
          },
        }))
        .then((created) => {
          if (dead) { created.dispose(); return; }
          instance = created;
          scene.current = created;
          if (layout.current) created.setLayout(layout.current);
          created.setProgress(progress.current);
          sync();
          element.dataset.scene = "ready";
        })
        .catch((error) => console.warn("工坊首屏使用静态占位：", error))
        .finally(() => { if (!dead) onSceneReady?.(); });
    }, 0);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      instance?.setPointer(event.clientX / window.innerWidth * 2 - 1, event.clientY / window.innerHeight * 2 - 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      dead = true;
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onPointer);
      instance?.dispose();
      scene.current = null;
      delete element.dataset.scene;
    };
  }, [onSceneReady]);

  /**
   * 锁芯摆在哪：量出文案实际占的位置，把锁芯放进剩下的空间里。
   * 横向排（文案在左）时用文案右边那一块；竖向排（文案在下）时用文案上面那一块。
   * 这样不管窗口多宽多高、字号被断点改成多大，两者都不会叠在一起。
   * 用 useLayoutEffect：场景创建时就要拿到正确的位置。
   */
  useLayoutEffect(() => {
    const stage = root.current?.querySelector<HTMLElement>(".lk-hero-stage");
    const copy = copyBox.current;
    const pins = host.current;
    if (!stage || !copy || !pins) return;
    const measure = () => {
      const W = stage.clientWidth, H = stage.clientHeight;
      if (!W || !H) return;
      const parent = copy.offsetParent as HTMLElement | null;
      const left = copy.offsetLeft + (parent && parent !== stage ? parent.offsetLeft : 0);
      const top = copy.offsetTop + (parent && parent !== stage ? parent.offsetTop : 0);
      const stacked = getComputedStyle(stage).getPropertyValue("--lk-hero-stacked").trim() === "1";
      const pad = Math.max(16, W * 0.03);
      // 顶部留给导航，再留出弹子上方那排产品标签的高度
      const head = (W >= 768 ? 84 : 60) + 46;
      const region = stacked
        ? { x0: pad, x1: W - pad, y0: head, y1: top - 22 }
        : { x0: left + copy.offsetWidth + W * 0.035, x1: W - pad, y0: head, y1: H - 78 };
      const width = Math.max(48, region.x1 - region.x0), height = Math.max(48, region.y1 - region.y0);
      const start: TumblerBox = {
        cx: (region.x0 + width / 2) / W,
        cy: (region.y0 + height / 2) / H,
        // 取景按「锁芯连两端的圆环一共 5.1 宽」留的余量，是给横向排的指针视差准备的。
        // 手机上没有视差，窄屏又是宽度先到头，照这个余量锁芯只占屏宽六成，上下空出一大块；竖向排时把余量收掉
        w: stacked ? Math.min(width / W * 1.07, 1.06) : Math.min(width / W * 0.92, 0.54),
        h: Math.min(height / H * 0.94, 0.62),
      };
      // 文案淡出后：竖向排时挪到屏幕中间偏上、放大；横向排时基本留在原处，窄窗口上稍微放大一点
      const rest: TumblerBox = stacked
        ? { cx: 0.5, cy: 0.42, w: 0.88, h: 0.56 }
        : { cx: mix(start.cx, 0.62, 0.5), cy: 0.5, w: Math.max(start.w, 0.5), h: 0.62 };
      layout.current = { start, rest };
      scene.current?.setLayout(layout.current);
      // 3D 还没好（或用不了）时的占位弹子跟着同一个位置
      pins.style.setProperty("--pins-x", `${(start.cx * 100).toFixed(2)}%`);
      pins.style.setProperty("--pins-y", `${(start.cy * 100).toFixed(2)}%`);
      pins.style.setProperty("--pins-w", `${Math.round(Math.min(start.w * W, start.h * H * 1.5) * 0.7)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(copy);
    return () => observer.disconnect();
  }, []);

  useGSAP(() => {
    const section = root.current;
    if (!section) return;
    const apply = (value: number) => {
      progress.current = value;
      scene.current?.setProgress(value);
      track.current?.style.setProperty("--p", value.toFixed(4));
      const open = value > 0.6;
      const badge = state.current;
      if (badge && badge.dataset.open !== String(open)) {
        badge.dataset.open = String(open);
        badge.querySelector(".lk-bars")?.classList.toggle("is-locked", !open);
        if (stateWord.current) {
          gsap.to(stateWord.current, { duration: 0.5, scrambleText: { text: open ? "OPEN" : "LOCKED", chars: "upperCase", speed: 0.5 } });
        }
      }
    };
    intro.current = null;
    if (reduced) { apply(0.62); return; }

    // 入场：字一个个落位，节奏是切分的
    const split = SplitText.create(section.querySelector(".lk-hero-lock"), { type: "chars", charsClass: "lk-char" });
    intro.current = gsap.timeline({ paused: true })
      .from(split.chars, { yPercent: 62, opacity: 0, rotate: 6, duration: 0.9, ease: "back.out(1.5)", stagger: { each: 0.09, ease: "steps(2)" } }, 0.1)
      .from(section.querySelectorAll("[data-hero-in]"), { y: 18, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.08 }, 0.45);

    const proxy = { value: 0 };
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 0.7 },
    });
    timeline.to(proxy, { value: 1, duration: 1, onUpdate: () => apply(proxy.value) }, 0);
    // 文案先淡出，钥匙随后才从左边进来（场景里的 KEY_WAIT 与这里的 0.09 对应），两者不叠在一起
    timeline.to(section.querySelector(".lk-hero-copy"), { opacity: 0, y: -28, duration: 0.08, ease: "power1.in" }, 0.01);
    timeline.to(section.querySelector(".lk-hero-hint"), { opacity: 0, duration: 0.07 }, 0.02);
    apply(0);
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true });

  useEffect(() => {
    if (!covered) intro.current?.play();
  }, [covered, reduced]);

  return (
    <section id="lock-top" ref={root} className="lk-hero" data-still={reduced} aria-label="Lock 工坊">
      <div className="lk-hero-stage">
        <div ref={host} className="lk-hero-scene">
          <div className="lk-pins" aria-hidden>
            {LOCK_PRODUCTS.map((product, index) => (
              <span key={product.id} style={{ "--accent": product.accent, "--len": `${PIN_LENGTHS[index]}%`, "--drop": `${14 + PIN_LENGTHS[index] / 3}%`, "--delay": `${PIN_DELAYS[index]}s` } as CSSProperties} />
            ))}
          </div>
        </div>

        <nav className="lk-pin-labels" aria-label="产品">
          {LOCK_PRODUCTS.map((product, index) => (
            <a key={product.id} ref={(node) => { labels.current[index] = node; }} href={`#lock-${product.id}`}
              className="lk-pin-label lk-mono" style={{ "--accent": product.accent } as CSSProperties}
              onClick={(event) => { event.preventDefault(); onJump(`lock-${product.id}`); }}>
              <small>{String(index + 1).padStart(2, "0")}</small>
              {product.suffix}
            </a>
          ))}
        </nav>

        <div className="lk-hero-copy">
          <div ref={copyBox} className="lk-hero-copy-box">
          <p className="lk-hero-eyebrow lk-mono" data-hero-in>
            <span className="lk-bars" aria-hidden />
            Funk &amp; Love 宣传与技术部
          </p>
          <h1 className="lk-hero-title">
            <span className="lk-hero-lock">Lock</span>
            <span className="lk-hero-shop" data-hero-in><span className="lk-bars" aria-hidden />工坊</span>
          </h1>
          <p className="lk-hero-lead" data-hero-in>由舞者打造，为舞队而生。</p>
          <p className="lk-hero-note" data-hero-in>Funk &amp; Love 自研产品系列。</p>
          </div>
        </div>

        <div className="lk-hero-hud lk-mono" aria-hidden>
          <span ref={state} className="lk-hero-state" data-open="false">
            <span className="lk-bars is-locked" />
            <span ref={stateWord}>LOCKED</span>
          </span>
          <div ref={track} className="lk-hero-track"><i /></div>
          <span className="lk-hero-hint">向下滚动</span>
        </div>
      </div>
    </section>
  );
}
