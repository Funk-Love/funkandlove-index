"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { LOCK_PRODUCTS, type LockProductId } from "@/lib/data/lock";
import Navigation from "../Navigation";
import MobileNav from "../mobile/MobileNav";
import RecruitDialog from "../shared/RecruitDialog";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { useRouteReady } from "../transition/context";
import { loadLockFont } from "../transition/PageTransition";
import LockHero from "./LockHero";
import Chapter from "./Chapter";
import LockModels from "./LockModels";
import LockFooter from "./LockFooter";
import PlanWorld from "./worlds/PlanWorld";
import CloudWorld from "./worlds/CloudWorld";
import AiWorld from "./worlds/AiWorld";
import GamesWorld from "./worlds/GamesWorld";
import AuthWorld from "./worlds/AuthWorld";
import "./lock.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const WORLDS: Record<LockProductId, typeof PlanWorld> = {
  plan: PlanWorld, cloud: CloudWorld, ai: AiWorld, games: GamesWorld, auth: AuthWorld,
};

const RAIL = [
  ...LOCK_PRODUCTS.map((product) => ({ id: product.id as string, label: `Lock${product.suffix}` })),
  { id: "models", label: "开放模型" },
];

/**
 * 工坊页总装。桌面和手机共用一套结构，排版靠 CSS 断点；导航沿用主站那两套。
 * current 记录读到哪一节：侧边导轨高亮它，整页的环境光跟着换成它的强调色。
 */
