"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowUpRight, X } from "lucide-react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { NAV_LINKS } from "@/lib/constants";
import { LOCK_PRODUCTS } from "@/lib/data/lock";
import { homeHref, isCurrentPath } from "@/lib/nav";
import BrandMark from "../shared/BrandMark";
import { useModalFocus } from "../../hooks/useModalFocus";
import NavPlayer from "../music/NavPlayer";
import TransitionLink from "../transition/TransitionLink";

interface Props {
  onJoinClick: () => void;
}

/** 尊重系统「减少动态效果」设置 */
function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
}

/** 抽屉一级项:粗体墨字,细墨线分隔,44px 以上触控高度 */
const ITEM =
  "flex items-center justify-between w-full min-h-14 px-5 py-4 text-left text-ink text-lg font-bold transition-colors duration-150 active:bg-pop-500/35";

/**
 * 移动端导航:右上角的菜单按钮(队徽加两道横线的小胶囊)打开抽屉，播放器位于抽屉内。首页和子页面共用。
 * 抽屉含首页锚点、独立页面入口(工坊下面带各产品的直达入口)、加入我们 CTA。跨页面的链接走过场。
 * 首页上锚点在页内滚动;其他页面上锚点是回首页对应位置的链接。
 * 抽屉的进出场走 framer AnimatePresence(D5)。
 */
