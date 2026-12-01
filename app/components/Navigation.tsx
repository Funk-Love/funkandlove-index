"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { NAV_LINKS, NAV_HEIGHT } from "@/lib/constants";
import { homeHref, isCurrentPath } from "@/lib/nav";
import RecruitDialog from "./shared/RecruitDialog";
import NavPlayer from "./music/NavPlayer";
import LockMenu from "./LockMenu";
import TransitionLink from "./transition/TransitionLink";
import { usePageTransition } from "./transition/context";

const linkBase =
  "relative group inline-block text-[15px] font-bold tracking-wide transition-colors duration-200 py-1";
const underline =
  "absolute -bottom-0.5 left-0 h-0.5 bg-accent-500 transition-[width] duration-200";

interface Props {
  onJoinClick?: () => void;
  /** 首页传入：锚点交给吸附滚动控制器。其他页面不传，锚点变成回首页的链接 */
  onNavigate?: (href: string) => void;
  /** 沉浸式页面用：往下滚时收起导航，往上滚或回到页首时再出现 */
  autoHide?: boolean;
  /** 滚动后的底色。首页是纸面；整页深色的页面用 dark，换成深色毛玻璃 */
  tone?: "paper" | "dark";
}

/**
 * 桌面固定顶部导航(≥768px;移动端走 MobileNav)。首页和子页面共用。
 * - 未滚动:透明,压在深色首屏上,纸色文字
 * - 滚动后:纸面底 + 墨线,墨色文字;tone="dark" 的页面换成深色毛玻璃,文字保持纸色
 * - 首页 / 队伍 / 历史是首页内的锚点;双竖线之后是独立页面,当前页常显下划线
 * - 跨页面的链接都走过场(TransitionLink);工坊悬停时展开产品菜单(LockMenu)
 */
export default function Navigation({ onJoinClick, onNavigate, autoHide = false, tone = "paper" }: Props) {
  const pathname = usePathname();
  const { go } = usePageTransition();
  const onHome = isCurrentPath(pathname, "/");
  const [isScrolled, setIsScrolled] = useState(false);
  const isScrolledRef = useRef(false);
  const [hidden, setHidden] = useState(false);
  const [recruitOpen, setRecruitOpen] = useState(false);

  const openRecruit = onJoinClick ?? (() => setRecruitOpen(true));

  useEffect(() => {
    let rafId: number | null = null;
    let lastY = window.scrollY;
    const updateScrolled = () => {
      const y = window.scrollY;
      if (autoHide && Math.abs(y - lastY) > 6) {
        setHidden(y > lastY && y > 140);
        lastY = y;
      }
      const next = y > 20;
      if (isScrolledRef.current === next) return;
      isScrolledRef.current = next;
      setIsScrolled(next);
    };
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateScrolled();
      });
    };
    updateScrolled();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [autoHide]);

  const scrollToSection = (href: string) => {
    if (onNavigate) { onNavigate(href); return; }
    const element = document.getElementById(href.replace("#", ""));
    element?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  };

  // onPaper：导航当前是不是纸面底（决定文字、品牌和按钮用墨色还是纸色）
  const onPaper = isScrolled && tone === "paper";
  const ink = onPaper ? "text-ink hover:text-accent-600" : "text-paper/90 hover:text-paper";
  const anchors = NAV_LINKS.filter((link) => link.href);
  const pages = NAV_LINKS.filter((link) => link.path);

  return (
    <>
      <nav
        aria-label="主导航"
        // 收起时用 inert 把焦点也一起带走；键盘聚焦到页面其他地方不会被它挡住
        inert={hidden}
        className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,box-shadow,translate] duration-300 border-b ${hidden ? "-translate-y-full" : ""} ${tone === "dark" ? "nav-dark" : ""} ${
          !isScrolled ? "bg-transparent border-transparent" : onPaper ? "bg-paper/95 backdrop-blur-md border-ink/20" : "bg-stage/80 backdrop-blur-md border-paper/10"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between" style={{ height: NAV_HEIGHT }}>
            {/* 品牌 */}
            <NavPlayer onHome={() => (onHome ? scrollToSection("#hero") : go("/"))}
              brandClassName={onPaper ? "text-ink [--brand-hover:var(--color-accent-600)]" : "text-paper [--brand-hover:var(--color-pop-500)]"} />

            {/* 链接 */}
            <div className="desktop-nav-links flex items-center gap-6">
              {anchors.map((link) =>
                onHome ? (
                  <button key={link.id} type="button" onClick={() => scrollToSection(link.href!)} className={`${linkBase} ${ink}`}>
                    {link.label}
                    <span className={`${underline} w-0 group-hover:w-full`} />
                  </button>
                ) : (
                  <TransitionLink key={link.id} href={homeHref(link.href!)} className={`${linkBase} ${ink}`}>
                    {link.label}
                    <span className={`${underline} w-0 group-hover:w-full`} />
                  </TransitionLink>
                )
              )}

              {/* 双竖线:首页内的锚点在左,独立页面在右 */}
              <span aria-hidden className="flex items-center gap-[3px]">
                <span className={`w-[1.5px] h-4 rounded-full ${onPaper ? "bg-ink/30" : "bg-paper/30"}`} />
                <span className="w-[1.5px] h-4 rounded-full bg-accent-500" />
              </span>

              {pages.map((link) => {
                const current = isCurrentPath(pathname, link.path!);
                const className = `${linkBase} ${current ? (onPaper ? "text-ink" : "text-paper") : ink}`;
                const inner = <>{link.label}<span className={`${underline} ${current ? "w-full" : "w-0 group-hover:w-full"}`} /></>;
                // 工坊：悬停展开产品菜单，可以直接进各个产品
                if (link.id === "lock") {
                  return <LockMenu key={link.id} path={link.path!} current={current} className={className}>{inner}</LockMenu>;
                }
                return (
                  <TransitionLink key={link.id} href={link.path!} aria-current={current ? "page" : undefined} className={className}>
                    {inner}
                  </TransitionLink>
                );
              })}

              {/* 加入我们 CTA */}
              <button
                type="button"
                onClick={openRecruit}
                className={`ml-1 inline-flex items-center px-4 py-1.5 rounded-full text-sm font-bold border-2 transition-[transform,translate,box-shadow,background-color,color,border-color] duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
                  onPaper
                    ? "bg-action border-action text-on-action shadow-paper-sm hover:bg-action-hover"
                    : "bg-pop-500 border-pop-500 text-ink hover:bg-pop-400"
                }`}
              >
                加入我们
              </button>
            </div>
          </div>
        </div>
      </nav>

      {!onJoinClick && <RecruitDialog open={recruitOpen} onClose={() => setRecruitOpen(false)} />}
    </>
  );
}