export default function LockView() {
  const root = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState("top");
  const [recruitOpen, setRecruitOpen] = useState(false);
  const reduced = usePrefersReducedMotion();
  const openRecruit = useCallback(() => setRecruitOpen(true), []);

  // 过场的门等首屏的锁芯画出来、字标字体到位再开；迟迟没好就不等了，先亮占位
  const [sceneReady, setSceneReady] = useState(false);
  const [fontReady, setFontReady] = useState(false);
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  useEffect(() => {
    const giveUp = window.setTimeout(() => { setSceneReady(true); setFontReady(true); }, 3200);
    loadLockFont().then(() => setFontReady(true));
    return () => window.clearTimeout(giveUp);
  }, []);
  useRouteReady(usePathname() ?? "/lock/", sceneReady && fontReady);

  /**
   * 门后世界的整体缩放（--lk-w-zoom，lock.css 里的 .lk-w 读它）。
   * 横向排：设计尺寸约 1120×680，窗口比它小就整体缩小，横着的手机和小窗口看到的仍是完整的一屏。
   * 竖向排：按手机（390×760）设计，窗口比它大（平板、竖着的显示器）就整体放大；比它小的交给 useWorldFit 去缩界面缩影。
   * 高度取舞台的高度（100svh），手机浏览器的地址栏收起、展开时不会跟着变。
   */
  useLayoutEffect(() => {
    const page = root.current;
    const stage = page?.querySelector<HTMLElement>(".lk-hero-stage");
    if (!page || !stage) return;
    const apply = () => {
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) return;
      const zoom = width / height <= 1
        ? Math.min(1.8, Math.max(1, Math.min(width / 390, height / 760)))
        : Math.min(1, width / 1120, height / 680);
      if (Math.abs(zoom - 1) < 0.004) page.style.removeProperty("--lk-w-zoom");
      else page.style.setProperty("--lk-w-zoom", zoom.toFixed(4));
      // 横向排缩到 0.8 以下（横着的手机）时，文字块单独放大回 0.8 左右，否则正文只剩八九个像素
      const text = width / height > 1 && zoom < 0.8 ? Math.min(1.7, 0.8 / zoom) : 1;
      if (text === 1) page.style.removeProperty("--lk-w-text-zoom");
      else page.style.setProperty("--lk-w-text-zoom", text.toFixed(4));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // 带锚点进来（导航菜单里的「开放模型」）：瞬时落到那一节，然后把地址里的锚点去掉
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const offset = target.classList.contains("lk-chapter") && !still ? window.innerHeight * 0.95 : 0;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + offset, behavior: "instant" });
      window.history.replaceState(null, "", window.location.pathname);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  /** 跳到某一节。产品章节直接落在门已经拉开的位置，不让人再滚一遍开门 */
  const jump = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY;
    const offset = target.classList.contains("lk-chapter") && !reduced ? window.innerHeight * 0.95 : 0;
    window.scrollTo({ top: top + offset, behavior: reduced ? "instant" : "smooth" });
  }, [reduced]);

  // 精确指针设备上的两个小反馈：跟着指针走的一团柔光；入口按钮被指针「吸」过去一点，离开时弹回
  useGSAP(() => {
    const page = root.current;
    if (!page || reduced || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const light = page.querySelector<HTMLElement>(".lk-cursor");
    const lightX = light && gsap.quickTo(light, "x", { duration: 0.7, ease: "power3.out" });
    const lightY = light && gsap.quickTo(light, "y", { duration: 0.7, ease: "power3.out" });
    let held: HTMLElement | null = null;
    const release = () => {
      if (held) gsap.to(held, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.4)", overwrite: true });
      held = null;
    };
    const move = (event: PointerEvent) => {
      lightX?.(event.clientX);
      lightY?.(event.clientY);
      if (light) light.style.opacity = "1";
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-magnetic]") : null;
      if (target !== held) release();
      if (!target) return;
      held = target;
      const rect = target.getBoundingClientRect();
      gsap.to(target, {
        x: (event.clientX - rect.left - rect.width / 2) * 0.22, y: (event.clientY - rect.top - rect.height / 2) * 0.3,
        duration: 0.35, ease: "power3.out", overwrite: true,
      });
    };
    page.addEventListener("pointermove", move, { passive: true });
    page.addEventListener("pointerleave", release);
    return () => { page.removeEventListener("pointermove", move); page.removeEventListener("pointerleave", release); };
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true });

  useGSAP(() => {
    for (const id of ["top", "models", "end"]) {
      ScrollTrigger.create({
        trigger: `#lock-${id}`, start: "top 55%", end: id === "end" ? "bottom top" : "bottom 55%",
        onToggle: (self) => { if (self.isActive) setCurrent(id); },
      });
    }
  }, { scope: root });

  const accent = LOCK_PRODUCTS.find((product) => product.id === current)?.accent;

  return (
    <div ref={root} className="lock-page" style={accent ? ({ "--lk-accent": accent } as CSSProperties) : undefined}>
      <div className="hidden md:block"><Navigation onJoinClick={openRecruit} autoHide tone="dark" /></div>
      <div className="md:hidden"><MobileNav onJoinClick={openRecruit} /></div>

      <div className="lk-ambient" aria-hidden />
      <div className="lk-grain" aria-hidden />
      <div className="lk-cursor" aria-hidden />

      <nav className="lk-rail lk-mono" data-show={current !== "top" && current !== "end"} data-light={current === "cloud" || current === "models"} aria-label="章节">
        {RAIL.map((item) => (
          <a key={item.id} href={`#lock-${item.id}`} aria-current={current === item.id ? "true" : undefined}
            onClick={(event) => { event.preventDefault(); jump(`lock-${item.id}`); }}>
            <i aria-hidden />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      <main className="lk-main">
        <LockHero onJump={jump} onSceneReady={markSceneReady} />
        {LOCK_PRODUCTS.map((product, index) => {
          const World = WORLDS[product.id];
          return (
            <Chapter key={product.id} product={product} index={index} total={LOCK_PRODUCTS.length} onEnter={setCurrent}>
              {(active) => <World product={product} active={active} />}
            </Chapter>
          );
        })}
        <LockModels />
      </main>
      <LockFooter />

      <RecruitDialog open={recruitOpen} onClose={() => setRecruitOpen(false)} />
    </div>
  );
}