export default function MobileNav({ onJoinClick }: Props) {
  const [open, setOpen] = useState(false);
  /** 待跳转的锚点;抽屉关闭、body 解锁后再滚动(用 ref 避免 effect 内 setState) */
  const pendingTarget = useRef<string | null>(null);
  const pathname = usePathname();
  const onHome = isCurrentPath(pathname, "/");

  useBodyScrollLock(open);

  const close = () => setOpen(false);
  const dialogRef = useRef<HTMLElement>(null);
  useModalFocus(open, dialogRef, close);

  /**
   * 锚点跳转顺序:关抽屉 → useBodyScrollLock 的 cleanup 解除根滚动锁
   * → 本 effect 再 scrollIntoView → 焦点移到目标段。
   * React 在同一次 commit 里先跑所有 effect 的 cleanup 再跑 setup,
   * 所以这个以 open 为依赖的 effect 在 open 翻成 false 的那次 commit 里,
   * 必定排在 useBodyScrollLock 的 cleanup 之后执行。
   */
  const handleAnchor = (href: string) => {
    pendingTarget.current = href;
    close();
  };

  useEffect(() => {
    if (open) return;
    const href = pendingTarget.current;
    if (!href) return;
    pendingTarget.current = null;
    const el = document.querySelector<HTMLElement>(href);
    if (!el) return;
    el.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="打开菜单" aria-expanded={open} aria-haspopup="dialog"
        className="fixed top-4 right-4 z-40 h-11 pl-1.5 pr-3.5 rounded-full bg-paper text-ink border-2 border-ink shadow-paper-sm flex items-center gap-2 transition-[transform,translate,box-shadow] duration-150 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
        <BrandMark className="w-7 h-7" />
        {/* 菜单记号：只有队徽时看不出能点（用户反馈过），两道横线说明这里能展开 */}
        <span aria-hidden className="flex flex-col gap-[5px]">
          <span className="block w-4 h-0.5 rounded-full bg-ink" />
          <span className="block w-4 h-0.5 rounded-full bg-ink" />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-stage/75"
            onClick={close}
          >
            <motion.aside
              ref={dialogRef}
              tabIndex={-1}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              role="dialog"
              aria-modal="true"
              aria-label="导航菜单"
              className="absolute top-0 right-0 h-full w-[85%] max-w-sm bg-paper text-ink border-l-2 border-ink overflow-y-auto flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 海报色条 */}
              <div className="h-1.5 shrink-0 bg-linear-to-r from-accent-500 via-pop-500 to-accent-500" />

              <div className="flex items-center justify-between px-5 py-4 border-b-2 border-ink">
                <div className="flex items-center gap-2.5">
                  <BrandMark className="w-8 h-8" />
                  <span className="font-display text-xl tracking-wide text-ink">Funk <span className="font-sans font-semibold">&amp;</span> Love</span>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="关闭菜单"
                  className="w-11 h-11 rounded-full bg-ink text-paper flex items-center justify-center transition-colors active:bg-accent-500"
                >
                  <X className="w-5 h-5" strokeWidth={2.5} />
                </button>
              </div>

              <div className="px-5 py-4 border-b border-ink/15">
                <NavPlayer mobile menuOpen={open} />
              </div>

              <nav className="flex-1">
                <ul className="divide-y divide-ink/15">
                  {NAV_LINKS.map((link) => {
                    if (link.path) {
                      const current = isCurrentPath(pathname, link.path);
                      return (
                        <li key={link.id}>
                          <TransitionLink href={link.path} onClick={close} aria-current={current ? "page" : undefined} className={ITEM}>
                            <span>{link.label}</span>
                            {/* 双竖线:独立页面的记号,当前页点亮 */}
                            <span aria-hidden className="flex items-center gap-[3px]">
                              <span className="w-[1.5px] h-4 rounded-full bg-ink/30" />
                              <span className={`w-[1.5px] h-4 rounded-full ${current ? "bg-accent-500" : "bg-ink/30"}`} />
                            </span>
                          </TransitionLink>
                          {/* 工坊下面直接列出各产品,点了新标签页打开 */}
                          {link.id === "lock" && (
                            <ul className="grid grid-cols-2 gap-2 px-5 pb-5">
                              {LOCK_PRODUCTS.map((product) => (
                                <li key={product.id}>
                                  <a href={product.url} target="_blank" rel="noopener noreferrer" onClick={close}
                                    className="flex items-center justify-between h-12 px-3.5 rounded-xl border border-ink/15 bg-paper-2/60 text-ink transition-colors duration-150 active:bg-pop-500/35">
                                    <span className="lockmark text-[1.15rem] font-medium"><i>Lock</i><b>{product.suffix}</b></span>
                                    <ArrowUpRight aria-hidden className="w-3.5 h-3.5 text-ink-faint" strokeWidth={2.2} />
                                  </a>
                                </li>
                              ))}
                              <li>
                                {/* 已经在工坊页:关抽屉后滚过去;在别的页面:带锚点过场进工坊 */}
                                <TransitionLink href={`${link.path}#lock-models`}
                                  onClick={(event) => {
                                    if (current) { event.preventDefault(); handleAnchor("#lock-models"); } else close();
                                  }}
                                  className="flex items-center justify-between h-12 px-3.5 rounded-xl border border-ink/15 bg-paper-2/60 text-ink text-[15px] font-bold transition-colors duration-150 active:bg-pop-500/35">
                                  <span>开放模型</span>
                                  <ArrowRight aria-hidden className="w-3.5 h-3.5 text-ink-faint" strokeWidth={2.2} />
                                </TransitionLink>
                              </li>
                            </ul>
                          )}
                        </li>
                      );
                    }
                    if (!link.href) return null;
                    return (
                      <li key={link.id}>
                        {onHome ? (
                          <button type="button" onClick={() => handleAnchor(link.href!)} className={ITEM}>
                            <span>{link.label}</span>
                          </button>
                        ) : (
                          <TransitionLink href={homeHref(link.href)} onClick={close} className={ITEM}>
                            <span>{link.label}</span>
                          </TransitionLink>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="px-5 pt-5 pb-8 border-t-2 border-ink">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onJoinClick();
                  }}
                  className="w-full inline-flex items-center justify-center min-h-12 px-6 py-3 rounded-full bg-action text-on-action text-lg font-bold border border-action shadow-action transition-[transform,translate,box-shadow] duration-150 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  加入我们
                </button>
                <p className="mt-4 font-mono text-[10px] tracking-[0.3em] uppercase text-ink-faint text-center">
                  ZJU DFM · Locking
                </p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
